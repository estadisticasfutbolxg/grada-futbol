'use strict';
// Reaudit the published season and recover pending players from locally cached,
// verified FotMob profiles. The input captures stay intact.
const fs=require('node:fs'),path=require('node:path');
const Leagues=require('../dist/leagues'),Combined=require('../dist/combined'),Scopes=require('../dist/scopes'),
 Scores=require('../dist/scores'),Competitions=require('../dist/competitions'),Profiles=require('../dist/profiles'),FotMob=require('../dist/fotmob');

const [source,cache,output]=process.argv.slice(2);
if(!source||!cache||!output||path.resolve(source)===path.resolve(output))throw Error('Indica carpetas de capturas, fichas HTML y salida separada.');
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
const eligible=[...before].filter(([,entry])=>entry.player.competitionBreakdown?.length>1&&entry.player.minutes>=200);
const pending=new Set(eligible.filter(([,entry])=>entry.profile.score===null).map(([id])=>id));
const verified=new Set();
let readCount=0;
const seen=new Set(),failures=[];
const enriched=records.map(record=>{
 const profiles=[];
 for(const player of record.fotmob.players){
  const key='player:'+player.id,file=path.join(cache,player.id+'.html');
  if(!pending.has(key)||!fs.existsSync(file))continue;
  if(!seen.has(key)){seen.add(key);readCount++;}
  try{
   const stat=fs.statSync(file);
   if(stat.size>8*1024*1024)throw Error('Ficha demasiado grande');
   const profile=Profiles.parse(fs.readFileSync(file,'utf8'),player,record.league.id,stat.mtime.toISOString());
   if(profile.scope==='position_only')continue;
   if(profile.values.minutes<player.minutes||profile.values.matches<player.matches)continue;
   profiles.push(profile);
   verified.add(key);
  }catch(error){failures.push({id:key,league:record.league.id,reason:error.message});}
 }
 if(!profiles.length)return record;
 return {...record,fotmob:FotMob.validate(Profiles.apply(record.fotmob,profiles)),profiles};
});
const experiment=audit(enriched);
const recovered=new Set([...pending].filter(id=>Number.isFinite(experiment.get(id)?.profile.score)));
const final=records.map((record,i)=>{
 const confirmed=enriched[i].profiles?.filter(profile=>recovered.has('player:'+profile.id))||[];
 if(!confirmed.length)return record;
 const updated=Profiles.apply(record.fotmob,confirmed);
 const changed=new Set(confirmed.map(profile=>profile.id));
 updated.players=updated.players.map((player,index)=>changed.has(String(player.id))?player:record.fotmob.players[index]);
 updated.metadata.profile_enrichment.requested=confirmed.length;
 // Keep the catalogue timestamp and match list from the original capture.
 return {...record,fotmob:FotMob.validate(updated),confirmed};
});
const after=audit(final);
if([...recovered].some(id=>!Number.isFinite(after.get(id)?.profile.score)))throw Error('La comprobación posterior no reproduce algún score recuperado.');
if([...before].some(([id,item])=>Number.isFinite(item.profile.score)&&!Number.isFinite(after.get(id)?.profile.score)))throw Error('El lote quitaría algún score válido.');
fs.mkdirSync(output,{recursive:true});
for(const record of final)if(record.confirmed)fs.writeFileSync(path.join(output,record.file),JSON.stringify(record.fotmob));
const players=[...recovered].map(id=>{
 const item=after.get(id);
 return {id,name:item.player.name,score:Math.round(item.profile.score*1000),minutes:item.player.minutes};
});
process.stdout.write(JSON.stringify({
 multiCompetition:[...before.values()].filter(item=>item.player.competitionBreakdown?.length>1).length,
 eligible:eligible.length,alreadyScored:eligible.length-pending.size,initiallyPending:pending.size,
 readCount,verified:verified.size,recovered:players.length,stillPending:pending.size-players.length,
 files:final.filter(record=>record.confirmed).map(record=>({file:record.file,players:record.confirmed.length})),players,rejected:failures
},null,2)+'\n');
