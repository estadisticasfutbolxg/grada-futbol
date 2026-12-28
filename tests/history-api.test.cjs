'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),api=require('../worker/history.cjs'),app=require('../worker/app.cjs'),{snapshot,bucket,moment}=require('./helpers/history.cjs');
const user={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'};
const env=()=>({BUCKET:bucket(),GRADA_OWNER_EMAIL:'owner@example.test'}),now=()=>Date.parse(moment);
function request(path='',data=null,headers=user){return new Request('https://grada.test/api/history'+path,{method:data?'POST':'GET',headers:{...headers,...(data?{Origin:'https://grada.test','Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});}
test('history survives separate requests, is private, idempotent and immutable, with a retained baseline',async()=>{
 const e=env(),base=snapshot({score:0,createdAt:'2026-12-08T12:00:00.000Z'});const options={now,baseline:async()=>base};
 let r=await api.handle(request('/latest'),e,options);assert.equal(r.status,200);const initial=await r.json();assert.equal(initial.current.entities[0].score,0);assert.equal(initial.referenceOnly,true);assert.equal(initial.totalAtLeast,0);
 r=await api.handle(request('',snapshot()),e,options);assert.equal(r.status,200);const saved=await r.json();assert(saved.saved);
 r=await api.handle(request('',snapshot()),e,options);assert.equal((await r.json()).saved,false);assert.equal(e.BUCKET.objects.size,2);
 r=await api.handle(request('',snapshot({score:.7})),e,options);assert.equal(r.status,409);
 r=await api.handle(request('/latest'),e,options);const value=await r.json();assert.equal(value.current.entities[0].score,.4);assert.equal(value.current.storedAt,moment);assert.equal(value.changes['player:100'].value,null);assert.equal(value.changes['player:100'].reason,'Primera captura');assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 await api.handle(request('/latest'),e,{...options,baseline:async()=>snapshot({score:.9})});assert.equal(e.BUCKET.objects.size,2,'deployment cannot replace baseline');
 const series=await(await api.handle(request('/series?key=player%3A100'),e,options)).json();assert.deepEqual(series.points.map(p=>p.entry.score),[.4]);
});
test('anonymous, foreign accounts and cross-site writes fail before reading or writing snapshots',async()=>{
 const e=env();for(const headers of [{},{...user,'oai-authenticated-user-id':'x','oai-authenticated-user-email':'other@example.test'}]){
  const r=await api.handle(request('/latest',null,headers),e,{now,baseline:async()=>{throw Error('Must not execute');}});assert([401,403].includes(r.status));
 }
 for(const headers of [{...user,Origin:'https://evil.test'},{...user,'Sec-Fetch-Site':'cross-site'}])assert.equal((await api.handle(request('/latest',null,headers),e,{now})).status,403);
 const noOrigin=new Request('https://grada.test/api/history',{method:'POST',headers:{...user,'Content-Type':'application/json'},body:JSON.stringify(snapshot())});assert.equal((await api.handle(noOrigin,e,{now})).status,403);assert.equal(e.BUCKET.objects.size,0);
 const asset=await app.handle(new Request('https://grada.test/__history-baseline.json'),{'/__history-baseline.json':{}},{env:e});assert.equal(asset.status,404);
});
test('rejects invalid snapshots, unexpected routes and oversized streams; errors never delete existing history',async()=>{
 const e=env();let r=await api.handle(request('',{...snapshot(),modelHash:'wrong'}),e,{now});assert.equal(r.status,400);
 r=await api.handle(request('',{...snapshot(),storedAt:moment}),e,{now});assert.equal(r.status,400);
 r=await api.handle(request('/series?key=..%2Fowner%2Fconfig.json'),e,{now});assert.equal(r.status,400);
 r=await api.handle(request('?extra=1'),e,{now});assert.equal(r.status,400);
 r=await api.handle(request('/latest?key=owner'),e,{now});assert.equal(r.status,400);
 const large=new Request('https://grada.test/api/history',{method:'POST',headers:{...user,Origin:'https://grada.test','Content-Type':'application/json','Content-Length':String(api.maxBytes+1)},body:'{}'});assert.equal((await api.handle(large,e,{now})).status,413);
 e.BUCKET.put=async()=>{throw Error('Storage unavailable');};assert.equal((await api.handle(request('',snapshot()),e,{now})).status,503);
 assert.equal(e.BUCKET.objects.size,0);
});
test('history pagination preserves all updates and does not jump over null scores',async()=>{
 const e=env();for(let i=0;i<43;i++){const createdAt=new Date(now()-i*60000).toISOString(),s=snapshot({createdAt,score:i===1?null:.4});assert.equal((await api.handle(request('',s),e,{now})).status,200);}
 const first=await(await api.handle(request('/series?key=player:100'),e,{now})).json();assert.equal(first.points.length,40);assert(first.cursor);assert.equal(first.points[1].entry.score,null);
 const next=await(await api.handle(request('/series?key=player:100&cursor='+first.cursor),e,{now})).json();assert.equal(next.points.length,3);assert.equal(next.cursor,null);
 const latest=await(await api.handle(request('/latest'),e,{now})).json();assert.equal(latest.changes['player:100'].reason,'Score recuperado');
});

test('a pinned owner ID also protects history against a different ID with the same email',async()=>{
 const e=env();await e.BUCKET.put('owner/config.json',JSON.stringify({owner_user_id:'owner'}));
 const r=await api.handle(request('/latest',null,{...user,'oai-authenticated-user-id':'different-owner-id'}),e,{now,baseline:async()=>snapshot()});
 assert.equal(r.status,403);assert.equal(e.BUCKET.objects.size,1);
});

test('multi-entity series reads every snapshot once, keeps missing values and shares pagination',async()=>{
 const e=env();let s=snapshot();s.entities.push({...s.entities[0],key:'player:200',name:'Second isolated player',score:0});assert.equal((await api.handle(request('',s),e,{now})).status,200);
 s=snapshot({createdAt:new Date(now()+60000).toISOString(),score:.6});s.entities.push({...s.entities[0],key:'player:200',name:'Second isolated player',score:null});await api.handle(request('',s),e,{now});
 let reads=0;const get=e.BUCKET.get;e.BUCKET.get=async key=>{if(key.startsWith(api.prefix))reads++;return get(key);};
 const r=await api.handle(request('/series?keys=player:100,player:200'),e,{now}),result=await r.json();assert.equal(r.status,200);assert.equal(reads,2);assert.equal(result.points.length,2);assert.equal(result.points[0].entries['player:100'].score,.6);assert.equal(result.points[0].entries['player:200'].score,null);assert.equal(result.points[1].entries['player:200'].score,0);
 const ten=Array.from({length:10},(_,i)=>'player:'+(100+i));
 const tenSeries=await api.handle(request('/series?keys='+ten.join(',')),e,{now});
 assert.equal(tenSeries.status,200);
 assert.equal(Object.keys((await tenSeries.json()).points[0].entries).length,10);
 assert.equal(reads,4);
 for(const query of ['key=player:100,player:200','keys=player:100,player:100','keys=player:100&key=player:200','keys=','keys=player:100,../owner/config','keys='+Array.from({length:11},(_,i)=>'player:'+i).join(',')])assert.equal((await api.handle(request('/series?'+query),e,{now})).status,400);
});


test('initial reference is excluded and the first owner snapshot uses loaded data exactly once',async()=>{
 const e=env(),options={now,baseline:async()=>snapshot({score:.718})};
 let series=await(await api.handle(request('/series?key=player:100'),e,options)).json();assert.deepEqual(series.points,[]);
 const init=data=>request('',data,{...user,'X-Grada-History-Initialize':'1'});
 const results=await Promise.all([api.handle(init(snapshot({score:.702})),e,options),api.handle(init(snapshot({score:.650})),e,options)]);assert(results.every(r=>r.status===200));assert.equal(e.BUCKET.objects.size,2);
 const latest=await(await api.handle(request('/latest'),e,options)).json();assert.equal(latest.referenceOnly,false);assert.equal(latest.totalAtLeast,1);assert.equal(latest.changes['player:100'].value,null);assert.equal(latest.changes['player:100'].reason,'Primera captura');
 const first=latest.current.entities[0].score;assert([.702,.650].includes(first));await api.handle(init(snapshot({score:.8})),e,options);assert.equal(e.BUCKET.objects.size,2);
 series=await(await api.handle(request('/series?key=player:100'),e,options)).json();assert.deepEqual(series.points.map(p=>p.entry.score),[first]);
 await api.handle(request('',snapshot({score:.710,createdAt:new Date(now()+60000).toISOString()})),e,options);await api.handle(init(snapshot({score:.9})),e,options);assert.equal(e.BUCKET.objects.size,3);
 const after=await(await api.handle(request('/latest'),e,options)).json();assert.equal(after.current.entities[0].score,.710);assert(Math.abs(after.changes['player:100'].value-(.710-first))<1e-12);
});

test('automatic initialization requires full coverage and preserves an existing owner record',async()=>{
 const e=env(),partial=snapshot();partial.leagues=partial.leagues.slice(1);partial.sources=partial.sources.filter(s=>partial.leagues.includes(s.league));
 assert.equal((await api.handle(request('',partial,{...user,'X-Grada-History-Initialize':'1'}),e,{now})).status,400);assert.equal(e.BUCKET.objects.size,0);
 await api.handle(request('',snapshot({score:.718})),e,{now});await api.handle(request('',snapshot({score:.702}),{...user,'X-Grada-History-Initialize':'1'}),e,{now});
 const latest=await(await api.handle(request('/latest'),e,{now})).json();assert.equal(latest.current.entities[0].score,.718);assert.equal(latest.totalAtLeast,1);assert.equal(e.BUCKET.objects.size,1);
});
