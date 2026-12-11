'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('../dist/history.js'),builder=require('../dist/history-data.js'),Scopes=require('../dist/scopes.js'),Scores=require('../dist/scores.js'),{fixture}=require('./helpers/explore.cjs');
test('snapshot uses the same canonical scores and team weights, preserves identity, and does not change sources',async()=>{
 const d=fixture(),at=d.metadata.imported_at;
 d.metadata.sources=Object.fromEntries(['FotMob','ESPN'].map(source=>[source,{source,imported_at:at,imported_matches:10}]));
 d.players.forEach((p,i)=>{p.sourceRecords={FotMob:{id:String(1000+i),team_id:p.team_id,pos:p.pos}};});d.teams.forEach(t=>{t.sourceRecords={FotMob:{id:t.id}};});
 const original=JSON.stringify(d),reference=Scopes.aggregate([d]),canonical=Scores.build(reference);
 const s=await builder.build([d],{reference,modelHash:'a'.repeat(64),id:'11111111-1111-4111-8111-111111111111',createdAt:'2026-12-09T12:00:00.000Z'});H.validate(s);
 for(const p of reference.players){const e=s.entities.find(e=>e.key===H.playerKey(p));assert.equal(e.score,canonical.players.get(p).score);assert.equal(e.minutes,p.minutes);}
 for(const t of reference.teams)assert.equal(s.entities.find(e=>e.key===H.teamKey(t,'all')).score,canonical.teams.get(t).score);
 assert(s.entities.some(e=>e.kind==='ideal'&&e.key.startsWith('ideal:club:laliga:')));assert(s.entities.some(e=>e.key==='ideal:leagues'));assert.equal(JSON.stringify(d),original);
 assert.equal(new Set(s.entities.map(e=>e.key)).size,s.entities.length);
 const h=require('./helpers/app-harness.cjs').harness();h.run("datasets.set('laliga',{combined:fixture});activateLeague('laliga');",{fixture:d});
 const live=h.run("currentHistoryRecord('league:laliga').entry"),saved=H.leagueEntries(s,require('../dist/leagues.js').list()).find(e=>e.key==='league:laliga');
 assert.equal(live.score,saved.score);assert.deepEqual(JSON.parse(JSON.stringify(live.units)),saved.units);assert.equal(live.coverage,saved.coverage);

});
