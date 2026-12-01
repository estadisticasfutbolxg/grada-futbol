(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,radar=node?require('./radar.js'):root.GradaRadar,leagues=node?require('./leagues.js'):root.GradaLeagues;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const profiles={all:'Todos los perfiles',DEL:'Delanteros',DEF:'Defensas centrales y otros',DEF_FB:'Laterales y carrileros',MED_ATT:'Centrocampistas ofensivos',MED_DEF:'Centrocampistas defensivos',MED:'Centrocampistas sin clasificar',POR:'Porteros'};
 const palette=['#24734c','#3268a8','#a26028','#824b98','#167982','#a33d58','#69752c','#4f5caa','#b04c30','#397e6b','#77552f','#916184','#386883','#77713c','#784f69','#4c7480','#9b632f','#5b6277'];
 const color=id=>palette[Math.max(0,leagues.list().findIndex(l=>l.id===id))%palette.length];
 const number=value=>Number.isFinite(value)?new Intl.NumberFormat('es-ES',{maximumFractionDigits:3}).format(value):'—';
 function quantile(sorted,p){const index=(sorted.length-1)*p,lower=Math.floor(index);return sorted[lower]+(sorted[Math.ceil(index)]-sorted[lower])*(index-lower);}
 function rows(model,profile='all'){
  return model.data.players.flatMap(player=>{const p=model.players.get(player);return Number.isFinite(p?.score)&&p.score>=0&&p.score<=1&&(profile==='all'||p.profileKey===profile)?[{player,profile:p}]:[];});
 }
 function histograms(model,profile='all'){
  const groups=new Map(),catalog=new Map(leagues.list().map(l=>[l.id,l.name]));for(const {player,profile:p}of rows(model,profile)){
   const id=player.league_key||model.data.metadata.league_key;if(!catalog.has(id))continue;
   if(!groups.has(id))groups.set(id,{id,name:catalog.get(id),bins:Array(10).fill(0),count:0,sum:0,values:[]});
   const g=groups.get(id);g.bins[Math.min(9,Math.floor(p.score*10))]++;g.count++;g.sum+=p.score;g.values.push(p.score);
  }
  return [...groups.values()].map(({values,...g})=>{values.sort((a,b)=>a-b);return {...g,mean:g.sum/g.count,median:quantile(values,0.5),p25:quantile(values,0.25),p75:quantile(values,0.75),p90:quantile(values,0.9),min:values[0],max:values.at(-1)};}).sort((a,b)=>a.name.localeCompare(b.name,'es'));
 }
 function axes(model,profile='all'){
  return [...new Set(rows(model,profile).flatMap(({profile:p})=>(p.displayAxes||p.axes||[]).map(a=>a.key)))].map(key=>({key,label:radar.axis(key)?.label||key})).sort((a,b)=>a.label.localeCompare(b.label,'es'));
 }
 function scatter(model,profile,x,y){
  const available=rows(model,profile),points=[];
  for(const row of available){const axes=row.profile.displayAxes||row.profile.axes||[],a=axes.find(a=>a.key===x),b=axes.find(a=>a.key===y);if(!Number.isFinite(a?.percentile)||!Number.isFinite(b?.percentile))continue;
   points.push({id:row.player.id,name:row.player.name,team:row.player.team,league:row.player.league_key||model.data.metadata.league_key,score:row.profile.score,x:a.percentile,y:b.percentile,xValue:a.value,yValue:b.value});
  }
  return {points,excluded:available.length-points.length};
 }
 function histogramHTML(groups,{hidden=new Set()}={}){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  // The axis always uses all selected groups; hiding a trace never rescales it.
  const maximum=Math.min(100,Math.max(10,Math.ceil(Math.max(...groups.flatMap(g=>g.bins.map(n=>n/g.count*100)))/10)*10)),y=value=>300-value/maximum*240;
  const grid=Array.from({length:5},(_,i)=>{const value=maximum*i/4;return '<path d="M60 '+y(value)+'H700" class="distribution-gridline"/><text x="48" y="'+(y(value)+5)+'" text-anchor="end">'+number(value)+' %</text>';}).join('');
  const ticks=Array.from({length:11},(_,i)=>'<text x="'+(60+i*64)+'" y="326" text-anchor="middle">'+number(i/10)+'</text>').join('');
  const series=groups.filter(g=>!hidden.has(g.id)).map(g=>{
   const values=g.bins.map(n=>n/g.count*100),path=values.map((v,i)=>(i?'V':'M60 ')+y(v)+'H'+(60+(i+1)*64)).join(' ');
   return '<g class="distribution-series" tabindex="0" role="img" aria-label="'+esc(g.name)+'" data-distribution-trace="'+esc(g.id)+'"><title>'+esc(g.name)+' · '+g.count+' jugadores</title><path d="'+path+'" fill="none" stroke="'+color(g.id)+'" stroke-width="2.4" stroke-linejoin="round"/>'+values.map((value,i)=>'<circle cx="'+(92+i*64)+'" cy="'+y(value)+'" r="3" fill="'+color(g.id)+'"><title>'+esc(g.name)+' · score '+number(i/10)+'–'+number((i+1)/10)+': '+g.bins[i]+' jugadores · '+number(value)+' %</title></circle>').join('')+'</g>';
  }).join('');
  const legend=groups.map(g=>'<button type="button" class="distribution-legend-item" data-distribution-series="'+esc(g.id)+'" aria-pressed="'+!hidden.has(g.id)+'"><svg width="18" height="8" aria-hidden="true"><path d="M0 4H18" stroke="'+color(g.id)+'" stroke-width="3"/></svg><span>'+esc(g.name)+'</span><small>'+g.count+'</small></button>').join('');
  return '<div class="distribution-chart-frame"><svg class="distribution-combined" viewBox="0 0 760 360" role="group" aria-label="Distribuciones de scores por liga con una escala común" data-frequency-maximum="'+maximum+'"><rect x="60" y="60" width="640" height="240" rx="8" class="distribution-plot-bg"/>'+grid+ticks+'<text x="60" y="30">Porcentaje de jugadores</text><text x="380" y="354" text-anchor="middle">Score de jugador</text>'+series+'</svg></div><div class="distribution-legend" aria-label="Ligas visibles en los gráficos">'+legend+'</div>'+(groups.some(g=>hidden.has(g.id))?'<button class="linkbtn" type="button" data-distribution-reset="true">Mostrar todas</button>':'');
 }
 function summaryHTML(groups){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  const columns=[['count','Jugadores','Número de jugadores con score'],['mean','Media','Promedio de scores'],['median','Mediana','Score central del grupo'],['p25','25 %','Aproximadamente el 25 % tiene un score inferior'],['p75','75 %','Aproximadamente el 75 % tiene un score inferior'],['p90','90 %','Umbral aproximado del 10 % con mayor score'],['min','Mínimo','Menor score disponible'],['max','Máximo','Mayor score disponible']];
  return '<div class="tablewrap"><table class="distribution-summary"><thead><tr><th scope="col">Liga o torneo</th>'+columns.map(([,label,title])=>'<th scope="col" title="'+title+'">'+label+'</th>').join('')+'</tr></thead><tbody>'+groups.map(g=>'<tr><th scope="row"><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="'+color(g.id)+'"/></svg>'+esc(g.name)+'</th>'+columns.map(([key])=>'<td>'+number(g[key])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function overviewHTML(groups){
  const count=groups.reduce((n,g)=>n+g.count,0),mean=count?groups.reduce((n,g)=>n+g.sum,0)/count:null;
  return [['Competiciones con score',groups.length],['Jugadores con score',count],['Score medio',mean]].map(([label,value])=>'<div class="distribution-kpi"><span>'+label+'</span><strong>'+number(value)+'</strong></div>').join('');
 }
 function scatterHTML(result,x,y,{hidden=new Set()}={}){
  const points=result.points.filter(p=>!hidden.has(p.league));
  if(!points.length)return '<p class="empty">No hay jugadores visibles con ambos ejes. Muestra alguna liga o prueba otro perfil.</p>';
  return '<p class="sub">'+points.length+' jugadores visibles · '+result.excluded+' sin ambos ejes. Pulsa un punto para ver su ficha.</p><div class="distribution-chart-frame"><svg class="distribution-scatter" viewBox="0 0 700 460" role="group" aria-label="'+esc(x)+' frente a '+esc(y)+'"><rect x="55" y="50" width="600" height="340" rx="8" class="distribution-plot-bg"/>'+[0,25,50,75,100].map(n=>'<path d="M55 '+(390-n*3.4)+'H655 M'+(55+n*6)+' 50V390" class="distribution-gridline"/><text x="'+(55+n*6)+'" y="411" text-anchor="middle">'+n+'</text><text x="45" y="'+(395-n*3.4)+'" text-anchor="end">'+n+'</text>').join('')+'<text x="355" y="445" text-anchor="middle">'+esc(x)+' · percentil</text><text transform="translate(15 220) rotate(-90)" text-anchor="middle">'+esc(y)+' · percentil</text>'+points.map(p=>{const label=p.name+' · '+p.team+' · '+x+': P'+Math.round(p.x)+' · '+y+': P'+Math.round(p.y)+' · score '+p.score.toFixed(3);return '<circle class="distribution-point" fill="'+color(p.league)+'" cx="'+(55+p.x*6)+'" cy="'+(390-p.y*3.4)+'" r="4.5" tabindex="0" role="button" data-analysis-player="'+esc(p.id)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></circle>';}).join('')+'</svg></div>';
 }
 const api={profiles,rows,histograms,axes,scatter,histogramHTML,summaryHTML,overviewHTML,scatterHTML};if(node)module.exports=api;else root.GradaDistributions=api;
})(typeof window==='object'?window:globalThis);
