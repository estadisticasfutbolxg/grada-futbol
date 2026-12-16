(function(root) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const numberFormat = new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
  const dateFormat = new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Madrid'});
  const format = value => numberFormat.format(value);
  function penaltyNote(record,metadata,profile){
    const info=profile.fairPlay;
    if(!Number.isSafeInteger(info.penaltiesCommitted))return '';
    if(info.penaltiesStatus!=='verified')return '<p class="sub fairplay-note">Penaltis cometidos: '+info.penaltiesCommitted+' · sin ajuste: faltan minutos propios suficientes (mínimo '+profile.minimumMinutes+' min). No se toman los minutos de otras métricas.</p>';
    const source=provenance(record.penaltySample||record,'penaltiesCommitted',metadata);
    return '<p class="sub fairplay-note">Penaltis cometidos: '+info.penaltiesCommitted+' · '+format(info.penaltiesMinutes)+' min propios · '+format(info.penaltiesPer90)+' /90 · descuento adicional '+format(info.penaltiesPenaltyFraction*100)+' %. Un penalti pesa '+info.penaltyWeight+' amarillas (la mitad de una roja). '+(info.cardsStatus!=='verified'?'Tarjetas sin ajuste por falta de muestra; factor aplicado '+format(info.factor)+'. ':'')+'Se suman infracciones y tarjetas como consecuencias distintas: los totales no permiten identificar si son de la misma jugada. '+esc(source?.text||'FotMob')+'</p>';
  }
  function fairPlayNote(record,metadata,profile){
    const info=profile?.fairPlay;if(!info)return '';
    if(info.penaltiesStatus==='verified'&&info.cardsStatus!=='verified')return penaltyNote(record,metadata,profile);
    if(info.status!=='verified'){
      const reason=info.status==='insufficient_sample'?'muestra propia insuficiente':info.status==='incompatible_sample'?'amarillas y rojas de muestras diferentes':'faltan tarjetas verificadas';
      return '<p class="sub fairplay-note">Juego limpio sin ajuste: '+esc(reason)+'. Se conserva la base del score.</p>'+penaltyNote(record,metadata,profile);
    }
    const sample=record.disciplineSample||record,coverage=info.contexts?.yellowCards?.coverage;
    const fixed=n=>new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}).format(n),penalty=numberFormat.format(info.penaltyFraction*100),yellow=provenance(sample,'yellowCards',metadata),red=provenance(sample,'redCards',metadata),source=yellow?.date===red?.date?yellow?.text:'Amarillas: '+yellow?.text+'; rojas: '+red?.text;
    return '<p class="sub fairplay-note">Juego limpio: '+info.yellowCards+(info.yellowCards===1?' amarilla y ':' amarillas y ')+info.redCards+(info.redCards===1?' roja · ':' rojas · ')+format(info.weightedCardsPer90)+' puntos de tarjetas /90 · descuento total '+penalty+' %. '+
      (Number.isFinite(profile.baseScore)?'Base del score '+fixed(profile.baseScore)+' × factor '+fixed(info.factor)+' ≈ score '+fixed(profile.score)+'. ':'')+
      'Descuento por amarillas: '+format(info.yellowPenaltyFraction*100)+' %; por rojas: '+format(info.redPenaltyFraction*100)+' % antes del mínimo de score 0. '+
      'Una roja pesa como '+info.redWeight+' amarillas; penalización lineal de '+format(info.yellowPenaltyPer90*100)+' % por punto /90. Pesos propios de GRADA. '+
      'No estima sanciones cumplidas ni minutos en inferioridad. '+esc(source||info.source)+' · muestra emparejada de ambas tarjetas.'+(coverage&&coverage.known<coverage.total?' Ajuste parcial: '+coverage.known+'/'+coverage.total+' competiciones con ambas tarjetas verificadas.':'')+'</p>'+penaltyNote(record,metadata,profile);
  }
  function attackNote(record,metadata,profile){
    const attack=profile.attack;
    if(!attack)return '';
    const entries=attack.entries.map(metric=>{
      const label=root.GradaRadar.axis(metric.key).label;
      if(metric.percentile===null)return '<li>'+esc(label)+' · sin dato o muestra válida para el score</li>';
      const info=provenance(record,metric.key,metadata,'90');
      return '<li>'+esc(label)+' · '+format(metric.value)+' · P'+format(metric.percentile)+' · '+format(metric.weight*100)+' % del score base'+(info?' <small title="'+esc(info.text)+'">'+esc(info.label)+'</small>':'')+'</li>';
    });
    return '<details><summary>Aporte ofensivo · '+format(attack.usedWeight*100)+' % de la base (máx. '+format(attack.maxWeight*100)+' %)</summary><p class="sub">Goles, asistencias, xG y xA por 90. Se comparan con jugadores de la misma posición'+(record.pos==='DEF'?', con laterales y otros defensas en grupos distintos':'')+'. El peso de las métricas sin muestra válida pasa al radar. Pesos Fantasy aprobados: LaLiga 2026/27, '+esc(dateFormat.format(new Date(root.GradaRadar.weightCalibration.modelGeneratedAt)))+'. Cada métrica tiene peso propio; se usa la magnitud del coeficiente repartido sobre todos los predictores, incluidos minutos y extras. El resto conserva el radar anterior; el ajuste de juego limpio permanece. Aplicación a todas las competiciones por perfil, sin recalibración automática ni validación específica fuera de LaLiga.</p><ul>'+entries.join('')+'</ul></details>';
  }
  function provenance(record,key,metadata,unit='total') {
    const ctx = root.GradaMetrics.context(record,key,unit), source = ctx?.source || record.fieldSources?.[key];
    if (!source) return null;
    const date = ctx?.captured_at || metadata.sources?.[source]?.imported_at || metadata.imported_at;
    const when = dateFormat.format(new Date(date));
    const differentMatches = typeof ctx?.matches === 'number' && ctx.matches !== record.matches;
    const componentCaptures=Object.entries(ctx?.componentCaptures||{}).filter(([,value])=>Number.isFinite(Date.parse(value)));
    const differentCaptures=new Set(componentCaptures.map(([,value])=>Date.parse(value))).size>1;
    const componentNames={goals:'goles',assists:'asistencias',xg:'xG',xa:'xA',shots:'tiros',conceded:'goles recibidos',xga:'xG recibidos'};
    const valuesNote=ctx?.fromSourceRecord?' · componentes originales de '+source+': '+Object.entries(ctx.componentValues||{}).map(([key,value])=>(componentNames[key]||key)+' '+format(value)).join('; '):'';
    const freshnessNote=ctx?.selection?.method==='goal_sample_freshness_v1'?' · '+(ctx.selection.basis==='more_matches'?'muestra más completa':'recuento posterior con la misma cobertura')+'; sustituye al dato de '+ctx.selection.preferred_source:'';
    const captureNote=differentCaptures?' · misma muestra declarada; consultas por componente: '+componentCaptures.map(([key,value])=>(componentNames[key]||key)+' '+dateFormat.format(new Date(value))).join('; '):'';
    const method=ctx?.derived==='zero_shot_xg'?' · xG = 0 derivado de cero tiros y cero goles verificados, de la misma muestra':ctx?.derived==='same_source_difference'?' · diferencia calculada con componentes de la misma muestra':ctx?.derived==='same_source_ratio'?' · cociente calculado con componentes de la misma muestra':ctx?.derived==='goals_prevented_identity'?' · xGOT = goles evitados + goles recibidos sin autogoles':ctx?.derived==='keeper_shotmap'?' · suma del mapa de tiros del portero':ctx?.derived==='player_shotmap'?' · recuento del mapa completo de tiros del jugador':ctx?.derived==='profile_counts'?' · cálculo con recuentos publicados':ctx?.derived==='same_source_per90'?' · tasa /90 con recuento y minutos de esta misma fuente':'';
    return {source,date,matches:ctx?.matches ?? null,label:source+(differentMatches?' · '+ctx.matches+' PJ':''),
      text:source+' · captura '+when+' (Madrid)'+(typeof ctx?.matches === 'number'?' · '+ctx.matches+' PJ de origen':'')+(typeof ctx?.minutes==='number'?' · '+format(ctx.minutes)+(ctx.minutes_derived==='team_nominal_90'?' min nominales de equipo (90 × PJ de esta fuente)':' min de origen'):ctx?.minutes===null?' · sin minutos de esta fuente para calcular /90':'')+(typeof ctx?.reportedPer90==='number'?(ctx.aggregation?' · tasa /90 agregada con minutos propios':' · tasa /90 publicada por el proveedor'):'')+(ctx?.coverage?' · '+ctx.coverage.known+'/'+ctx.coverage.total+' competiciones con dato':'')+(ctx?.aggregation==='minutes_weighted_percentage'?' · media ponderada por minutos, sin reconstruir porcentajes globales':'')+method+captureNote+valuesNote+freshnessNote+(Number.isFinite(ctx?.pairedConceded)?' · '+ctx.pairedConceded+' goles sin autogoles en la muestra xGOT':'')};
  }
  function sourceMark(record,key,metadata,unit='total') {
    const info = provenance(record,key,metadata,unit);
    return info ? '<small class="metric-source" title="'+esc(info.text)+'">'+esc(info.label)+'</small>' : '';
  }
  function scoreGraphic(profile){
    const sectors=root.GradaRadar.scoreSectors(profile);
    if(!sectors.length)return '';
    const palette=['#246349','#477e83','#8a713d','#526f95','#855e76','#5a7c51','#a06246','#627887','#72713d','#675d87'];
    const cx=210,cy=200,outer=100,inner=43,point=(r,a)=>[cx+r*Math.cos(a),cy+r*Math.sin(a)];
    const short=label=>label.replace('Tiros a puerta','A puerta').replace('Regates logrados','Regates').replace('Recuperaciones','Recup.').replace('Intercepciones','Intercep.').replace('Pases precisos','Pases').replace('Eficacia vs xGOT','Efic. xGOT');
    const wrap=label=>{const rows=[''];for(const word of short(label).split(' ')){const last=rows.length-1;if(rows[last]&&(rows[last]+' '+word).length>12)rows.push(word);else rows[last]+=(rows[last]?' ':'')+word;}return rows;};
    let angle=-Math.PI/2;
    const pieces=sectors.map((sector,i)=>{const start=angle;angle+=2*Math.PI*sector.weight;const mid=(start+angle)/2;return {...sector,color:palette[i%palette.length],start,end:angle,mid,side:Math.cos(mid)>=0?1:-1,rows:wrap(sector.label),y:point(126,mid)[1]};});
    for(const side of [-1,1]){
      const labels=pieces.filter(p=>p.side===side).sort((a,b)=>a.y-b.y);
      labels.forEach((p,i)=>{p.y=Math.max(26,p.y,i?labels[i-1].y+Math.max(32,(labels[i-1].rows.length+p.rows.length)*7+8):26);});
      for(let i=labels.length-1;i>=0;i--)labels[i].y=Math.min(labels[i].y,i===labels.length-1?374:labels[i+1].y-Math.max(32,(labels[i+1].rows.length+labels[i].rows.length)*7+8));
    }
    function path(p,r){const a=point(r,p.start),b=point(r,p.end),c=point(inner,p.end),d=point(inner,p.start),large=p.weight>.5?1:0;return 'M'+a.join(',')+' A'+r+','+r+' 0 '+large+' 1 '+b.join(',')+' L'+c.join(',')+' A'+inner+','+inner+' 0 '+large+' 0 '+d.join(',')+' Z';}
    const paths=pieces.map(p=>{
      const r=Math.sqrt(inner*inner+(outer*outer-inner*inner)*p.performance),text=p.label+' · peso '+format(p.weight*100)+' % · aporte '+new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(p.contribution)+(p.joint?' · incluye interacción con ejes vecinos':''),a=point(outer+4,p.mid),b=point(outer+13,p.mid),x=cx+p.side*122;
      const label=p.rows.map((row,i)=>'<tspan x="'+x+'" dy="'+(i?14:0)+'">'+esc(row)+'</tspan>').join('');
      return '<g class="score-sector" data-score-key="'+esc(p.key)+'" data-weight="'+p.weight+'" data-contribution="'+p.contribution+'" tabindex="0" role="img" aria-label="'+esc(text)+'"><title>'+esc(text)+'</title><path class="score-sector-track" d="'+path(p,outer)+'" fill="'+p.color+'"/>'+(p.performance>0?'<path class="score-sector-fill" data-score-radius="'+r+'" d="'+path(p,r)+'" fill="'+p.color+'"/>':'')+'<path class="score-callout" d="M'+a.join(',')+' L'+b.join(',')+' L'+(x-p.side*5)+','+p.y+'"/><text class="score-sector-name" x="'+x+'" y="'+(p.y-(p.rows.length-1)*7+4)+'" text-anchor="'+(p.side===1?'start':'end')+'">'+label+'</text></g>';
    }).join('');
    const rings=[.25,.5,.75,1].map(v=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+Math.sqrt(inner*inner+(outer*outer-inner*inner)*v)+'"/>').join('');
    const cards=pieces.map(p=>'<li><svg class="score-swatch" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="'+p.color+'"/></svg><div><b>'+esc(p.label)+'</b><span>Peso '+format(p.weight*100)+' % · aporta '+new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(p.contribution)+'</span></div></li>').join('');
    return '<div class="score-weighted"><div class="score-graphic-heading"><span>ASÍ SE FORMA SU SCORE</span><p>Cada porción es una medida de su perfil.</p></div><svg class="score-ring" viewBox="0 0 420 400" role="img" aria-label="Aportaciones al score. El ancho indica el peso; el área coloreada respecto al anillo completo equivale al score."><g class="score-ring-grid">'+rings+'</g>'+paths+'<circle class="score-ring-center" cx="'+cx+'" cy="'+cy+'" r="'+(inner-2)+'"/><text class="score-ring-value" x="'+cx+'" y="'+(cy-1)+'" text-anchor="middle">'+new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}).format(profile.score)+'</text><text class="score-ring-caption" x="'+cx+'" y="'+(cy+17)+'" text-anchor="middle">SCORE</text></svg><details><summary>Pesos y aportaciones</summary><p class="score-graphic-note">Porción más ancha: mayor peso. Más área coloreada: mayor aportación. Incluye el ajuste por juego limpio. Los ejes no ofensivos comparten parte de su aporte con los vecinos.</p><ul class="score-breakdown">'+cards+'</ul></details></div>';
  }
  // The radar already orients each percentile so higher always means better.
  const traits={
    goals:['Está entre quienes más goles marcan','Marca menos goles que la mayoría'],
    assists:['Destaca dando asistencias','Da pocas asistencias'],
    xg:['Genera mucho peligro con sus tiros','Genera poco peligro con sus tiros'],
    xa:['Crea ocasiones de mucho peligro','Sus pases generan poco peligro'],
    shots:['Está entre quienes más tiran','Tira poco'],
    shotsOnTargetPer90:['Está entre quienes más tiran a puerta','Tira poco a puerta'],
    dribblesPer90:['Está entre quienes más regates completan','Completa pocos regates'],
    conversion:['Aprovecha muy bien sus tiros','Puede mejorar la definición'],
    keypasses:['Destaca por sus pases clave','Da pocos pases clave'],
    accuracy:['Destaca por la precisión de sus pases','Puede mejorar la precisión de sus pases'],
    completedPer90:['Está entre quienes más pases completan','Completa pocos pases'],
    passes:['Participa mucho en la circulación del balón','Interviene poco en la circulación del balón'],
    longBallsPer90:['Destaca por sus pases largos precisos','Completa pocos pases largos'],
    lineBreakingPasses:['Destaca por sus pases que rompen líneas','Da pocos pases que rompen líneas'],
    progressive:['Destaca por sus pases hacia delante','Da pocos pases progresivos'],
    recoveries:['Está entre quienes más balones recuperan','Recupera pocos balones'],
    tackles:['Destaca por sus entradas','Hace pocas entradas'],
    interceptions:['Está entre quienes más pases interceptan','Intercepta pocos pases'],
    clearances:['Destaca por sus despejes','Hace pocos despejes'],
    blocks:['Destaca por sus bloqueos','Hace pocos bloqueos'],
    chancesCreated:['Está entre quienes más ocasiones crean','Crea pocas ocasiones'],
    bigChancesCreated:['Genera muchas ocasiones claras','Genera pocas ocasiones claras'],
    savepct:['Para un alto porcentaje de los tiros a puerta','Puede mejorar su porcentaje de paradas'],
    savesPerMatch:['Está entre quienes más paradas hacen por partido','Hace pocas paradas por partido'],
    concededPerMatch:['Está entre quienes menos goles reciben por partido','Recibe más goles por partido que la mayoría'],
    cleanPerMatch:['Deja la portería a cero con frecuencia','Pocas veces deja la portería a cero'],
    psxgEfficiency:['Destaca ante tiros a puerta difíciles','Su eficacia ante los tiros a puerta está entre las más bajas'],
    prevented:['Destaca por los goles que evita','Evita menos goles que la mayoría'],
    highClaims:['Destaca atrapando balones aéreos','Atrapa pocos balones aéreos'],
    sweeperActions:['Interviene mucho fuera del área','Interviene poco fuera del área']
  };
  function playerSummary(profile,minutesPlayed){
    const minutes=profile?.scoreSample?.minutes??profile?.scoreRecord?.minutes??minutesPlayed;
    if(!Number.isFinite(profile?.score)){
      if(Number.isFinite(minutes)&&minutes<root.GradaRadar.minimumScoreMinutes){
        return ['Le faltan '+format(root.GradaRadar.minimumScoreMinutes-minutes)+' min para llegar al mínimo del score.'];
      }
      return ['Faltan datos para calcular el score.'];
    }
    const rows=(profile.displayAxes||profile.axes||[])
      .filter(axis=>traits[axis.key]&&axis.referenceCount>=10&&Number.isFinite(axis.value)&&Number.isFinite(axis.percentile))
      .sort((a,b)=>b.percentile-a.percentile);
    const strengths=rows.filter(axis=>axis.percentile>=75);
    const weaknesses=rows.filter(axis=>axis.percentile<=25).reverse();
    const middle=rows.filter(axis=>axis.percentile>25&&axis.percentile<75);
    const main=[...strengths.slice(0,2),...weaknesses.slice(0,2)];
    const highlighted=[...main,...middle,...strengths.slice(2),...weaknesses.slice(2)].slice(0,4);
    return highlighted.map(axis=>{
      const label=root.GradaRadar.axis(axis.key).label;
      const reading=label.toLocaleLowerCase('es')+' · '+format(axis.value);
      if(axis.percentile>=75)return traits[axis.key][0]+' ('+reading+').';
      if(axis.percentile<=25)return traits[axis.key][1]+' ('+reading+').';
      return label+' en la zona media ('+format(axis.value)+').';
    });
  }
  function teamSummary(model,team){
    const peers=model.data.teams.filter(t=>t.league_key===team.league_key);
    const lines={POR:'Portería',DEF:'Defensa',MED:'Centro del campo',DEL:'Delantera'};
    const summaries=[];
    for(const [key,label] of Object.entries(lines)){
      const scores=model.units.get(key)?.teams;
      const value=t=>scores?.get(String(t.id))?.area;
      const sample=peers.map(value).filter(Number.isFinite);
      const score=value(team);
      if(sample.length<5||!Number.isFinite(score))continue;
      const percentile=root.GradaRadar.percentile(score,sample);
      const position=percentile>=75?'entre las mejores de la competición':percentile<=25?'con margen de mejora frente a sus rivales':'en la zona media de la competición';
      summaries.push(label+' · '+position+' (score '+score.toLocaleString('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3})+').');
    }
    return summaries;
  }
  function insight(lines,reference,name=''){
    if(!lines.length)return '';
    const body='<ul>'+lines.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ul>';
    return '<div class="score-insight">'+(name?'<b>'+esc(name)+'</b>':'')+body+(reference?'<small>'+esc(reference)+'</small>':'')+'</div>';
  }
  function radar(record,players,metadata,cachedProfile) {
    const profile = cachedProfile || root.GradaRadar.profile(record,players);
    const scoreRecord=profile.scoreRecord||record;
    const teamMean=profile.method==='minutes_weighted_mean';
    const axes = profile.displayAxes||profile.axes;
    if (!axes.length) return '<div class="radar-empty"><b>'+esc(profile.kind==='team'?'Scores por posición pendientes':'Perfil estadístico')+'</b><p>No hay al menos tres ejes con datos y una referencia suficiente para dibujar el radar.'+' '+esc(root.GradaRadar.explain(profile))+'</p></div>';
    const n = axes.length, cx = 210, cy = 150, radius = 94;
    const point = (i,r) => { const angle = -Math.PI/2+i*2*Math.PI/n; return [cx+Math.cos(angle)*r,cy+Math.sin(angle)*r]; };
    const polygon = r => axes.map((_,i)=>point(i,r).join(',')).join(' ');
    function lines(text) {
      const words = text.split(' '), result = [''];
      for (const word of words) {
        if ((result[result.length-1]+' '+word).trim().length > 12) result.push(word);
        else result[result.length-1] = (result[result.length-1]+' '+word).trim();
      }
      return result;
    }
    const shortLabels = {goals:'Goles /90',xg:'xG /90',xa:'xA /90',shots:'Tiros /90',keypasses:'P. clave /90',completedPer90:'P. compl. /90',recoveries:'Recup. /90',conversion:'Conv. %',assists:'Asist. /90',tackles:'Entradas /90',interceptions:'Intercep. /90',progressive:'P. progr. /90',passes:'Pases /90',accuracy:'Pases %',savepct:'Paradas %',savesPerMatch:'Paradas /PJ',concededPerMatch:'GC /PJ',cleanPerMatch:'Ceros /PJ'};
    Object.assign(shortLabels,{shotsOnTargetPer90:'A puerta /90',dribblesPer90:'Regates /90',clearances:'Despejes /90',blocks:'Bloqueos /90',prevented:'G. evitados /90',highClaims:'Aéreos /90',sweeperActions:'Líbero /90',longBallsPer90:'P. largos /90',lineBreakingPasses:'Rompe líneas /90',chancesCreated:'Ocasiones /90',bigChancesCreated:'G. ocasiones /90',goalsPerMatch:'Goles /PJ',xgPerMatch:'xG /PJ',xgaPerMatch:'xGA /PJ',goalsPerXg:'Goles /xG',shotsOnTargetPerMatch:'A puerta /PJ',bigChancesPerMatch:'G. ocas. /PJ',pointsPerMatch:'Puntos /PJ',goalDifferencePerMatch:'Dif. goles /PJ',xgDifferencePerMatch:'Dif. xG /PJ'});
    const svg = '<svg viewBox="0 0 420 330" role="img" aria-label="'+esc((teamMean?'Scores por posición de ':'Percentiles estadísticos de ')+record.name)+'">'+
      [0.25,0.5,0.75,1].map(r=>'<polygon class="radar-grid" points="'+polygon(radius*r)+'"/><text class="radar-tick" x="'+(cx+5)+'" y="'+(cy-radius*r-3)+'">'+(teamMean?format(r):r*100)+'</text>').join('')+
      axes.map((a,i)=>{const p = point(i,radius), label = point(i,128), anchor = label[0]<cx-10?'end':label[0]>cx+10?'start':'middle';return '<line class="radar-spoke" x1="'+cx+'" y1="'+cy+'" x2="'+p[0]+'" y2="'+p[1]+'"/><text class="radar-label" x="'+label[0]+'" y="'+label[1]+'" text-anchor="'+anchor+'">'+lines(shortLabels[a.key] || a.label).map((line,j)=>'<tspan x="'+label[0]+'" dy="'+(j?12:0)+'">'+esc(line)+'</tspan>').join('')+'</text>';}).join('')+
      '<polygon class="radar-shape" points="'+axes.map((a,i)=>point(i,radius*a.percentile/100).join(',')).join(' ')+'"/>'+
      axes.map((a,i)=>{const p = point(i,radius*a.percentile/100),info=teamMean?null:provenance(scoreRecord,a.key,metadata,root.GradaRadar.axis(a.key)?.unit),text=teamMean?a.label+': '+new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}).format(a.value)+'; promedio ponderado de '+a.referenceCount+' jugadores':a.label+': '+format(a.value)+'; percentil '+Math.round(a.percentile)+'; '+a.referenceCount+' jugadores de referencia; '+(info?.text||metadata.source)+(a.lowerBetter?'; menor valor es mejor':'');return '<g tabindex="0" role="img" aria-label="'+esc(text)+'"><title>'+esc(text)+'</title><circle class="radar-point" cx="'+p[0]+'" cy="'+p[1]+'" r="4"/></g>';}).join('')+'</svg>';
    const weighted=teamMean?'':scoreGraphic(profile);
    const areaText=profile.score===null?'—':new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}).format(profile.score);
    return '<figure class="radar-card"><figcaption>'+esc(profile.profileLabel||record.pos)+(teamMean?' · medias por minutos':' · pesos y aportaciones')+'</figcaption>'+(weighted?weighted+'<details><summary>Radar descriptivo · perfil completo en percentiles</summary>'+svg+'</details>':svg)+
      '<div class="radar-area"><span>'+(teamMean?'Score de equipo · 0–1':'Score de jugador · 0–1')+'</span><strong>'+areaText+'</strong></div><details><summary>Cómo se calcula</summary><p class="sub">'+(teamMean?'Score general = promedio de los scores finales de todos sus jugadores ponderado por minutos. Cada eje muestra el promedio de esa posición.':(profile.attack?'El radar descriptivo muestra el perfil completo. El gráfico ponderado representa los pesos vigentes. El score combina el área de los ejes no ofensivos con el bloque ofensivo, contado una sola vez. ':'El gráfico ponderado descompone el score actual; el radar descriptivo conserva los percentiles originales. ')+'Juego limpio ajusta esa base cuando hay datos verificados. '+(profile.score===null?esc(root.GradaRadar.explain(profile)):'Mismo score en tablas, fichas y rankings. Los ceros publicados se incluyen.'))+'</p>'+(teamMean?'':attackNote(scoreRecord,metadata,profile)+fairPlayNote(scoreRecord,metadata,profile))+
      (profile.displayMissingAxes?.length?'<p class="sub">Sin muestra suficiente para dibujar: '+profile.displayMissingAxes.map(key=>esc(root.GradaRadar.axis(key)?.label||key)).join(', ')+'.</p>':'')+
      '<p class="sub">Referencia: '+esc(profile.referenceRule)+'. '+(teamMean?'Pesos: minutos publicados de cada jugador; cobertura y contribuciones en la ficha.':'Volúmenes por 90 o por PJ, según el eje.'+(axes.some(a=>a.lowerBetter)?' En goles y xG recibidos, menos es mejor.':'')+' Es rendimiento estadístico, no una valoración física.')+'</p>'+
      '</details><details><summary>Ver valores y procedencia</summary><ul>'+axes.map(a=>{const info=teamMean?null:provenance(scoreRecord,a.key,metadata,root.GradaRadar.axis(a.key)?.unit);return '<li>'+esc(a.label)+': <b>'+format(a.value)+'</b>'+(teamMean?' · '+a.referenceCount+' jugadores ponderados':' · P'+Math.round(a.percentile)+' · '+a.referenceCount+' referencias · '+esc(info?.source||metadata.source))+'</li>';}).join('')+'</ul></details></figure>';
  }
  function squadArea(summary,{title='Score de equipo · ponderado por minutos',population='jugadores',note='Promedio ponderado: Σ(score × minutos) / Σ(minutos). Solo cuentan scores válidos con minutos positivos. Entre 0 y 1.'}={}){
    if(!summary)return '';
    const fixed=new Intl.NumberFormat('es-ES',{minimumFractionDigits:3,maximumFractionDigits:3}),value=n=>n===null?'—':fixed.format(n);
    return '<section class="squad-area"><h2>'+esc(title)+'</h2><strong>'+value(summary.area)+'</strong><p>'+summary.validPlayers+' / '+summary.totalPlayers+' '+esc(population)+' ponderados · '+summary.missingPlayers+' pendientes · '+new Intl.NumberFormat('es-ES').format(summary.minutes)+' minutos utilizados.'+(summary.unclassifiedPlayers?' '+summary.unclassifiedPlayers+' centrocampistas sin perfil verificable.':'')+'</p><details><summary>Ver pesos y contribuciones</summary><p>'+esc(note)+'</p><p>Score individual · minutos · peso · contribución al score del equipo. Cálculo con precisión completa.</p><ul class="squad-contributions">'+summary.players.map(p=>'<li><span>'+esc(p.name)+' <small>'+esc(p.pos)+(p.scoreProfileLabel&&p.scoreProfile!==p.pos?' · '+esc(p.scoreProfileLabel):'')+(p.minutesSource?' · '+esc(p.minutesSource):'')+'</small><small class="weight-detail">'+(p.included?value(p.area)+' · '+p.minutes+' min · '+new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(p.weight*100)+' % · aportación '+value(p.contribution):p.area===null?'Score pendiente':'Minutos positivos no disponibles')+'</small></span></li>').join('')+'</ul></details></section>';
  }
  root.GradaComponents = {playerSummary,teamSummary,insight,provenance,sourceMark,radar,squadArea,fairPlayNote};
})(window);
