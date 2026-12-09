(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,H=node?require('./history.js'):root.GradaHistory,L=node?require('./leagues.js'):root.GradaLeagues,S=node?require('./scores.js'):root.GradaScores,Scopes=node?require('./scopes.js'):root.GradaScopes,Ideal=node?require('./ideal.js'):root.GradaIdeal,Nations=node?require('./nations.js'):root.GradaNations,Competitions=node?require('./competitions.js'):root.GradaCompetitions,Squads=node?require('./squads.js'):root.GradaSquads;
 const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
 async function build(datasets,{modelHash=H.modelHash,id,createdAt=new Date().toISOString(),reference=null,getModel=null,onProgress=()=>{}}={}){
  const inputs=[...datasets].sort((a,b)=>a.metadata.league_key.localeCompare(b.metadata.league_key));
  reference=reference||Scopes.aggregate(inputs);getModel=getModel||(data=>S.build(data,{referencePlayers:reference.players,referenceLabel:inputs.length+' competiciones cargadas'}));
  const all=getModel(reference),entities=[],sources=[],byId=new Map(reference.players.map(p=>[p.id,p])),seasonal=new Map();
  for(const p of reference.players)if(p.competitionAggregate){const key=Competitions.identity(p);if(key)seasonal.set(key,seasonal.has(key)?null:p);}
  // Project the already calculated canonical scores, then apply the same squad
  // weighting. Rebuilding every radar for each historical team scope is wasteful.
  function projected(data){
   if(data===reference)return all;
   const players=new Map(),roles=new Map();
   for(const p of data.players){const key=Competitions.identity(p),canonical=seasonal.has(key)?seasonal.get(key):byId.get(p.id)||byId.get((p.league_key||data.metadata.league_key)+':'+p.id);
    if(!canonical&&seasonal.has(key)){players.set(p,{score:null,identityConflict:true});roles.set(p,null);continue;}
    if(!canonical)throw Error('Falta una identidad en la referencia histórica.');
    players.set(p,all.players.get(canonical));roles.set(p,all.roles.get(canonical));
   }
   const overall=Squads.summarize(data,players),units=Squads.unitSummaries(data,{profiles:players,roles,indices:new Map()}),teams=new Map(data.teams.map(t=>[t,{score:overall.teams.get(String(t.id)).area}]));
   return {data,players,roles,overall,units,teams};
  }
  const entry=(kind,key,name,scope,score,profile,minutes=null,extra={})=>entities.push({key,kind,name,scope,score:score??null,profile,minutes:minutes??null,units:{},members:[],formation:'—',missing:[],...extra});
  for(const p of reference.players){const q=all.players.get(p),missing=[...(q?.missingAxes||[]).map(k=>'Métrica ausente: '+k),...(q?.insufficientSamples||[]).map(a=>a.key+': muestra insuficiente')];
   if(q?.identityConflict||p.identityConflict)missing.unshift('Identidad en conflicto');
   if(!['POR','DEF','MED','DEL'].includes(p.pos))missing.unshift('Posición sin verificar');
   if(q?.baseSampleEnough===false)missing.unshift('Minutos insuficientes o sin verificar');
   if((q?.expectedAxes?.length||0)<3)missing.push('Referencia estadística insuficiente');
   entry('player',H.playerKey(p),p.name,'all',q?.score,q?.profileKey||p.pos||'—',q?.scoreSample?.minutes??p.minutes,{missing:missing.slice(0,20)});
  }
  for(const d of inputs)for(const [source,meta]of Object.entries(d.metadata.sources||{})){
   let earliest=Date.parse(meta.imported_at),latest=earliest;
   for(const p of [...d.players,...d.teams])for(const context of Object.values(p.sourceRecords?.[source]?.metricContexts||{})){const at=Date.parse(context.captured_at);if(Number.isFinite(at)){earliest=Math.min(earliest,at);latest=Math.max(latest,at);}}
   sources.push({league:d.metadata.league_key,source,capturedAt:meta.imported_at,profilesAt:meta.profile_enrichment?.imported_at||null,fieldsFrom:new Date(earliest).toISOString(),fieldsTo:new Date(latest).toISOString(),matches:meta.imported_matches??null});
  }
  const scopes=[{id:'all',name:'Todas las competiciones',data:reference},...inputs.map(data=>({id:data.metadata.league_key,name:data.metadata.competition,data})),...['leagues','europe-top7'].map(id=>({id,name:L.group(id).name||id,data:Scopes.aggregate(inputs.filter(d=>L.group(id).leagueIds.includes(d.metadata.league_key)),{scope:id})}))];
  for(const scope of scopes){
   onProgress('Guardando equipos · '+scope.name);await pause();scope.data=Competitions.alignPositions(scope.data,reference.players);const model=projected(scope.data);
   for(const p of scope.data.teams){const key=H.teamKey(p,scope.id);if(!key)continue;const q=model.teams.get(p),units=Object.fromEntries([...model.units].map(([key,summary])=>[key,summary.teams.get(String(p.id))?.area??null]));entry('team',key,p.name+' · '+scope.name,scope.id,q?.score,'team.minutes_weighted_mean',null,{units});}
  }
  const domestic=scopes.find(s=>s.id==='leagues'),model=projected(domestic.data);onProgress('Guardando onces y selecciones');await pause();
  const ideal=Ideal.build(model,{datasets:inputs});
  function lineup(kind,key,name,scope,group){
   const members=group.slots.filter(s=>s.candidate).map(s=>({key:H.playerKey(s.candidate.player),name:s.candidate.player.name,role:s.label,score:s.candidate.score}));
   entry(kind,key,name,scope,group.score,kind+'.'+(kind==='ideal'?ideal.method:Nations.method),null,{formation:group.formation,units:Object.fromEntries(Object.entries(group.units||{}).map(([k,v])=>[k,v.score??null])),members,missing:group.slots.filter(s=>!s.candidate).map(s=>s.label)});
  }
  for(const group of ideal.groups)lineup('ideal','ideal:'+group.id,group.name,group.id,group);
  for(const p of ideal.data.teams){const group=Ideal.club(ideal,p.id);if(!group)continue;lineup('ideal','ideal:club:'+p.league_key+':'+p.sourceRecords.FotMob.id,p.name+' · '+L.get(p.league_key).name,p.league_key,group);}
  const nations=Nations.build(model);for(const country of nations.countries)lineup('nation','nation:'+country.code,country.name,'leagues',country);
  return H.validate({schema:H.schema,id,createdAt,season:'2026/27',modelHash,leagues:inputs.map(d=>d.metadata.league_key),expectedLeagues:L.list().map(l=>l.id),sources,entities});
 }
 const api={build};if(node)module.exports=api;else root.GradaHistoryData=api;
})(typeof window==='object'?window:globalThis);
