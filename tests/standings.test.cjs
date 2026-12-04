'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),S=require('../dist/standings'),L=require('../dist/leagues'),C=require('../dist/combined'),A=require('../dist/scopes');
const before='2026-11-25T10:00:00Z',after='2026-12-04T10:00:00Z',league=L.get('laliga'),fid='9000001',eid='9000002';
const catalog=teams=>({metadata:{method:S.method,season:'2026/27',generated_at:after},teams});
function team(source='ESPN',position=3,at=after){return S.attach({id:source==='ESPN'?eid:fid,name:'Isolated club',matches:14},'laliga',source,position,at);}
test('published ranks preserve their independent date, source and season without ranking by points',()=>{
 const t=team();assert.equal(t.leaguePosition,3);assert.equal(t.leagueStanding.matches,14);assert.equal(t.leagueStanding.captured_at,after);assert.equal(t.leagueStanding.source,'ESPN');assert(S.validateTeam(t));assert(!S.validateTeam(t,{leagueId:'premier-league'}));assert(!S.validateTeam(t,{source:'FotMob'}));
 for(const position of [-1,0.5,21])assert.throws(()=>team('ESPN',position));assert(!Object.hasOwn(team('ESPN',null),'leaguePosition'));assert(!Object.hasOwn(S.attach({id:'1'},'champions-league','ESPN',1,after),'leaguePosition'));
});
test('fresh source records override the independent catalogue; equal source/date conflicts remain unknown',()=>{
 const old=team('FotMob',2,before),fresh=team('ESPN',1,after),row={...old,league_key:'laliga',sourceRecords:{FotMob:old,ESPN:fresh}},empty=catalog([]);assert.equal(S.lookup(row,{catalog:empty}).position,1);assert.equal(S.lookup(row,{catalog:empty}).captured_at,after);
 const newer=team('FotMob',4,'2026-12-04T11:00:00Z');row.sourceRecords.FotMob=newer;assert.equal(S.lookup(row,{catalog:empty}).position,4);
 row.sourceRecords.FotMob=old;const conflicting={fotmob_id:fid,espn_id:eid,leagueStanding:team('ESPN',6,after).leagueStanding};assert.equal(S.lookup(row,{catalog:catalog([conflicting])}),null);conflicting.leagueStanding.captured_at='2026-12-04T10:00:00.000Z';assert.equal(S.lookup(row,{catalog:catalog([conflicting])}),null);
});
test('cup statistics resolve domestic standing by verified club ID, while players and ambiguous domestic memberships are rejected',()=>{
 const known=team(),record={fotmob_id:fid,espn_id:eid,leagueStanding:known.leagueStanding},data=catalog([record]),cup={id:'cup-team',league_key:'champions-league',matches:4,sourceRecords:{FotMob:{id:fid}}},copy=JSON.stringify(cup);assert.equal(S.lookup(cup,{catalog:data}).position,3);assert.equal(S.lookup(cup,{catalog:data}).league_key,'laliga');assert.equal(JSON.stringify(cup),copy);assert.equal(S.lookup({...cup,team_id:'any',pos:'DEL'},{catalog:data}),null);assert.equal(S.lookup({...cup,sourceRecords:{FotMob:{id:'9000009'}}},{catalog:data}),null);
 const other=S.attach({id:eid,matches:14},'premier-league','ESPN',5,after).leagueStanding;assert.equal(S.lookup(cup,{catalog:catalog([record,{fotmob_id:fid,espn_id:eid,leagueStanding:other}])}),null);
});
test('ESPN parser reads stat rank rather than qualification-note rank and checks complete identity/season',()=>{
 const doc={name:league.espnName,season:{year:2026,displayName:'2026-27 '+league.espnName},children:[{standings:{entries:Array.from({length:20},(_,i)=>({team:{id:String(1000+i),displayName:'Club '+i},note:{rank:1},stats:[{name:'gamesPlayed',value:14},{name:'rank',value:20-i}]}))}}]};
 const rows=S.parseEspn(doc,'laliga',after);assert.equal(rows[0].leaguePosition,20);assert.equal(rows[19].leaguePosition,1);assert.equal(rows[0].leagueStanding.captured_at,after);doc.children[0].standings.entries.pop();assert.throws(()=>S.parseEspn(doc,'laliga',after));doc.season.year=2025;assert.throws(()=>S.parseEspn(doc,'laliga',after));
});
test('combining and aggregating league plus cups keeps one domestic ordinal rather than summing positions',()=>{
 const {snapshots}=require('./helpers/league-snapshots.cjs');function sample(id){const data=snapshots(id);for(const [source,base] of [[data.f,9100000],[data.e,9200000]]){const ids=new Map(source.teams.map((t,i)=>[t.id,String(base+i)]));source.teams=source.teams.map(t=>({...t,id:ids.get(t.id)}));source.players=source.players.map((p,i)=>({...p,id:String(base+100+i),team_id:ids.get(p.team_id)}));}return data;}const {f,e}=sample('laliga');f.teams[0]=S.attach(f.teams[0],'laliga','FotMob',2,before);e.teams[0]=S.attach(e.teams[0],'laliga','ESPN',1,after);const combined=C.combine(f,e),joined=combined.teams.find(t=>t.sourceRecords.FotMob.id===f.teams[0].id);assert.equal(joined.leaguePosition,1);
 const cup=sample('champions-league'),all=A.aggregate([combined,C.combine(cup.f,cup.e)]);assert.equal(all.teams.length,36);assert.equal(all.teams.find(t=>t.sourceRecords.FotMob.id===f.teams[0].id).leaguePosition,1);
});
test('browser optional catalogue can arrive before registry and missing requests never block the app',async()=>{
 let release,configured=false;const ready=new Promise(resolve=>{release=()=>{configured=true;resolve();};}),context={AbortSignal,URL,Date,console,GradaLeagues:{ready,get:id=>{if(!configured)throw Error('registry not ready');return L.get(id);},list:L.list,teamMatchLimit:L.teamMatchLimit}};context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/standings'),'utf8'),context);
 const payload=catalog([{fotmob_id:fid,espn_id:eid,leagueStanding:team().leagueStanding}]),loading=context.GradaStandings.ready({fetchImpl:async()=>({ok:true,json:async()=>payload})});await Promise.resolve();release();assert.equal(await loading,true);assert.equal(context.GradaStandings.lookup({sourceRecords:{FotMob:{id:fid}}}).position,3);
 const missing={AbortSignal,URL,Date,console,GradaLeagues:{...context.GradaLeagues,ready:Promise.resolve()}};missing.window=missing;vm.createContext(missing);vm.runInContext(fs.readFileSync(require.resolve('../dist/standings'),'utf8'),missing);assert.equal(await missing.GradaStandings.ready({fetchImpl:async()=>{throw Error('offline');}}),false);
});

test('all domestic league rows resolve without an inline league key; absent context cannot silently become LaLiga',()=>{
 const entries=L.list().filter(l=>l.kind!=='tournament').map((l,i)=>({fotmob_id:String(9300000+i),espn_id:String(9400000+i),leagueStanding:S.attach({id:String(9400000+i),matches:6},l.id,'ESPN',2,after).leagueStanding})),data=catalog(entries);for(const row of entries){const result=S.lookup({sourceRecords:{FotMob:{id:row.fotmob_id}}},{catalog:data});assert.equal(result?.position,2,row.leagueStanding.league_key);assert.equal(result?.league_key,row.leagueStanding.league_key);}
 const invalid={...team().leagueStanding};delete invalid.league_key;assert.equal(S.valid(invalid),false);const wrongFo={fotmob_id:fid,leagueStanding:team('FotMob').leagueStanding};wrongFo.leagueStanding.team_id='9000009';assert.throws(()=>S.validateCatalog(catalog([wrongFo])));
});
