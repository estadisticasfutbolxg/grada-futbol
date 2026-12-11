'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('../dist/history.js'),L=require('../dist/leagues.js'),API=require('../worker/history.cjs'),{snapshot,bucket,moment}=require('./helpers/history.cjs');
function team(id,scope,score,units={DEF:score}){return {key:'team:'+id+'@'+scope,kind:'team',name:'Isolated club '+id,scope,score,profile:'team.minutes_weighted_mean',minutes:null,units,members:[],formation:'—',missing:[]};}
function capture(options={}){const s=snapshot(options);s.entities.push(team(1,'laliga',options.a??.4),team(2,'laliga',options.b??.6),team(1,'all',1),team(3,'premier-league',.8),team(4,'champions-league',.9));return H.validate(s);}
const headers={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'},env=()=>({BUCKET:bucket(),GRADA_OWNER_EMAIL:'owner@example.test'});
function request(path='',data){return new Request('https://grada.test/api/history'+path,{method:data?'POST':'GET',headers:{...headers,...(data?{Origin:'https://grada.test','Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});}
test('league mean counts a true zero, excludes absent scores and other scopes, and exposes partial coverage without mutating records',()=>{
 const s=capture();s.entities[1].score=0;s.entities.push(team(5,'laliga',null));const original=JSON.stringify(s),rows=H.leagueEntries(s,L.list()),e=rows.find(e=>e.key==='league:laliga');
 assert.equal(e.score,.3);assert(e.missing.includes('2/20 equipos con score'));assert(!rows.some(e=>e.scope==='champions-league'));assert.equal(rows.length,2);assert.equal(JSON.stringify(s),original);
 s.entities[1].score=s.entities[2].score=null;const absent=H.leagueEntries(s,L.list())[0];assert.equal(absent.score,null);assert(absent.missing.includes('0/20 equipos con score'));assert.equal(H.leagueEntries(snapshot(),L.list()).length,0);
});
test('older stored snapshots gain league views on read, with comparable changes and no extra R2 writes',async()=>{
 const e=env(),now=()=>Date.parse(moment)+120000,first=capture({createdAt:moment}),second=capture({id:'22222222-2222-4222-8222-222222222222',createdAt:'2026-12-09T12:01:00.000Z',a:.6,b:.8});
 for(const s of [first,second])assert.equal((await API.handle(request('',s),e,{now})).status,200);
 const original=[...e.BUCKET.objects].map(([key,o])=>[key,Buffer.from(o.value).toString('base64')]);
 const latest=await(await API.handle(request('/latest'),e,{now})).json();assert(Math.abs(latest.current.entities.find(e=>e.key==='league:laliga').score-.7)<1e-12);assert(Math.abs(latest.changes['league:laliga'].value-.2)<1e-12);
 const series=await(await API.handle(request('/series?keys=league:laliga,league:premier-league'),e,{now})).json();assert.equal(series.points.length,2);assert.equal(series.points[1].entries['league:laliga'].score,.5);assert.equal(series.points[0].entries['league:premier-league'].score,.8);
 assert.deepEqual([...e.BUCKET.objects].map(([key,o])=>[key,Buffer.from(o.value).toString('base64')]),original);
 assert.equal((await API.handle(request('',H.withLeagues(second,L.list())),e,{now})).status,400,'derived entities cannot be written back as independent scores');
});
test('league curves break when contributing clubs change, including the selected line coverage',()=>{
 const a=capture(),b=capture(),x=H.leagueEntries(a,L.list())[0];b.entities[1].score=null;const y=H.leagueEntries(b,L.list())[0];assert.equal(H.change(b,a,y,x).reason,'Cambió la cobertura de equipos');
 b.entities[1].score=a.entities[1].score;b.entities[1].units.DEF=null;const z=H.leagueEntries(b,L.list())[0];assert.equal(H.change(b,a,z,x).value,0);
 assert.equal(H.change(b,a,{...z,score:z.units.DEF,coverage:z.unitCoverage.DEF},{...x,score:x.units.DEF,coverage:x.unitCoverage.DEF}).reason,'Cambió la cobertura de equipos');
});
test('adaptive shared axes retain real bounds, handle constants and missing values, and magnify close scores without changing values',()=>{
 for(const values of [[.702,.718],[.7],[0],[1],[0,1],[null,undefined],[.00001,.00002],[.99999,1]]){
  const s=H.chartScale(values);assert(s.min>=0&&s.max<=1&&s.min<s.max);assert(s.ticks.length>=2);assert(s.ticks.every((v,i)=>v>=s.min&&v<=s.max&&(!i||v>s.ticks[i-1])));for(const v of values.filter(Number.isFinite))assert(v>=s.min&&v<=s.max);
 }
 const scale=H.chartScale([.702,.718]);assert(scale.max-scale.min<.1);assert(scale.min<.702&&scale.max>.718);
 const point=score=>({...snapshot(),entry:{...snapshot().entities[0],score}}),html=H.comparisonChart([{key:'a',points:[point(.702)]},{key:'b',points:[point(.718)]}]);assert(html.includes('data-score-min="'+scale.min+'"'));assert(html.includes('data-score-max="'+scale.max+'"'));assert(html.includes('0,702')&&html.includes('0,718'));assert(!/NaN|Infinity/.test(html));
});
