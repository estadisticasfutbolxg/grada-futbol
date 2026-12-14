'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),ui=require('../dist/history-ui.js'),H=require('../dist/history.js'),api=require('../worker/history.cjs'),{snapshot,bucket,moment}=require('./helpers/history.cjs');
function client({baselineScore=.2,liveScore=null,customScore=null,canSave=true,extraEntities=0,extraTeams=false,entityUnits={},entityScores={},buildWait=null}={}){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,disabled:false});return nodes.get(id);};
 const env={BUCKET:bucket(),GRADA_OWNER_EMAIL:'owner@example.test'},headers={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'},history={...H,modelHash:'a'.repeat(64)};let fail=false,built=0,changed=0;
 const capture=options=>{const s=snapshot(options);if(extraTeams)for(const scope of ['laliga','premier-league'])s.entities.push({...s.entities[0],key:'team:10@'+scope,kind:'team',scope,name:'Isolated club',profile:'team.minutes_weighted_mean',units:{DEF:.6,DEL:.7}});for(let i=1;i<=extraEntities;i++)s.entities.push({...s.entities[0],key:'player:'+(100+i),name:'Isolated comparison '+i});for(const e of s.entities)if(entityUnits[e.key])e.units=entityUnits[e.key];if(extraEntities)s.entities.push({...s.entities[0],key:'nation:ESP',kind:'nation',name:'Isolated Spain',score:null});for(const e of s.entities)if(Object.hasOwn(entityScores,e.key))e.score=entityScores[e.key];return s;};
 const fetcher=async(path,options={})=>{if(fail&&options.method==='POST')return new Response(JSON.stringify({error:'Storage failure'}),{status:503});return api.handle(new Request('https://grada.test'+path,{...options,headers:{...headers,...(options.headers||{}),...(options.method==='POST'?{Origin:'https://grada.test'}:{})}}),env,{now:()=>Date.parse(moment)+300000,baseline:async()=>capture({score:baselineScore,createdAt:'2026-12-08T12:00:00.000Z'})});};
 const controller=ui.create({document:{getElementById:get},fetcher,history,isVisible:()=>true,canSaveCurrent:()=>canSave,canInitialize:()=>canSave,currentRecord:key=>liveScore===null?null:{...snapshot(),entry:{...snapshot().entities[0],key,score:liveScore}},buildSnapshot:async()=>{built++;if(built===1&&buildWait)await buildWait;return capture({score:customScore??(.4+(.1*built)),id:String(built).repeat(8)+'-1111-4111-8111-111111111111',createdAt:new Date(Date.parse(moment)+built*60000).toISOString()});},onChange:()=>changed++});
 return {get,controller,env,fail:value=>{fail=value;},built:()=>built,changed:()=>changed,history};
}
test('loads durable history, shows a signed change only for the matching live score, and graphs updates',async()=>{
 const c=client();assert(await c.controller.load());assert.equal(c.changed(),1);assert(c.get('history-entity').innerHTML.includes('Isolated test player'));
 assert(await c.controller.save(true));assert(c.controller.delta('player:100',.5,snapshot().leagues).includes('Primera captura'));assert(await c.controller.save(true));assert(c.controller.delta('player:100',.6,snapshot().leagues).includes('+0,100'));
 assert.equal(c.controller.delta('player:100',.9,snapshot().leagues),'','do not show stale changes next to another score');assert.equal(c.controller.delta('player:100',.5,['laliga']),'');
 assert.equal(c.controller.delta('player:100',.5,snapshot().leagues,null,'POR'),'');
 await c.controller.open();assert(c.get('history-chart').innerHTML.includes('<circle'));assert(c.get('history-table').innerHTML.includes('Ver datos'));assert(c.get('history-series-note').textContent.includes('Eje vertical ajustado'));
});
test('a storage failure preserves immutable pending captures and retries them before the next update',async()=>{
 const c=client();await c.controller.load();c.fail(true);assert.equal(await c.controller.save(true),false);const first=JSON.stringify(c.controller.pending[0]);assert.equal(c.get('history-retry').hidden,false);
 assert.equal(await c.controller.save(true),false);assert.equal(c.controller.pending.length,2);assert.equal(JSON.stringify(c.controller.pending[0]),first);assert.equal(c.built(),2);
 c.fail(false);assert(await c.controller.save());assert.equal(c.controller.pending.length,0);assert.equal(c.built(),2,'retry must not create another point');assert.equal(c.env.BUCKET.objects.size,3);assert(c.get('history-save-status').textContent.includes('guardado'));
});


