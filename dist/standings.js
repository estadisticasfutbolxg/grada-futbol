(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,leagues=node?require('./leagues.js'):root.GradaLeagues;
 const method='published_domestic_standings_v1',identifier=value=>/^\d{1,12}$/.test(String(value)),date=value=>Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.now()+300000;
 let records=[],pending=null;
 function url(league,source){return source==='FotMob'?'https://www.fotmob.com/leagues/'+league.fotmobId+'/overview/'+league.fotmobSlug:'https://site.api.espn.com/apis/v2/sports/soccer/'+league.espn+'/standings?season='+league.year;}
 function valid(standing){
  if(!standing||!standing.league_key||!['FotMob','ESPN'].includes(standing.source))return false;
  let league;try{league=leagues.get(standing.league_key);}catch(_){return false;}
  return league.kind!=='tournament'&&standing.season===league.season&&Number.isInteger(standing.position)&&standing.position>=1&&standing.position<=league.teams&&date(standing.captured_at)&&standing.url===url(league,standing.source)&&identifier(standing.team_id)&&(standing.matches===null||Number.isInteger(standing.matches)&&standing.matches>=0&&standing.matches<=leagues.teamMatchLimit(league))&&standing.table_size===league.teams&&standing.season_id===(standing.source==='FotMob'?league.fotmobSeason:league.year);
 }
 function attach(team,leagueId,source,position,capturedAt,{matches=team.matches??null,providerUpdatedAt=null}={}){
  const league=leagues.get(leagueId);if(league.kind==='tournament'||position===null||position===undefined||position===0)return team;
  const standing={position,source,league_key:league.id,competition:league.name,season:league.season,season_id:source==='FotMob'?league.fotmobSeason:league.year,team_id:String(team.id),table_size:league.teams,captured_at:capturedAt,url:url(league,source),phase:league.calendarPhase||'league',matches};
  if(providerUpdatedAt&&date(providerUpdatedAt))standing.provider_updated_at=providerUpdatedAt;
  if(!valid(standing))throw Error('Puesto de liga sin respaldo válido.');
  return {...team,leaguePosition:position,leagueStanding:standing};
 }
 function validateTeam(team,{leagueId=null,source=null}={}){
  if(team.leaguePosition===undefined&&team.leagueStanding===undefined)return true;
  return team.leaguePosition===null&&team.leagueStanding===null||valid(team.leagueStanding)&&team.leaguePosition===team.leagueStanding.position&&(!leagueId||team.leagueStanding.league_key===leagueId)&&(!source||team.leagueStanding.source===source);
 }
 function validateCatalog(catalog){
  if(catalog?.metadata?.method!==method||catalog.metadata.season!=='2026/27'||!date(catalog.metadata.generated_at)||!Array.isArray(catalog.teams)||catalog.teams.length>500)throw Error('Catálogo de clasificación inválido.');
  const seen=new Set();for(const row of catalog.teams){const key=row.leagueStanding?.league_key+'|'+row.fotmob_id;if(!identifier(row.fotmob_id)||!valid(row.leagueStanding)||row.leagueStanding.source==='FotMob'&&String(row.fotmob_id)!==row.leagueStanding.team_id||row.leagueStanding.source==='ESPN'&&(!identifier(row.espn_id)||String(row.espn_id)!==row.leagueStanding.team_id)||seen.has(key))throw Error('Identidad o puesto de clasificación inválido.');seen.add(key);}
  return catalog;
 }
 function setCatalog(catalog){records=validateCatalog(catalog).teams.map(row=>({...row,leagueStanding:{...row.leagueStanding}}));return records.length;}
 if(node)try{setCatalog(require('./team-standings.json'));}catch(_){/* Optional independent capture; individual source records remain usable. */}
 async function ready({fetchImpl=root.fetch}={}){
  if(node)return records.length>0;if(pending)return pending;
  pending=(async()=>{try{const response=await fetchImpl('team-standings.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!response.ok)return false;const document=await response.json();await leagues.ready;setCatalog(document);return true;}catch(_){return false;}})();return pending;
 }
 const fotmobId=team=>identifier(team?.sourceRecords?.FotMob?.id)?String(team.sourceRecords.FotMob.id):null;
 function lookup(team,{referenceTeams=[],catalog=null}={}){
  if(!team||Object.hasOwn(team,'team_id')||['POR','DEF','MED','DEL','—'].includes(team.pos))return null;
  const id=fotmobId(team),candidates=[];
  function add(row){const s=row?.leagueStanding;if(!validateTeam(row)||!valid(s))return;const sourceId=row.sourceRecords?.[s.source]?.id??(!row.sourceRecords?row.id:undefined);if(sourceId===undefined||String(sourceId)!==s.team_id)return;candidates.push(s);}
  function addAll(row){add(row);for(const source of ['FotMob','ESPN']){const raw=row?.sourceRecords?.[source];if(raw&&raw.leagueStanding?.source===source)add(raw);}}
  if(team)addAll(team);
  if(id){
   for(const row of referenceTeams)if(fotmobId(row)===id)addAll(row);
   const available=catalog?validateCatalog(catalog).teams:records;for(const row of available)if(String(row.fotmob_id)===id)candidates.push(row.leagueStanding);
  }
  let domestic=null;try{if(team.league_key){const l=leagues.get(team.league_key);if(l.kind!=='tournament')domestic=l.id;}}catch(_){}
  const allowed=domestic?candidates.filter(s=>s.league_key===domestic):candidates;
  if(new Set(allowed.map(s=>s.league_key)).size!==1)return null;
  const selected=[...allowed].sort((a,b)=>Date.parse(b.captured_at)-Date.parse(a.captured_at)||Number(b.source==='FotMob')-Number(a.source==='FotMob'))[0];
  if(selected&&new Set(allowed.filter(s=>s.source===selected.source&&Date.parse(s.captured_at)===Date.parse(selected.captured_at)).map(s=>s.position)).size>1)return null;
  return selected?{...selected}:null;
 }
 function parseEspn(document,leagueId,capturedAt){
  const league=leagues.get(leagueId);if(league.kind==='tournament'||document?.season?.year!==league.year||!/^2026[–/-](?:20)?27\b/.test(document.season.displayName||'')||league.espnName&&document.name!==league.espnName)throw Error('Clasificación de otra competición o temporada.');
  const rows=(document.children||[]).flatMap(c=>c.standings?.entries||[]);if(rows.length!==league.teams||new Set(rows.map(r=>String(r.team?.id))).size!==league.teams)throw Error('Clasificación incompleta.');
  return rows.map(row=>{if(!identifier(row.team?.id))throw Error('Equipo de clasificación inválido.');const stat=key=>row.stats?.find(s=>s.name===key)?.value,matches=stat('gamesPlayed'),position=stat('rank');if(!Number.isInteger(matches)||matches<0||matches>leagues.teamMatchLimit(league))throw Error('Muestra de clasificación inválida.');return attach({id:String(row.team.id),name:row.team.displayName,matches},league.id,'ESPN',position??null,capturedAt,{matches,providerUpdatedAt:document.timestamp});});
 }
 const api={method,url,valid,attach,validateTeam,validateCatalog,setCatalog,ready,lookup,parseEspn};if(node)module.exports=api;else root.GradaStandings=api;
})(typeof window==='object'?window:globalThis);
