'use strict';
const owner=require('./owner.cjs'),H=require('../dist/history.js'),leagues=require('../dist/leagues.js');
const prefix='score-history/v1/snapshots/',baselineId='9999999999999-00000000-0000-4000-8000-000000000000',initialOwnerId='9999999999998-00000000-0000-4000-8000-000000000000',maxBytes=4*1024*1024;
const idPattern=/^\d{13}-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie, oai-authenticated-user-id'}});}
async function read(bucket,id){
 if(!idPattern.test(id))throw Error('ID inválido.');const object=await bucket.get(prefix+id+'.json.gz');if(!object)return null;
 const bytes=await object.arrayBuffer(),body=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return H.validate(await new Response(body).json());
}
async function write(bucket,id,payload,now=Date.now){
 const text=JSON.stringify(payload),digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const existing=await bucket.get(prefix+id+'.json.gz');
 if(existing)return {saved:false,conflict:existing.customMetadata?.digest!==digest};
 const stored=JSON.stringify({...payload,storedAt:new Date(now()).toISOString()});
 const compressed=await new Response(new Blob([stored]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
 const result=await bucket.put(prefix+id+'.json.gz',compressed,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json',contentEncoding:'gzip'},customMetadata:{createdAt:payload.createdAt,modelHash:payload.modelHash,entries:String(payload.entities.length),digest}});
 if(!result){const winner=await bucket.get(prefix+id+'.json.gz');return {saved:false,conflict:winner?.customMetadata?.digest!==digest};}
 return {saved:true,conflict:false};
}
async function list(bucket,cursor){
 const result=await bucket.list({prefix,limit:40,...(cursor?{cursor}:{}),include:['customMetadata']});
 return {items:result.objects.filter(o=>o.key!==prefix+baselineId+'.json.gz').map(o=>({id:o.key.slice(prefix.length,-8),createdAt:o.customMetadata?.createdAt||null,modelHash:o.customMetadata?.modelHash||null,entries:Number(o.customMetadata?.entries)||0})),cursor:result.truncated?result.cursor:null};
}
async function body(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return {error:'Usa JSON.',status:415};
 if(Number(request.headers.get('Content-Length'))>maxBytes)return {error:'Instantánea demasiado grande.',status:413};
 const reader=request.body?.getReader();if(!reader)return {error:'Falta la instantánea.',status:400};
 let size=0;const parts=[];
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();return {error:'Instantánea demasiado grande.',status:413};}parts.push(value);}
 const joined=new Uint8Array(size);let offset=0;for(const value of parts){joined.set(value,offset);offset+=value.length;}
 try{return {data:H.validate(JSON.parse(new TextDecoder().decode(joined)))}}catch(_){return {error:'Instantánea inválida.',status:400};}
}
async function handle(request,env,{now=Date.now,baseline=null}={}){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(origin&&origin!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||request.method==='POST'&&origin!==url.origin)return json({error:'Origen no permitido.'},403);
 if(!['GET','POST'].includes(request.method))return json({error:'Método no permitido.'},405);
 const denied=await owner.requireOwner(request,env);if(denied)return denied;
 if(typeof env.BUCKET.list!=='function'||typeof env.BUCKET.put!=='function')return json({error:'El histórico privado no está disponible.'},503);
 try{
  const allowed=['/api/history','/api/history/latest','/api/history/series'];if(!allowed.includes(url.pathname))return json({error:'Consulta no permitida.'},404);
  if(request.method==='POST'){
   if(url.pathname!=='/api/history'||url.search)return json({error:'Consulta no permitida.'},400);
   const input=await body(request);if(input.error)return json({error:input.error},input.status);
   const s=input.data;if(Object.hasOwn(s,'storedAt'))return json({error:'La fecha de guardado la asigna el servidor.'},400);const ids=leagues.list().map(l=>l.id);
   if(s.season!=='2026/27'||s.expectedLeagues.length!==ids.length||s.expectedLeagues.some(id=>!ids.includes(id))||Math.abs(Date.parse(s.createdAt)-now())>7*86400000||Date.parse(s.createdAt)>now()+300000)return json({error:'Cobertura, temporada o fecha de registro inválidas.'},400);
   const initializing=request.headers.get('X-Grada-History-Initialize');
   if(initializing&&s.leagues.length!==ids.length)return json({error:'Espera a que termine la carga completa de competiciones.'},400);
   if(initializing!==null&&initializing!=='1')return json({error:'Inicialización inválida.'},400);
   if(initializing){const page=await list(env.BUCKET);if(page.items.length)return json({saved:false,initial_exists:true});}
   const id=initializing?initialOwnerId:String(9999999999999-Date.parse(s.createdAt)).padStart(13,'0')+'-'+s.id;
   const result=await write(env.BUCKET,id,s,now);
   if(initializing&&result.conflict)return json({id,saved:false,initial_exists:true});
   return json(result.conflict?{error:'La instantánea ya existe con otro contenido.'}:{id,saved:result.saved},result.conflict?409:200);
  }
  const params=[...url.searchParams],cursor=url.searchParams.get('cursor');
  if(cursor&&(cursor.length>2048||[...cursor].some(c=>c.charCodeAt(0)<32))||params.some(([k])=>!['cursor',...(url.pathname.endsWith('/series')?['key','keys']:[])].includes(k))||params.some(([k])=>url.searchParams.getAll(k).length!==1))return json({error:'Consulta no permitida.'},400);
  if(url.pathname==='/api/history/latest'&&url.search)return json({error:'Consulta no permitida.'},400);
  const multiple=url.searchParams.has('keys'),keys=(multiple?url.searchParams.get('keys')||'':url.searchParams.get('key')||'').split(',');
  if(url.pathname.endsWith('/series')&&(multiple&&url.searchParams.has('key')||!multiple&&keys.length!==1||keys.length>H.maxSeries||new Set(keys).size!==keys.length||keys.some(k=>!/^[A-Za-z0-9:@._-]{1,180}$/.test(k))))return json({error:'Selecciona entre una y '+H.maxSeries+' entidades distintas.'},400);
  // The baseline is built from real published captures. Seeding it is bounded,
  // owner-authorized and conditional; a deployment never overwrites history.
  if(baseline&&!await env.BUCKET.get(prefix+baselineId+'.json.gz')){const initial=H.validate(await baseline());await write(env.BUCKET,baselineId,initial,now);}
  if(url.pathname==='/api/history/latest'){
   if(url.search)return json({error:'Consulta no permitida.'},400);
   const page=await list(env.BUCKET),referenceOnly=!page.items.length,current=H.withLeagues(page.items[0]?await read(env.BUCKET,page.items[0].id):await read(env.BUCKET,baselineId),leagues.list()),previous=H.withLeagues(page.items[1]?await read(env.BUCKET,page.items[1].id):null,leagues.list()),changes={};
   if(current){const older=new Map((previous?.entities||[]).map(e=>[e.key,e]));for(const e of current.entities){const old=older.get(e.key);changes[e.key]={...H.change(current,previous,e,old),units:Object.fromEntries(Object.entries(e.units).map(([key,score])=>[key,H.change(current,previous,{...e,score,...(e.kind==='league'?{coverage:e.unitCoverage[key]}:{})},old?{...old,score:old.units[key]??null,...(old.kind==='league'?{coverage:old.unitCoverage[key]}:{})}:null)]))};}}
   return json({current,changes,referenceOnly,totalAtLeast:page.items.length,more:!!page.cursor});
  }
  if(url.pathname==='/api/history')return json(await list(env.BUCKET,cursor));
  const page=await list(env.BUCKET,cursor),points=[],wanted=new Set(keys);
  // Read each snapshot once even when comparing multiple entities.
  for(const item of page.items){const s=H.withLeagues(await read(env.BUCKET,item.id),leagues.list());if(!s)continue;
   const entries=Object.fromEntries(keys.map(k=>[k,null]));for(const e of s.entities)if(wanted.has(e.key))entries[e.key]=e;
   points.push({createdAt:s.createdAt,modelHash:s.modelHash,season:s.season,leagues:s.leagues,sources:s.sources,...(multiple?{entries}:{entry:entries[keys[0]]})});
  }
  return json({points,cursor:page.cursor});
 }catch(_){return json({error:'No se pudo leer o guardar el histórico. Tus datos actuales se conservan.'},503);}
}
module.exports={handle,prefix,baselineId,initialOwnerId,maxBytes};
