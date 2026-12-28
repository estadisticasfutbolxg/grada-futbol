'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('../dist/history.js'),{snapshot,moment}=require('./helpers/history.cjs');
test('history preserves true zero and refuses out-of-range, duplicate or invented values',()=>{
 const s=snapshot({score:0});assert.equal(H.validate(s).entities[0].score,0);
 for(const value of [-.1,1.1,'0',NaN,undefined]){const bad=structuredClone(s);bad.entities[0].score=value;assert.throws(()=>H.validate(bad));}
 const duplicate=structuredClone(s);duplicate.entities.push(duplicate.entities[0]);assert.throws(()=>H.validate(duplicate));
 const extra=structuredClone(s);extra.secret='unrequested';assert.throws(()=>H.validate(extra));
 const incomplete=structuredClone(s);incomplete.sources.pop();assert.throws(()=>H.validate(incomplete));
 const invalid=structuredClone(s);invalid.entities[0].key='__proto__';assert.throws(()=>H.validate(invalid));
});
test('changes use the immediately previous record; model, coverage and profile changes are explicit',()=>{
 const before=snapshot({score:.4}),after=snapshot({score:.425});const result=(a=after,b=before)=>H.change(a,b,a.entities[0],b?.entities[0]);
 assert(Math.abs(result().value-.025)<1e-12);assert.equal(result(snapshot({score:0})).value,-.4);
 assert.equal(result(snapshot({modelHash:'b'.repeat(64)})).reason,'Cambió el modelo');
 const partial=snapshot();partial.leagues.pop();assert.equal(result(partial).reason,'Cambió la cobertura');
 assert.equal(result(snapshot({profile:'MED_ATT'})).reason,'Cambió el perfil');
 assert.equal(result(snapshot({score:null})).reason,'Score no disponible');assert.equal(result(after,snapshot({score:null})).reason,'Score recuperado');
 assert.equal(result(after,null).reason,'Primera captura');
});
test('a lineup score is valid only for eleven unique scored people and its simple mean',()=>{
 const s=snapshot(),e=s.entities[0];Object.assign(e,{kind:'ideal',key:'ideal:leagues',score:.5,members:Array.from({length:11},(_,i)=>({key:'player:'+i,name:'Test '+i,role:'ST',score:.5}))});H.validate(s);
 const duplicate=structuredClone(s);duplicate.entities[0].members[1].key='player:0';assert.throws(()=>H.validate(duplicate));
 e.score=.6;assert.throws(()=>H.validate(s));e.score=null;e.members.pop();H.validate(s);
});
test('time chart retains zero, breaks missing and incomparable segments, and needs two comparable points to connect',()=>{
 const a={...snapshot({score:0}),entry:snapshot({score:0}).entities[0]},b={...snapshot({score:.5,createdAt:'2026-12-10T12:00:00.000Z'}),entry:snapshot({score:.5}).entities[0]};
 assert(H.seriesChart([a]).includes('<circle'));assert(!H.seriesChart([a]).includes('<line x1="55" y1='));
 assert.match(H.seriesChart([a,b]),/<g class="history-line"><line/);
 assert.match(H.seriesChart([a,{...b,modelHash:'b'.repeat(64)}]),/<g class="history-line"><\/g>/);
 assert.match(H.seriesChart([a,{...b,entry:null}]),/<g class="history-line"><\/g>/);
 assert(H.deltaHTML({value:null,reason:'<img onerror=bad>'}).includes('&lt;img'));
 assert.equal(H.date(moment).includes('13:00'),true,'Madrid winter timezone');
});

test('comparison chart aligns dates, preserves distinct colors and breaks each entity independently',()=>{
 const point=(at,score)=>({...snapshot({createdAt:at,score}),entry:snapshot({score}).entities[0]});
 const t1='2026-12-09T12:00:00.000Z',t2='2026-12-10T12:00:00.000Z';
 const html=H.comparisonChart([{key:'player:1',name:'One <unsafe>',color:'#236347',points:[point(t1,0),point(t2,.5)]},{key:'player:2',name:'Two',color:'#2563a6',points:[point(t1,.8),point(t2,null)]}]);
 assert(html.includes('One &lt;unsafe&gt;'));assert(!html.includes('<unsafe>'));assert.equal((html.match(/<circle /g)||[]).length,3);assert.equal((html.match(/<line data-history-series=/g)||[]).length,1);assert(html.includes('stroke="#236347"'));assert(html.includes('fill="#2563a6"'));assert.doesNotMatch(html,/stroke-dasharray/);
 assert.equal((html.match(/cx="65"/g)||[]).length,2,'same timestamps must have the same x coordinate');
});

