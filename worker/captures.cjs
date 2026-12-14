'use strict';
const owner=require('./owner.cjs'),leagues=require('../dist/leagues.js'),sync=require('../dist/sync.js'),combined=require('../dist/combined.js');
const prefix='shared-captures/v1/2026-27/',maxBytes=12*1024*1024;
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',Vary:'Cookie, oai-authenticated-user-id','X-Content-Type-Options':'nosniff'}});}
async function decode(object){return object?new Response(new Blob([await object.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).json():null;}
async function input(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return {error:'Usa JSON.',status:415};
 if(Number(request.headers.get('Content-Length'))>maxBytes)return {error:'Captura demasiado grande.',status:413};
 const reader=request.body?.getReader();if(!reader)return {error:'Falta la captura.',status:400};
 let size=0;const parts=[];for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();return {error:'Captura demasiado grande.',status:413};}parts.push(value);}
 try{const parsed=JSON.parse(await new Blob(parts).text());if(Object.keys(parsed).length!==1||!parsed.sources||Object.keys(parsed.sources).sort().join(',')!=='espn,fotmob')throw Error();return {value:parsed.sources};}catch(_){return {error:'Captura inválida.',status:400};}
}
const versionHeader='X-Grada-Capture-Version';
function versioned(sources,etag){
 const response=json({sources});
 response.headers.set(versionHeader,etag);
 return response;
}
async function versions(request,env){
 const denied=await owner.requireOwner(request,env);if(denied)return denied;
 try{
  const result=await env.BUCKET.list({prefix,limit:1000});
  if(result.truncated)throw Error();
  const byKey=new Map(result.objects.map(o=>[o.key,o.etag]));
  return json({versions:Object.fromEntries(leagues.list().map(l=>[l.id,byKey.get(prefix+l.id+'.json.gz')||null]))});
 }catch(_){return json({error:'No se pudieron comprobar las versiones compartidas.'},503);}
}
async function handle(request,env){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 if(origin&&origin!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||request.method==='POST'&&origin!==url.origin)return json({error:'Origen no permitido.'},403);
 if(!['GET','POST'].includes(request.method))return json({error:'Método no permitido.'},405);
 if(url.pathname==='/api/captures/versions'&&request.method==='GET'&&!url.search)return versions(request,env);
 if(url.pathname!=='/api/captures'||[...url.searchParams].length!==1||url.searchParams.getAll('league').length!==1)return json({error:'Consulta no permitida.'},400);
 let league;try{league=leagues.get(url.searchParams.get('league'));if(!league.fotmobId)throw Error();}catch(_){return json({error:'Liga no admitida.'},400);}
 const denied=await owner.requireOwner(request,env);if(denied)return denied;
 const gzip=(request.headers.get('Accept-Encoding')||'').split(',').some(value=>{const [name,...params]=value.trim().toLowerCase().split(';');return name==='gzip'&&!params.some(p=>/^\s*q\s*=/.test(p)&&!(Number(p.split('=')[1])>0));});
 const bucket=env.BUCKET,key=prefix+league.id+'.json.gz';
 if(request.method==='GET'){
  try{
   const stored=await bucket.get(key);
   if(!stored)return json({sources:null});
   // The stored object is already validated and compressed at write time.
   const headers=json(null).headers;headers.set(versionHeader,stored.etag);
   headers.append('Vary','Accept-Encoding');
   if(gzip){headers.set('Content-Encoding','gzip');return new Response(stored.body,{headers,encodeBody:'manual'});}
   return new Response(stored.body.pipeThrough(new DecompressionStream('gzip')),{headers});
  }catch(_){return json({error:'No se pudieron leer las capturas compartidas. Se conserva el respaldo local.'},503);}
 }
 async function save(){
  try{
   const body=await input(request);if(body.error)return json({error:body.error},body.status);
   let candidate;try{candidate=sync.sources(body.value,league);}catch(_){return json({error:'Fuente, liga, temporada o datos inválidos.'},400);}
   for(let attempt=0;attempt<3;attempt++){
    const object=await bucket.get(key),stored=await decode(object),sources=sync.merge(stored?.sources,candidate,league);
    if(!combined.coverage(combined.combine(sources.fotmob,sources.espn)).complete)return json({error:'Captura combinada incompleta.'},400);
    if(stored&&JSON.stringify(stored.sources)===JSON.stringify(sources))return versioned(sources,object.etag);
    const payload={sources,savedAt:new Date().toISOString()},compressed=await new Response(new Blob([JSON.stringify(payload)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    const result=await bucket.put(key,compressed,{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json',contentEncoding:'gzip'}});
    if(result)return versioned(sources,result.etag);
   }
   return json({error:'Otra sesión ha actualizado los datos. Reintenta la sincronización.'},409);
  }catch(_){return json({error:'No se pudieron leer o guardar las capturas compartidas. Se conserva el respaldo local.'},503);}
 }
 const response=await save();
 if(!response.ok||!gzip)return response;
 const headers=new Headers(response.headers);headers.set('Content-Encoding','gzip');headers.append('Vary','Accept-Encoding');
 return new Response(response.body.pipeThrough(new CompressionStream('gzip')),{status:response.status,headers,encodeBody:'manual'});
}
module.exports={handle,prefix,maxBytes};
