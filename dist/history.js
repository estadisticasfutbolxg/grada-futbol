(function(root){
 'use strict';
 const schema=1,modelHash='__GRADA_SCORE_MODEL_HASH__';
 const kinds={player:'Jugadores',team:'Equipos',ideal:'Onces ideales',nation:'Selecciones',league:'Ligas'};
 const finite=Number.isFinite,score=v=>v===null||finite(v)&&v>=0&&v<=1;
 const keyPattern=/^[A-Za-z0-9:@._-]{1,180}$/;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=v=>finite(v)?new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}).format(v):'—';
 const date=v=>new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'}).format(new Date(v));
 function playerKey(p){const id=p.sourceRecords?.FotMob?.id;return /^\d{1,12}$/.test(String(id))?'player:'+id+(p.identityConflict?':'+p.pos:''):'player:unlinked:'+p.id;}
 function teamKey(p,scope){const id=p.sourceRecords?.FotMob?.id;return /^\d{1,12}$/.test(String(id))?'team:'+id+'@'+scope:null;}
 function plain(o){return o&&typeof o==='object'&&!Array.isArray(o);}
 function text(v,max=180){return typeof v==='string'&&v.length>0&&v.length<=max&&![...v].some(c=>c.charCodeAt(0)<32);}
 function exact(o,allowed){return plain(o)&&Object.keys(o).every(k=>allowed.includes(k));}
 function validate(s){
  if(!exact(s,['schema','id','createdAt','season','modelHash','leagues','expectedLeagues','sources','entities','storedAt'])||s.schema!==schema||!/^\d{4}\/\d{2}$/.test(s.season)||!/^\d{4}-\d\d-\d\dT.*Z$/.test(s.createdAt)||!finite(Date.parse(s.createdAt))||!/^[a-f0-9]{64}$/.test(s.modelHash)||!/^[a-f0-9-]{36}$/.test(s.id))throw Error('Instantánea inválida.');
  for(const field of ['leagues','expectedLeagues'])if(!Array.isArray(s[field])||!s[field].length||s[field].length>40||new Set(s[field]).size!==s[field].length||s[field].some(id=>!text(id,60)||!keyPattern.test(id)))throw Error('Cobertura inválida.');
  if(s.leagues.some(id=>!s.expectedLeagues.includes(id))||!Array.isArray(s.sources)||s.sources.length>120||!Array.isArray(s.entities)||!s.entities.length||s.entities.length>16000)throw Error('Cobertura inválida.');
  for(const source of s.sources)if(!exact(source,['league','source','capturedAt','profilesAt','fieldsFrom','fieldsTo','matches'])||!s.leagues.includes(source.league)||!['ESPN','FotMob'].includes(source.source)||!finite(Date.parse(source.capturedAt))||['fieldsFrom','fieldsTo'].some(k=>source[k]!==undefined&&!finite(Date.parse(source[k])))||source.profilesAt!==null&&!finite(Date.parse(source.profilesAt))||source.matches!==null&&(!Number.isInteger(source.matches)||source.matches<0||source.matches>3000))throw Error('Fuente inválida.');
  if(new Set(s.sources.map(c=>c.league+':'+c.source)).size!==s.sources.length||s.leagues.some(id=>!['ESPN','FotMob'].every(source=>s.sources.some(c=>c.league===id&&c.source===source))))throw Error('Fuentes incompletas.');
  const keys=new Set();
  for(const e of s.entities){
   if(e.kind==='league')throw Error('Las ligas se derivan de los equipos; no se guardan por separado.');
   if(!exact(e,['key','kind','name','scope','score','profile','minutes','units','members','formation','missing'])||!keyPattern.test(e.key)||!e.key.startsWith(e.kind+':')||keys.has(e.key)||!Object.hasOwn(kinds,e.kind)||!text(e.name,250)||!keyPattern.test(e.scope)||!score(e.score)||!text(e.profile,80)||e.minutes!==null&&(!finite(e.minutes)||e.minutes<0||e.minutes>1000000)||!plain(e.units)||Object.keys(e.units).length>20||Object.entries(e.units).some(([k,v])=>!keyPattern.test(k)||!score(v))||!Array.isArray(e.members)||e.members.length>11||!text(e.formation,40)||!Array.isArray(e.missing)||e.missing.length>20||e.missing.some(v=>!text(v,100)))throw Error('Score o entidad inválidos.');
   keys.add(e.key);
   for(const p of e.members)if(!exact(p,['key','name','role','score'])||!keyPattern.test(p.key)||!text(p.name,250)||!text(p.role,80)||!score(p.score))throw Error('Composición inválida.');
   if(new Set(e.members.map(p=>p.key)).size!==e.members.length)throw Error('Jugador repetido en el once.');
   if(['ideal','nation'].includes(e.kind)&&e.score!==null&&(e.members.length!==11||e.members.some(p=>p.score===null)||Math.abs(e.score-e.members.reduce((n,p)=>n+p.score,0)/11)>1e-10))throw Error('Score de once incoherente.');
  }
  return s;
 }
 function leagueEntries(snapshot,catalog){
  return catalog.filter(l=>l.division===1&&l.kind!=='tournament'&&snapshot.leagues.includes(l.id)&&snapshot.entities.some(e=>e.kind==='team'&&e.scope===l.id)).map(l=>{
   const teams=snapshot.entities.filter(e=>e.kind==='team'&&e.scope===l.id),keys=[...new Set(teams.flatMap(e=>Object.keys(e.units)))];
   const valid=unit=>teams.filter(e=>finite(unit?e.units[unit]:e.score));
   const mean=rows=>rows.length?rows.reduce((n,e)=>n+e.value,0)/rows.length:null;
   const rows=valid(),coverage=rows.map(e=>e.key).sort().join('|');
   return {key:'league:'+l.id,kind:'league',name:l.name,scope:l.id,score:mean(rows.map(e=>({value:e.score}))),profile:'league.club_mean.v1',minutes:null,
    units:Object.fromEntries(keys.map(k=>[k,mean(valid(k).map(e=>({value:e.units[k]})))])),members:[],formation:'—',coverage,
    unitCoverage:Object.fromEntries(keys.map(k=>[k,valid(k).map(e=>e.key).sort().join('|')])),
    missing:[rows.length+'/'+l.teams+' equipos con score',...keys.map(k=>k+': '+valid(k).length+'/'+l.teams+' equipos con dato')]};
  });
 }
 function withLeagues(snapshot,catalog){return snapshot?{...snapshot,entities:[...snapshot.entities,...leagueEntries(snapshot,catalog)]}:null;}
 function change(current,previous,a,b){
  if(!previous||!b)return {value:null,reason:'Primera captura'};
  if(current.modelHash!==previous.modelHash)return {value:null,reason:'Cambió el modelo'};
  if(current.season!==previous.season)return {value:null,reason:'Otra temporada'};
  if([...current.leagues].sort().join('|')!==[...previous.leagues].sort().join('|'))return {value:null,reason:'Cambió la cobertura'};
  if(a?.profile!==b.profile)return {value:null,reason:'Cambió el perfil'};
  if(a?.kind==='league'&&a.coverage!==b.coverage)return {value:null,reason:'Cambió la cobertura de equipos'};
  if(!finite(a?.score))return {value:null,reason:'Score no disponible'};
  if(!finite(b.score))return {value:null,reason:'Score recuperado'};
  return {value:a.score-b.score,reason:'Respecto a la captura anterior'};
 }
 function scoreMovements(current,previous){
  const movements={player:{up:[],down:[]},team:{up:[],down:[]}};
  const older=new Map(previous.entities.map(entry=>[entry.key,entry]));
  for(const entry of current.entities){
   const group=movements[entry.kind];
   if(!group)continue;
   const prior=older.get(entry.key);
   const {value}=change(current,previous,entry,prior);
   if(!finite(value)||Math.abs(value)<.0005)continue;
   group[value>0?'up':'down'].push({key:entry.key,name:entry.name,previous:prior.score,score:entry.score,delta:value});
  }
  for(const group of Object.values(movements)){
   for(const direction of ['up','down']){
    group[direction].sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.name.localeCompare(b.name,'es')||a.key.localeCompare(b.key));
    group[direction]=group[direction].slice(0,10);
   }
  }
  return movements;
 }
 function scoreMovementsHTML(current,previous){
  const movements=scoreMovements(current,previous);
  const caption='Cambio desde justo antes de actualizar. Usa el score general de todas las competiciones cargadas.';
  function table(title,rows,direction){
   const content=rows.map(({name,previous,score,delta})=>'<tr><th scope="row">'+esc(name)+'</th><td>'+fmt(previous)+'</td><td>'+fmt(score)+'</td><td class="history-'+direction+'">'+(delta>0?'+':'−')+fmt(Math.abs(delta))+'</td></tr>').join('');
   return '<section><h4>'+title+'</h4>'+(rows.length?'<div class="tablewrap"><table><thead><tr><th scope="col">Nombre</th><th scope="col">Antes</th><th scope="col">Ahora</th><th scope="col">Cambio</th></tr></thead><tbody>'+content+'</tbody></table></div>':'<p class="note">Sin cambios comparables.</p>')+'</section>';
  }
  return '<section class="refresh-score-movements"><h3>Mayores cambios de score</h3><p class="note">'+caption+'</p><div class="refresh-score-grid">'+Object.entries(movements).map(([kind,group])=>table(kinds[kind]+' · mayores subidas',group.up,'up')+table(kinds[kind]+' · mayores bajadas',group.down,'down')).join('')+'</div></section>';
 }
 function deltaHTML(delta){
  if(!delta)return '';
  const n=delta.value;if(!finite(n))return '<small class="history-delta history-neutral" title="'+esc(delta.reason)+'">'+esc(delta.reason)+'</small>';
  const sign=Math.abs(n)<.0005?'=':n>0?'+':'−',style=Math.abs(n)<.0005?'neutral':n>0?'up':'down';
  return '<small class="history-delta history-'+style+'" title="'+esc(delta.reason)+'">'+sign+(sign==='='?' sin cambio visible':fmt(Math.abs(n)))+'</small>';
 }
 const palette=Object.freeze(['#236347','#2563a6','#a44173','#9a620c','#7050ac','#087e85']);
 function chartScale(values){
  const valid=values.filter(v=>finite(v)&&v>=0&&v<=1);if(!valid.length)return {min:0,max:1,ticks:[0,.25,.5,.75,1]};
  const low=Math.min(...valid),high=Math.max(...valid),pad=Math.max(.005,(high-low)*.12),a=Math.max(0,low-pad),b=Math.min(1,high+pad),raw=(b-a)/4,power=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(v=>v*power>=raw)*power;
  const round=v=>Number(v.toFixed(12)),min=round(Math.max(0,Math.floor(a/step)*step)),max=round(Math.min(1,Math.ceil(b/step)*step)),ticks=[];
  for(let n=min;n<=max+step/100;n+=step)ticks.push(round(Math.min(n,max)));
  if(ticks.at(-1)!==max)ticks.push(max);return {min,max,ticks};
 }
 const patterns=Object.freeze(['','9 5','2 5','10 4 2 4','12 5','4 3']);
 function seriesPattern(color,index=0){const found=palette.indexOf(color);return patterns[found<0?index%patterns.length:found];}
 function comparisonChart(series,{width=860,highlight=null}={}){
  const groups=series.slice(0,6),all=groups.flatMap(s=>s.points);if(!all.length)return '<p class="empty">Todavía no hay capturas para esta selección.</p>';
  width=Math.max(260,Math.min(860,width));const compact=width<650,height=compact?420:350,left=compact?45:65,right=compact?126:190,top=30,bottom=62,edge=width-right;
  // The live column is categorical. Its markers have no invented date and
  // never extend the historical time scale or count as a saved observation.
  const showCurrent=groups.some(g=>finite(g.current?.entry?.score));
  const historyEdge=showCurrent?edge-(compact?28:48):edge;
  const scale=chartScale([...all,...groups.map(g=>g.current)].map(p=>p?.entry?.score));
  const times=all.map(p=>Date.parse(p.createdAt)),min=Math.min(...times),max=Math.max(...times);
  const x=t=>left+(max===min ? .5 : (t-min)/(max-min))*(historyEdge-left);
  const y=v=>top+(scale.max-v)/(scale.max-scale.min)*(height-top-bottom);
  const liveBand=showCurrent?'<g class="history-live-band"><rect x="'+(historyEdge+8)+'" width="'+(edge-historyEdge)+'" y="'+top+'" height="'+(height-top-bottom)+'" rx="8"/><text x="'+edge+'" y="19" text-anchor="middle">Actual</text></g>':'';
  let lines='',dots='';const ends=[];
  groups.forEach((group,index)=>{const color=/^#[0-9a-f]{6}$/i.test(group.color||'')?group.color:palette[index],pattern=seriesPattern(color,index),state=highlight?(highlight===group.key?' history-series-active':' history-series-muted'):'',rows=[...group.points].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
   rows.forEach((p,i)=>{const a=p.entry;if(!finite(a?.score))return;const px=x(Date.parse(p.createdAt)),py=y(a.score),previous=rows[i-1],d=previous&&change(p,previous,a,previous.entry);
    if(previous&&finite(previous.entry?.score)&&finite(d.value))lines+='<line data-history-series="'+esc(group.key)+'" stroke="'+color+'" stroke-dasharray="'+pattern+'" class="history-curve'+state+'" x1="'+x(Date.parse(previous.createdAt))+'" y1="'+y(previous.entry.score)+'" x2="'+px+'" y2="'+py+'"/>';
    dots+='<circle data-history-series="'+esc(group.key)+'" fill="'+color+'" class="history-dot'+state+'" data-history-at="'+esc(p.createdAt)+'" cx="'+px+'" cy="'+py+'" r="4" tabindex="0" role="button" aria-label="'+esc((group.name||'Score')+' · '+date(p.createdAt)+' · '+fmt(a.score)+'; tocar para destacar')+'"><title>'+esc((group.name?group.name+' · ':'')+date(p.createdAt)+' · '+fmt(a.score)+(d?' · '+d.reason:''))+'</title></circle>';
   });
   const last=rows.filter(p=>finite(p.entry?.score)).at(-1),live=group.current,value=live?.entry?.score;
   if(finite(value)){
    const py=y(value),previous=rows.at(-1),label=esc(group.name+' · Actual '+fmt(value));
    if(previous&&finite(change(live,previous,live.entry,previous.entry).value)){
     lines+='<path class="history-live-link'+state+'" stroke="'+color+'" d="M'+x(Date.parse(previous.createdAt))+','+y(previous.entry.score)+' L'+edge+','+py+'"/>';
    }
    dots+='<path class="history-live-dot'+state+'" data-history-series="'+esc(group.key)+'" data-history-at="current" fill="'+color+'" d="M'+edge+','+(py-7)+' l7,7 -7,7 -7,-7 Z" tabindex="0" role="button" aria-label="'+label+'"><title>'+label+'</title></path>';
    ends.push({key:group.key,name:group.name,color,pattern,state,last:live,y:py,current:true});
   }else if(last)ends.push({key:group.key,name:group.name||'Score',color,pattern,state,last,y:y(last.entry.score),unavailable:!!group.current});
  });
  // Separate labels only; never move a point or its data coordinate.
  ends.sort((a,b)=>a.y-b.y);ends.forEach((e,i)=>{e.labelY=Math.max(top+12,e.y,i?ends[i-1].labelY+40:top+12);});
  for(let i=ends.length-1;i>=0;i--)ends[i].labelY=Math.min(ends[i].labelY,i===ends.length-1?height-bottom-12:ends[i+1].labelY-40);
  const labels=ends.map(e=>{const limit=compact?14:25,name=e.name.length>limit?e.name.slice(0,limit-1)+'…':e.name,px=e.current?edge:x(Date.parse(e.last.createdAt)),py=e.y,lx=edge+14,old=!e.current&&(e.unavailable||Date.parse(e.last.createdAt)<max);
   const when=e.current?'Actual':date(e.last.createdAt);
   return '<g class="history-end-label'+e.state+'" data-history-series="'+esc(e.key)+'" tabindex="0" role="button" aria-label="'+esc(e.name+' · '+fmt(e.last.entry.score)+(old?' · último dato anterior':'')+(e.current?' · actual':'')+'; tocar para destacar')+'"><title>'+esc(e.name+' · '+when+' · '+fmt(e.last.entry.score))+'</title><path class="history-label-leader" d="M'+px+','+py+' L'+(edge+6)+','+py+' L'+(lx-3)+','+e.labelY+'"/><path class="history-label-swatch" stroke="'+e.color+'" stroke-dasharray="'+e.pattern+'" d="M'+lx+','+(e.labelY-10)+' h22"/><text class="history-end-name" x="'+lx+'" y="'+(e.labelY+4)+'">'+esc(name)+'</text><text class="history-end-value" x="'+lx+'" y="'+(e.labelY+19)+'">'+fmt(e.last.entry.score)+(e.current?' · actual':old?' · anterior':'')+'</text></g>';
  }).join('');
  const grid=scale.ticks.map(v=>'<line x1="'+left+'" x2="'+edge+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(left-9)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v.toLocaleString('es-ES',{maximumFractionDigits:4})+'</text>').join('');
  const axisDate=(time,at,anchor)=>'<text class="history-axis-date" x="'+at+'" y="'+(height-35)+'" text-anchor="'+anchor+'"><tspan x="'+at+'">'+esc(new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',timeZone:'Europe/Madrid'}).format(new Date(time)))+'</tspan><tspan x="'+at+'" dy="16">'+esc(new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'}).format(new Date(time)))+'</tspan></text>';
  return '<svg class="history-chart" data-layout="'+(compact?'compact':'wide')+'" data-score-min="'+scale.min+'" data-score-max="'+scale.max+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Evolución comparada del score. Eje ajustado de '+scale.min.toLocaleString('es-ES',{maximumFractionDigits:4})+' a '+scale.max.toLocaleString('es-ES',{maximumFractionDigits:4})+'. Nombres junto a cada curva; toca un punto o nombre para destacarla."><rect class="history-plot-background" x="'+left+'" y="'+top+'" width="'+(edge-left)+'" height="'+(height-top-bottom)+'" rx="10"/><g class="history-grid">'+grid+'</g>'+liveBand+'<g class="history-line">'+lines+'</g><g class="history-points">'+dots+'</g><g class="history-end-labels">'+labels+'</g>'+(min===max?axisDate(min,x(min),'middle'):axisDate(min,left,'start')+axisDate(max,historyEdge,historyEdge-left<96?'middle':'end'))+'</svg>';
 }
 function seriesChart(points){return comparisonChart([{key:'single',name:'',points}]);}
 const api={schema,modelHash,kinds,playerKey,teamKey,validate,leagueEntries,withLeagues,change,scoreMovements,scoreMovementsHTML,deltaHTML,seriesChart,comparisonChart,chartScale,seriesPattern,palette,fmt,date,esc};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.GradaHistory=api;
})(typeof window==='object'?window:globalThis);
