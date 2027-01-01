'use strict';
// Recover pending scores with explicit additive counts from FotMob match pages.
const fs=require('node:fs'),path=require('node:path');
const Leagues=require('../dist/leagues'),FotMob=require('../dist/fotmob'),Combined=require('../dist/combined'),
 Scopes=require('../dist/scopes'),Scores=require('../dist/scores'),Competitions=require('../dist/competitions'),Profiles=require('../dist/profiles');
const {verifyMatch,pageData}=require('./complete_match_interceptions.cjs');
const matchKeys={
 interceptions:'interceptions',tackles:'matchstats.headers.tackles',blocks:'shot_blocks',
 clearances:'clearances',recoveries:'recoveries',highClaims:'keeper_high_claim',sweeperActions:'keeper_sweeper'
};
const [mode,source,profileDir,matchDir,output]=process.argv.slice(2);
if(!['plan','apply'].includes(mode)||!source||!profileDir||mode==='apply'&&(!matchDir||!output||path.resolve(source)===path.resolve(output))){
 throw Error('Uso: recover_match_counts.cjs plan|apply capturas perfiles [partidos salida]');
}
const read=file=>JSON.parse(fs.readFileSync(path.join(source,file),'utf8'));
const records=Leagues.list().map(league=>{
 const file='fotmob-'+league.id+'-2026-27.json';
 return {league,file,fotmob:FotMob.validate(read(file)),espn:read(league.espnFile)};
});
const reference=items=>Scopes.aggregate(items.map(item=>Combined.combine(item.fotmob,item.espn)));
function audit(items){
 const season=reference(items),model=Scores.build(season);
 return new Map([...model.players].flatMap(([player,profile])=>{
  const id=Competitions.identity(player);
  return id&&!profile.identityConflict?[[id,{player,profile}]]:[];
 }));
}
const before=audit(records);
const pending=[...before].filter(([,entry])=>entry.player.competitionBreakdown?.length>1&&entry.player.minutes>=200&&entry.profile.score===null);
function expectedMatches(profile,record,player){
 const cutoff=Date.parse(player.metricContexts?.minutes?.captured_at||record.fotmob.metadata.imported_at);
 const matches=profile.recentMatches.filter(match=>match.leagueId===record.league.fotmobId&&String(match.teamId)===String(player.team_id)&&
  match.matchDate?.utcTime>='2026-07-01'&&match.matchDate.utcTime<'2027-07-01'&&Date.parse(match.matchDate.utcTime)<=cutoff&&Number.isInteger(match.minutesPlayed)&&match.minutesPlayed>0);
 const total=matches.reduce((sum,match)=>sum+match.minutesPlayed,0);
 return matches.length===player.matches&&total===player.minutes&&new Set(matches.map(match=>match.id)).size===matches.length?matches:[];
}
const plans=[];
for(const [id,entry]of pending){
 const keys=[...new Set([...entry.profile.missingAxes,...entry.profile.insufficientSamples.map(sample=>sample.key)])];
 if(!keys.length||keys.some(key=>!Object.hasOwn(matchKeys,key)))continue;
 const profileFile=path.join(profileDir,id.slice(7)+'.html');
 if(!fs.existsSync(profileFile))continue;
 const profile=pageData(fs.readFileSync(profileFile,'utf8')).data;
 if('player:'+profile.id!==id)continue;
 for(const record of records){
  const player=record.fotmob.players.find(row=>String(row.id)===String(profile.id));
  if(!player)continue;
  const fields=keys.filter(key=>!Number.isFinite(player[key]));
  if(!fields.length)continue;
  const matches=expectedMatches(profile,record,player);
  if(matches.length)plans.push({id,record,player,fields,matches});
 }
}
if(mode==='plan'){
 const matches=new Map(plans.flatMap(plan=>plan.matches.map(match=>[match.id,match.matchPageUrl])));
 process.stdout.write(JSON.stringify({pending:pending.length,players:new Set(plans.map(plan=>plan.id)).size,matches:[...matches]},null,2)+'\n');
}else{
 const files=new Map(),evidence=new Map();
 for(const plan of plans)for(const key of plan.fields){
  const counts=[];
  for(const match of plan.matches){
   const file=path.join(matchDir,match.id+'.html');
   if(!fs.existsSync(file))continue;
   try{
    if(!files.has(file))files.set(file,{page:pageData(fs.readFileSync(file,'utf8')),at:fs.statSync(file).mtime.toISOString()});
    const {page,at}=files.get(file);
    counts.push({id:match.id,minutes:match.minutesPlayed,value:verifyMatch(page,match,plan.player,plan.record.league,matchKeys[key]),at});
   }catch(_){/* Missing fields or mismatched matches stay outside the sample. */}
  }
  if(!counts.length)continue;
  const {record,player}=plan,where=record.league.id+'|'+player.id;
  const row=evidence.get(where)||{id:String(player.id),team_id:String(player.team_id),pos:'—',values:{},contexts:{}};
  row.values[key]=counts.reduce((sum,count)=>sum+count.value,0);
  row.contexts[key]={source:'FotMob',captured_at:counts.map(count=>count.at).sort()[0],
   minutes:counts.reduce((sum,count)=>sum+count.minutes,0),matches:counts.length,url:'https://www.fotmob.com/players/'+player.id+'/player',
   profileVerified:true,reportedValue:false,derived:counts.length===plan.matches.length?'verified_match_sum':'verified_match_partial_sum',
   match_ids:counts.map(count=>count.id),match_coverage:{known:counts.length,total:plan.matches.length}};
  evidence.set(where,row);
 }
 function overlay(ids){
  return records.map(record=>{
   const verified=record.fotmob.players.flatMap(player=>{
    const row=evidence.get(record.league.id+'|'+player.id);
    return row&&(!ids||ids.has('player:'+player.id))?[row]:[];
   });
   if(!verified.length)return record;
   const update=Profiles.apply(record.fotmob,verified),touched=new Set(verified.map(row=>row.id));
   update.players=update.players.map((row,index)=>touched.has(String(row.id))?row:record.fotmob.players[index]);
   update.metadata.profile_enrichment.requested=verified.length;
   return {...record,fotmob:FotMob.validate(update),verified};
  });
 }
 const trial=audit(overlay());
 const recovered=new Set(pending.filter(([id])=>Number.isFinite(trial.get(id)?.profile.score)).map(([id])=>id));
 const final=overlay(recovered),after=audit(final);
 if([...recovered].some(id=>!Number.isFinite(after.get(id)?.profile.score))||
  [...before].some(([id,item])=>Number.isFinite(item.profile.score)&&!Number.isFinite(after.get(id)?.profile.score))){
  throw Error('El lote final pierde un score válido.');
 }
 fs.mkdirSync(output,{recursive:true});
 for(const record of final)if(record.verified)fs.writeFileSync(path.join(output,record.file),JSON.stringify(record.fotmob));
 process.stdout.write(JSON.stringify({pending:pending.length,reviewed:new Set(plans.map(plan=>plan.id)).size,
  recovered:[...recovered].map(id=>({id,name:after.get(id).player.name,score:Math.round(after.get(id).profile.score*1000)})),
  files:final.filter(record=>record.verified).map(record=>({file:record.file,rows:record.verified.length})),matches:files.size},null,2)+'\n');
}
