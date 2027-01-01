'use strict';
// Recover explicit interceptions from identified FotMob matches.
const fs=require('node:fs'),path=require('node:path');
const Leagues=require('../dist/leagues'),FotMob=require('../dist/fotmob'),Profiles=require('../dist/profiles');

function pageData(html){
 const match=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
 if(!match)throw Error('Faltan datos verificables de FotMob.');
 return JSON.parse(match[1]).props.pageProps;
}
function stat(player,key){
 const rows=player.stats.flatMap(group=>Object.values(group.stats)).filter(item=>item.key===key);
 const values=[...new Set(rows.map(item=>item.stat?.value))];
 if(values.length!==1||!Number.isInteger(values[0])||values[0]<0)throw Error('Conteo ausente o contradictorio: '+key);
 return values[0];
}
function verifyMatch(page,expected,player,league,key='interceptions'){
 const g=page.general,p=page.content?.playerStats?.[player.id];
 const sameCompetition=g?.leagueId===league.fotmobId||league.kind==='tournament'&&g?.parentLeagueId===league.fotmobId;
 if(String(g?.matchId)!==String(expected.id)||!sameCompetition||!g.finished||
  Date.parse(g.matchTimeUTCDate)!==Date.parse(expected.matchDate.utcTime)||String(p?.id)!==String(player.id)||
  String(p.teamId)!==String(player.team_id)||stat(p,'minutes_played')!==expected.minutesPlayed){
  throw Error('Partido, jugador, club, fecha o minutos sin verificar.');
 }
 return stat(p,key);
}
function materialize({source,profileFile,matchDir,output}){
 if([source,profileFile,matchDir,output].some(value=>!value)||path.resolve(source)===path.resolve(output))throw Error('Indica capturas de entrada, ficha HTML, partidos HTML y directorio de salida.');
 const html=fs.readFileSync(profileFile,'utf8'),profile=pageData(html).data;
 const dataAt=fs.statSync(profileFile).mtime.toISOString(),restored=[];
 fs.mkdirSync(output,{recursive:true});
 for(const league of Leagues.list()){
  const file='fotmob-'+league.id+'-2026-27.json',data=FotMob.validate(JSON.parse(fs.readFileSync(path.join(source,file))));
  const player=data.players.find(row=>String(row.id)===String(profile.id));
  if(!player||String(player.team_id)!==String(profile.primaryTeam?.teamId)||Number.isFinite(player.interceptions))continue;
  const expected=profile.recentMatches.filter(match=>match.leagueId===league.fotmobId&&String(match.teamId)===String(player.team_id)&&
   match.matchDate?.utcTime>='2026-07-01'&&match.matchDate.utcTime<'2027-07-01'&&Number.isInteger(match.minutesPlayed)&&match.minutesPlayed>0);
  if(new Set(expected.map(match=>match.id)).size!==expected.length||expected.length!==player.matches||
   expected.reduce((sum,match)=>sum+match.minutesPlayed,0)!==player.minutes)continue;
  const known=[];
  for(const match of expected){
   const file=path.join(matchDir,match.id+'.html');
   if(!fs.existsSync(file))continue;
   const page=pageData(fs.readFileSync(file,'utf8'));
   known.push({id:match.id,minutes:match.minutesPlayed,interceptions:verifyMatch(page,match,player,league)});
  }
  if(!known.length)continue;
  const own=Profiles.parse(html,player,league.id,dataAt);
  const minutes=known.reduce((sum,match)=>sum+match.minutes,0);
  const interceptions=known.reduce((sum,match)=>sum+match.interceptions,0);
  const derived=known.length===expected.length?'verified_match_sum':'verified_match_partial_sum';
  const context={source:'FotMob',captured_at:dataAt,minutes,matches:known.length,url:'https://www.fotmob.com/players/'+player.id+'/player',
   profileVerified:true,reportedValue:false,derived,match_ids:known.map(match=>match.id),
   match_coverage:{known:known.length,total:expected.length},definition:'Suma de intercepciones explícitas en partidos verificados. Los minutos pertenecen a los mismos partidos.'};
  const evidence={...own,pos:own.scope==='position_only'?'—':own.pos,values:{interceptions},contexts:{interceptions:context}};
  const result=Profiles.apply(data,[evidence]);
  result.players=result.players.map((row,index)=>row.id===player.id?row:data.players[index]);
  result.metadata.profile_enrichment.requested=1;
  fs.writeFileSync(path.join(output,file),JSON.stringify(FotMob.validate(result)));
  restored.push({file,player:player.name,minutes,matches:known.length,of:expected.length,interceptions});
 }
 return restored;
}
if(require.main===module){
 const [source,profileFile,matchDir,output]=process.argv.slice(2);
 process.stdout.write(JSON.stringify(materialize({source,profileFile,matchDir,output}),null,2)+'\n');
}
module.exports={verifyMatch,pageData};