test('mobile plots fit the requested width and separate names without moving coincident scores',()=>{
 const groups=Array.from({length:10},(_,i)=>({key:'player:'+i,name:'A full <unsafe> name '+i,color:H.palette[i],points:[{...snapshot(),entry:{...snapshot().entities[0],score:.7}}]}));
 for(const width of [260,320,390,430]){
  const html=H.comparisonChart(groups,{width});assert(html.includes('viewBox="0 0 '+width+' 476"'));assert(html.includes('data-layout="compact"'));assert(!html.includes('<unsafe>'));
  const ys=[...html.matchAll(/class="history-end-name" x="([^"]+)" y="([^"]+)"/g)].map(m=>({x:Number(m[1]),y:Number(m[2])}));assert.equal(ys.length,10);assert(ys.every(v=>v.x>0&&v.x<width&&v.y>0&&v.y<476));assert(ys.every((v,i)=>!i||v.y-ys[i-1].y>=39));
  const points=[...html.matchAll(/class="history-dot[^"]*"[^>]* cy="([^"]+)"/g)].map(m=>Number(m[1]));assert.equal(new Set(points).size,1,'labels separate while identical values stay at identical coordinates');
  assert.equal((html.match(/<circle /g)||[]).length,10);assert.equal(new Set(H.palette).size,10);assert(!/NaN|Infinity/.test(html));
 }
});
test('touch focus identifies dates and keeps missing samples as gaps, with earlier endpoint data labelled explicitly',()=>{
 const a={...snapshot(),entry:snapshot().entities[0]},b={...snapshot({createdAt:'2026-12-10T12:00:00.000Z'}),entry:null},groups=[{key:'a',name:'One',points:[a,b]},{key:'b',name:'Two',points:[{...a,entry:{...a.entry,score:0}}]}];
 const html=H.comparisonChart(groups,{width:320,highlight:'a'});assert(html.includes('history-series-active'));assert(html.includes('history-series-muted'));assert(html.includes('data-history-at="'+a.createdAt+'"'));assert(html.includes('· anterior'));assert.match(html,/<g class="history-line"><\/g>/);assert.equal((html.match(/<circle /g)||[]).length,2);
});

test('refresh report ranks ten gains and losses per type and compares only valid scores on the same basis',()=>{
 const context=snapshot(),previous={...context,entities:[]},current={...context,entities:[]};
 for(const kind of ['player','team']){
  for(let i=1;i<=12;i++)for(const direction of [1,-1]){
   const entry={key:kind+':'+direction+'-'+i,kind,name:kind+' <'+i+'>',profile:kind,score:.5};
   previous.entities.push(entry);
   current.entities.push({...entry,score:.5+direction*i/100});
  }
 }
 const invalid={key:'player:missing',kind:'player',name:'Missing score',profile:'DEL'};
 previous.entities.push({...invalid,score:null},{...invalid,key:'player:changed',score:0});
 current.entities.push({...invalid,score:.9},{...invalid,key:'player:changed',profile:'MED',score:.9});
 const changes=H.scoreMovements(current,previous);
 for(const kind of ['player','team']){
  assert.equal(changes[kind].up.length,10);
  assert.equal(changes[kind].down.length,10);
  assert.match(changes[kind].up[0].key,/1-12$/);
  assert.match(changes[kind].down[0].key,/-1-12$/);
 }
 assert.equal(H.scoreMovements({...current,leagues:[]},previous).player.up.length,0);
 const html=H.scoreMovementsHTML(current,previous);
 assert.match(html,/&lt;12&gt;/);
 assert.match(html,/\+120/);
 assert.match(html,/−120/);
 assert.doesNotMatch(html,/Missing score/);
});
test('point labels preserve normalized values and distinguish missing scores',()=>{
 const history=require('../dist/history.js');
 assert.deepEqual([null,0,.12349,.12351,1].map(history.fmt),['—','0','123','124','1000']);
 assert.match(history.deltaHTML({value:.023}),/history-up[^>]*>\+23</);
 assert.match(history.deltaHTML({value:-.023}),/history-down[^>]*>−23</);
});