test('current session and last snapshot are distinct, and saving preserves the earlier value',async()=>{
 const c=client({baselineScore:.718,liveScore:.702,customScore:.702});await api.handle(new Request('https://grada.test/api/history',{method:'POST',headers:{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test',Origin:'https://grada.test','Content-Type':'application/json'},body:JSON.stringify(snapshot({score:.718,createdAt:'2026-12-08T12:00:00.000Z'}))}),c.env,{now:()=>Date.parse(moment)});await c.controller.load();await c.controller.open();
 const before=c.get('history-current').innerHTML;assert(before.includes('0,702'));assert(before.includes('0,718'));assert(before.includes('−0,016'));assert(before.includes('Solo hay una captura propia'));assert(before.includes('no representa un cambio'));
 assert.equal(c.get('history-save-current').hidden,false);await c.get('history-save-current').onclick();
 const after=c.get('history-current').innerHTML;assert(after.includes('coincide'));assert(!after.includes('0,718'));
 const series=await(await api.handle(new Request('https://grada.test/api/history/series?key=player:100',{headers:{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'}}),c.env,{now:()=>Date.parse(moment)+300000})).json();assert.deepEqual(series.points.map(p=>p.entry.score),[.702,.718]);assert.equal(c.env.BUCKET.objects.size,3);
});


test('manual capture waits for a source update to finish',async()=>{
 const c=client({liveScore:.702,canSave:false});await c.controller.load();await c.controller.open();assert.equal(c.get('history-save-current').disabled,true);
 await c.get('history-save-current').onclick();assert.equal(c.built(),0);assert.equal(c.env.BUCKET.objects.size,1);assert(c.get('history-message').textContent.includes('Espera'));
});


test('pins six curves, keeps unique stable colors, removes and focuses without losing other entities',async()=>{
 const c=client({extraEntities:6});await c.controller.load();await c.controller.open();c.get('history-entity').value='player:100';await c.get('history-entity').onchange();await c.get('history-clear').onclick();
 for(let i=0;i<5;i++){c.get('history-pin').onclick();c.get('history-entity').value='player:'+(101+i);await c.get('history-entity').onchange();}
 let chart=c.get('history-chart').innerHTML;assert.equal((chart.match(/<circle /g)||[]).length,6);assert.equal(c.get('history-pin').disabled,true);
 const color=key=>new RegExp('data-history-series="'+key+'" fill="(#[a-f0-9]+)"').exec(c.get('history-chart').innerHTML)?.[1];const first=color('player:100');assert(first);assert.equal(new Set(Array.from({length:6},(_,i)=>color('player:'+(100+i)))).size,6);
 assert(c.get('history-comparison-table').innerHTML.includes('Isolated comparison 5'));
 await c.get('history-selection').onclick({target:{closest:()=>({dataset:{historyRemove:'player:102'}})}});assert.equal((c.get('history-chart').innerHTML.match(/<circle /g)||[]).length,5);assert.equal(color('player:100'),first);
 c.get('history-selection').onclick({target:{closest:()=>({dataset:{historyFocus:'player:100'}})}});assert.equal(c.get('history-entity').value,'player:100');assert.equal((c.get('history-chart').innerHTML.match(/<circle /g)||[]).length,5);assert(c.get('history-chart').innerHTML.includes('player:105'));
 await c.get('history-clear').onclick();assert.equal((c.get('history-chart').innerHTML.match(/<circle /g)||[]).length,1);
 c.get('history-kind').value='nation';await c.get('history-kind').onchange();assert(c.get('history-selection').innerHTML.includes('Isolated Spain'));assert(!c.get('history-selection').innerHTML.includes('player:100'));
});


test('comparison offers only shared measures and a failed search keeps the current curves',async()=>{
 const c=client({extraEntities:1,entityUnits:{'player:100':{DEF:.4,POR:.5},'player:101':{DEF:.6}}});await c.controller.load();await c.controller.open();
 c.get('history-entity').value='player:100';await c.get('history-entity').onchange();c.get('history-pin').onclick();c.get('history-metric').value='POR';
 c.get('history-entity').value='player:101';await c.get('history-entity').onchange();assert(c.get('history-metric').innerHTML.includes('value="DEF"'));assert(!c.get('history-metric').innerHTML.includes('value="POR"'));assert.equal(c.get('history-metric').value,'score');
 c.get('history-search').value='no such name';c.get('history-search').oninput();assert.equal(c.get('history-entity').value,'player:101');assert(c.get('history-search-note').textContent.includes('Sin coincidencias'));
 assert.equal((c.get('history-chart').innerHTML.match(/<circle /g)||[]).length,2);
});


test('automatic first capture uses session data, excludes the published reference and runs once',async()=>{
 const c=client({baselineScore:.718,liveScore:.702,customScore:.702});const results=await Promise.all([c.controller.initialize(),c.controller.initialize()]);assert(results.every(Boolean));
 assert.equal(c.built(),1);assert.equal(c.env.BUCKET.objects.size,2);await c.controller.open();assert(c.get('history-current').innerHTML.includes('coincide'));assert(!c.get('history-table').innerHTML.includes('0,718'));assert(c.get('history-table').innerHTML.includes('0,702'));assert(c.get('history-series-note').textContent.includes('una captura propia'));assert(c.controller.delta('player:100',.702,snapshot().leagues).includes('Primera captura'));
 await c.controller.initialize();assert.equal(c.built(),1);assert.equal(c.env.BUCKET.objects.size,2);
});


test('a normal refresh waits for initialization and still records its own update',async()=>{
 let release;const gate=new Promise(resolve=>{release=resolve;}),c=client({buildWait:gate});const initial=c.controller.initialize();
 for(let i=0;!c.built()&&i<200;i++)await new Promise(resolve=>setTimeout(resolve,2));assert.equal(c.built(),1);
 const refreshed=c.controller.save(true);release();assert(await initial);assert(await refreshed);assert.equal(c.built(),2);assert.equal(c.env.BUCKET.objects.size,3);
});

test('leagues can be selected and compared and are not copied back into persisted snapshots',async()=>{
 const c=client({extraTeams:true});await c.controller.save(true);c.get('history-kind').value='league';await c.get('history-kind').onchange();assert(c.get('history-entity').innerHTML.includes('league:laliga'));assert(c.get('history-series-note').textContent.includes('cada club pesa igual'));
 c.get('history-entity').value='league:laliga';await c.get('history-entity').onchange();c.get('history-pin').onclick();c.get('history-entity').value='league:premier-league';await c.get('history-entity').onchange();assert(c.get('history-chart').innerHTML.includes('league:laliga'));assert(c.get('history-chart').innerHTML.includes('league:premier-league'));
 c.get('history-metric').value='DEF';await c.get('history-metric').onchange();assert(c.get('history-chart').innerHTML.includes('0,600'));assert(await c.controller.save(true));assert.equal(c.controller.pending.length,0);assert(c.get('history-series-note').textContent.includes('Eje vertical ajustado'));
});

test('starts with the five best latest scores, allows adding a sixth and removing, preserves manual choices and restores defaults',async()=>{
 const c=client({extraEntities:7,entityScores:{'player:100':.5,'player:101':.1,'player:102':.9,'player:103':0,'player:104':.8,'player:105':.6,'player:106':null,'player:107':.7}});
 await c.controller.save(true);await c.controller.open();const count=()=>((c.get('history-chart').innerHTML.match(/<circle /g))||[]).length;
 assert.equal(count(),5);assert.equal(c.get('history-entity').value,'player:102');for(const id of [102,104,107,105,100])assert(c.get('history-selection').innerHTML.includes('player:'+id));assert(!c.get('history-selection').innerHTML.includes('player:106'));
 await c.get('history-selection').onclick({target:{closest:()=>({dataset:{historyRemove:'player:105'}})}});assert.equal(count(),4);await c.controller.open();assert.equal(count(),4);await c.get('history-reload').onclick();assert.equal(count(),4,'manual removals survive a reload');
 await c.get('history-defaults').onclick();assert.equal(count(),5);c.get('history-pin').onclick();c.get('history-entity').value='player:103';await c.get('history-entity').onchange();assert.equal(count(),6,'a true zero can be added manually');
 await c.get('history-clear').onclick();assert.equal(count(),1);await c.controller.open();assert.equal(count(),1);await c.get('history-defaults').onclick();assert.equal(count(),5);
});
test('default ranking uses the chosen measure, finite values and deterministic ties, with one canonical scope per club',()=>{
 const row=(id,score,units={},scope='all')=>({key:'team:'+id+'@'+scope,kind:'team',name:'Club '+id,scope,score,units});
 const rows=[row(1,.4,{DEF:.3}),row(1,.99,{DEF:1},'laliga'),row(2,.8,{DEF:0}),row(3,0,{DEF:.9}),row(4,null,{DEF:.8}),row(5,.6,{DEF:null}),row(6,.6,{DEF:.2}),row(7,.5,{DEF:.1})];
 assert.deepEqual(ui.topEntries(rows,'team').map(e=>e.key),['team:2@all','team:5@all','team:6@all','team:7@all','team:1@all']);
 assert.deepEqual(ui.topEntries(rows,'team','DEF').map(e=>e.key),['team:3@all','team:4@all','team:1@all','team:6@all','team:7@all']);assert.equal(ui.topEntries(rows,'league').length,0);
});

test('mobile controller highlights a tapped curve or dated point and resets without losing comparison or values',async()=>{
 const c=client({extraEntities:6});c.get('history-chart').clientWidth=320;await c.controller.save(true);await c.controller.open();assert(c.get('history-chart').innerHTML.includes('viewBox="0 0 320 420"'));const count=()=>((c.get('history-chart').innerHTML.match(/<circle /g))||[]).length;assert.equal(count(),5);
 const key=c.get('history-entity').value,match=/data-history-at="([^"]+)"/.exec(c.get('history-chart').innerHTML);assert(match);const at=match[1];
 c.get('history-chart').onclick({target:{closest:()=>({dataset:{historySeries:key,historyAt:at}})}});assert.equal(count(),5);assert(c.get('history-chart').innerHTML.includes('history-series-active'));assert(c.get('history-point-info').innerHTML.includes(H.date(at)));assert.equal(c.get('history-point-info').hidden,false);assert.equal(c.get('history-unfocus').hidden,false);assert(c.get('history-selection').innerHTML.includes('aria-pressed="true"'));
 c.get('history-unfocus').onclick();assert(!c.get('history-chart').innerHTML.includes('history-series-muted'));assert.equal(c.get('history-point-info').hidden,true);assert.equal(count(),5);
 c.get('history-selection').onclick({target:{closest:()=>({dataset:{historyFocus:key}})}});assert(c.get('history-chart').innerHTML.includes('history-series-active'));c.get('history-selection').onclick({target:{closest:()=>({dataset:{historyFocus:key}})}});assert(!c.get('history-chart').innerHTML.includes('history-series-muted'));
 assert(c.get('history-comparison-table').innerHTML.includes('data-label="Entidad"'));assert(c.get('history-table').innerHTML.includes('data-label="Datos y composición"'));assert(c.get('history-table').innerHTML.includes('data-label="Minutos"'));
 let prevented=false;c.get('history-chart').onkeydown({key:'Enter',preventDefault:()=>{prevented=true;},target:{closest:()=>({dataset:{historySeries:key,historyAt:at}})}});assert(prevented);assert.equal(c.get('history-point-info').hidden,false);
});

test('live top five and phone labels follow current scores even across the 0.9 boundary, preserving saved points',async()=>{
 const rows=Array.from({length:6},(_,i)=>({...snapshot().entities[0],key:'player:'+(100+i),name:'Player '+i,score:[.904,.89,.88,.87,.86,.85][i]}));
 const saved={...snapshot(),entities:rows},live=rows.map(e=>({...e}));
 live[0].score=.842;live[5].score=.927;
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{clientWidth:320,value:''});return nodes.get(id);};
 const history={...H,modelHash:saved.modelHash};
 let syncs=0;
 const controller=ui.create({document:{getElementById:get},history,isVisible:()=>true,
  currentPlayers:()=>live,currentRecord:key=>({...saved,entry:live.find(e=>e.key===key)}),
  synchronize:async()=>{syncs++;return true;},
  fetcher:async path=>Response.json(path==='/api/history/latest'?{current:saved}:{points:[{...saved,entries:Object.fromEntries(rows.map(e=>[e.key,e])),sources:[]}],cursor:null})
 });
 await controller.open();
 assert.equal(get('history-entity').value,'player:105');
 assert(!get('history-selection').innerHTML.includes('player:100'));
 get('history-entity').value='player:100';await get('history-entity').onchange();
 await get('history-clear').onclick();
 assert.match(get('history-selection').innerHTML,/Actual 0,842.*Guardado 0,904/);
 assert.match(get('history-chart').innerHTML,/0,842 · actual/);
 assert.match(get('history-chart').innerHTML,/0,904/);
 assert.equal((get('history-chart').innerHTML.match(/<circle /g)||[]).length,1);
 assert.match(get('history-table').innerHTML,/0,904/);
 assert.doesNotMatch(get('history-table').innerHTML,/0,842/);
 assert.equal(controller.delta('player:100',.842,saved.leagues),'');
 get('history-chart').onclick({target:{closest:()=>({dataset:{historySeries:'player:100',historyAt:'current'}})}});
 assert.match(get('history-point-info').innerHTML,/Actual 0,842/);
 live[0].score=0;
 await get('history-reload').onclick();assert.equal(syncs,1);
 assert.match(get('history-selection').innerHTML,/Actual 0,000/);
 assert.equal(saved.entities[0].score,.904);
 live[0].score=null;
 await controller.open();
 assert.match(get('history-selection').innerHTML,/Actual —/);
 assert.doesNotMatch(get('history-chart').innerHTML,/data-history-at="current"/);
 assert.match(get('history-chart').innerHTML,/0,904 · anterior/);
});
