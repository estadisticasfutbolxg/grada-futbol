'use strict';
// Fetch only the published standings, never rosters or player statistics.
const fs=require('node:fs/promises'),path=require('node:path'),S=require('../dist/standings'),L=require('../dist/leagues'),C=require('../dist/combined');
const root=path.resolve(__dirname,'..');
async function main(){
 const args=process.argv.slice(2),outAt=args.indexOf('--output'),output=outAt>=0?path.resolve(args[outAt+1]):path.join(root,'dist/team-standings.json'),rawAt=args.indexOf('--raw-dir'),rawDir=rawAt>=0?path.resolve(args[rawAt+1]):null;
 const teams=[],sources=[],failed=[];let cursor=0;const domestic=L.list().filter(l=>l.kind!=='tournament');
 async function worker(){while(cursor<domestic.length){const league=domestic[cursor++];try{
  const f=JSON.parse(await fs.readFile(path.join(root,'dist/downloads/fotmob-'+league.id+'-2026-27.json'),'utf8')),e=JSON.parse(await fs.readFile(path.join(root,'dist/downloads',league.espnFile),'utf8')),combined=C.combine(f,e),linked=new Map();
  for(const team of combined.teams){const espn=team.sourceRecords?.ESPN?.id,fotmob=team.sourceRecords?.FotMob?.id;if(espn&&fotmob){if(linked.has(String(espn)))throw Error('ID ESPN duplicado.');linked.set(String(espn),String(fotmob));}}
  const response=await fetch(S.url(league,'ESPN'),{headers:{'User-Agent':'GRADA football statistics/1.0'},signal:AbortSignal.timeout(25000)});if(!response.ok)throw Error('HTTP '+response.status);const body=await response.text();if(Buffer.byteLength(body)>8*1024*1024)throw Error('Respuesta demasiado grande.');const at=new Date().toISOString(),document=JSON.parse(body),rows=S.parseEspn(document,league.id,at);
  if(rows.some(t=>!linked.has(t.id)))throw Error('Equipo sin ID FotMob previamente verificado.');
  if(rawDir){await fs.mkdir(path.join(rawDir,league.id),{recursive:true});await fs.writeFile(path.join(rawDir,league.id,'standings.json'),body);}
  for(const team of rows)if(team.leagueStanding)teams.push({fotmob_id:linked.get(team.id),espn_id:team.id,name:team.name,leagueStanding:team.leagueStanding});
  sources.push({league_key:league.id,source:'ESPN',url:S.url(league,'ESPN'),captured_at:at,teams:rows.length,positions:rows.filter(t=>t.leagueStanding).length});
 }catch(error){failed.push({league_key:league.id,error:error.message});}}}
 await Promise.all([worker(),worker(),worker()]);
 if(failed.length||!teams.length)throw Error('Clasificaciones incompletas; se conserva el catálogo anterior. '+JSON.stringify(failed));
 const catalog=S.validateCatalog({metadata:{method:S.method,season:'2026/27',generated_at:new Date().toISOString(),definition:'Puestos publicados de las tablas domésticas, con ID ESPN enlazado al ID FotMob de capturas verificadas existentes. Sin ordenar puntos ni reconstruir desempates; sin descargar jugadores.',requested_leagues:domestic.length,sources:sources.sort((a,b)=>a.league_key.localeCompare(b.league_key)),failed},teams:teams.sort((a,b)=>a.leagueStanding.league_key.localeCompare(b.leagueStanding.league_key)||a.leagueStanding.position-b.leagueStanding.position)});
 await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output+'.tmp',JSON.stringify(catalog,null,2)+'\n');await fs.rename(output+'.tmp',output);process.stdout.write(JSON.stringify({output,leagues:sources.length,teams:teams.length,failed})+'\n');
}
main().catch(error=>{process.stderr.write(error.message+'\n');process.exitCode=1;});
