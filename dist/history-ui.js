(function(root){
 'use strict';
 function create({document,fetcher,history:H,buildSnapshot,onChange=()=>{},leagueName=id=>id,currentRecord=()=>null,isVisible=()=>false,canSaveCurrent=()=>true}){
  const get=id=>document.getElementById(id);let latest=null,changes={},catalog=new Map(),pending=[],points=[],cursor=null,selection='',generation=0,working=false,loading=null;
  const message=text=>{get('history-message').textContent=text;};
  async function request(url,options={}){const r=await fetcher(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(120000),...options});if(!r.ok){let text;try{text=(await r.json()).error;}catch(_){}throw Error(text||'Histórico no disponible.');}return r.json();}
  function updateOptions(){
   const kind=get('history-kind').value||'player',query=(get('history-search').value||'').trim().toLocaleLowerCase('es');
   const matches=[...catalog.values()].filter(e=>e.kind===kind&&(!query||e.name.toLocaleLowerCase('es').includes(query))).sort((a,b)=>a.name.localeCompare(b.name,'es'));
   const rows=matches.slice(0,250);if(selection&&!rows.some(e=>e.key===selection)){const selected=matches.find(e=>e.key===selection);if(selected)rows.unshift(selected);else selection='';}
   selection=selection||rows[0]?.key||'';get('history-entity').innerHTML=rows.map(e=>'<option value="'+H.esc(e.key)+'"'+(e.key===selection?' selected':'')+'>'+H.esc(e.name)+'</option>').join('');get('history-entity').value=selection;get('history-entity').disabled=!rows.length;
   get('history-search-note').textContent=matches.length>250?'Se muestran 250 coincidencias. Escribe parte del nombre para encontrar una concreta.':matches.length+' entidades disponibles.';
  }
  async function load(){
   if(loading)return loading;
   loading=(async()=>{try{const result=await request('/api/history/latest');latest=result.current;changes=result.changes||{};catalog=new Map((latest?.entities||[]).map(e=>[e.key,e]));updateOptions();message(latest?'Último registro: '+H.date(latest.createdAt)+' · '+latest.entities.length+' entidades.':'El histórico comienza con la primera captura guardada.');onChange();return true;}catch(error){message(error.message);return false;}finally{loading=null;}})();return loading;
  }
  async function save(newCapture=false){
   if(working)return false;working=true;get('history-retry').hidden=true;get('history-save-current').disabled=true;
   try{
    message('Preparando la instantánea…');
    if(loading)await loading;
    if(newCapture){
     if(pending.length>=4)throw Error('Quedan cuatro registros pendientes. Reintenta el guardado antes de otra captura histórica.');
     const snapshot=await buildSnapshot(text=>message(text)),present=new Set(snapshot.entities.map(e=>e.key));
     for(const old of catalog.values())if(!present.has(old.key))snapshot.entities.push({...old,score:null,units:Object.fromEntries(Object.keys(old.units).map(k=>[k,null])),members:[],missing:['Fuera de la captura actual']});
     H.validate(snapshot);pending.push(snapshot);
    }
    while(pending.length){await request('/api/history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pending[0])});pending.shift();}
    await load();if(isVisible())await open();get('history-save-status').textContent='Histórico guardado en la web. Las variaciones comparan con el registro anterior.';return true;
   }catch(error){message(error.message);get('history-save-status').textContent='No se pudo guardar el histórico. Reintenta en Evolución sin cerrar esta pestaña; los datos actuales se conservan.';get('history-retry').hidden=false;return false;}
   finally{working=false;get('history-save-current').disabled=false;}
  }
  function delta(key,value,leagues,unit=null,profile=null){
   const entry=catalog.get(key),recorded=unit?entry?.units[unit]:entry?.score;
   if(!latest||latest.modelHash!==H.modelHash||[...latest.leagues].sort().join('|')!==[...leagues].sort().join('|')||!Number.isFinite(value)||!Number.isFinite(recorded)||Math.abs(value-recorded)>1e-10||profile&&profile!==entry?.profile)return '';
   const d=unit?changes[key]?.units?.[unit]:changes[key];return d?H.deltaHTML({...d,reason:d.reason+' · Captura '+H.date(latest.createdAt)}):'';
  }
  function metricPoint(p){const unit=get('history-metric').value;if(!unit||unit==='score')return p;return {...p,entry:p.entry?{...p.entry,score:p.entry.units[unit]??null}:null};}
  function renderCurrent(){
   const live=currentRecord(selection),saved=latest?.entities.find(e=>e.key===selection),unit=get('history-metric').value,actual=live?.entry;
   const value=e=>unit&&unit!=='score'?e?.units?.[unit]??null:e?.score??null;
   if(!actual){get('history-current').innerHTML='<p class="note">Esta entidad no está disponible en los datos cargados de esta sesión. El histórico se conserva.</p>';get('history-save-current').hidden=true;return;}
   const a={...actual,score:value(actual)},b=saved?{...saved,score:value(saved)}:null,change=H.change(live,latest,a,b);
   const same=Number.isFinite(change.value)&&Math.abs(change.value)<1e-10;
   get('history-current').innerHTML='<div><span>Score actual · esta sesión</span><strong>'+H.fmt(a.score)+'</strong></div><div><span>Último guardado'+(latest?' · '+H.esc(H.date(latest.createdAt)):'')+'</span><strong>'+H.fmt(b?.score)+'</strong></div><div><span>Diferencia con el guardado</span>'+H.deltaHTML(change)+'</div><p class="note">'+(same?'El score coincide con el último registro guardado.':'El estado cargado y el guardado son distintos o no son comparables. Los puntos del gráfico son capturas guardadas. Puedes registrar el estado actual conservando los anteriores.')+'</p>';
   get('history-save-current').hidden=false;get('history-save-current').disabled=working||!canSaveCurrent();
  }
  function render(){
   renderCurrent();
   const rows=[...points].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)),plot=rows.map(metricPoint);
   get('history-chart').innerHTML=H.seriesChart(plot);
   get('history-table').innerHTML='<div class="tablewrap"><table><thead><tr><th>Score</th><th>Cambio</th><th>Captura · Madrid</th><th>Perfil / sistema</th><th>Minutos</th><th>Datos y composición</th></tr></thead><tbody>'+plot.map((p,i)=>{const a=p.entry,previous=plot[i-1],d=H.change(p,previous,a,previous?.entry),original=rows[i].entry;
    const sources=p.sources.map(s=>leagueName(s.league)+' · '+s.source+': '+H.date(s.capturedAt)+(s.fieldsFrom?' (campos '+H.date(s.fieldsFrom)+' — '+H.date(s.fieldsTo)+')':'')).join('; ');
    const members=original?.members?.map(m=>'<li>'+H.esc(m.role)+' · '+H.esc(m.name)+' · '+H.fmt(m.score)+'</li>').join('')||'';
    return '<tr><td class="highlight">'+H.fmt(a?.score)+'</td><td>'+H.deltaHTML(d)+'</td><td>'+H.esc(H.date(p.createdAt))+'</td><td>'+H.esc(original?original.formation==='—'?({POR:'Portero',DEF:'Defensa',DEF_FB:'Lateral',DEL:'Delantero',MED:'Mediocampo general',MED_ATT:'Mediocampo ofensivo',MED_DEF:'Mediocampo defensivo','team.minutes_weighted_mean':'Equipo'}[original.profile]||original.profile):original.formation:'Fuera de la captura')+'</td><td>'+(original?.minutes??'—')+'</td><td><details><summary>Ver datos'+(members?' y once':'')+'</summary><p class="note">'+H.esc(sources)+'</p><p class="note">Modelo '+H.esc(p.modelHash.slice(0,12))+' · '+p.leagues.length+' competiciones.</p>'+(original?.missing.length?'<p>'+H.esc(original.missing.join(', '))+'</p>':'')+(members?'<ul>'+members+'</ul>':'')+'</details></td></tr>';
   }).reverse().join('')+'</tbody></table></div>';
   get('history-more').hidden=!cursor;
   if(plot.length<2)get('history-series-note').textContent='Esta es la primera captura. La evolución y sus cambios aparecerán al guardar otra actualización.';
   else get('history-series-note').textContent='Escala fija de 0 a 1. Los huecos y los cambios de modelo, perfil o cobertura cortan la línea. Un cambio también puede deberse a nuevos jugadores en la referencia o a otra alineación.';
  }
  async function series(append=false){
   const token=++generation,key=selection;if(!key){points=[];cursor=null;render();return;}
   get('history-more').disabled=true;if(!append){points=[];cursor=null;render();}message('Cargando evolución…');
   try{const result=await request('/api/history/series?key='+encodeURIComponent(key)+(append&&cursor?'&cursor='+encodeURIComponent(cursor):''));if(token!==generation)return;points=append?[...points,...result.points]:result.points;cursor=result.cursor;render();message(catalog.get(key)?.name||'Evolución');}
   catch(error){if(token===generation)message(error.message);}
   finally{if(token===generation)get('history-more').disabled=false;}
  }
  function metricOptions(){const selected=get('history-metric').value||'score',e=catalog.get(selection);get('history-metric').innerHTML='<option value="score">Score general</option>'+Object.keys(e?.units||{}).map(k=>'<option value="'+H.esc(k)+'">'+H.esc(({POR:'Portería',DEF:'Defensa',MED:'Centro del campo',DEL:'Delantera',MED_ATT:'Mediocampo ofensivo',MED_DEF:'Mediocampo defensivo',ATTACK:'Ataque'}[k])||k)+'</option>').join('');get('history-metric').value=selected==='score'||Object.hasOwn(e?.units||{},selected)?selected:'score';}
  async function open(){if(!latest&&!await load())return;updateOptions();metricOptions();await series();}
  get('history-save-current').onclick=async()=>{if(!canSaveCurrent()){message('Espera a que termine la actualización de datos.');return;}await save(true);};
  get('history-kind').onchange=()=>{selection='';updateOptions();metricOptions();series();};
  get('history-search').oninput=()=>{const before=selection;updateOptions();if(before!==selection){metricOptions();series();}};
  get('history-entity').onchange=()=>{selection=get('history-entity').value;metricOptions();series();};
  get('history-metric').onchange=render;get('history-more').onclick=()=>series(true);get('history-retry').onclick=()=>save();get('history-reload').onclick=async()=>{await load();await open();};
  return {load,save,open,delta,get pending(){return pending;}};
 }
 const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.GradaHistoryUI=api;
})(typeof window==='object'?window:globalThis);
