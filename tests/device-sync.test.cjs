'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Sync=require('../dist/sync.js'),API=require('../worker/captures.cjs'),{access}=require('./helpers/owner.cjs'),F=require('../dist/fotmob.js'),C=require('../dist/combined.js'),L=require('../dist/leagues.js');
const league=L.get('laliga');
function sources(date='2026-11-24T13:00:00Z'){
 const {f,e}=require('./helpers/league-snapshots.cjs').snapshots('laliga');
 for(const p of f.players){for(const k of [...F.fields,'goals','assists','shots','xg','xa','tackles','interceptions','recoveries'])p[k]=1;
  for(const k of ['completed','passes']){p[k]=20;p.metricContexts[k]={source:'FotMob',captured_at:f.metadata.imported_at,minutes:p.minutes,matches:p.matches,profileVerified:true,reportedValue:true};}}
 for(const t of f.teams)for(const k of ['points','clean','shotsOnTargetPerMatch','bigChances'])t[k]=1;
 f.metadata.imported_at=e.metadata.imported_at=date;assert(C.coverage(C.combine(f,e)).complete);return {fotmob:f,espn:e};
}
async function setup(){
 const {env,headers}=await access();const b=env.BUCKET,put=b.put.bind(b);
 // The production R2 onlyIf check is atomic. Reproduce both conditions in tests.
 b.put=async(key,value,options={})=>{await Promise.resolve();const existing=b.objects.get(key);if(options.onlyIf?.etagMatches&&existing?.etag!==options.onlyIf.etagMatches)return null;return put(key,value,options);};
 const get=b.get.bind(b);b.get=async key=>{const o=await get(key);if(!o)return null;const stored=b.objects.get(key);return {...o,body:new Blob([stored.value]).stream(),arrayBuffer:async()=>stored.value.slice(0)};};
 let posts=0;const fetcher=async(path,options={})=>{if(options.method==='POST')posts++;return API.handle(new Request('https://grada.test'+path,{...options,headers:{...headers,...options.headers,...(options.method==='POST'?{Origin:'https://grada.test'}:{})}}),env);};
 return {env,headers,fetcher,client:()=>Sync.create({fetcher}),posts:()=>posts};
}
test('two devices converge, an older browser cannot roll back newer sources, and equal loads do not upload again',async()=>{
 const c=await setup(),desktop=c.client(),mobile=c.client(),old=sources(),fresh=sources('2026-12-09T12:00:00Z');fresh.fotmob.players[0].goals=8;
 assert.equal(await desktop.read(league),null);const first=await desktop.synchronize(league,fresh,null);assert.equal(c.posts(),1);
 const second=await mobile.synchronize(league,old,await mobile.read(league));assert.deepEqual(second,first);assert.equal(c.posts(),1,'no redundant upload');
 const third=await mobile.save(league,old);assert.equal(third.fotmob.players[0].goals,8);assert.equal(third.fotmob.metadata.imported_at,fresh.fotmob.metadata.imported_at);
 assert.deepEqual(await desktop.read(league),third);assert.equal(c.env.BUCKET.objects.size,2,'one config and one compressed league record');
});
test('an older aggregate carries verified newer field evidence without changing its sample or losing zero',async()=>{
 const c=await setup(),a=c.client(),base=sources('2026-12-08T12:00:00Z'),local=sources();
 base.fotmob.players[0].interceptions=9;
 const p=local.fotmob.players[0];p.interceptions=0;p.metricContexts.interceptions={source:'FotMob',captured_at:'2026-12-09T12:00:00Z',minutes:200,matches:3,profileVerified:true,reportedValue:true};
 await a.save(league,base);const result=await a.synchronize(league,local,await a.read(league));
 assert.equal(result.fotmob.metadata.imported_at,base.fotmob.metadata.imported_at);assert.equal(result.fotmob.players[0].interceptions,0);assert.deepEqual(result.fotmob.players[0].metricContexts.interceptions,p.metricContexts.interceptions);
 assert.deepEqual(await c.client().read(league),result);
});
test('concurrent writers preserve the newest capture from each provider',async()=>{
 const c=await setup(),a=sources(),b=sources();a.fotmob.metadata.imported_at='2026-12-09T12:00:00Z';a.fotmob.players[0].goals=4;b.espn.metadata.imported_at='2026-12-09T13:00:00Z';
 await Promise.all([c.client().save(league,a),c.client().save(league,b)]);
 const r=await c.client().read(league);assert.equal(r.fotmob.players[0].goals,4);assert.equal(r.espn.metadata.imported_at,b.espn.metadata.imported_at);
});
test('private captures enforce identity, pinned owner, same-origin, bounded bodies and active leagues',async()=>{
 const c=await setup(),payload=JSON.stringify({sources:sources()}),base='https://grada.test/api/captures?league=laliga';
 const req=(options={})=>new Request(base,{method:'POST',headers:{...c.headers,Origin:'https://grada.test','Content-Type':'application/json',...options.headers},body:options.body??payload});
 for(const [request,status] of [[new Request(base),401],[req({headers:{'oai-authenticated-user-id':'other'}}),403],[req({headers:{Origin:'https://evil.test'}}),403],[req({headers:{Origin:''}}),403],[req({headers:{'Sec-Fetch-Site':'cross-site'}}),403],[new Request(base,{method:'DELETE'}),405],[req({headers:{'Content-Length':String(API.maxBytes+1)}}),413],[req({body:'{"sources":{}}'}),400],[req({headers:{'Content-Type':'text/plain'}}),415],[new Request('https://grada.test/api/captures?league=a-league',{headers:c.headers}),400],[new Request(base+'&url=https://evil.test',{headers:c.headers}),400]])assert.equal((await API.handle(request,c.env)).status,status);
 const invalid=sources();invalid.fotmob.metadata.season='2025/26';assert.equal((await API.handle(req({body:JSON.stringify({sources:invalid})}),c.env)).status,400);
 assert.equal(c.env.BUCKET.objects.size,1,'no unauthorized or invalid capture saved');
 const response=await c.fetcher('/api/captures?league=laliga');assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});
