(function(root){
 'use strict';
 const {maxSeries}=typeof module==='object'&&module.exports?require('./history.js'):root.GradaHistory;
 function topEntries(entries,kind,metric='score'){
  let rows=[...entries].filter(e=>e.kind===kind);
  if(kind==='team'){
   rows.sort((a,b)=>(a.scope==='all'?-1:0)-(b.scope==='all'?-1:0)||a.scope.localeCompare(b.scope)||a.key.localeCompare(b.key));
   const seen=new Set();rows=rows.filter(e=>{const key=e.key.split('@')[0];if(seen.has(key))return false;seen.add(key);return true;});
  }
  const value=e=>metric==='score'?e.score:e.units?.[metric];
  return rows.filter(e=>Number.isFinite(value(e))).sort((a,b)=>value(b)-value(a)||a.name.localeCompare(b.name,'es')||a.key.localeCompare(b.key)).slice(0,maxSeries);
 }
 function create({document,fetcher,history:H,buildSnapshot,onChange=()=>{},leagueName=(id,name)=>name||id,currentPlayers=null,synchronize=null,currentRecord=()=>null,isVisible=()=>false,canSaveCurrent=()=>true,canInitialize=()=>true}){
  const get=id=>document.getElementById(id),pinned=new Set(),colors=new Map(),initialPending=new Set();let initializing=null,saving=null,referenceOnly=false,automatic=true,focusedKey=null,focusedAt=null;let loadedKeys=[];let latest=null,changes={},catalog=new Map(),pending=[],points=[],cursor=null,selection='',generation=0,working=false,loading=null;
  const message=text=>{get('history-message').textContent=text;};
  // Keep the durable catalog separate: an unsaved score must never become
  // a previous score, a delta, or a historical row.
  let savedEntries=new Map();
  function displayName(entry){
   if(!entry)return '';
   if(entry.kind==='league'||entry.kind==='team'||entry.kind==='ideal')return leagueName(entry.scope,entry.name);
   return entry.name;
  }
  function rebuildCatalog(){
   catalog=new Map(savedEntries);
   if(currentPlayers)for(const e of currentPlayers())catalog.set(e.key,e);
   for(const key of pinned)if(!catalog.has(key))pinned.delete(key);
  }
  function defaults(){
   const kind=get('history-kind').value||'player',metric=get('history-metric').value||'score';
   let candidates=[...catalog.values()].filter(e=>e.kind===kind);
   if(currentPlayers&&kind==='player')candidates=[...currentPlayers()];
   else if(currentPlayers){
    if(kind==='team')candidates=candidates.filter(e=>e.scope==='all');
    candidates=candidates.map(e=>{const live=currentRecord(e.key)?.entry;return live?{...e,score:live.score,units:live.units}:null;}).filter(Boolean);
   }
   const rows=topEntries(candidates,kind,metric);
   pinned.clear();colors.clear();focusedKey=null;focusedAt=null;selection=rows[0]?.key||'';for(const e of rows.slice(1))pinned.add(e.key);get('history-search').value='';automatic=true;
  }
  async function request(url,options={}){const r=await fetcher(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(120000),...options});if(!r.ok){let text;try{text=(await r.json()).error;}catch(_){}throw Error(text||'Histórico no disponible.');}return r.json();}
  function updateOptions(){
   const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es'),kind=get('history-kind').value||'player',query=fold((get('history-search').value||'').trim()),previous=selection;
   const display=displayName;
   const matches=[...catalog.values()].filter(e=>e.kind===kind&&(!query||fold(display(e)).includes(query))).sort((a,b)=>a.name.localeCompare(b.name,'es'));
   const rows=matches.slice(0,250);if(selection&&!rows.some(e=>e.key===selection)){const selected=matches.find(e=>e.key===selection);if(selected)rows.unshift(selected);else selection='';}
   if(!rows.length&&catalog.has(previous)){rows.push(catalog.get(previous));selection=previous;}
   selection=selection||rows[0]?.key||'';get('history-entity').innerHTML=rows.map(e=>'<option value="'+H.esc(e.key)+'"'+(e.key===selection?' selected':'')+'>'+H.esc(display(e))+'</option>').join('');get('history-entity').value=selection;get('history-entity').disabled=!rows.length;
   get('history-search-note').textContent=matches.length>250?'Se muestran 250 coincidencias. Escribe parte del nombre para encontrar una concreta.':matches.length?matches.length+' entidades disponibles.':'Sin coincidencias. Se mantiene la entidad seleccionada.';
  }
  function activeKeys(){const ordered=automatic?[selection,...pinned]:[...pinned,selection];return [...new Set(ordered.filter(k=>catalog.has(k)))];}
  function compareColors(){const keys=activeKeys();for(const key of colors.keys())if(!keys.includes(key))colors.delete(key);for(const key of keys)if(!colors.has(key))colors.set(key,H.palette.find(c=>![...colors.values()].includes(c)));return keys;}
  function renderSelection(){
   const keys=compareColors();if(focusedKey&&!keys.includes(focusedKey)){focusedKey=null;focusedAt=null;}
   const unit=get('history-metric').value||'score';
   get('history-selection').innerHTML=keys.map(key=>{const e=catalog.get(key),color=colors.get(key),live=currentRecord(key),saved=referenceOnly?null:savedEntries.get(key);
    const current=live?.entry,measure=entry=>unit==='score'?entry?.score:entry?.units?.[unit];
    const value=measure(live?current:saved),old=measure(saved),different=live&&H.fmt(value)!==H.fmt(old);
    const d=unit==='score'?changes[key]:changes[key]?.units?.[unit];
    const note=different?'<small>Guardado '+H.fmt(old)+'</small>':referenceOnly?'':H.deltaHTML(d);
    return '<span class="history-comparison-chip'+(focusedKey===key?' is-focused':'')+'"><button type="button" class="linkbtn" data-history-focus="'+H.esc(key)+'" aria-pressed="'+(focusedKey===key)+'"><svg width="30" height="12" aria-hidden="true"><line x1="1" y1="6" x2="29" y2="6" stroke="'+color+'" stroke-width="3"/></svg><span class="history-chip-copy"><b>'+H.esc(displayName(e))+'</b><span>'+(live?'Actual ':'Guardado ')+H.fmt(value)+(focusedKey===key?' · destacada':'')+'</span>'+note+'</span></button><button type="button" class="history-remove" data-history-remove="'+H.esc(key)+'" aria-label="Quitar '+H.esc(displayName(e))+'"'+(keys.length<2?' disabled':'')+'>×</button></span>';
   }).join('');
   get('history-pin').disabled=!selection||pinned.has(selection)||pinned.size>=maxSeries-1;get('history-clear').hidden=keys.length<2;get('history-unfocus').hidden=!focusedKey;
  }
  function pointFor(p,key){return {...p,entry:p.entries?p.entries[key]??null:loadedKeys[0]===key?p.entry:null};}
  async function load(){
   if(loading)return loading;
   loading=(async()=>{
    try{
     const result=await request('/api/history/latest');
     latest=result.current;referenceOnly=result.referenceOnly===true;changes=result.changes||{};
     savedEntries=new Map((latest?.entities||[]).map(e=>[e.key,e]));
     if(isVisible()||!currentPlayers){
      rebuildCatalog();
      if(automatic)defaults();
      updateOptions();
     }
     message(referenceOnly?'La primera captura se preparará con todos tus datos cargados.':latest?'Último registro: '+H.date(latest.createdAt)+' · '+latest.entities.length+' entidades.':'El histórico comienza con la primera captura guardada.');
     onChange();return true;
    }catch(error){message(error.message);return false;}
    finally{loading=null;}
   })();
   return loading;
  }
  async function save(newCapture=false,initial=false){
   if(saving){const result=await saving;if(!newCapture)return result;return save(newCapture,initial);}
   const job=performSave(newCapture,initial);saving=job;try{return await job;}finally{saving=null;}
  }
  async function performSave(newCapture=false,initial=false){
   if(working)return false;working=true;get('history-retry').hidden=true;get('history-save-current').disabled=true;
   try{
    message('Preparando la instantánea…');
    if(loading)await loading;
    if(newCapture){
     if(pending.length>=4)throw Error('Quedan cuatro registros pendientes. Reintenta el guardado antes de otra captura histórica.');
     const snapshot=await buildSnapshot(text=>message(text)),present=new Set(snapshot.entities.map(e=>e.key));
     for(const old of savedEntries.values())if(old.kind!=='league'&&!present.has(old.key))snapshot.entities.push({...old,score:null,units:Object.fromEntries(Object.keys(old.units).map(k=>[k,null])),members:[],missing:['Fuera de la captura actual']});
     H.validate(snapshot);pending.push(snapshot);if(initial)initialPending.add(snapshot.id);
    }
    while(pending.length){const snapshot=pending[0];await request('/api/history',{method:'POST',headers:{'Content-Type':'application/json',...(initialPending.has(snapshot.id)?{'X-Grada-History-Initialize':'1'}:{})},body:JSON.stringify(snapshot)});initialPending.delete(snapshot.id);pending.shift();}
    await load();if(isVisible())await open();get('history-save-status').textContent='Histórico guardado.';return true;
   }catch(error){message(error.message);get('history-save-status').textContent='No se pudo guardar el histórico. Reintenta en Evolución sin cerrar esta pestaña; los datos actuales se conservan.';get('history-retry').hidden=false;return false;}
   finally{working=false;get('history-save-current').disabled=false;}
  }
  async function initialize(){
   if(initializing)return initializing;
   initializing=(async()=>{if(!latest&&!await load())return false;if(!referenceOnly&&latest)return true;
    if(!canInitialize()){message('La primera captura se guardará cuando termine la carga completa de competiciones. La referencia publicada no cuenta como histórico propio.');return false;}
    return save(true,true);
   })();try{return await initializing;}finally{initializing=null;}
  }
  function delta(key,value,leagues,unit=null,profile=null){
   const entry=savedEntries.get(key),recorded=unit?entry?.units[unit]:entry?.score;
   if(referenceOnly||!latest||latest.modelHash!==H.modelHash||[...latest.leagues].sort().join('|')!==[...leagues].sort().join('|')||!Number.isFinite(value)||!Number.isFinite(recorded)||Math.abs(value-recorded)>1e-10||profile&&profile!==entry?.profile)return '';
   const d=unit?changes[key]?.units?.[unit]:changes[key];return d?H.deltaHTML({...d,reason:d.reason+' · Captura '+H.date(latest.createdAt)}):'';
  }
  function metricPoint(p){const unit=get('history-metric').value;if(!unit||unit==='score')return p;return {...p,entry:p.entry?{...p.entry,score:p.entry.units[unit]??null,...(p.entry.kind==='league'?{coverage:p.entry.unitCoverage[unit]||''}:{})}:null};}
  function renderCurrent(){
   const live=currentRecord(selection),saved=referenceOnly?null:savedEntries.get(selection),unit=get('history-metric').value,actual=live?.entry;
   const value=e=>unit&&unit!=='score'?e?.units?.[unit]??null:e?.score??null;
   if(!actual){get('history-current').innerHTML='<p class="note">Esta entidad no está disponible en los datos cargados de esta sesión. El histórico se conserva.</p>';get('history-save-current').hidden=true;return;}
   const measure=e=>({...e,score:value(e),...(e.kind==='league'&&unit&&unit!=='score'?{coverage:e.unitCoverage[unit]||''}:{})}),a=measure(actual),b=saved?measure(saved):null,change=H.change(live,referenceOnly?null:latest,a,b);
   const same=Number.isFinite(change.value)&&Math.abs(change.value)<1e-10;
   const explanation=referenceOnly?'Todavía no hay capturas propias. La referencia publicada se conserva aparte y se registrarán tus datos cuando termine la carga completa.':points.length===1?(same?'El score coincide con la única captura propia. Todavía no existe una evolución entre fechas.':'Solo hay una captura propia. La diferencia compara tu sesión actual con ese registro; no representa un cambio entre dos fechas históricas.'):same?'El score coincide con el último registro guardado.':'El estado cargado y el guardado son distintos o no son comparables. Los círculos muestran capturas guardadas y el rombo marca el valor actual. Puedes guardar el valor actual sin perderlas.';
   get('history-current').innerHTML='<div><span>Score actual · GRADA</span><strong>'+H.fmt(a.score)+'</strong></div><div><span>Último guardado'+(latest&&!referenceOnly?' · '+H.esc(H.date(latest.createdAt)):'')+'</span><strong>'+H.fmt(b?.score)+'</strong></div><div><span>Diferencia con el guardado</span>'+H.deltaHTML(change)+'</div><p class="note">'+H.esc(explanation)+'</p>';
   get('history-save-current').hidden=false;get('history-save-current').disabled=working||!canSaveCurrent();
  }
  function render(){
   renderCurrent();renderSelection();
   const rows=[...points].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)),keys=activeKeys(),plot=rows.map(p=>metricPoint(pointFor(p,selection)));
   const width=get('history-chart').clientWidth||(typeof window==='object'?window.innerWidth-48:860);
   get('history-chart').innerHTML=H.comparisonChart(keys.map(key=>{
    const entry=catalog.get(key),name=displayName(entry);
    const region=(entry.kind==='league'||entry.kind==='ideal')&&name.startsWith(entry.name+' · ')?name.slice(entry.name.length+3):'';
    return {key,name,region,color:colors.get(key),current:metricPoint(currentRecord(key)||{}),points:rows.map(p=>metricPoint(pointFor(p,key)))};
   }),{width,highlight:focusedKey});
   const info=get('history-point-info');info.hidden=!focusedKey;
   if(focusedKey){
    const live=currentRecord(focusedKey),p=focusedAt==='current'||(!focusedAt&&live)?null:rows.find(p=>p.createdAt===focusedAt)||rows.at(-1);
    const value=metricPoint(p?pointFor(p,focusedKey):live||{}).entry?.score;
    info.innerHTML='<strong>'+H.esc(displayName(catalog.get(focusedKey)))+'</strong><span>'+(p?'Guardado ':'Actual ')+H.fmt(value)+(p?' · '+H.esc(H.date(p.createdAt)):'')+'</span>';
   }

   get('history-comparison-table').innerHTML=keys.length<2?'':'<div class="tablewrap"><table><thead><tr><th>Score</th><th>Entidad</th><th>Cambio</th><th>Captura · Madrid</th></tr></thead><tbody>'+rows.map((p,i)=>keys.map(key=>{const point=metricPoint(pointFor(p,key)),previous=i?metricPoint(pointFor(rows[i-1],key)):null;return '<tr><td data-label="Score" class="highlight">'+H.fmt(point.entry?.score)+'</td><td data-label="Entidad">'+H.esc(displayName(catalog.get(key)))+'</td><td data-label="Cambio">'+H.deltaHTML(H.change(point,previous,point.entry,previous?.entry))+'</td><td data-label="Captura · Madrid">'+H.esc(H.date(point.createdAt))+'</td></tr>';}).join('')).reverse().join('')+'</tbody></table></div>';
   get('history-detail-title').textContent='Detalle de '+(displayName(catalog.get(selection))||'la entidad seleccionada');
   get('history-table').innerHTML='<div class="tablewrap"><table><thead><tr><th>Score</th><th>Cambio</th><th>Captura · Madrid</th><th>Perfil / sistema</th><th>Minutos</th><th>Datos y composición</th></tr></thead><tbody>'+plot.map((p,i)=>{const a=p.entry,previous=plot[i-1],d=H.change(p,previous,a,previous?.entry),original=pointFor(rows[i],selection).entry;
    const sources=p.sources.filter(s=>original?.kind!=='league'||s.league===original.scope).map(s=>leagueName(s.league)+' · '+s.source+': '+H.date(s.capturedAt)+(s.fieldsFrom?' (campos '+H.date(s.fieldsFrom)+' — '+H.date(s.fieldsTo)+')':'')).join('; ');
    const members=original?.members?.map(m=>'<li>'+H.esc(m.role)+' · '+H.esc(m.name)+' · '+H.fmt(m.score)+'</li>').join('')||'';
    return '<tr><td data-label="Score" class="highlight">'+H.fmt(a?.score)+'</td><td data-label="Cambio">'+H.deltaHTML(d)+'</td><td data-label="Captura · Madrid">'+H.esc(H.date(p.createdAt))+'</td><td data-label="Perfil / sistema">'+H.esc(original?original.formation==='—'?({POR:'Portero',DEF:'Defensa',DEF_FB:'Lateral',DEL:'Delantero',MED:'Mediocampo general',MED_ATT:'Mediocampo ofensivo',MED_DEF:'Mediocampo defensivo','team.minutes_weighted_mean':'Equipo','league.club_mean.v1':'Media de equipos'}[original.profile]||original.profile):original.formation:'Fuera de la captura')+'</td><td data-label="Minutos">'+(original?.minutes??'—')+'</td><td data-label="Datos y composición"><details><summary>Ver datos'+(members?' y once':'')+'</summary><p class="note">'+H.esc(sources)+'</p><p class="note">Modelo '+H.esc(p.modelHash.slice(0,12))+' · '+p.leagues.length+' competiciones.</p>'+(original?.missing.length?'<p>'+H.esc(original.missing.join(', '))+'</p>':'')+(members?'<ul>'+members+'</ul>':'')+'</details></td></tr>';
   }).reverse().join('')+'</tbody></table></div>';
   get('history-more').hidden=!cursor;
   const leagueNote=catalog.get(selection)?.kind==='league'?' Liga: media de los equipos con dato, cada club pesa igual. La cobertura figura en Ver datos. No ajusta la dificultad entre ligas.':'';
   if(plot.length<2)get('history-series-note').textContent=plot.length?'Solo hay una captura propia: todavía no existe una variación histórica entre fechas.':'Todavía no hay capturas propias. La referencia publicada se conserva aparte y no cuenta como evolución.';
   else get('history-series-note').textContent='Eje vertical ajustado a las curvas visibles; puede ampliar diferencias pequeñas. Las líneas unen capturas comparables. Los huecos indican datos ausentes o cambios de modelo, perfil o cobertura. El rombo marca el valor actual. Un cambio también puede deberse a nuevos jugadores en la referencia o a otra alineación.';
   get('history-series-note').textContent+=leagueNote;
  }
  async function series(append=false){
   const token=++generation,key=selection,keys=activeKeys();if(!key){points=[];cursor=null;render();return;}
   get('history-more').disabled=true;if(!append){points=[];cursor=null;render();}message('Cargando evolución…');
   try{const result=await request('/api/history/series?'+(keys.length>1?'keys='+encodeURIComponent(keys.join(',')):'key='+encodeURIComponent(key))+(append&&cursor?'&cursor='+encodeURIComponent(cursor):''));if(token!==generation)return;loadedKeys=keys;points=append?[...points,...result.points]:result.points;cursor=result.cursor;render();message(referenceOnly?'Esperando la primera captura de tus datos completos. La referencia publicada no cuenta como evolución.':(keys.length>1?'Comparando '+keys.length+' entidades':displayName(catalog.get(key))||'Evolución')+(points[0]?' · Última captura guardada: '+H.date(points[0].createdAt):''));}
   catch(error){if(token===generation)message(error.message);}
   finally{if(token===generation)get('history-more').disabled=false;}
  }
  function metricOptions(){const selected=get('history-metric').value||'score',keys=activeKeys(),e=catalog.get(selection),units=Object.keys(e?.units||{}).filter(unit=>keys.every(key=>Object.hasOwn(catalog.get(key).units,unit)));
   get('history-metric').innerHTML='<option value="score">Score general</option>'+units.map(k=>'<option value="'+H.esc(k)+'">'+H.esc(({POR:'Portería',DEF:'Defensa',MED:'Centro del campo',DEL:'Delantera',MED_ATT:'Mediocampo ofensivo',MED_DEF:'Mediocampo defensivo',ATTACK:'Ataque'}[k])||k)+'</option>').join('');get('history-metric').value=selected==='score'||units.includes(selected)?selected:'score';
  }
  async function open(){
   if(!latest&&!await load())return;
   if(referenceOnly&&!working)await initialize();
   rebuildCatalog();
   if(automatic)defaults();
   updateOptions();metricOptions();await series();
  }
  let reloading=null;
  async function reload(force=false){
   if(reloading)return reloading;
   reloading=(async()=>{
    if(loading)await loading;
    const synced=!synchronize||await synchronize();
    let refresh=force||!latest;
    if(!refresh){
     try{const page=await request('/api/history');refresh=page.items[0]?.createdAt!==(referenceOnly?undefined:latest.createdAt);}
     catch(_){refresh=true;}
    }
    const ok=!refresh||await load();
    if(isVisible())await open();
    if(!ok||!synced)message('No se pudo verificar la sincronización. Los valores de este dispositivo pueden diferir. Vuelve a intentarlo.');
   })();
   try{await reloading;}finally{reloading=null;}
  }
  get('history-pin').onclick=()=>{automatic=false;if(selection&&pinned.size<maxSeries-1)pinned.add(selection);renderSelection();message('Entidad fijada. Elige otra para comparar. Máximo '+maxSeries+' curvas.');};
  get('history-clear').onclick=()=>{automatic=false;focusedKey=null;focusedAt=null;pinned.clear();metricOptions();return series();};
  get('history-defaults').onclick=()=>{defaults();updateOptions();metricOptions();return series();};
  get('history-selection').onclick=event=>{const button=event.target?.closest?.('button'),remove=button?.dataset.historyRemove,focus=button?.dataset.historyFocus;if(remove){automatic=false;const keys=activeKeys();if(keys.length<2)return;pinned.delete(remove);if(selection===remove)selection=[...pinned][0]||keys.find(key=>key!==remove);get('history-search').value='';updateOptions();metricOptions();return series();}if(focus)return focusSeries(focus);};
  function focusSeries(key,at=null){
   if(!activeKeys().includes(key))return;automatic=false;
   const toggle=focusedKey===key&&(!at||at===focusedAt);focusedKey=toggle?null:key;focusedAt=toggle?null:at;
   if(key!==selection){pinned.delete(key);pinned.add(selection);selection=key;}
   get('history-search').value='';updateOptions();metricOptions();render();
  }
  get('history-chart').onclick=event=>{const target=event.target?.closest?.('[data-history-series]');if(target)focusSeries(target.dataset.historySeries,target.dataset.historyAt||null);};
  get('history-chart').onkeydown=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault?.();get('history-chart').onclick(event);}};
  get('history-unfocus').onclick=()=>{focusedKey=null;focusedAt=null;render();};
  if(typeof window==='object'&&typeof window.addEventListener==='function'){let resize;window.addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(()=>{if(isVisible())render();},100);},{passive:true});}
  get('history-save-current').onclick=async()=>{if(!canSaveCurrent()){message('Espera a que termine la carga, actualización o sincronización de datos.');return;}if(synchronize&&(!await synchronize()||!canSaveCurrent())){message('Comprueba la sincronización antes de guardar.');return;}await save(true);};
  get('history-kind').onchange=()=>{get('history-metric').value='score';defaults();updateOptions();metricOptions();return series();};
  get('history-search').oninput=()=>{automatic=false;const before=selection;updateOptions();if(before!==selection){metricOptions();series();}};
  get('history-entity').onchange=()=>{automatic=false;focusedKey=null;focusedAt=null;selection=get('history-entity').value;metricOptions();return series();};
  get('history-metric').onchange=()=>{defaults();updateOptions();metricOptions();return series();};get('history-more').onclick=()=>series(true);get('history-retry').onclick=()=>save();get('history-reload').onclick=()=>reload(true);
  return {load,initialize,save,open,reload,delta,get busy(){return working;},get pending(){return pending;}};
 }
 const api={create,topEntries};if(typeof module==='object'&&module.exports)module.exports=api;else root.GradaHistoryUI=api;
})(typeof window==='object'?window:globalThis);
