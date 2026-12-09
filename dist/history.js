(function(root){
 'use strict';
 const schema=1,modelHash='__GRADA_SCORE_MODEL_HASH__';
 const kinds={player:'Jugadores',team:'Equipos',ideal:'Onces ideales',nation:'Selecciones'};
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
   if(!exact(e,['key','kind','name','scope','score','profile','minutes','units','members','formation','missing'])||!keyPattern.test(e.key)||!e.key.startsWith(e.kind+':')||keys.has(e.key)||!Object.hasOwn(kinds,e.kind)||!text(e.name,250)||!keyPattern.test(e.scope)||!score(e.score)||!text(e.profile,80)||e.minutes!==null&&(!finite(e.minutes)||e.minutes<0||e.minutes>1000000)||!plain(e.units)||Object.keys(e.units).length>20||Object.entries(e.units).some(([k,v])=>!keyPattern.test(k)||!score(v))||!Array.isArray(e.members)||e.members.length>11||!text(e.formation,40)||!Array.isArray(e.missing)||e.missing.length>20||e.missing.some(v=>!text(v,100)))throw Error('Score o entidad inválidos.');
   keys.add(e.key);
   for(const p of e.members)if(!exact(p,['key','name','role','score'])||!keyPattern.test(p.key)||!text(p.name,250)||!text(p.role,80)||!score(p.score))throw Error('Composición inválida.');
   if(new Set(e.members.map(p=>p.key)).size!==e.members.length)throw Error('Jugador repetido en el once.');
   if(['ideal','nation'].includes(e.kind)&&e.score!==null&&(e.members.length!==11||e.members.some(p=>p.score===null)||Math.abs(e.score-e.members.reduce((n,p)=>n+p.score,0)/11)>1e-10))throw Error('Score de once incoherente.');
  }
  return s;
 }
 function change(current,previous,a,b){
  if(!previous||!b)return {value:null,reason:'Primera captura'};
  if(current.modelHash!==previous.modelHash)return {value:null,reason:'Cambió el modelo'};
  if(current.season!==previous.season)return {value:null,reason:'Otra temporada'};
  if([...current.leagues].sort().join('|')!==[...previous.leagues].sort().join('|'))return {value:null,reason:'Cambió la cobertura'};
  if(a?.profile!==b.profile)return {value:null,reason:'Cambió el perfil'};
  if(!finite(a?.score))return {value:null,reason:'Score no disponible'};
  if(!finite(b.score))return {value:null,reason:'Score recuperado'};
  return {value:a.score-b.score,reason:'Respecto a la captura anterior'};
 }
 function deltaHTML(delta){
  if(!delta)return '';
  const n=delta.value;if(!finite(n))return '<small class="history-delta history-neutral" title="'+esc(delta.reason)+'">'+esc(delta.reason)+'</small>';
  const sign=Math.abs(n)<.0005?'=':n>0?'+':'−',style=Math.abs(n)<.0005?'neutral':n>0?'up':'down';
  return '<small class="history-delta history-'+style+'" title="'+esc(delta.reason)+'">'+sign+(sign==='='?' sin cambio visible':fmt(Math.abs(n)))+'</small>';
 }
 const palette=Object.freeze(['#236347','#2563a6','#a44173','#9a620c','#7050ac','#087e85']);
 function comparisonChart(series){
  const groups=series.slice(0,6),all=groups.flatMap(s=>s.points);if(!all.length)return '<p class="empty">Todavía no hay capturas para esta selección.</p>';
  const width=860,height=300,left=55,right=25,top=22,bottom=52,times=all.map(p=>Date.parse(p.createdAt)),min=Math.min(...times),max=Math.max(...times),x=t=>left+(max===min ? .5 : (t-min)/(max-min))*(width-left-right),y=v=>top+(1-v)*(height-top-bottom);
  let lines='',dots='';
  groups.forEach((group,index)=>{const color=/^#[0-9a-f]{6}$/i.test(group.color||'')?group.color:palette[index],rows=[...group.points].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
   rows.forEach((p,i)=>{const a=p.entry;if(!finite(a?.score))return;const px=x(Date.parse(p.createdAt)),py=y(a.score),previous=rows[i-1],d=previous&&change(p,previous,a,previous.entry);
    if(previous&&finite(previous.entry?.score)&&finite(d.value))lines+='<line data-history-series="'+esc(group.key)+'" stroke="'+color+'" class="'+(groups.length===1&&d.value<0?'history-fall':'history-rise')+'" x1="'+x(Date.parse(previous.createdAt))+'" y1="'+y(previous.entry.score)+'" x2="'+px+'" y2="'+py+'"/>';
    dots+='<circle data-history-series="'+esc(group.key)+'" fill="'+color+'" cx="'+px+'" cy="'+py+'" r="5" tabindex="0"><title>'+esc((group.name?group.name+' · ':'')+date(p.createdAt)+' · '+fmt(a.score)+(d?' · '+d.reason:''))+'</title></circle>';
   });
  });
  const grid=[0,.25,.5,.75,1].map(v=>'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(left-12)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v.toLocaleString('es-ES')+'</text>').join('');
  return '<svg class="history-chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="Evolución comparada del score de cero a uno. La tabla muestra valores y cambios."><g class="history-grid">'+grid+'</g><g class="history-line">'+lines+'</g><g class="history-points">'+dots+'</g><text x="'+left+'" y="'+(height-16)+'">'+esc(date(new Date(min).toISOString()))+'</text><text text-anchor="end" x="'+(width-right)+'" y="'+(height-16)+'">'+esc(date(new Date(max).toISOString()))+'</text></svg>';
 }
 function seriesChart(points){return comparisonChart([{key:'single',name:'',points}]);}
 const api={schema,modelHash,kinds,playerKey,teamKey,validate,change,deltaHTML,seriesChart,comparisonChart,palette,fmt,date,esc};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.GradaHistory=api;
})(typeof window==='object'?window:globalThis);