test('storage errors do not claim synchronization or destroy the retained browser capture',async()=>{
 const state=sources(),before=JSON.stringify(state),client=Sync.create({fetcher:async()=>new Response('{}',{status:503})});await assert.rejects(client.read(league));await assert.rejects(client.synchronize(league,state,null));assert.equal(JSON.stringify(state),before);
 const c=await setup();await c.client().save(league,state);const initial=await c.client().read(league);c.env.BUCKET.put=async()=>{throw Error('Storage offline');};await assert.rejects(c.client().save(league,sources('2026-12-09T00:00:00Z')));assert.deepEqual(await c.client().read(league),initial);
});
test('app loads the shared capture when both published downloads fail and the new device has no local copy',async()=>{
 const c=await setup(),state=sources('2026-12-09T12:00:00Z');state.fotmob.players[0].goals=8;await c.client().save(league,state);
 const h=require('./helpers/app-harness.cjs').harness(),remote=c.client();h.context.AbortSignal=AbortSignal;h.context.fetch=async()=>new Response('',{status:404});
 h.run('sharedCaptures.read=remote.read;sharedCaptures.synchronize=remote.synchronize;captureStore.get=async()=>null;captureStore.set=async()=>true;',{remote});
 const result=await h.run("loadLeague(GradaLeagues.get('laliga'))");assert.equal(result.state.fotmob.players[0].goals,8);assert.equal(h.run('syncIssues.size'),0);assert(result.state.combined.players.length>0);
});
test('app keeps a usable local state but exposes a retry when shared storage fails',async()=>{
 const h=require('./helpers/app-harness.cjs').harness(),state=sources();h.context.AbortSignal=AbortSignal;h.context.fetch=async url=>new Response(JSON.stringify(url.includes('fotmob-')?state.fotmob:state.espn));
 h.run('sharedCaptures.read=async()=>{throw Error("offline")};captureStore.get=async()=>null;captureStore.set=async()=>true;');
 const result=await h.run("loadLeague(GradaLeagues.get('laliga'))");assert(result.state.combined.players.length>0);assert.equal(h.run('syncIssues.size'),1);assert.equal(h.run('capturesSynced()'),false);
 h.run("finishLoadingProgress('Listo',loadingSummary())");assert.equal(h.node('#load-retry').hidden,false);assert(h.node('#load-progress-detail').textContent.includes('puede diferir'));
 h.run('sharedCaptures.read=async()=>null;');await h.run("loadLeague(GradaLeagues.get('laliga'))");assert.equal(h.run('syncIssues.size'),0);
});
test('shared responses use gzip when accepted and retain private cache headers',async()=>{
 const c=await setup();await c.client().save(league,sources());
 const r=await API.handle(new Request('https://grada.test/api/captures?league=laliga',{headers:{...c.headers,'Accept-Encoding':'br, gzip'}}),c.env);assert.equal(r.headers.get('Content-Encoding'),'gzip');assert.equal(r.headers.get('Cache-Control'),'private, no-store');
 const body=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();assert.deepEqual(body.sources,await c.client().read(league));
 const plain=await API.handle(new Request('https://grada.test/api/captures?league=laliga',{headers:{...c.headers,'Accept-Encoding':'gzip;q=0'}}),c.env);assert.equal(plain.headers.get('Content-Encoding'),null);
});

