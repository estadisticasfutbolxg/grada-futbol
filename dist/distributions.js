(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports,radar=node?require('./radar.js'):root.GradaRadar,leagues=node?require('./leagues.js'):root.GradaLeagues;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const profiles={all:'Todos los perfiles',DEL:'Delanteros',DEF:'Defensas centrales y otros',DEF_FB:'Laterales y carrileros',MED_ATT:'Centrocampistas ofensivos',MED_DEF:'Centrocampistas defensivos',MED:'Centrocampistas sin clasificar',POR:'Porteros'};
 function rows(model,profile='all'){
  return model.data.players.flatMap(player=>{const p=model.players.get(player);return Number.isFinite(p?.score)&&p.score>=0&&p.score<=1&&(profile==='all'||p.profileKey===profile)?[{player,profile:p}]:[];});
 }
 function histograms(model,profile='all'){
  const groups=new Map(),catalog=new Map(leagues.list().map(l=>[l.id,l.name]));for(const {player,profile:p}of rows(model,profile)){
   const id=player.league_key||model.data.metadata.league_key;if(!catalog.has(id))continue;
   if(!groups.has(id))groups.set(id,{id,name:catalog.get(id),bins:Array(10).fill(0),count:0,sum:0});
   const g=groups.get(id);g.bins[Math.min(9,Math.floor(p.score*10))]++;g.count++;g.sum+=p.score;
  }
  return [...groups.values()].map(g=>({...g,mean:g.sum/g.count})).sort((a,b)=>a.name.localeCompare(b.name,'es'));
 }
 function axes(model,profile='all'){
  return [...new Set(rows(model,profile).flatMap(({profile:p})=>(p.displayAxes||p.axes||[]).map(a=>a.key)))].map(key=>({key,label:radar.axis(key)?.label||key})).sort((a,b)=>a.label.localeCompare(b.label,'es'));
 }
 function scatter(model,profile,x,y){
  const available=rows(model,profile),points=[];
  for(const row of available){const axes=row.profile.displayAxes||row.profile.axes||[],a=axes.find(a=>a.key===x),b=axes.find(a=>a.key===y);if(!Number.isFinite(a?.percentile)||!Number.isFinite(b?.percentile))continue;
   points.push({id:row.player.id,name:row.player.name,team:row.player.team,score:row.profile.score,x:a.percentile,y:b.percentile,xValue:a.value,yValue:b.value});
  }
  return {points,excluded:available.length-points.length};
 }
 function histogramHTML(groups){
  if(!groups.length)return '<p class="empty">No hay scores disponibles para esta selección.</p>';
  const maximum=Math.max(...groups.flatMap(g=>g.bins.map(n=>n/g.count)),0.01);
  return '<div class="tablewrap"><table><thead><tr><th>Liga o torneo</th><th>Jugadores</th><th>Score medio</th><th>Reparto de scores · 0 a 1</th></tr></thead><tbody>'+groups.map(g=>'<tr><th>'+esc(g.name)+'</th><td>'+g.count+'</td><td>'+g.mean.toFixed(3).replace('.',',')+'</td><td><svg class="distribution-bars" viewBox="0 0 240 86" role="img" aria-label="Distribución de scores en '+esc(g.name)+'">'+g.bins.map((n,i)=>{const h=n/g.count/maximum*60,text=(i/10).toFixed(1)+'–'+((i+1)/10).toFixed(1)+': '+n+' jugadores ('+(n/g.count*100).toFixed(1)+' %)';return '<rect tabindex="0" x="'+(i*24+1)+'" y="'+(62-h)+'" width="21" height="'+Math.max(h,1)+'" fill="'+(n?'#39764b':'#dce5dc')+'"><title>'+text+'</title></rect>';}).join('')+'<text x="0" y="81">0</text><text x="218" y="81">1</text></svg></td></tr>').join('')+'</tbody></table></div>';
 }
 function scatterHTML(result,x,y){
  if(!result.points.length)return '<p class="empty">No hay jugadores con ambos ejes disponibles. Prueba otro perfil o cambia los ejes.</p>';
  return '<p class="sub">'+result.points.length+' jugadores · '+result.excluded+' sin ambos ejes. Pulsa un punto para ver su ficha.</p><svg class="distribution-scatter" viewBox="0 0 700 460" role="group" aria-label="'+esc(x)+' frente a '+esc(y)+'">'+[0,25,50,75,100].map(n=>'<path d="M55 '+(390-n*3.4)+'H655 M'+(55+n*6)+' 50V390" stroke="#dce5dc"/><text x="'+(55+n*6)+'" y="411" text-anchor="middle">'+n+'</text><text x="45" y="'+(395-n*3.4)+'" text-anchor="end">'+n+'</text>').join('')+'<text x="355" y="445" text-anchor="middle">'+esc(x)+'</text><text transform="translate(15 220) rotate(-90)" text-anchor="middle">'+esc(y)+'</text>'+result.points.map(p=>{const label=p.name+' · '+p.team+' · '+x+': P'+Math.round(p.x)+' · '+y+': P'+Math.round(p.y)+' · score '+p.score.toFixed(3);return '<circle class="distribution-point" cx="'+(55+p.x*6)+'" cy="'+(390-p.y*3.4)+'" r="4" tabindex="0" role="button" data-analysis-player="'+esc(p.id)+'" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></circle>';}).join('')+'</svg>';
 }
 const api={profiles,rows,histograms,axes,scatter,histogramHTML,scatterHTML};if(node)module.exports=api;else root.GradaDistributions=api;
})(typeof window==='object'?window:globalThis);
