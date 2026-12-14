(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,R=node?require('./refresh.js'):root.GradaRefresh;
 function sources(state,league){return Object.fromEntries(['espn','fotmob'].map(key=>[key,R.validate(state[key],key,league)]));}
 function merge(current,candidate,league){
  const next=sources(candidate,league),prior=sources(current||candidate,league);
  return Object.fromEntries(['espn','fotmob'].map(key=>{
   const selected=R.selectCapture(prior[key],next[key],key,league);
   // Recovery summaries describe this merge, not a new provider capture.
   // Keep the existing summary when no underlying record/evidence changed.
   const comparable=value=>JSON.stringify({...value,metadata:{...value.metadata,capture_recovery:null}});
   return [key,comparable(selected)===comparable(prior[key])?prior[key]:selected];
  }));
 }
 function create({fetcher=(...args)=>fetch(...args)}={}){
  const versions=new Map();
  async function changed(ids){
   const response=await fetcher('/api/captures/versions',{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('No se pudo verificar la sincronización.');
   const remote=(await response.json()).versions;
   if(!remote||ids.some(id=>!Object.hasOwn(remote,id)))throw Error('Lista de versiones incompleta.');
   return ids.filter(id=>remote[id]!==versions.get(id));
  }
  async function request(league,options={}){
   const response=await fetcher('/api/captures?league='+encodeURIComponent(league.id),{cache:'no-store',signal:AbortSignal.timeout(60000),...options});
   if(!response.ok)throw Error('No se pudieron sincronizar los datos privados.');
   const result=await response.json(),data=result.sources?sources(result.sources,league):null;
   versions.set(league.id,response.headers.get('X-Grada-Capture-Version'));
   return data;
  }
  async function read(league){return request(league);}
  async function save(league,state){return request(league,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sources:sources(state,league)})});}
  async function synchronize(league,state,remote){
   const next=merge(remote,state,league);
   if(remote&&JSON.stringify(next)===JSON.stringify(remote))return next;
   return save(league,next);
  }
  return {read,save,synchronize,changed};
 }
 const api={sources,merge,create};if(node)module.exports=api;else root.GradaSync=api;
})(typeof globalThis==='object'?globalThis:this);