test('a slow R2 read cannot hold up an unrelated capture request',async()=>{
 const c=await setup();
 const bucket=c.env.BUCKET,get=bucket.get.bind(bucket);
 let release,started;
 const gate=new Promise(resolve=>{release=resolve;});
 const bothStarted=new Promise(resolve=>{started=resolve;});
 let blocked=0;
 bucket.get=async key=>{
  if(key===API.prefix+'laliga.json.gz'){
   if(++blocked===2)started();
   await gate;
  }
  return get(key);
 };
 const slow=Promise.all([c.client().read(league),c.client().read(league)]);
 try{
  await bothStarted;
  let timer;
  try{
   assert.equal(await Promise.race([
    c.client().read(L.get('premier-league')),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Unrelated read waited for the blocked requests')),1000);})
   ]),null);
  }finally{clearTimeout(timer);}
 }finally{release();await slow;}
});

test('retrying failed synchronization saves the pending history point once',async()=>{
 const h=require('./helpers/app-harness.cjs').harness(),calls=[];
 h.run(`
  for(const league of GradaLeagues.list())datasets.set(league.id,{});
  loaded=true;
  historyNeedsCapture=true;
  syncIssues.add('laliga');
  scoreHistory={save:async fresh=>{record(fresh);return true;},initialize:async()=>true};
  loadLeagues=async()=>syncIssues.clear();
  activateLeague=()=>{};
 `,{record:fresh=>calls.push(fresh)});
 assert.match(await h.run('saveRefreshHistory()'),/histórico está pendiente/);
 assert.deepEqual(calls,[]);
 await h.run('retryLeagueLoads()');
 assert.deepEqual(calls,[true]);
 assert.match(h.node('#refresh-status').textContent,/Histórico actualizado/);
 await h.run('retryLeagueLoads()');
 assert.deepEqual(calls,[true]);
});

test('private revision list detects exactly the stale competition on an already-open device',async()=>{
 const c=await setup(),phone=c.client(),desktop=c.client();
 c.env.BUCKET.list=async({prefix})=>({objects:[...c.env.BUCKET.objects].filter(([key])=>key.startsWith(prefix)).map(([key,o])=>({key,etag:o.etag}))});
 const url='https://grada.test/api/captures/versions';
 assert.equal((await API.handle(new Request(url),c.env)).status,401);
 const mobileIds=['laliga','premier-league'];
 await phone.save(league,sources());await phone.read(L.get('premier-league'));
 assert.deepEqual(await phone.changed(mobileIds),[]);
 await desktop.save(league,sources('2026-12-09T12:00:00Z'));
 assert.deepEqual(await phone.changed(mobileIds),['laliga']);
 assert.deepEqual(await desktop.changed(['laliga']),[]);
 const response=await c.fetcher('/api/captures/versions');
 assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual(Object.keys((await response.json()).versions),L.list().map(l=>l.id));
 await phone.read(league);
 assert.deepEqual(await phone.changed(mobileIds),[]);
 assert.equal(c.posts(),2);
});

test('returning to GRADA merges pending checks, updates the active view and leaves unchanged competitions alone',async()=>{
 const h=require('./helpers/app-harness.cjs').harness(),loads=[],renders=[];
 h.run(`
  for(const league of GradaLeagues.list())datasets.set(league.id,{});
  loaded=initialLoadsComplete=true;currentLeague='leagues';
  sharedCaptures.changed=async()=>['laliga'];
  loadLeagues=async ids=>{record([...ids]);syncIssues.clear();};
  activateLeague=render;
 `,{record:ids=>loads.push(Array.from(ids)),render:id=>renders.push(id)});
 await h.run('Promise.all([syncDevices(),syncDevices()])');
 assert.deepEqual(loads,[['laliga']]);assert.deepEqual(renders,['leagues']);
 await h.run('sharedCaptures.changed=async()=>[];syncDevices()');
 assert.equal(loads.length,1);
 assert.equal(await h.run('sharedCaptures.changed=async()=>{throw Error()};syncDevices()'),false);
 assert.match(h.node('#refresh-status').textContent,/pueden diferir/);
 assert.equal(renders.length,1);
});
