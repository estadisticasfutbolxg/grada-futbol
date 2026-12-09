'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),ui=require('../dist/history-ui.js'),H=require('../dist/history.js'),api=require('../worker/history.cjs'),{snapshot,bucket,moment}=require('./helpers/history.cjs');
function client({baselineScore=.2,liveScore=null,customScore=null,canSave=true}={}){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,disabled:false});return nodes.get(id);};
 const env={BUCKET:bucket(),GRADA_OWNER_EMAIL:'owner@example.test'},headers={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'},history={...H,modelHash:'a'.repeat(64)};let fail=false,built=0,changed=0;
 const fetcher=async(path,options={})=>{if(fail&&options.method==='POST')return new Response(JSON.stringify({error:'Storage failure'}),{status:503});return api.handle(new Request('https://grada.test'+path,{...options,headers:{...headers,...(options.headers||{}),...(options.method==='POST'?{Origin:'https://grada.test'}:{})}}),env,{now:()=>Date.parse(moment)+300000,baseline:async()=>snapshot({score:baselineScore,createdAt:'2026-12-08T12:00:00.000Z'})});};
 const controller=ui.create({document:{getElementById:get},fetcher,history,isVisible:()=>true,canSaveCurrent:()=>canSave,currentRecord:key=>liveScore===null?null:{...snapshot(),entry:{...snapshot().entities[0],key,score:liveScore}},buildSnapshot:async()=>{built++;return snapshot({score:customScore??(.4+(.1*built)),id:String(built).repeat(8)+'-1111-4111-8111-111111111111',createdAt:new Date(Date.parse(moment)+built*60000).toISOString()});},onChange:()=>changed++});
 return {get,controller,env,fail:value=>{fail=value;},built:()=>built,changed:()=>changed,history};
}
test('loads durable history, shows a signed change only for the matching live score, and graphs updates',async()=>{
 const c=client();assert(await c.controller.load());assert.equal(c.changed(),1);assert(c.get('history-entity').innerHTML.includes('Isolated test player'));
 assert(await c.controller.save(true));assert(c.controller.delta('player:100',.5,snapshot().leagues).includes('+0,300'));
 assert.equal(c.controller.delta('player:100',.9,snapshot().leagues),'','do not show stale changes next to another score');assert.equal(c.controller.delta('player:100',.5,['laliga']),'');
 assert.equal(c.controller.delta('player:100',.5,snapshot().leagues,null,'POR'),'');
 await c.controller.open();assert(c.get('history-chart').innerHTML.includes('<circle'));assert(c.get('history-table').innerHTML.includes('Ver datos'));assert(c.get('history-series-note').textContent.includes('Escala fija'));
});
test('a storage failure preserves immutable pending captures and retries them before the next update',async()=>{
 const c=client();await c.controller.load();c.fail(true);assert.equal(await c.controller.save(true),false);const first=JSON.stringify(c.controller.pending[0]);assert.equal(c.get('history-retry').hidden,false);
 assert.equal(await c.controller.save(true),false);assert.equal(c.controller.pending.length,2);assert.equal(JSON.stringify(c.controller.pending[0]),first);assert.equal(c.built(),2);
 c.fail(false);assert(await c.controller.save());assert.equal(c.controller.pending.length,0);assert.equal(c.built(),2,'retry must not create another point');assert.equal(c.env.BUCKET.objects.size,3);assert(c.get('history-save-status').textContent.includes('guardado'));
});


test('current session and last snapshot are distinct, and saving preserves the earlier value',async()=>{
 const c=client({baselineScore:.718,liveScore:.702,customScore:.702});await c.controller.load();await c.controller.open();
 const before=c.get('history-current').innerHTML;assert(before.includes('0,702'));assert(before.includes('0,718'));assert(before.includes('−0,016'));assert(before.includes('son distintos'));
 assert.equal(c.get('history-save-current').hidden,false);await c.get('history-save-current').onclick();
 const after=c.get('history-current').innerHTML;assert(after.includes('coincide'));assert(!after.includes('0,718'));
 const series=await(await api.handle(new Request('https://grada.test/api/history/series?key=player:100',{headers:{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'}}),c.env,{now:()=>Date.parse(moment)+300000})).json();assert.deepEqual(series.points.map(p=>p.entry.score),[.702,.718]);assert.equal(c.env.BUCKET.objects.size,2);
});


test('manual capture waits for a source update to finish',async()=>{
 const c=client({liveScore:.702,canSave:false});await c.controller.load();await c.controller.open();assert.equal(c.get('history-save-current').disabled,true);
 await c.get('history-save-current').onclick();assert.equal(c.built(),0);assert.equal(c.env.BUCKET.objects.size,1);assert(c.get('history-message').textContent.includes('Espera'));
});
