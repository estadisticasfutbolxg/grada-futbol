(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,radar=node?require('./radar.js'):root.GradaRadar,leagues=node?require('./leagues.js'):root.GradaLeagues,branding=node?require('./branding.js'):root.GradaBranding;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const profiles={all:'Todos los perfiles',DEL:'Delanteros',DEF:'Defensas centrales y otros',DEF_FB:'Laterales y carrileros',MED_ATT:'Centrocampistas ofensivos',MED_DEF:'Centrocampistas defensivos',MED:'Centrocampistas sin clasificar',POR:'Porteros'};
 const palette=['#24734c','#3268a8','#a26028','#824b98','#167982','#a33d58','#69752c','#4f5caa','#b04c30','#397e6b','#77552f','#916184','#386883','#77713c','#784f69','#4c7480','#9b632f','#5b6277'];
 function competitionName(id){const all=leagues.list(),item=all.find(l=>l.id===id);return item?item.name+(all.some(l=>l.id!==id&&l.name===item.name)?' · '+(branding.country(id)?.name||id):''):id||'';}
 const color=id=>palette[Math.max(0,leagues.list().findIndex(l=>l.id===id))%palette.length];
 const number=value=>Number.isFinite(value)?new Intl.NumberFormat('es-ES',{maximumFractionDigits:3}).format(value):'—';
 function quantile(sorted,p){const index=(sorted.length-1)*p,lower=Math.floor(index);return sorted[lower]+(sorted[Math.ceil(index)]-sorted[lower])*(index-lower);}
 function rows(model,profile='all'){
  return model.data.players.flatMap(player=>{const p=model.players.get(player);return Number.isFinite(p?.score)&&p.score>=0&&p.score<=1&&(profile==='all'||p.profileKey===profile)?[{player,profile:p}]:[];});
 }
 function histograms(model,profile='all'){
  const groups=new Map(),catalog=new Map(leagues.list().map(l=>[l.id,competitionName(l.id)]));
  for(const {player,profile:p}of rows(model,profile)){
   // Combined views preserve one minutes sample for each competition played.
   const samples=player.competitionBreakdown||[{competition:player.league_key||model.data.metadata.league_key,minutes:player.minutes}];
   for(const {competition:id,minutes} of samples){
    if(!catalog.has(id))continue;
    if(!groups.has(id))groups.set(id,{id,name:catalog.get(id),bins:Array(10).fill(0),count:0,sum:0,values:[],minutes:0,weightedTotal:0});
    const group=groups.get(id);
    group.bins[Math.min(9,Math.floor(p.score*10))]++;
    group.count++;
    group.sum+=p.score;
    group.values.push(p.score);
    if(Number.isFinite(minutes)&&minutes>0){
     group.minutes+=minutes;
     group.weightedTotal+=p.score*minutes;
    }
   }
  }
  return [...groups.values()].map(({values,...g})=>{
   values.sort((a,b)=>a-b);
   return {...g,mean:g.sum/g.count,weightedMean:g.minutes?g.weightedTotal/g.minutes:null,median:quantile(values,0.5),p25:quantile(values,0.25),p75:quantile(values,0.75),p90:quantile(values,0.9),min:values[0],max:values.at(-1)};
  }).sort(groupOrder);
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
 const scoreNumber=value=>Number.isFinite(value)?String(Math.round(value*1000)):'—';
 const groupOrder=(a,b)=>(b.weightedMean??-1)-(a.weightedMean??-1)||a.name.localeCompare(b.name,'es')||a.id.localeCompare(b.id);
 const frequencyMaximum=groups=>Math.min(100,Math.max(10,Math.ceil(Math.max(0,...groups.flatMap(g=>g.bins.map(n=>n/g.count*100)))/10)*10));
 function legendHTML(groups,{hidden=new Set()}={}){
  const legend=[...groups].sort(groupOrder).map(g=>'<button type="button" class="distribution-legend-item" data-distribution-series="'+esc(g.id)+'" aria-pressed="'+!hidden.has(g.id)+'"><svg width="18" height="8" aria-hidden="true"><path d="M0 4H18" stroke="'+color(g.id)+'" stroke-width="3"/></svg><span>'+esc(g.name)+'</span><small>'+g.count+'</small></button>').join('');
  return '<div class="distribution-legend" aria-label="Ligas visibles en los gráficos">'+legend+'</div>'+(groups.some(g=>hidden.has(g.id))?'<button class="linkbtn" type="button" data-distribution-reset="true">Mostrar todas</button>':'');
 }
 function histogramHTML(groups,{hidden=new Set(),legend=true}={}){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  const ordered=[...groups].sort(groupOrder),visible=ordered.filter(g=>!hidden.has(g.id)),height=96+visible.length*42,x=value=>230+value*600,bottom=height-40;
  const grid=Array.from({length:11},(_,i)=>'<path d="M'+x(i/10)+' 26V'+bottom+'" class="distribution-gridline"/><text x="'+x(i/10)+'" y="'+(bottom+24)+'" text-anchor="middle">'+scoreNumber(i/10)+'</text>').join('');
  const rows=visible.map((g,i)=>{
   const y=49+i*42,description=g.name+' · '+g.count+' jugadores · mediana '+scoreNumber(g.median)+' · media ponderada por minutos '+scoreNumber(g.weightedMean)+' · mitad central '+scoreNumber(g.p25)+' a '+scoreNumber(g.p75)+' · mínimo '+scoreNumber(g.min)+' · máximo '+scoreNumber(g.max);
   const mean=Number.isFinite(g.weightedMean)?'<circle cx="'+x(g.weightedMean)+'" cy="'+y+'" r="4" fill="white" stroke="'+color(g.id)+'" stroke-width="3"/>':'';
   return '<g class="distribution-boxplot-row" tabindex="0" role="img" aria-label="'+esc(description)+'" data-distribution-trace="'+esc(g.id)+'"><title>'+esc(description)+'</title><text x="12" y="'+(y-2)+'" class="distribution-boxplot-name">'+esc(g.name)+'</text><text x="12" y="'+(y+14)+'" class="distribution-row-sub">'+g.count+' jugadores</text><line x1="'+x(g.min)+'" x2="'+x(g.max)+'" y1="'+y+'" y2="'+y+'" stroke="'+color(g.id)+'" stroke-width="1.5"/><path d="M'+x(g.min)+' '+(y-5)+'v10 M'+x(g.max)+' '+(y-5)+'v10" fill="none" stroke="'+color(g.id)+'"/><rect x="'+x(g.p25)+'" y="'+(y-9)+'" width="'+((g.p75-g.p25)*600)+'" height="18" rx="3" fill="'+color(g.id)+'" fill-opacity=".2" stroke="'+color(g.id)+'"/>'+mean+'<text x="885" y="'+(y+5)+'" text-anchor="end" class="distribution-boxplot-median">'+scoreNumber(g.weightedMean)+'</text></g>';
  }).join('');
  return '<div class="distribution-chart-frame"><svg class="distribution-combined" viewBox="0 0 910 '+height+'" role="group" aria-label="Comparación de scores por liga: media ponderada, mitad central y rango" data-score-min="0" data-score-max="1"><rect x="230" y="26" width="600" height="'+(bottom-26)+'" rx="8" class="distribution-plot-bg"/>'+grid+'<text x="12" y="18">Competición</text><text x="885" y="18" text-anchor="end">Media pond.</text>'+rows+(visible.length?'':'<text x="530" y="47" text-anchor="middle">Activa alguna liga en la leyenda</text>')+'</svg></div><p class="sub distribution-boxplot-key">El punto marca la media ponderada por minutos. La banda contiene la mitad central de los jugadores. Los extremos muestran el mínimo y el máximo.</p>'+(legend?legendHTML(ordered,{hidden}):'');
 }
 function heatmapHTML(groups,{hidden=new Set()}={}){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  const visible=[...groups].filter(g=>!hidden.has(g.id)).sort(groupOrder),maximum=frequencyMaximum(groups);
  if(!visible.length)return '<p class="empty">Muestra alguna liga en la leyenda para comparar sus tramos.</p>';
  const headers=Array.from({length:10},(_,i)=>'<th scope="col">'+scoreNumber(i/10)+'–'+scoreNumber((i+1)/10)+'</th>').join('');
  const rows=visible.map(g=>'<tr><th scope="row">'+esc(g.name)+'<small>'+g.count+' jugadores</small></th>'+g.bins.map((n,i)=>{
   const percentage=n/g.count*100,level=percentage===0?0:Math.min(5,Math.max(1,Math.ceil(percentage/maximum*5))),label=g.name+' · score '+scoreNumber(i/10)+'–'+scoreNumber((i+1)/10)+' · '+n+' de '+g.count+' jugadores · '+new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(percentage)+' %';
   return '<td class="distribution-frequency frequency-level-'+level+'" title="'+esc(label)+'" data-frequency="'+percentage+'">'+new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(percentage)+' %</td>';
  }).join('')+'</tr>').join('');
  return '<p class="sub">Más oscuro significa más jugadores en ese tramo. Cada fila suma el 100 %. Escala de color común: 0–'+number(maximum)+' %.</p><div class="tablewrap"><table class="distribution-heatmap" data-frequency-maximum="'+maximum+'"><thead><tr><th scope="col">Score / competición</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
 }
 function teamLinesHTML(model,{hidden=new Set()}={}){
  const rows=(model.data.teams||[]).flatMap(team=>{
   const league=team.league_key||model.data.metadata?.league_key,summary=model.overall?.teams?.get(String(team.id));
   return !hidden.has(league)&&Number.isFinite(team.matches)&&team.matches>=5&&Number.isFinite(summary?.area)&&summary.area>=0&&summary.area<=1?[{team,summary}]:[];
  }).sort((a,b)=>b.summary.area-a.summary.area||a.team.name.localeCompare(b.team.name,'es')||String(a.team.id).localeCompare(String(b.team.id))).slice(0,20);
  if(!rows.length)return '<p class="empty">No hay equipos visibles con score disponible y al menos 5 partidos.</p>';
  const columns=[['POR','Portería'],['DEF','Defensa'],['MED','Mediocampo'],['DEL','Delantera']];
  function scoreCell(summary){
   const score=summary?.area,known=summary?.validPlayers,total=summary?.totalPlayers,coverage=Number.isInteger(known)&&Number.isInteger(total)?known+'/'+total+' jugadores':'Cobertura no disponible',valid=Number.isFinite(score)&&score>=0&&score<=1,level=valid?Math.min(5,Math.floor(score*5)):null;
   return '<td class="team-line-score '+(valid?'team-line-level-'+level:'team-line-pending')+'" title="'+esc(coverage)+'"><strong>'+scoreNumber(score)+'</strong><small>'+esc(coverage)+'</small></td>';
  }
  return '<p class="sub">Hasta 20 equipos por score general, con al menos 5 partidos. Cada línea usa los mismos scores de sus jugadores, ponderados por minutos. Pulsa un equipo para ver quiénes cuentan. El filtro de perfil de jugador no cambia estas líneas.</p><div class="tablewrap"><table class="distribution-team-lines"><thead><tr><th scope="col">Score general</th><th scope="col">Equipo</th>'+columns.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows.map(({team,summary})=>'<tr>'+scoreCell(summary)+'<th scope="row"><button type="button" class="namebtn" data-analysis-team="'+esc(team.id)+'">'+esc(team.name)+'</button><small>'+esc(competitionName(team.league_key||model.data.metadata?.league_key)||team.league||'')+'</small></th>'+columns.map(([key])=>scoreCell(model.units?.get(key)?.teams?.get(String(team.id)))).join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function summaryHTML(groups){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  const columns=[['weightedMean','Media ponderada','Score medio ponderado por minutos en esa competición'],['count','Jugadores','Número de jugadores con score'],['mean','Media simple','Promedio de scores con el mismo peso por jugador'],['median','Mediana','Score central del grupo'],['p25','25 %','Aproximadamente el 25 % tiene un score inferior'],['p75','75 %','Aproximadamente el 75 % tiene un score inferior'],['p90','90 %','Umbral aproximado del 10 % con mayor score'],['min','Mínimo','Menor score disponible'],['max','Máximo','Mayor score disponible']];
  return '<div class="tablewrap"><table class="distribution-summary"><thead><tr><th scope="col">Liga o torneo</th>'+columns.map(([key,label,title])=>'<th scope="col"'+(key==='weightedMean'?' aria-sort="descending"':'')+' title="'+title+'">'+label+'</th>').join('')+'</tr></thead><tbody>'+[...groups].sort(groupOrder).map(g=>'<tr><th scope="row"><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="'+color(g.id)+'"/></svg>'+esc(g.name)+'</th>'+columns.map(([key])=>'<td>'+(key==='weightedMean'?'<strong>'+scoreNumber(g[key])+'</strong>':key==='count'?number(g[key]):scoreNumber(g[key]))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function overviewHTML(groups){
  const count=groups.reduce((sum,g)=>sum+g.count,0);
  const minutes=groups.reduce((sum,g)=>sum+g.minutes,0);
  const mean=minutes?groups.reduce((sum,g)=>sum+g.weightedTotal,0)/minutes:null;
  return [['Competiciones con score',groups.length],['Fichas con score',count],['Media ponderada',mean]].map(([label,value])=>'<div class="distribution-kpi"><span>'+label+'</span><strong>'+(label==='Media ponderada'?scoreNumber(value):number(value))+'</strong></div>').join('');
 }
 function scatterHTML(result,x,y,{hidden=new Set(),viewport:requested}={}){
  const view=(node?require('./chart-zoom.js'):root.GradaChartZoom).viewport(requested),points=result.points.filter(p=>!hidden.has(p.league));
  if(!points.length)return '<p class="empty">No hay jugadores visibles con ambos ejes. Muestra alguna liga o prueba otro perfil.</p>';
  const windowPoints=points.filter(p=>p.x>=view.x0&&p.x<=view.x1&&p.y>=view.y0&&p.y<=view.y1),px=value=>55+(value-view.x0)/(view.x1-view.x0)*600,py=value=>390-(value-view.y0)/(view.y1-view.y0)*340;
  const ticks=Array.from({length:5},(_,i)=>{const a=view.x0+(view.x1-view.x0)*i/4,b=view.y0+(view.y1-view.y0)*i/4;return '<path d="M55 '+py(b)+'H655 M'+px(a)+' 50V390" class="distribution-gridline"/><text x="'+px(a)+'" y="411" text-anchor="middle">'+number(a)+'</text><text x="45" y="'+(py(b)+5)+'" text-anchor="end">'+number(b)+'</text>';}).join('');
  const dots=windowPoints.map(p=>{const label=p.name+' · '+p.team+' · '+x+': P'+number(p.x)+' · '+y+': P'+number(p.y)+' · score '+scoreNumber(p.score);return '<circle class="distribution-point" fill="'+color(p.league)+'" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="4.5" tabindex="0" role="button" data-analysis-player="'+esc(p.id)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></circle>';}).join('');
  const listed=[...windowPoints].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'es')).slice(0,50),list=listed.length?'<details class="distribution-window-list"><summary>Ver jugadores de esta ventana · '+listed.length+' de '+windowPoints.length+'</summary><p class="sub">Ordenados por score. Esta lista permite elegir jugadores cuyos puntos coinciden. Acerca más para reducir la selección.</p><div class="tablewrap"><table><thead><tr><th>Score</th><th>Jugador</th><th>Equipo</th><th>'+esc(x)+' · percentil</th><th>'+esc(y)+' · percentil</th></tr></thead><tbody>'+listed.map(p=>'<tr><td>'+scoreNumber(p.score)+'</td><td><button class="namebtn" data-analysis-player="'+esc(p.id)+'">'+esc(p.name)+'</button></td><td>'+esc(p.team)+'</td><td>'+number(p.x)+'</td><td>'+number(p.y)+'</td></tr>').join('')+'</tbody></table></div></details>':'';
  return '<p class="sub">'+windowPoints.length+' jugadores en esta ventana de '+points.length+' visibles · '+result.excluded+' sin ambos ejes.</p><div class="distribution-chart-frame"><svg class="distribution-scatter" viewBox="0 0 700 460" tabindex="0" role="group" aria-label="'+esc(x)+' frente a '+esc(y)+'; gráfico con zoom" data-x-min="'+view.x0+'" data-x-max="'+view.x1+'" data-y-min="'+view.y0+'" data-y-max="'+view.y1+'"><defs><clipPath id="distribution-scatter-window"><rect x="55" y="50" width="600" height="340"/></clipPath></defs><rect x="55" y="50" width="600" height="340" rx="8" class="distribution-plot-bg"/>'+ticks+'<text x="355" y="445" text-anchor="middle">'+esc(x)+' · percentil</text><text transform="translate(15 220) rotate(-90)" text-anchor="middle">'+esc(y)+' · percentil</text><g clip-path="url(#distribution-scatter-window)">'+dots+'</g></svg></div>'+list;
 }

 const ageBands=[
  {id:'0-20',label:'Hasta 20',min:0,max:20},
  {id:'21-23',label:'21–23',min:21,max:23},
  {id:'24-26',label:'24–26',min:24,max:26},
  {id:'27-29',label:'27–29',min:27,max:29},
  {id:'30-32',label:'30–32',min:30,max:32},
  {id:'33+',label:'33 o más',min:33,max:Infinity},
 ];
 const months=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
 function birthGroups(model,profile,getBirth,hidden=new Set()){
  const ages=ageBands.map(band=>({label:band.label,players:[]}));
  const birthMonths=months.map(label=>({label,players:[]}));
  let missing=0;
  for(const {player,profile:p} of rows(model,profile)){
   const samples=player.competitionBreakdown||[{competition:player.league_key||model.data.metadata?.league_key,minutes:player.minutes}];
   const visible=samples.filter(sample=>!hidden.has(sample.competition));
   if(!visible.length)continue;
   const birth=getBirth(player);
   if(!birth||!Number.isInteger(birth.age)||birth.age<0||player.identityConflict){missing++;continue;}
   const minutes=visible.reduce((sum,sample)=>sum+(Number.isFinite(sample.minutes)&&sample.minutes>0?sample.minutes:0),0);
   const item={age:birth.age,score:p.score,minutes,id:player.id,name:player.name};
   const ageIndex=ageBands.findIndex(band=>birth.age>=band.min&&birth.age<=band.max);
   ages[ageIndex].players.push(item);
   birthMonths[birth.month-1]?.players.push(item);
  }
  for(const group of [...ages,...birthMonths]){
   group.minutes=group.players.reduce((sum,player)=>sum+player.minutes,0);
   group.weightedCount=group.players.filter(player=>player.minutes>0).length;
   group.weightedMean=group.minutes?group.players.reduce((sum,player)=>sum+player.score*player.minutes,0)/group.minutes:null;
  }
  return {ages,birthMonths,missing};
 }
 function weightedBar(group){
  const value=group.weightedMean;
  return '<svg class="age-track" viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true"><rect y="9" width="1000" height="2" fill="#dbe6df"/>'+
   (Number.isFinite(value)?'<rect width="'+value*1000+'" y="5" height="10" rx="4" fill="#087151"/>':'')+'</svg>';
 }
 function sampleLabel(group){
  return group.weightedCount+' de '+group.players.length+' jugadores con minutos válidos · '+number(group.minutes)+' minutos';
 }
 function monthHTML(groups,missing){
  const rows=groups.map(group=>'<tr><th scope="row">'+esc(group.label)+'</th><td>'+weightedBar(group)+'</td><td><strong>'+scoreNumber(group.weightedMean)+'</strong></td><td>'+group.players.length+'</td><td>'+number(group.minutes)+'</td></tr>').join('');
  return '<div class="tablewrap"><table class="birth-month-chart"><thead><tr><th>Mes</th><th>Score · 0–1000</th><th>Media pond.</th><th>Jugadores</th><th>Minutos</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
   (missing?'<p class="sub">'+missing+' jugadores con score y sin fecha verificada.</p>':'');
 }
 function ageHTML({groups,missing},selected=-1){
  const all=groups.flatMap(g=>g.players),points=groups[selected]?.players||all;
  if(!all.length)return '<p class="empty">Sin jugadores con edad y score para esta selección.</p>';
  const min=Math.min(...all.map(p=>p.age)),max=Math.max(...all.map(p=>p.age));
  const x=a=>min===max?371:54+634*(a-min)/(max-min),y=s=>265-240*s;
  const grid=Array.from({length:6},(_,i)=>'<path d="M54 '+y(i/5)+'H688" stroke="#d7e3db"/><text x="44" y="'+(y(i/5)+4)+'" text-anchor="end">'+i*200+'</text>').join('');
  const steps=Math.min(10,max-min);
  const ticks=Array.from({length:steps+1},(_,i)=>{const a=min+Math.round((max-min)*i/(steps||1));return '<text x="'+x(a)+'" y="286" text-anchor="middle">'+a+'</text>';}).join('');
  const dots=points.map(p=>'<circle data-age-id="'+esc(p.id)+'" cx="'+x(p.age)+'" cy="'+y(p.score)+'" r="4"><title>'+esc(p.name)+' · '+p.age+' años · '+scoreNumber(p.score)+' puntos</title></circle>').join('');
  const chart='<div class="age-canvas"><svg viewBox="-30 -12 756 340" role="img" aria-label="Score de 0 a 1000 por edad en años"><text x="54" y="14">Score</text>'+grid+ticks+dots+'<text x="371" y="311" text-anchor="middle">Edad en años</text></svg></div>';
  const ranges=groups.map((group,i)=>'<button type="button" class="age-band" data-band="'+i+'" aria-pressed="'+(selected===i)+'" title="'+esc(sampleLabel(group))+'"'+(group.players.length?'':' disabled')+'><span>'+group.label+'</span>'+weightedBar(group)+'<strong>'+scoreNumber(group.weightedMean)+'</strong><span>'+group.players.length+'</span></button>').join('');
  const leaders=[...points].sort((a,b)=>b.score-a.score).slice(0,5).map(p=>'<button type="button" class="age-leader" data-age-id="'+esc(p.id)+'"><strong>'+scoreNumber(p.score)+'</strong> '+esc(p.name)+' · '+p.age+' años</button>').join('');
  return '<p class="sub">'+points.length+' jugadores · '+(groups[selected]?.label||'Todas las edades')+' · '+missing+' sin edad verificada en la selección general. Pulsa una franja para aislarla o vuelve a pulsarla para ver todas.</p><div class="age-grid">'+chart+'<div><div class="age-band age-head"><span>Edad</span><span>0 — 1000</span><span>Media pond.</span><span>Jug.</span></div>'+ranges+'<p class="sub">La barra muestra la media ponderada por minutos en las competiciones visibles.</p></div></div><h3>Mejores scores de la selección</h3><div class="age-leaders">'+leaders+'</div>';
 }
 const api={ageBands,months,birthGroups,ageHTML,monthHTML,profiles,rows,histograms,axes,scatter,legendHTML,histogramHTML,heatmapHTML,teamLinesHTML,summaryHTML,overviewHTML,scatterHTML};if(node)module.exports=api;else root.GradaDistributions=api;
})(typeof window==='object'?window:globalThis);
