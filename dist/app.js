'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const alphabet=new Intl.Collator('es',{sensitivity:'base',numeric:true});
GradaBranding.init(document);
let data = null, loaded = false;
let currentLeague='laliga',initialLoadsComplete=false,rankingProfile='DEL',rankingMinimum=GradaRadar.minimumScoreMinutes;
const datasets=new Map(),loadIssues=new Map();
let loadingCaptures=false;
function loadingProgress(title,done,total,detail=''){
  const panel=$('#load-progress'),bar=$('#load-progress-bar');panel.hidden=false;panel.setAttribute('aria-busy','true');
  $('#load-progress-title').textContent=title;bar.max=Math.max(total,1);bar.value=done;
  $('#load-progress-count').textContent=done+' / '+total+' · '+Math.round(done/Math.max(total,1)*100)+' %';
  $('#load-progress-detail').textContent=detail;$('#load-retry').hidden=true;
}
function finishLoadingProgress(title,detail=''){
  $('#load-progress').setAttribute('aria-busy','false');
  $('#load-progress-title').textContent=title;$('#load-progress-detail').textContent=detail;
  $('#load-retry').hidden=!loadIssues.size&&!syncIssues.size;$('#load-retry').disabled=false;
  $('#load-progress').hidden=!loadIssues.size&&!syncIssues.size&&!detail;
}
function paintLoadingProgress(){return new Promise(resolve=>{let finished=false;const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);resolve();},timer=setTimeout(finish,50);if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(finish,0));else setTimeout(finish,0);});}
let selectedClubs=new Set(),teamCompareChoices=[];
let customLeagueIds=[];
const leagueConfig=()=>GradaLeagues.get(currentLeague,customLeagueIds);
let combinedData = null, view = 'overview', pos = 'Todos', unit = 'total', sort = 'radarArea', direction = -1, choices = [], refreshing = false, interaction = 0;
let radarProfiles = new Map(),rankingAxisKeys=new Set(),squadAreas={teams:new Map(),unassignedPlayerIds:[]},unitAreas=new Map();
let scoreHistory=null;
let scoreModel=null,scoreCache={inputs:[],reference:null,models:new WeakMap(),groups:new Map(),aligned:new WeakMap()};
let activeLeaderKey=null;
const tablePageSize=100;
let tablePage=0,tableRows=[],tablePageKey='',tableData=null;
let selectedNation='ESP';const nationCache=new WeakMap();
let analysisProfile='all',analysisX='goals',analysisY='xa';
const hiddenDistributionLeagues=new Set();
let selectedIdeal='leagues',selectedIdealClub='';const idealCache=new WeakMap(),idealViewCache=new WeakMap();
const defaultFieldLeaderMinutes=200;
const leaderMinimums={field:defaultFieldLeaderMinutes,saves:180};
const captureStore=GradaRefresh.captureStore();
const sharedCaptures=GradaSync.create(),syncIssues=new Set();
let historyNeedsCapture=false;
const capturesSynced=()=>!publishedCapture&&!syncIssues.size&&datasets.size===GradaLeagues.list().length;
let dateHistory=null;
function dataDateHistory(){
  if(!dateHistory){let storage;try{storage=window.localStorage;}catch(_){}dateHistory=GradaDates.history(storage,GradaLeagues.list().map(l=>l.id));}
  return dateHistory;
}
function renderDataDates(){
  const panel=$('#data-dates');panel.hidden=!loaded||view==='fantasy'||view==='calendar';
  if(loaded&&view!=='fantasy')panel.innerHTML=GradaDates.panel(GradaDates.snapshot(data),dataDateHistory(),refreshing);
}
function recordRefreshDates(id,result){
  const history=dataDateHistory(),at=new Date().toISOString();
  for(const key of result.checked)history.record(id,GradaRefresh.names[key],'accepted',at);
  for(const key of result.failed)history.record(id,GradaRefresh.names[key],'retained',at);
}
const cacheKey=id=>'grada:espn:'+id+':2026-27:v1';
const initialQuery=new URLSearchParams(location.search),publishedCapture=initialQuery.get('datos')==='publicados';
const labels = {name:'Jugador',team:'Equipo',pos:'Posición',matches:'PJ',minutes:'Min',goals:'Goles',assists:'Asist.',xg:'xG',xa:'xA',conversion:'Conv. %',delta:'Goles − xG',passes:'Pases',completed:'Completados',accuracy:'Pases %',completedPer90:'Pases precisos /90',recoveries:'Recuperaciones',shots:'Tiros',saves:'Paradas',savepct:'Paradas %',conceded:'Goles rec.',xga:'xG recibidos',xga90:'xG recibidos /90',xgaPerMatch:'xG rec. / partido',goalsPerXg:'Goles / xG',assistsPerXa:'Asist. / xA',conceded90:'Goles rec. /90',psxg:'xGOT recibidos (PSxG)',psxgEfficiency:'Eficacia vs xGOT %',psxgPerMatch:'PSxG / partido',psxg90:'PSxG /90',xgaOnTarget:'xG tiros a puerta recibidos',xgaOnTargetPerMatch:'xG a puerta / partido',xgaOnTarget90:'xG a puerta /90',prevented:'Goles evitados',clean:'Porterías a 0',savesPerMatch:'Paradas / partido',concededPerMatch:'Goles rec. / partido',cleanPerMatch:'Porterías a 0 / partido',tackles:'Entradas',interceptions:'Intercepc.',keypasses:'Pases clave',progressive:'Pases progres.'};
Object.assign(labels,{xgPerShot:'xG por tiro',goalInvolvements:'Goles + asistencias',expectedInvolvements:'xG + xA',goalInvolvementsPer90:'Goles + asist. /90',xgXaPer90:'xG + xA /90',preventedPer90:'Goles evitados /90'});
labels.leaguePosition='Puesto en liga';
labels.tacticalRole='Puesto publicado';labels.nationality='Nacionalidad';
const descriptions = {
  nationality:'País deportivo publicado por FotMob para el jugador y club verificados. Puede diferir del nacimiento o de todas sus ciudadanías. No acredita convocatoria ni elegibilidad internacional.',
  tacticalRole:'Puestos declarados por FotMob en la ficha o plantilla actual. CB central; LB/RB lateral; LWB/RWB carrilero; CDM pivote; CM mediocentro/interior; CAM mediapunta. Puede haber varios puestos; no se conoce el reparto de minutos. Filtrar por puesto no recalcula el score POR/DEF/MED/DEL.',
  xgPerShot:'Calidad media de las ocasiones: xG acumulado dividido entre tiros de la misma fuente y muestra. 0,15 equivale a 0,15 goles esperados por tiro. No mide el acierto del rematador. Sin tiros positivos se muestra —.',
  goalInvolvements:'Goles más asistencias de una misma fuente y muestra. Si las columnas usan capturas distintas, la procedencia indica los componentes originales utilizados.',
  expectedInvolvements:'xG más xA del mismo proveedor y muestra. Conserva el modelo de ese proveedor; no equivale a sumar modelos de fuentes diferentes.',
  goalInvolvementsPer90:'Goles más asistencias por 90 minutos: (goles + asistencias) × 90 ÷ minutos de esa misma fuente y muestra. No se añade una tasa publicada de goles a otra de asistencias con distinta cobertura.',
  xgXaPer90:'Producción esperada por 90 minutos: (xG + xA) × 90 ÷ minutos de la misma fuente y muestra. Sirve para comparar la aportación al remate y a la creación de ocasiones.',
  preventedPer90:'Goles evitados publicados por 90 minutos de su propia fuente. Admite valores negativos; no se obtiene restando goles recibidos al xG previo al tiro.',
  leaguePosition:'Puesto publicado por la fuente en la liga doméstica del equipo. 1 es el líder. Se conserva la competición, temporada, fase y fecha de esta tabla; puede diferir de la fecha de sus estadísticas. Al incluir torneos europeos se muestra su liga doméstica, si está disponible. No se calcula desde puntos ni se infieren desempates. El símbolo # corresponde al orden de GRADA y es independiente.',
  rank:'Puesto dentro de los resultados visibles y del orden seleccionado. No es una clasificación oficial.',
  name:'Nombre del jugador. Selecciónalo para abrir su ficha.',team:'Equipo al que corresponden estas estadísticas.',pos:'Posición: POR portero, DEF defensa, MED centrocampista y DEL delantero.',
  matches:'Partidos en los que participó el jugador; en equipos, partidos disputados.',
  minutes:'Minutos de juego. En StatsBomb se suman intervalos de alineación hasta 90 o 120 minutos, sin añadido.',
  goals:'Goles marcados por el jugador. Los goles de equipo incluyen autogoles rivales; se excluyen las tandas.',
  assists:'Pases identificados como asistencia de gol por el proveedor.',
  xg:'Goles esperados: suma de la probabilidad de gol de los tiros antes de conocer su resultado. Modelo de StatsBomb; incluye penaltis de partido y excluye tandas.',
  xa:'xA derivada: suma del xG de los tiros enlazados con un pase del jugador. No es un modelo independiente de todos los pases.',
  goalsPerXg:'Goles marcados ÷ xG acumulado. Se muestra como multiplicador: 1× coincide con el xG, 1,20× significa un 20 % más de goles y 0,80× un 20 % menos. No es una probabilidad ni un porcentaje de conversión; con xG cero o ausente se muestra —. Se calcula con el mismo proveedor y conserva su valor en modo por 90. La procedencia indica los componentes originales si las columnas usan otras capturas.',
  assistsPerXa:'Asistencias de gol ÷ xA acumulada de la fuente activa. Multiplicador: 1× coincide con la xA y 1,20× significa un 20 % más de asistencias. Depende también de la finalización de los compañeros; con xA cero o ausente se muestra —. Conserva su valor en modo por 90.',
  xgaPerMatch:'xG recibidos por partido jugado = xG atribuidos al portero ÷ partidos en los que participó ese portero. Una aparición parcial cuenta como un partido; no equivale a xG recibidos por 90 minutos. Sin xG atribuibles o sin partidos válidos se muestra —. Nunca se sustituye por el xG recibido de su equipo.',
  conversion:'Goles ÷ tiros × 100, de una misma fuente y muestra. La procedencia muestra los componentes originales si difieren de otras columnas. Sin tiros: —.',
  delta:'Goles menos xG de una misma fuente y muestra. La procedencia muestra los componentes originales si difieren de otras columnas.',
  passes:'Intentos de pase; incluye completados y no completados.',completed:'Pases que llegaron a su destino según el proveedor.',accuracy:'Precisión de pase = pases completados ÷ intentos × 100.',
  completedPer90:'Pases completados por 90 minutos. Se usa la tasa publicada por FotMob cuando está disponible; no se reconstruyen totales a partir de su valor redondeado. En otras fuentes se requieren pases completados y minutos propios.',
  recoveries:'Balones recuperados según el proveedor: acciones que devuelven la posesión al equipo. No equivale necesariamente a una entrada ganada o a cortar un pase. Se mantienen separados de entradas e intercepciones.',
  shots:'Tiros realizados, incluidos bloqueados y fuera de portería. Tandas excluidas.',
  saves:'Tiros detenidos por el portero. En StatsBomb: Saved, Saved to Post o Saved Off Target.',
  savepct:'Porcentaje de paradas = paradas ÷ (paradas + goles recibidos) × 100. Incluye autogoles encajados y conserva su denominador al cambiar de unidad.',
  conceded:'Goles recibidos durante los intervalos en los que el portero estuvo en portería, incluidos autogoles. En equipos: goles encajados en los marcadores.',
  xga:'xG recibidos: suma del xG previo al tiro de todos los tiros rivales mientras el portero estuvo en portería. En equipos: xG de los rivales. No es PSxG.',
  xga90:'Tasa de xG recibidos por 90 minutos = xG recibidos × 90 ÷ minutos jugados. Es una frecuencia, no un porcentaje ni PSxG. Sin minutos válidos se muestra —.',
  conceded90:'Tasa de goles recibidos por 90 minutos = goles encajados × 90 ÷ minutos jugados. Incluye autogoles recibidos. Sin minutos válidos se muestra —.',
  psxg:'Goles esperados después del tiro: modelo que considera cómo llegó el balón a portería. No está publicado en estas capturas y se muestra —.',
  prevented:'Goles evitados: requiere un modelo PSxG adecuado. No se calcula restando goles recibidos al xG previo al tiro; aquí se muestra —.',
  savesPerMatch:'Paradas divididas entre los partidos del portero en la fuente que proporciona las paradas.',
  concededPerMatch:'Goles recibidos divididos entre los partidos del portero en la misma fuente. Menos es mejor en el radar, con el contexto del equipo.',
  cleanPerMatch:'Porterías a cero divididas entre los partidos de la fuente que publica ese dato.',
  clean:'Partidos sin encajar del portero con al menos 60 minutos en portería, según la definición de la importación StatsBomb.',
  tackles:'Entradas registradas por el proveedor. El volumen depende del tiempo defendiendo y del sistema de juego.',
  interceptions:'Eventos de intercepción de pases rivales.',keypasses:'Pases que generan un tiro: pass.shot_assist en StatsBomb.',
  progressive:'Pases completados con al menos 10 metros de avance longitudinal. Definición de GRADA: 120 unidades de StatsBomb equivalen a 105 metros.'
};
Object.assign(labels,GradaFotmob.labels,{age:'Edad (años)',radarArea:'Score de jugador (0–1000)',teamArea:'Score de equipo',areaPlayers:'Jugadores ponderados',shotsPer90:'Tiros /90',shotsOnTarget:'Tiros a puerta',league:'Liga',points:'Puntos',goalsPerMatch:'Goles /PJ',xgPerMatch:'xG /PJ',pointsPerMatch:'Puntos /PJ',bigChances:'Grandes ocasiones',bigChancesPerMatch:'Grandes ocasiones /PJ',shotsOnTargetPerMatch:'Tiros a puerta /PJ',goalDifferencePerMatch:'Dif. goles /PJ',xgDifferencePerMatch:'Dif. xG /PJ'});
Object.assign(labels,{goalsPer90:'Goles /90 min',assistsPer90:'Asistencias /90 min',savesPer90:'Paradas /90 min'});
descriptions.goalsPer90='Goles × 90 ÷ minutos de la misma fuente y muestra. No cambia con el modo de la tabla; sin minutos positivos se muestra —.';
descriptions.assistsPer90='Asistencias × 90 ÷ minutos de la misma fuente y muestra. No cambia con el modo de la tabla; sin minutos positivos se muestra —.';
descriptions.savesPer90='Paradas por 90 minutos: tasa publicada o paradas × 90 ÷ minutos del mismo proveedor. Se usa el primer proveedor unido inequívocamente que permite verificar esa tasa. Puede diferir de la fuente del total de paradas; no se dividen paradas ESPN por minutos de otro proveedor.';
descriptions.age='Años cumplidos hoy en Madrid según la fecha de nacimiento de FotMob.';
descriptions.teamArea=GradaSquads.definition+' Usa los minutos publicados de cada jugador y se recalcula por liga o Todas. Los filtros no cambian los pesos.';descriptions.areaPlayers='Jugadores con score válido y minutos positivos / plantilla asignada. Sin score o sin minutos válidos, el jugador queda pendiente y no participa en el promedio.';
for(const [key,config] of Object.entries(GradaSquads.unitKeys)){labels[config.area]=config.label;labels[config.coverage]=(config.position||'Ataque')+' ponderados';descriptions[config.area]=GradaSquads.unitDefinition(key);descriptions[config.coverage]='Jugadores con score y minutos positivos / jugadores asignados a este bloque. El filtro numérico usa el número de jugadores ponderados.';}
const squadMetricKeys=new Set(['teamArea','areaPlayers',...Object.values(GradaSquads.unitKeys).flatMap(c=>[c.area,c.coverage])]);
const scoreKeys=new Set(['radarArea','teamArea',...Object.values(GradaSquads.unitKeys).map(c=>c.area)]);
descriptions.psxgEfficiency='(1 − goles recibidos / xGOT recibido) × 100, usando ambos valores de la misma ficha y muestra del portero. Positivo: recibe menos goles de los esperados; 0: coincide con el modelo; negativo: recibe más. Se incluye en el score del portero cuando existe una referencia suficiente.';
descriptions.psxg='xGOT (xG posterior al tiro) recibido: se obtiene de los goles evitados y goles recibidos de la misma ficha FotMob, excluyendo autogoles verificados en el mapa. Si falta ese agregado, se suma el xGOT del mapa solo con cobertura completa. Método y muestra en la procedencia; no es xG previo al tiro.';descriptions.psxgPerMatch='PSxG recibidos divididos por los PJ de esa misma ficha FotMob.';descriptions.psxg90='PSxG recibidos por 90 minutos de la misma ficha.';descriptions.xgaOnTarget='Suma de xG previos al tiro de los tiros a puerta afrontados por el portero, atribuidos en su ficha FotMob. No incluye tiros fuera o bloqueados; no equivale al xG total del equipo.';descriptions.xgaOnTargetPerMatch='xG de tiros a puerta afrontados divididos por los PJ de esa ficha.';descriptions.xgaOnTarget90='xG de tiros a puerta afrontados por 90 minutos de la misma ficha.';
descriptions.shotsOnTarget='Tiros a puerta contados por ESPN o en el mapa completo de tiros del jugador en FotMob. No se reconstruyen desde tasas redondeadas; cada valor conserva sus propios PJ, minutos y fecha.';
descriptions.points='Puntos publicados en la clasificación de FotMob; se conserva su recuento y fecha.';descriptions.pointsPerMatch='Puntos divididos entre los partidos de la misma clasificación.';descriptions.bigChances='Grandes ocasiones de equipo publicadas por FotMob.';descriptions.bigChancesPerMatch='Grandes ocasiones divididas entre los PJ del mismo proveedor.';descriptions.shotsOnTargetPerMatch='Tiros a puerta por partido de equipo: tasa publicada por FotMob, sin reconstruir totales redondeados.';descriptions.goalsPerMatch='Goles marcados por el equipo divididos entre sus PJ del proveedor de esos goles.';descriptions.xgPerMatch='xG del equipo dividido entre sus PJ en la misma fuente.';descriptions.goalDifferencePerMatch='Diferencia entre goles a favor y en contra, por partido, con el mismo proveedor y cobertura.';descriptions.xgDifferencePerMatch='Diferencia entre xG a favor y recibidos, por partido, con el mismo modelo y cobertura.';descriptions.league='Liga de origen de este registro. En Todas las ligas se conservan fichas y estadísticas por competición.';
descriptions.shotsPer90='Tiros realizados por 90 minutos, tasa publicada por FotMob. No se deduce un recuento a partir de su valor redondeado.';
Object.assign(descriptions,GradaFotmob.descriptions,{
  radarArea:'Score de temporada entre 0 y 1000. El área del radar es la media de r[i] × r[i+1], con r = percentil ÷ 100 y cierre del último eje con el primero. El radar visual conserva el perfil completo, con goles y asistencias en todas las posiciones de campo. Para el cálculo se seleccionan primero los ejes originales (sin sustituirlos por métricas de respaldo), se toma el área de sus ejes no ofensivos y se combina con goles, asistencias, xG y xA por 90. Las métricas ofensivas se cuentan una sola vez; el área del polígono visual completo no es el score. Cada métrica usa minutos propios y el cuadrado del percentil (dividido por 100) frente a su posición, con referencias separadas para laterales y otros defensas. El peso del bloque procede de la magnitud de los coeficientes estandarizados Fantasy de LaLiga del 26 de noviembre de 2026, dividida por la suma de magnitudes de todos los predictores del perfil. Cada métrica tiene peso propio: el total aproximado es 25,6 % DEF, 37,4 % laterales, 29,7 % MED generales, 26,3 % MED defensivos, 19,3 % MED ofensivos y 30,1 % delanteros. Aplicación por perfil a todas las ligas, sin calibración específica fuera de LaLiga. Se usan magnitudes positivas; el resto conserva el radar no ofensivo. Actualizar estadísticas no reentrena ni cambia estos pesos. El peso de una métrica sin muestra válida pasa al radar. Juego limpio ajusta la base con una penalización relativa de 0,10 × (amarillas + 10 × rojas) × 90 / minutos propios, hasta un score mínimo de 0. Se añade 0,50 × penaltis cometidos × 90 / minutos propios suficientes. Un penalti pesa cinco amarillas; su muestra es independiente de las tarjetas. Sin dato no se retira el score ni se presupone cero. Los totales no permiten enlazar penalti y tarjeta de la misma acción. El score usa la referencia común de ligas y torneos cargados en todas las vistas.',
  prevented:'Goles evitados publicados por FotMob: su comparación postiro entre goles esperados a puerta recibidos y goles encajados. Puede ser negativo. No se recalcula con goles de ESPN ni con xG de otros proveedores, y no se infiere PSxG a partir del redondeo.'
});
labels.tacklesPer90='Entradas /90 min';descriptions.tacklesPer90='Entradas registradas por el proveedor por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.interceptionsPer90='Intercepciones /90 min';descriptions.interceptionsPer90='Pases rivales interceptados por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.recoveriesPer90='Recuperaciones /90 min';descriptions.recoveriesPer90='Balones recuperados según el proveedor por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.clearancesPer90='Despejes /90 min';descriptions.clearancesPer90='Despejes defensivos por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.blocksPer90='Bloqueos /90 min';descriptions.blocksPer90='Bloqueos defensivos por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.chancesCreatedPer90='Ocasiones creadas /90 min';descriptions.chancesCreatedPer90='Ocasiones de gol creadas por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
labels.lineBreakingPassesPer90='Pases rompelíneas /90 min';descriptions.lineBreakingPassesPer90='Pases que rompen una línea rival según FotMob por 90 minutos de esa misma fuente. Usa el recuento y sus minutos o la tasa publicada; sin muestra válida, —.';
const rates = GradaMetrics.rates;
const per90Columns={shots:'shotsPer90',goals:'goalsPer90',assists:'assistsPer90',saves:'savesPer90'};
const playerkeys = ['xgPerShot','goalInvolvementsPer90','xgXaPer90','radarArea','matches','minutes','goals','assists','xg','xa','shots','shotsOnTarget','shotsPer90','goalsPerXg','assistsPerXa','conversion','delta','completedPer90','accuracy','recoveries','keypasses','tackles','interceptions',...GradaFotmob.fields.filter(k=>!['highClaims','sweeperActions','saves','conceded','penaltiesSaved','penaltiesFaced','clean','savepct','prevented'].includes(k))];
const keeperkeys = ['radarArea','matches','minutes','saves','savesPerMatch','savepct','conceded','concededPerMatch','conceded90','xga','xga90','xgaPerMatch','psxg','psxgEfficiency','psxgPerMatch','xgaOnTarget','xgaOnTargetPerMatch','prevented','preventedPer90','clean','highClaims','sweeperActions','penaltiesSaved','penaltiesFaced','penaltiesCommitted','completedPer90','accuracy','longBallsPer90','longBallAccuracy','yellowCards','redCards'];
const teamkeys = ['teamArea','leaguePosition','areaPlayers',...Object.values(GradaSquads.unitKeys).flatMap(c=>[c.area,c.coverage]),'matches','points','pointsPerMatch','goals','goalsPerMatch','xg','xgPerMatch','goalsPerXg','conceded','concededPerMatch','xga','xgaPerMatch','clean','cleanPerMatch','shotsOnTargetPerMatch','bigChances','bigChancesPerMatch','goalDifferencePerMatch','xgDifferencePerMatch'];
function esc(v) { return String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function initials(s) { return String(s).split(' ').map(w=>w[0]).slice(0,2).join(''); }
function players() { return loaded ? data.players : []; }
function teams() { return loaded ? data.teams : []; }
function isLive() { return data?.metadata?.source === 'ESPN'; }
function isUnderstat() { return data?.metadata?.source === 'Understat'; }
function isCombined() { return GradaCombined.isCombined(data); }
function isLeagueGroup(){return !!GradaLeagues.group(currentLeague);}
function activeLeagueIds(){return isLeagueGroup()?GradaLeagues.group(currentLeague,customLeagueIds).leagueIds:[currentLeague];}
function availableLeagueIds(){return activeLeagueIds().filter(id=>datasets.has(id));}
function isTeamView(){return view==='teams'||view==='rankings'&&GradaRadar.definition(rankingProfile).kind==='team';}
function scoreContext(){
  const inputs=GradaLeagues.list().filter(l=>datasets.has(l.id)).map(l=>datasets.get(l.id).combined);
  if(!scoreCache.reference||inputs.length!==scoreCache.inputs.length||inputs.some((value,i)=>value!==scoreCache.inputs[i]))scoreCache={inputs,reference:inputs.length?GradaScopes.aggregate(inputs):{metadata:{},players:[],teams:[]},models:new WeakMap(),groups:new Map(),aligned:new WeakMap()};
  return scoreCache;
}
function groupData(id){
  const context=scoreContext();if(id==='all')return context.reference;
  const group=GradaLeagues.group(id,customLeagueIds),key=group.leagueIds.join('|'),cached=context.groups.get(id);
  if(cached?.key===key)return cached.data;
  const result=GradaScopes.aggregate(context.inputs.filter(d=>group.leagueIds.includes(d.metadata.league_key)),{scope:id,leagueIds:group.leagueIds});
  context.groups.set(id,{key,data:result});return result;
}
function historicalModel(target){
  const context=scoreContext();
  if(!context.models.has(target))context.models.set(target,GradaScores.build(target,{referencePlayers:context.reference.players,referenceLabel:context.inputs.length+' competiciones cargadas'}));
  return context.models.get(target);
}
function updateRadarProfiles(){
  const context=scoreContext(),target=data||context.reference,key=view==='rankings'?rankingProfile:null,def=GradaRadar.definition(key);
  historicalModel(target);
  scoreModel=context.models.get(target);squadAreas=scoreModel.overall;unitAreas=scoreModel.units;radarProfiles=new Map([...scoreModel.players,...scoreModel.teams]);
  rankingAxisKeys=new Set(GradaScores.rankingAxes(scoreModel,def));
  $('#score-reference').textContent=loaded?'Score de temporada · '+context.inputs.length+(context.inputs.length===1?' competición':' competiciones'):'';
}
function squad(record){return scoreModel?.teams.has(record)?squadAreas.teams.get(String(record.id)):null;}
function unitSummary(record,profileKey){return scoreModel?.teams.has(record)?unitAreas.get(profileKey)?.teams.get(String(record.id)):null;}
function squadMetric(record,key){
  if(key==='teamArea'||key==='areaPlayers'){const value=squad(record);return key==='teamArea'?value?.area??null:value?.validPlayers??null;}
  for(const [profile,config] of Object.entries(GradaSquads.unitKeys))if(key===config.area||key===config.coverage){const value=unitSummary(record,profile);return key===config.area?value?.area??null:value?.validPlayers??null;}
  return null;
}
function activeUnit(){return GradaRadar.definition(rankingProfile).aggregateProfile||null;}
function rankingSort(){const def=GradaRadar.definition(rankingProfile);return def.aggregateProfile?GradaSquads.unitKeys[def.aggregateProfile].area:def.key==='TEAM_OVERALL'?'teamArea':'radarArea';}
function indexPending(record){return GradaRadar.explain(radarProfiles.get(record));}
function usesUnderstatModels() { return data?.metadata?.primary_source==='Understat' || isUnderstat(); }
function primarySource(){return data?.metadata?.primary_source || leagueConfig().primary;}
function source() { return loaded ? data.metadata.source : 'Sin datos'; }
function teamStanding(p){if(Object.hasOwn(p,'team_id'))return null;return GradaStandings.lookup(p,{referenceTeams:scoreContext().reference.teams});}
function metric(p,k) { if(k==='age')return birthInfo(p)?.age??null; if(k==='leaguePosition')return teamStanding(p)?.position??null;if(squadMetricKeys.has(k))return squadMetric(p,k);if(k==='radarArea')return radarProfiles.get(p)?.score??null;if(view==='rankings'&&rankingAxisKeys.has(k))return GradaMetrics.metric(p,k,GradaRadar.axis(k).unit);return GradaMetrics.metric(p,k,view==='rankings'?'total':unit); }
function columnLabel(k,isTeam = isTeamView()) {
  if(k==='radarArea'&&isTeam)return 'Score de equipo';
  if(view==='rankings'&&rankingAxisKeys.has(k))return GradaRadar.axis(k).label;
  return (k === 'name' && isTeam ? 'Equipo' : k === 'xa' && isCombined() ? 'xA' : labels[k]) + (unit === '90' && rates.has(k) ? ' /90' : '');
}
function description(k,isTeam = isTeamView()) {
  if(k==='leaguePosition')return descriptions.leaguePosition;
  let text = k === 'name' && isTeam ? 'Nombre del equipo. Selecciónalo para abrir su ficha.' : descriptions[k];
  if (usesUnderstatModels() && k === 'xg') text = 'Goles esperados según el modelo Understat: suma de las probabilidades de gol de los tiros, incluidos penaltis de partido.';
  if (usesUnderstatModels() && k === 'xa') text = 'xA de Understat: goles esperados de los tiros generados por los pases del jugador, según el modelo de este proveedor.';
  if (usesUnderstatModels() && k === 'minutes') text = 'Minutos publicados por Understat. Para equipos se usan 90 minutos por partido de liga.';
  if (isUnderstat() && ['saves','savepct','conceded','conceded90','xga','xga90','xgaPerMatch','clean','passes','completed','accuracy','completedPer90','recoveries','tackles','interceptions','progressive'].includes(k) && !(isTeamView() && ['conceded','xga'].includes(k))) text += ' No disponible para este registro en la descarga de Understat; no se usa el dato de equipo como si fuera de un portero.';
  if (unit === '90' && rates.has(k)) text += ' Se muestra por 90 minutos: total × 90 ÷ minutos; sin minutos válidos, —.';
  if (isLive() && ['minutes','xg','xa','xga','xga90','xgaPerMatch','goalsPerXg','assistsPerXa','conceded90','passes','completed','accuracy','progressive','keypasses','tackles','interceptions','recoveries','completedPer90','clean','delta'].includes(k)) text += ' No disponible en la consulta de ESPN de LaLiga 2026/27.';
  if(isCombined()&&primarySource()==='FotMob'&&k==='xg')text='Goles esperados de la fuente indicada en cada cifra. FotMob tiene prioridad; los huecos conservan su proveedor de respaldo y su modelo.';
  if(isCombined()&&primarySource()==='FotMob'&&k==='xa')text='Asistencias esperadas de la fuente indicada en cada cifra. FotMob tiene prioridad; cada cifra conserva su definición y fuente. Un dato ausente se muestra como —.';
  if(isCombined()&&primarySource()==='FotMob'&&k==='minutes')text='Minutos de la fuente indicada por registro, con prioridad FotMob. Cada tasa conserva sus minutos propios; en equipos se usan 90 minutos nominales por partido de su fuente.';
  if(isCombined()&&primarySource()==='FotMob'&&k==='conversion')text='Goles entre tiros de una misma fuente y muestra, o porcentaje publicado. Se conserva la procedencia; no se mezclan goles y tiros de distintos proveedores.';
  if(isLeagueGroup()&&k==='xg')text='Goles esperados del proveedor indicado en cada registro. Se prioriza FotMob y ESPN complementa los datos disponibles. Cada registro indica su fuente y los huecos permanecen desconocidos.';
  if(isLeagueGroup()&&k==='xa')text='Asistencias esperadas del proveedor indicado en cada registro. Se mantienen los modelos de la liga original.';
  if(isLeagueGroup()&&k==='minutes')text='Minutos publicados por la fuente de cada jugador; cada métrica conserva los minutos o PJ de su propio proveedor.';
  if(isTeam&&k==='radarArea')text=GradaSquads.definition;
  if(isTeam&&k==='xgaPerMatch')text='xG recibidos del equipo divididos por sus PJ en la misma fuente.';
  if(isTeam&&k==='concededPerMatch')text='Goles recibidos por el equipo divididos por sus PJ de origen.';
  if(isCombined()&&data.metadata.sources.FotMob&&k==='clean')text='Porterías a cero publicadas por FotMob, según los criterios de su ranking de porteros.';
  if(data?.metadata?.aggregation&&['accuracy','savepct','shotsOnTargetPct','longBallAccuracy','dribbleSuccess','possession'].includes(k))text='Media de porcentajes publicados, ponderada por sus minutos propios. '+text;
  if (isCombined()) text += ' Vista combinada: '+(isLeagueGroup()?'prioridad según la liga original':'prioridad '+Object.keys(data.metadata.sources).join(' → '))+'. La fuente y sus PJ aparecen junto a cada valor; las tasas por 90 usan minutos de esa misma fuente o su tasa publicada. ESPN no aporta minutos ni xG recibidos de porteros.';
  if(isCombined() && data.metadata.sources.FotMob && ['completedPer90','tackles','interceptions','recoveries'].includes(k)) text += ' Para FotMob se utiliza su tasa por 90 publicada, con procedencia propia; nunca se calculan totales a partir de una tasa redondeada.';
  return text + ' Un guion (—) significa que el dato no está disponible.';
}
function missingReason(p,key){
  if(key==='leaguePosition')return 'No hay un puesto de liga doméstica verificado para este equipo y temporada. No se deduce de los puntos ni de su posición en un torneo europeo.';
  const composite=GradaMetrics.fixedRates[key]||key;
  if((Object.hasOwn(GradaMetrics.ratios,composite)||Object.hasOwn(GradaMetrics.sums,composite))&&p.metricContexts&&!GradaMetrics.context(p,key))return 'Los componentes requieren la misma fuente, minutos y partidos de la misma competición/temporada. Falta un componente o sus muestras no coinciden.';
  if(Object.hasOwn(GradaMetrics.ratios,composite)&&p[GradaMetrics.ratios[composite][1]]===0)return 'El denominador es cero; este cociente no se puede calcular.';
  if(squadMetricKeys.has(key))return 'No hay jugadores de esta posición con score válido y minutos positivos para ponderar.';
  if(key==='radarArea')return GradaRadar.explain(radarProfiles.get(p));
  if(key==='passes')return 'No hay un recuento publicado de pases intentados. No se reconstruye desde porcentajes redondeados; consulta Pases completados.';
  if(key==='progressive')return 'No se publica la definición de pases progresivos en estas fuentes. Pases rompelíneas es una métrica distinta.';
  if(key==='psxgEfficiency'&&p.psxg===0)return 'El xGOT recibido es cero; el cociente de eficacia no tiene un denominador positivo.';
  if(key==='psxg'||key==='psxgEfficiency'||key==='psxg90'||key==='psxgPerMatch')return 'No se pudo verificar xGOT y goles sin autogoles en la misma muestra del portero; no se sustituye con el xG del equipo.';
  if(key==='xgaOnTarget'||key==='xgaOnTargetPerMatch')return 'El mapa del portero no permite comprobar todos los tiros a puerta afrontados en esta muestra.';
  const base=GradaMetrics.fixedRates[key]||GradaMetrics.perMatch[key]||key,context=GradaMetrics.context(p,base);
  if(GradaMetrics.fixedRates[key]||unit==='90'&&rates.has(key)){if(!Number.isFinite(context?.minutes??p.minutes)||(context?.minutes??p.minutes)<=0)return 'Faltan minutos positivos de la fuente de este dato para calcular la tasa.';}
  if(p.pos==='POR'&&['xga','xga90','xgaPerMatch'].includes(key))return 'No se publica xG de todos los tiros recibidos por este portero. Hay métricas separadas de xG a puerta y xGOT cuando su cobertura se verifica.';
  return 'El dato no aparece en las fuentes verificadas para este jugador, competición y muestra. No se completa con cero.';
}
function val(p,k) {
  if(k==='nationality')return GradaNations.label(GradaNationality.info(p));
  if(k==='areaPlayers'){const a=squad(p);return a?a.validPlayers+' / '+a.totalPlayers:'—';}
  for(const [profile,config] of Object.entries(GradaSquads.unitKeys))if(k===config.coverage){const a=unitSummary(p,profile);return a?a.validPlayers+' / '+a.totalPlayers:'—';}
  const n = metric(p,k);
  if (n === null) return '<span class="unavailable" tabindex="0" title="'+esc(missingReason(p,k))+'" aria-label="'+esc(missingReason(p,k))+'">—</span>';
  if(k==='leaguePosition')return n+'.º';
  if(scoreKeys.has(k))return formatScore(p,k,n);
  const factor = ['goalsPerXg','assistsPerXa'].includes(k);
  const decimals = k==='xgPerShot'?3:['xg','xa','xga','xgaOnTarget','psxg','prevented','delta','xgot'].includes(k)?2:view==='rankings'&&rankingAxisKeys.has(k)?2:factor || Object.hasOwn(GradaMetrics.perMatch,k) || GradaMetrics.fixedRates[k] || unit === '90' && rates.has(k) ? 2 : ['xg','xa','xgaOnTarget','psxg','psxgEfficiency','delta','conversion','savepct','xga','psxg','prevented','minutes','accuracy','xgot','shotsPer90',...GradaFotmob.publishedRates,...GradaFotmob.percentages].includes(k) ? 1 : 0;
  return new Intl.NumberFormat('es-ES',{minimumFractionDigits:view==='rankings'&&rankingAxisKeys.has(k)?2:factor?2:0,maximumFractionDigits:decimals}).format(n)+(factor?'×':'');
}
function historyScopeModel(scope){
  const context=scoreContext(),target=scope==='all'?context.reference:GradaLeagues.group(scope)?groupData(scope):datasets.get(scope)?.combined;
  if(!target)return null;
  if(!context.aligned.has(target))context.aligned.set(target,GradaCompetitions.alignPositions(target,context.reference.players));
  return historicalModel(context.aligned.get(target));
}
function playerHistoryIndex(context){
  if(context.playerIndex)return context.playerIndex;
  const model=historyScopeModel('all'),index=new Map();
  for(const [p,profile] of model.players){
    const key=GradaHistory.playerKey(p);
    index.set(key,{key,kind:'player',name:p.name,score:profile?.score??null,profile:profile?.profileKey||p.pos,scope:'all',units:{}});
  }
  context.playerIndex=index;
  return index;
}
function currentPlayers(){
  return loaded?playerHistoryIndex(scoreContext()).values():[];
}
function currentHistoryRecord(key){
  if(!loaded)return null;const context=scoreContext();context.historyCurrent??=new Map();
  if(context.historyCurrent.has(key))return context.historyCurrent.get(key);
  let entry=null;
  if(key.startsWith('player:')){
    entry=playerHistoryIndex(context).get(key)||null;
  }else if(key.startsWith('team:')){
    const scope=key.split('@')[1],model=historyScopeModel(scope),p=model?.data.teams.find(p=>GradaHistory.teamKey(p,scope)===key);
    if(p)entry={key,kind:'team',name:p.name,score:model.teams.get(p)?.score??null,profile:'team.minutes_weighted_mean',units:Object.fromEntries([...model.units].map(([id,s])=>[id,s.teams.get(String(p.id))?.area??null]))};
  }else if(key.startsWith('league:')){
    const scope=key.slice(7),model=historyScopeModel(scope);
    if(model){const entities=model.data.teams.map(t=>{const teamKey=GradaHistory.teamKey(t,scope),record=teamKey&&currentHistoryRecord(teamKey);return record?.entry?{...record.entry,scope}:null;}).filter(Boolean);
      entry=GradaHistory.leagueEntries({leagues:[scope],entities},GradaLeagues.list())[0]||null;}
  }else if(key.startsWith('nation:')||key.startsWith('ideal:')){
    const model=historyScopeModel('leagues');let group,method;
    if(key.startsWith('nation:')){if(!nationCache.has(model))nationCache.set(model,GradaNations.build(model));const nations=nationCache.get(model);group=nations.countries.find(c=>'nation:'+c.code===key);method=nations.method;}
    else{if(!idealCache.has(model))idealCache.set(model,GradaIdeal.build(model,{datasets:context.inputs}));const ideal=idealCache.get(model),parts=key.split(':');
      if(parts[1]==='club'){const team=ideal.data.teams.find(t=>t.league_key===parts[2]&&String(t.sourceRecords?.FotMob?.id)===parts[3]);if(team)group=GradaIdeal.club(ideal,team.id);}
      else group=ideal.groups.find(g=>'ideal:'+g.id===key);method=ideal.method;
    }
    if(group)entry={key,kind:key.startsWith('nation:')?'nation':'ideal',name:group.name,score:group.score,profile:(key.startsWith('nation:')?'nation.':'ideal.')+method,units:Object.fromEntries(Object.entries(group.units||{}).map(([k,v])=>[k,v.score??null]))};
  }
  const result={modelHash:GradaHistory.modelHash,season:'2026/27',leagues:historyLeagues(),entry};context.historyCurrent.set(key,result);return result;
}
function historyLeagues(){return scoreContext().inputs.map(d=>d.metadata.league_key);}
function formatScore(record,key,value){
  const sample=key==='radarArea'?radarProfiles.get(record)?.scoreSample:null;
  const combinedSample=Number.isFinite(value)&&Number.isFinite(record.minutes)&&record.minutes<GradaRadar.minimumScoreMinutes&&
    sample?.minutes>=GradaRadar.minimumScoreMinutes&&sample.competitions.length>1;
  const note=combinedSample?'<small class="metric-source">Temporada · '+seasonValue(sample.minutes)+' min</small>':'';
  return GradaHistory.fmt(value)+scoreDelta(record,key,value)+note;
}
function scoreDelta(p,key,value){
  if(!scoreHistory||!scoreKeys.has(key))return '';
  if(key==='radarArea')return scoreHistory.delta(GradaHistory.playerKey(p),value,historyLeagues(),null,radarProfiles.get(p)?.profileKey);
  const unit=Object.entries(GradaSquads.unitKeys).find(([,v])=>v.area===key)?.[0]||null;
  return scoreHistory.delta(GradaHistory.teamKey(p,currentLeague),value,historyLeagues(),unit);
}
function lineupDelta(kind,id,value){return scoreHistory?.delta(kind+':'+id,value,historyLeagues())||'';}
function compare(a,b,key = sort) {
  const x = key==='nationality'?(GradaNationality.info(a)?GradaNationality.label(GradaNationality.info(a)):null):key==='tacticalRole'?GradaRoles.info(a).label:['name','team','pos','league'].includes(key) ? a[key] ?? null : metric(a,key), y = key==='nationality'?(GradaNationality.info(b)?GradaNationality.label(GradaNationality.info(b)):null):key==='tacticalRole'?GradaRoles.info(b).label:['name','team','pos','league'].includes(key) ? b[key] ?? null : metric(b,key);
  if (x === null && y === null) return a.name.localeCompare(b.name);
  if (x === null) return 1;
  if (y === null) return -1;
  const d = typeof x === 'string' ? x.localeCompare(y) : x-y;
  return d ? direction*d : a.name.localeCompare(b.name);
}
function keysFor(p,isTeam = false) { let keys=isTeam?teamkeys:p.pos==='POR'?keeperkeys:playerkeys;if(!isTeam)keys=[...keys,...(p.pos==='POR'?['savesPer90']:['goalsPer90','assistsPer90'])];if(!isTeam&&unit==='90')keys=[...new Set(keys.map(k=>per90Columns[k]||k))];const result=keys.filter(k=>unit!=='90'||!GradaMetrics.fixedRates[k]||!keys.includes(GradaMetrics.fixedRates[k]));const first=isTeam?'teamArea':'radarArea';return [first,...new Set([...(isTeam?[]:['nationality']),...result.filter(k=>k!==first)])]; }
function columns() {
  let base;
  if (isTeamView()) base = ['name',...teamkeys];
  else if (pos === 'POR') base = ['name','team','matches','minutes','saves','savesPerMatch','savepct','conceded','concededPerMatch',...(unit === 'total' ? ['conceded90'] : []),'psxg','psxgEfficiency','psxgPerMatch','xgaOnTarget','xgaOnTargetPerMatch',...(unit === 'total' ? ['psxg90'] : []),'prevented','highClaims','sweeperActions','clean'];
  else if (pos === 'DEF') base = ['name','team','minutes','tackles','interceptions','recoveries','clearances','blocks','lineBreakingPasses','completedPer90','accuracy'];
  else if (pos === 'MED') base = ['name','team','minutes','completedPer90','accuracy','lineBreakingPasses','tackles','interceptions','recoveries','xa','keypasses','chancesCreated','bigChancesCreated','goals','assists','shots','shotsOnTargetPer90'];
  else base = ['name','team','pos','minutes','shots','shotsOnTargetPer90','goals','assists','xg','xa','xgPerShot','goalInvolvementsPer90','xgXaPer90','goalsPerXg','assistsPerXa','conversion','dribblesPer90'];
  if(view!=='teams')base.push('radarArea');
  if(!isTeamView()&&pos!=='POR'){base=base.filter(k=>k!=='keypasses');if(unit==='90')base=base.map(k=>k==='shots'?'shotsPer90':k);else base.push('shotsPer90');}
  if (view !== 'teams' && pos !== 'POR') {
    for (const key of [unit==='90'?'shotsPer90':'shots','goalsPerXg','assistsPerXa']) if (!base.includes(key)) base.push(key);
  }
  if(!isTeamView()&&unit==='90')base=base.map(k=>per90Columns[k]||k);
  for(const rule of numericRules()) if(rule.value!==''&&labels[rule.key]&&!base.includes(rule.key)) base.push(rule.key);
  if(view==='rankings'){
    const mid=activeUnit(),config=GradaSquads.unitKeys[mid];
    base=['name',...(isTeamView()?['leaguePosition']:['team']),...(isLeagueGroup()?['league']:[]),...(isTeamView()?['teamArea','areaPlayers',...(mid?[config.area,config.coverage]:[])]:['radarArea']),isTeamView()?'matches':'minutes',...(isTeamView()?[]:[...rankingAxisKeys])];
  }
  if(!isTeamView())base.push('penaltiesCommitted');
  if(isLeagueGroup()&&!base.includes('league'))base.splice(1,0,'league');
  for(const rule of numericRules())if(rule.value!==''&&labels[rule.key]&&!base.includes(rule.key))base.push(rule.key);
  if (labels[sort] && !base.includes(sort)) base.push(sort);
  if(view!=='rankings'&&isLeaderRate(sort)){base=base.filter(k=>k!==sort&&!(unit==='90'&&k===GradaMetrics.fixedRates[sort]));base.splice(base.indexOf('name')+1,0,sort);}
  if(!isTeamView())base.splice(Math.max(base.indexOf('team')+1,1),0,'nationality','tacticalRole');
  base=[...new Set(base)];
  const scoreColumn=isTeamView()?(view==='rankings'&&activeUnit()?GradaSquads.unitKeys[activeUnit()].area:'teamArea'):'radarArea';
  const primary=view==='players'&&activeLeaderKey?activeLeaderKey:scoreColumn;
  return GradaExplore.scoreFirst(base,primary);
}

function clubOptions(){return data?GradaClubs.options(data).filter(o=>!isTeamView()||o.id!==GradaClubs.multiKey):[];}
function selectedTeamIds(){const valid=new Set(teams().map(t=>String(t.id)));return [...selectedClubs].filter(id=>valid.has(id));}
function updateClubSummary(){
  const options=clubOptions(),chosen=options.filter(o=>selectedClubs.has(String(o.id)));
  $('#club-filter-summary').textContent=chosen.length===1?chosen[0].label:chosen.length?chosen.length+' equipos':'Todos los equipos';
  $('#compare-picked').disabled=selectedTeamIds().length!==2;
}
function searchClubOptions(){
  const normalize=value=>String(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const query=normalize($('#club-filter-search').value).trim();let visible=0;
  $$('#club-options label').forEach(label=>{label.hidden=!normalize(label.textContent).includes(query);if(!label.hidden)visible++;});
  $('#club-filter-empty').hidden=visible>0;
}
function renderClubOptions(){
  $('#club-options').innerHTML='<legend class="visually-hidden">Equipos incluidos</legend>'+clubOptions().map(o=>'<label><input type="checkbox" value="'+esc(o.id)+'"'+(selectedClubs.has(String(o.id))?' checked':'')+'><span>'+GradaBranding.teamLabel(teams().find(t=>String(t.id)===String(o.id))||{name:o.label},{label:o.label})+'</span></label>').join('');
  searchClubOptions();updateClubSummary();
}
function clearClubSelection(){
  selectedClubs.clear();$('#club-filter-search').value='';
  $$('#club-options input').forEach(input=>input.checked=false);searchClubOptions();updateClubSummary();
}
function renderTeamComparison(){
  $('#team-comparison').hidden=view!=='teams';if(view!=='teams')return;
  const ordered=[...teams()].sort((a,b)=>(squad(b)?.area??-1)-(squad(a)?.area??-1)||a.name.localeCompare(b.name));
  teamCompareChoices=GradaExplore.pair(ordered,teamCompareChoices);
  const alphabetical=[...teams()].sort((a,b)=>alphabet.compare(a.name,b.name)||alphabet.compare(a.league||'',b.league||''));
  for(const [i,id]of ['#compare-team-left','#compare-team-right'].entries()){
    const select=$(id),options=alphabetical.map(t=>'<option value="'+esc(t.id)+'"'+(String(t.id)===teamCompareChoices[1-i]?' disabled':'')+'>'+esc(t.name+(isLeagueGroup()?' · '+GradaBranding.competitionName(t.league_key,t.league):''))+'</option>').join('');
    if(select.innerHTML!==options)select.innerHTML=options;
    select.value=teamCompareChoices[i]||'';select.disabled=teams().length<2;
  }
  const details=new Map($$('#team-comparison-body details').map(el=>[el.id,el.open]));
  const comparison=GradaExplore.compareTeams(scoreModel,teamCompareChoices);
  const notes=comparison?[comparison.left,comparison.right].map(t=>scoreInsight(t,true,t.name)).join(''):'';
  $('#team-comparison-body').innerHTML=(notes?'<div class="team-insights">'+notes+'</div>':'')+GradaExplore.renderTeamComparison(comparison);
  $$('#team-comparison-body details').forEach(el=>{if(details.has(el.id))el.open=details.get(el.id);});
}

function numericRules() {
  const rules = [];
  for (const [id,key] of [['min-minutes','minutes'],['min-goals','goals']]) if ((key!=='minutes'||!isTeamView())&&$('#'+id).value !== '') rules.push({key,op:'>=',value:$('#'+id).value});
  $$('#metric-rules .metric-rule').forEach(row=>rules.push({key:row.querySelector('[data-rule-key]').value,op:row.querySelector('[data-rule-op]').value,value:row.querySelector('[data-rule-value]').value}));
  for(const rule of rules){
    if(scoreKeys.has(rule.key)&&rule.value!=='')rule.value=Number(rule.value)/1000;
  }
  return isTeamView()?rules.filter(r=>r.key!=='age'):rules;
}
function addMetricRule() {
  if ($$('#metric-rules .metric-rule').length >= 6) return;
  const row = document.createElement('div'); row.className = 'metric-rule';
  row.innerHTML = '<select data-rule-key aria-label="Métrica del filtro">'+Object.entries(labels).filter(([k])=>(k!=='age'||!isTeamView())&&!['name','team','pos','league','tacticalRole','nationality'].includes(k)).map(([k,v])=>'<option value="'+k+'">'+esc(k==='radarArea'&&isTeamView()?columnLabel(k,true):v)+'</option>').join('')+'</select><select data-rule-op aria-label="Comparación"><option value=">=">≥</option><option value=">">&gt;</option><option value="<=">≤</option><option value="<">&lt;</option></select><input data-rule-value type="number" step="any" aria-label="Valor del filtro" placeholder="Valor"><button data-rule-remove class="linkbtn" aria-label="Eliminar filtro">×</button>';
  $('#metric-rules').append(row); $('#add-rule').disabled = $$('#metric-rules .metric-rule').length >= 6;
}
function standingContext(standing){
  const when=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Madrid'}).format(new Date(standing.captured_at));
  return GradaBranding.competitionName(standing.league_key,standing.competition)+' · '+standing.season+(standing.phase?' · '+standing.phase:'')+' · '+standing.source+' · captura '+when+' (Madrid)'+(Number.isInteger(standing.matches)?' · '+standing.matches+' PJ de origen':'');
}
function originMark(record,key) {
  if(key==='leaguePosition'){
    const standing=teamStanding(record);if(!standing)return '';
    return '<small class="metric-source" title="'+esc(standingContext(standing))+'">'+esc(GradaBranding.competitionName(standing.league_key,standing.competition)+' · '+standing.source)+'</small>';
  }
  if(key==='nationality'){const n=GradaNationality.info(record);return n?'<small class="metric-source" title="'+esc(n.context.url)+'">FotMob · '+esc(new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeZone:'Europe/Madrid'}).format(new Date(n.context.captured_at)))+'</small>':'';}
  if(squadMetricKeys.has(key)&&squad(record))return '<small class="metric-source" title="'+esc(['teamArea','areaPlayers'].includes(key)?GradaSquads.definition:GradaSquads.definition)+'">GRADA · plantilla</small>';
  if(key==='radarArea'&&isTeamView()&&metric(record,key)===null)return '<small class="metric-source">'+esc(indexPending(record))+'</small>';
  if(key==='radarArea'&&metric(record,key)!==null){
    const profile=radarProfiles.get(record);
    const visibleAxes=profile.displayAxes||profile.axes;
    const info=profile.fairPlay,adjustment=profile.kind==='team'?'':info?.status==='verified'?(info.penaltyFraction>0?'Juego limpio −'+new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(info.penaltyFraction*100)+' %':'Juego limpio · sin descuento'):'Juego limpio · sin ajuste';
    return '<small class="metric-source" title="'+esc(profile.profileLabel+' · '+visibleAxes.map(a=>a.label).join(', ')+(profile.attack?' · Cálculo: ejes no ofensivos y bloque ofensivo, sin duplicar.':'')+' · '+adjustment)+'">GRADA · '+esc(profile.kind==='team'?'Equipo':({DEF_FB:'Lateral mixto',MED_ATT:'MED ofensivo',MED_DEF:'MED defensivo',MED:'MED general'}[profile.profileKey]||record.pos))+' · '+visibleAxes.length+' ejes</small>'+(adjustment?'<small class="metric-source fairplay-source">'+esc(adjustment)+'</small>':'');
  }
  return isCombined()?GradaComponents.sourceMark(record,key,data.metadata,view==='rankings'&&rankingAxisKeys.has(key)?GradaRadar.axis(key).unit:view==='rankings'?'total':unit):'';
}
function combinationNote(record) {
  if (!isCombined()) return '';
  const club=record.team!==undefined?GradaClubs.info(record,teams()):null;
  const clubNote=club&&club.kind!=='single'?'<p class="sub club-note">'+esc(club.description)+'</p>':'';
  const tactical=record.team!==undefined?GradaRoles.info(record):null;
  const tacticalNote=tactical?'<p class="sub tactical-note">'+(tactical.codes.length?'Puestos publicados: '+esc(tactical.label)+' · FotMob · '+esc(new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeZone:'Europe/Madrid'}).format(new Date(tactical.context.captured_at)))+'. Puede declarar varios puestos; no conocemos los minutos en cada uno.':'Sin posición detallada verificada; no se deduce de las estadísticas.')+'</p>':'';
  const statistical=statisticalProfileNote(record),goalContext=record.metricContexts?.goals;
  const goalNote=goalContext?.selection?.method==='goal_sample_freshness_v1'?'<p class="sub goal-freshness-note">Goles: '+(goalContext.selection.basis==='more_matches'?'muestra más completa':'captura posterior con la misma cobertura')+' de '+esc(goalContext.source)+', en lugar de '+esc(goalContext.selection.preferred_source)+'. La procedencia de cada cifra indica su fecha y muestra.</p>':'';
  const league=record.league_key||currentLeague,id=record.id.startsWith(league+':')?record.id.slice(league.length+1):record.id;
  const link='?'+new URLSearchParams({datos:'publicados',liga:league,jugador:id});
  const positionNote=record.positionResolution?'<p class="sub position-note">'+esc(GradaPositions.describe(record))+' <a href="'+esc(link)+'">Ver captura publicada</a></p>':'';
  if(isLeagueGroup())return '<p class="sub combination-note">'+esc(GradaBranding.competitionName(record.league_key,record.league))+' · datos y prioridad de la liga original; referencia del radar: todas las primeras divisiones cargadas.</p>'+clubNote+positionNote+tacticalNote+statistical+goalNote;
  const text = !record.combination?.matched?'Sin coincidencia única en las fuentes complementarias: se conservan los datos del catálogo.':record.combination.conflicting_fields.length?'Hay discrepancias entre las fuentes. Se conserva la prioridad indicada, con la excepción de goles de muestras más completas o posteriores comprobadas. Cada cifra muestra su origen.':'Fuentes enlazadas: '+Object.keys(record.sourceRecords).join(', ')+'. Prioridad de métricas: '+(data.metadata.metric_priority||Object.keys(data.metadata.sources)).join(' → ')+'.';
  return '<p class="sub combination-note">'+text+'</p>'+clubNote+positionNote+tacticalNote+statistical+goalNote;
}
function statisticalProfileNote(record){
  if(record.pos!=='MED')return '';
  const kind=scoreModel.roles.get(record),attack=scoreModel.indices.get('MED_ATT')?.get(record)?.rolePercentile,defense=scoreModel.indices.get('MED_DEF')?.get(record)?.rolePercentile;
  if(!kind)return '<p class="sub midfield-note">Perfil estadístico sin clasificar: faltan ejes o muestra de sus índices. Se usa el radar general de mediocampo si tiene datos suficientes; no se le atribuye un perfil ofensivo o defensivo.</p>';
  const label={MED_ATT:'ofensivo',MED_DEF:'defensivo'}[kind];
  const pct=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
  return '<p class="sub midfield-note">Perfil estadístico: '+label+' · índice ofensivo P'+pct.format(attack)+' / defensivo P'+pct.format(defense)+'. Solo una ventaja ofensiva de más de 10 puntos asigna perfil ofensivo; el resto se integra en defensivos. Describe sus cifras frente a otros MED; no determina si juega de pivote, interior o mediapunta. Este perfil selecciona los ejes de su único score; cambiar de ranking no lo modifica.</p>';
}
const seasonNumber=new Intl.NumberFormat('es-ES',{maximumFractionDigits:2});
const seasonValue=value=>Number.isFinite(value)?seasonNumber.format(value):'—';
function scoreInsight(record,isTeam,name=''){
  const profile=radarProfiles.get(record);
  const lines=isTeam?GradaComponents.teamSummary(scoreModel,record):GradaComponents.playerSummary(profile,record.minutes);
  if(!lines.length)return '';
  const reference=isTeam?'Frente a los equipos de '+GradaBranding.competitionName(record.league_key||data.metadata.league_key):Number.isFinite(profile?.score)?'Frente a jugadores de su posición':'';
  return GradaComponents.insight(lines,reference,name);
}
function radarFor(record) {
  const profile=radarProfiles.get(record),sample=profile?.scoreSample,parts=record.competitionBreakdown||sample?.competitions;
  const ledger=parts?'<details class="national-ledger"><summary>Desglose por competición · '+parts.length+'</summary><p class="sub">El score usa la temporada disponible, independientemente del filtro. Cada eje conserva su muestra. Totales: suma de cifras conocidas; tasas: minutos propios. Los porcentajes sin denominador publicado son medias por minutos. Un guion no equivale a cero.</p><div class="tablewrap"><table><thead><tr><th>Competición</th><th>Min</th><th>Goles</th><th>Asist.</th><th>xG</th><th>xA</th></tr></thead><tbody>'+parts.map(p=>'<tr><th>'+esc(GradaBranding.competitionName(p.competition,p.label))+'</th>'+['minutes','goals','assists','xg','xa'].map(k=>'<td>'+seasonValue(p[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>':'';
  const position=record.seasonPosition?'<p class="sub">Posición de temporada: '+esc(record.pos)+' · puesto publicado en '+esc(GradaBranding.competitionName(record.seasonPosition.competition))+', con prioridad de liga y después minutos, independiente del score.</p>':'';
  const minutes=sample?'<p class="sub">Muestra del score · '+seasonValue(sample.minutes)+' min · '+sample.competitions.length+(sample.competitions.length===1?' competición':' competiciones')+'</p>':'';
  return minutes+GradaComponents.radar(record,players(),data.metadata,profile,{scoreChange:scoreDelta(record,scoreModel?.teams.has(record)?'teamArea':'radarArea',profile?.score)})+ledger+(position?'<details><summary>Posición de temporada</summary>'+position+'</details>':'');
}
function rows() {
  const search=$('#search').value.trim().toLocaleLowerCase('es'),rules=numericRules(),def=GradaRadar.definition(rankingProfile);
  return (isTeamView()?teams():players()).filter(p=>{
    if(view==='players'&&activeLeaderKey&&!leaderEligible(p,activeLeaderKey))return false;
    if(!isTeamView()&&pos!=='Todos'&&p.pos!==pos)return false;
    if(!GradaExplore.matchesTeams(p,selectedClubs,teams(),{team:isTeamView()}))return false;
    if(!isTeamView()&&!GradaRoles.matches(p,$('#rolefilter').value))return false;
    if(view==='rankings'&&!GradaScores.eligible(scoreModel,p,def,rankingMinimum,{includePending:isTeamView()}))return false;
    return GradaFilters.textMatches(p,search)&&GradaFilters.matches(p,rules,(record,key)=>(key==='age'||key==='leaguePosition'||key==='radarArea'||squadMetricKeys.has(key))?metric(record,key):GradaMetrics.metric(record,key,'total'));
  }).sort((a,b)=>compare(a,b));
}
// A body-level tooltip stays visible outside the horizontally scrolling table.
let helpAnchor = null, helpTimer;
const tooltip = $('#column-tooltip');
function hideHelp(force = false) {
  clearTimeout(helpTimer);
  if (!force && helpAnchor === document.activeElement) return;
  tooltip.hidden = true;
  helpAnchor = null;
}
function showHelp(button) {
  clearTimeout(helpTimer);
  helpAnchor = button;
  tooltip.textContent = GradaExplore.shortHelp(button.dataset.help,description(button.dataset.help),{team:isTeamView(),per90:view==='rankings'&&rankingAxisKeys.has(button.dataset.help)?GradaRadar.axis(button.dataset.help).unit==='90':unit==='90'&&rates.has(button.dataset.help)});
  tooltip.hidden = false;
  const rect = button.getBoundingClientRect(), width = tooltip.offsetWidth, height = tooltip.offsetHeight;
  tooltip.style.left = Math.max(8,Math.min(rect.left,window.innerWidth-width-8))+'px';
  tooltip.style.top = Math.max(8,rect.bottom+height+14 > window.innerHeight ? rect.top-height-8 : rect.bottom+8)+'px';
}
function bindHelp() {
  $$('[data-help]').forEach(b=>{
    b.onpointerenter = () => showHelp(b);
    b.onpointerleave = () => { helpTimer = setTimeout(()=>hideHelp(),160); };
    b.onfocus = () => showHelp(b);
    b.onblur = () => hideHelp(true);
    if (b.classList.contains('column-info')) b.onclick = () => showHelp(b);
  });
}
document.addEventListener('keydown',e=>{ if (e.key === 'Escape') hideHelp(true); });
document.addEventListener('pointerdown',e=>{ if (!e.target.closest('[data-help]') && !tooltip.contains(e.target)) hideHelp(true); });
window.addEventListener('resize',()=>hideHelp(true));
document.addEventListener('scroll',()=>hideHelp(true),true);
function renderTable() {
  if(view==='players')$('#tablesub').textContent=activeLeaderKey?'Ranking de '+labels[activeLeaderKey]+(activeLeaderKey==='savesPer90'?' · porteros':' · jugadores de campo')+'. Misma selección que en portada.':'Selecciona un nombre para ver su radar. Score entre 0 y 1000; — = no disponible.';
  const leaderRate=view==='players'&&activeLeaderKey&&isLeaderRate(activeLeaderKey);
  $('#leader-kpi-filter').hidden=!leaderRate;
  if(leaderRate){$('#leader-kpi-min').value=leaderMinimum(activeLeaderKey);$('#leader-kpi-note').textContent=labels[activeLeaderKey]+' · minutos de la fuente de esta tasa. El mismo mínimo se aplica en portada.';}
  hideHelp(true);
  const cols = columns(), a = rows();
  const tableViewport=$('#score-table-viewport');
  const pageKey=[currentLeague,view,rankingProfile,sort,direction,unit,activeLeaderKey].join('|');
  if(data!==tableData||pageKey!==tablePageKey||a.length!==tableRows.length||a.some((p,i)=>p!==tableRows[i])){
    tablePage=0;
    tableViewport.scrollTop=0;
  }
  tableRows=a;tablePageKey=pageKey;tableData=data;
  tablePage=Math.min(tablePage,Math.max(0,Math.ceil(a.length/tablePageSize)-1));
  const offset=tablePage*tablePageSize,page=a.slice(offset,offset+tablePageSize);
  $('#thead').innerHTML = '<tr>'+cols.map((k,i)=>k==='rank'?'<th scope="col" class="rank-column"><button class="column-info" data-help="rank" aria-label="Descripción del puesto" aria-describedby="column-tooltip">#</button></th>':'<th scope="col"'+(i===0?' class="score-main"':'')+' aria-sort="'+(sort===k?direction<0?'descending':'ascending':'none')+'"><div class="column-head"><button data-sort="'+k+'">'+esc(columnLabel(k))+(sort===k?direction<0?' ↓':' ↑':'')+'</button><button class="column-info" data-help="'+k+'" aria-label="Descripción: '+esc(columnLabel(k))+'" aria-describedby="column-tooltip">ⓘ</button></div></th>').join('')+'</tr>';
  $('#tbody').innerHTML = page.map((p,i)=>'<tr>'+cols.map((k,column)=>{
    let content;
    if(k==='rank')content=view==='rankings'&&isTeamView()&&squadMetricKeys.has(sort)&&metric(p,sort)===null?'—':String(offset+i+1).padStart(2,'0');
    else if(k==='name')content='<button class="namebtn" data-detail="'+esc(p.id)+'">'+(isTeamView()?GradaBranding.teamLabel(p):'<span class="initials">'+esc(initials(p.name))+'</span>'+esc(p.name))+'</button>'+(isTeamView()?'':'<small class="birth-note">'+(birthInfo(p)?.label||'—')+'</small>');
    else if(k==='tacticalRole')content='<span class="role-label" title="'+esc(GradaRoles.info(p).label)+'">'+esc(GradaRoles.info(p).codes.join(' / ')||'—')+'</span>';
    else if(k==='pos')content='<span class="pos" tabindex="0" title="'+esc(GradaPositions.describe(p))+'">'+esc(p.pos)+'</span>';
    else if(k==='team')content=GradaBranding.playerClub(p,teams());
    else if(k==='league')content=GradaBranding.leagueLabel(p.league_key||data?.metadata.league_key,p.league);
    else content=(column===0?'<strong>'+val(p,k)+'</strong>':val(p,k))+originMark(p,k);
    return '<td class="'+(column===0?'score-main':k==='rank'?'rank-column':['goals','xg','saves'].includes(k)?'highlight':'')+'">'+content+'</td>';
  }).join('')+'</tr>').join('') || '<tr><td colspan="'+cols.length+'" class="empty">'+(loaded?'No hay resultados con estos filtros.':'Aún no hay datos importados.')+'</td></tr>';
  $('#count').textContent = a.length+' '+(isTeamView()?'equipos':'jugadores')+' · '+source()+(isLive()?' · plantillas actuales':'')+(view==='rankings'?' · unidades por eje':unit === '90'?' · volumen por 90 min':'');
  $('#table-pagination').hidden=a.length<=tablePageSize;
  $('#table-page-status').textContent=Math.min(offset+1,a.length)+'–'+(offset+page.length)+' de '+a.length;
  $('#table-previous').disabled=tablePage===0;$('#table-next').disabled=offset+page.length>=a.length;
  function goToPage(index){
    tablePage=index;
    renderTable();
    tableViewport.scrollTop=0;
    tableViewport.scrollIntoView({block:'start'});
  }
  $('#table-previous').onclick=()=>{if(tablePage>0)goToPage(tablePage-1);};
  $('#table-next').onclick=()=>{if(offset+page.length<a.length)goToPage(tablePage+1);};
  $('#radar-table-note').hidden=false;
  $('#radar-table-note').textContent=view==='rankings'&&activeUnit()?GradaSquads.unitDefinition(activeUnit())+' Los filtros y el mínimo de PJ del equipo no cambian los pesos.':isTeamView()?GradaSquads.definition+' Entre 0 y 1000; cobertura en Jugadores ponderados. Los filtros no cambian pesos ni scores.':view==='rankings'?'Orden por el score único de su posición y perfil; muestra filtrada desde '+rankingMinimum+' minutos de temporada. La referencia y el score se mantienen al cambiar de ranking o liga.':'Score único por jugador y perfil, entre 0 y 1000; — si faltan ejes o muestra. La liga y los filtros no cambian la referencia.';
  if(view==='rankings'&&GradaRadar.definition(rankingProfile).roleKey)$('#radar-table-note').textContent+=' Solo puestos publicados verificados; los polivalentes pueden aparecer en varios grupos. Se conserva el mismo score individual; los laterales/carrileros combinan ataque y defensa.';
  $$('[data-sort]').forEach(b=>b.onclick=()=>{ direction = sort === b.dataset.sort ? -direction : b.dataset.sort==='leaguePosition'?1:-1; sort = b.dataset.sort; renderTable(); });
  $$('[data-detail]').forEach(b=>b.onclick=()=>detail(b.dataset.detail,isTeamView()));
  bindHelp();
}
function isLeaderRate(key){return Object.hasOwn(GradaMetrics.fixedRates,key)||key==='dribblesPer90';}
function leaderMinimum(key){return isLeaderRate(key)?leaderMinimums[key==='savesPer90'?'saves':'field']:0;}
function leaderEligible(player,key){
  if(key==='savesPer90'?player.pos!=='POR':player.pos==='POR')return false;
  if(GradaMetrics.metric(player,key,'total')===null)return false;
  const context=GradaMetrics.context(player,key),minimum=leaderMinimum(key),minutes=context&&Object.hasOwn(context,'minutes')?context.minutes:player.minutes;
  if(minimum>0&&(!Number.isFinite(minutes)||minutes<minimum))return false;
  return key!=='accuracy'||player.passes>=30||player.passes==null&&context?.minutes>=defaultFieldLeaderMinutes;
}
function setLeaderMinimum(kind,value){if(!Object.hasOwn(leaderMinimums,kind))return;const minimum=Number(value);if(!Number.isFinite(minimum)||minimum<0)return;leaderMinimums[kind]=minimum;$('#leader-field-min').value=leaderMinimums.field;$('#leader-saves-min').value=leaderMinimums.saves;renderLeaders();renderTable();}
function renderLeaders() {
  const categories = [['Goles','goals'],['Goles /90 min','goalsPer90'],['Pases completados /90 min','completedPer90'],['Asistencias','assists'],['Asistencias /90 min','assistsPer90'],['Goles esperados','xg'],['xA','xa'],['Precisión de pase','accuracy'],['Paradas /90 min','savesPer90'],['Regates completados /90 min','dribblesPer90'],['Entradas /90 min', 'tacklesPer90'],['Intercepciones /90 min', 'interceptionsPer90'],['Recuperaciones /90 min', 'recoveriesPer90'],['Despejes /90 min', 'clearancesPer90'],['Bloqueos /90 min', 'blocksPer90'],['Ocasiones creadas /90 min', 'chancesCreatedPer90'],['Pases rompelíneas /90 min', 'lineBreakingPassesPer90']];
  $('#leaders').innerHTML = categories.map(([title,key])=>{
    const value=p=>GradaMetrics.metric(p,key,'total'),rate=isLeaderRate(key);
    const list=players().filter(p=>leaderEligible(p,key)).sort((a,b)=>value(b)-value(a)||a.name.localeCompare(b.name)).slice(0,5);
    const format=p=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:rate?2:['xg','xa','accuracy'].includes(key)?1:0}).format(value(p));
    return '<article class="leadercard" data-leader-key="'+key+'"><h3>'+esc(title)+'</h3>'+(rate?'<p class="leader-sample-note">Mínimo '+leaderMinimum(key)+' min de su fuente</p>':'')+list.map((p,i)=>{const context=GradaMetrics.context(p,key),minutes=rate?' · '+(Number.isFinite(context?.minutes)?new Intl.NumberFormat('es-ES').format(context.minutes)+' min de la tasa':'minutos no publicados'):'';return '<div class="leaderrow"><span class="leaderplace">'+(i+1)+'</span><button class="namebtn" data-leader-profile="'+esc(p.id)+'"><span class="initials">'+esc(initials(p.name))+'</span><span>'+esc(p.name)+'<small>'+GradaBranding.playerClub(p,teams(),{size:'xs'})+esc(minutes)+'</small></span></button><strong>'+format(p)+(key==='accuracy'?'%':'')+originMark(p,key)+'</strong></div>';}).join('')+(list.length?'':'<p class="empty">'+(loaded?'Sin datos con esta tasa y muestra mínima.':'Sin datos importados')+'</p>')+'<button class="leaderlink" data-leader-sort="'+key+'">Ver ranking →</button></article>';
  }).join('');
  $$('[data-leader-profile]').forEach(b=>b.onclick=()=>detail(b.dataset.leaderProfile,false));
  $$('[data-leader-sort]').forEach(b=>b.onclick=()=>{sort=b.dataset.leaderSort;activeLeaderKey=sort;$('#rolefilter').value='';unit=isLeaderRate(sort)?'90':'total';pos=sort==='savesPer90'?'POR':'Todos';direction=-1;$('#search').value='';clearClubSelection();$('#min-minutes').value='';$('#min-goals').value='';$('#metric-rules').innerHTML='';$('#add-rule').disabled=false;$$('[data-unit]').forEach(q=>q.classList.toggle('on',q.dataset.unit===unit));syncPositions();navigate('players');});
}
function openRanking(key,id=null){
  const def=GradaRadar.definition(key);rankingProfile=key;rankingMinimum=def.minimum;$('#ranking-min').value=rankingMinimum;$('#search').value='';clearClubSelection();$('#rolefilter').value='';$('#min-minutes').value='';$('#min-goals').value='';$('#metric-rules').innerHTML='';$('#add-rule').disabled=false;
  navigate('rankings');if(id)detail(id,def.kind==='team');
}
function renderRankingPreviews(){
  const targets={DEL:'#striker-leaders',POR:'#keeper-leaders',DEF:'#defender-leaders',DEF_CB:'#central-leaders',DEF_FB:'#fullback-leaders',MED_ATT:'#attacking-midfield-leaders',MED_DEF:'#defensive-midfield-leaders',TEAM_ATTACK:'#ranks',TEAM_STRIKERS:'#striker-team-leaders',TEAM_DEFENSE:'#defense-leaders',TEAM_MED_ATT:'#team-attacking-midfield-leaders',TEAM_MED_DEF:'#team-defensive-midfield-leaders',TEAM_OVERALL:'#overall-team-leaders'};
  for(const def of GradaRadar.rankingDefinitions){
    const key=def.key,target=targets[key],mid=def.aggregateProfile,sum=def.kind==='team',records=sum?teams():players();
    const summary=p=>mid?unitSummary(p,mid):squad(p),score=p=>GradaScores.value(scoreModel,p,def);
    const scoreKey=sum?(mid?GradaSquads.unitKeys[mid].area:'teamArea'):'radarArea';
    const ranked=records.filter(p=>GradaScores.eligible(scoreModel,p,def)).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)).slice(0,5);
    $(target).innerHTML=ranked.map((p,i)=>{
      const standing=sum?teamStanding(p):null,coverage=sum?summary(p):null,caption=sum?coverage.validPlayers+' / '+coverage.totalPlayers+' jugadores ponderados':(p.pos==='MED'||radarProfiles.get(p).profileKey==='DEF_FB'?radarProfiles.get(p).profileLabel:p.pos);
      return '<div class="rank"><span class="ranknum">'+(i+1)+'</span><div class="rankname"><button class="namebtn" data-open-ranking="'+key+'" data-preview-id="'+esc(p.id)+'">'+(sum?GradaBranding.teamLabel(p):esc(p.name))+'</button><small>'+[p.league?GradaBranding.leagueLabel(p.league_key||data?.metadata.league_key,p.league):'',sum?'':GradaBranding.playerClub(p,teams(),{size:'xs'}),sum?(standing?'<span title="'+esc(standingContext(standing))+'">'+esc(standing.position+'.º en '+GradaBranding.competitionName(standing.league_key,standing.competition))+'</span>':'Puesto en liga: —'):'',esc(caption)].filter(Boolean).join(' · ')+'</small></div><div class="rankscore">'+formatScore(p,scoreKey,score(p))+'<small class="rank-score-label">'+(sum?'Score ponderado':def.kind==='player'?'Score de jugador':'Score 0–1000')+'</small></div></div>';
    }).join('')+(ranked.length?'':'<p class="empty">Sin candidatos con scores válidos y muestra suficiente.</p>')+'<button class="linkbtn" data-open-ranking="'+key+'" '+(!loaded?'disabled':'')+'>Ver ranking completo →</button>';
  }
  $$('#overview [data-open-ranking]').forEach(button=>button.onclick=()=>openRanking(button.dataset.openRanking,button.dataset.previewId));
}
function renderScoreCoverage(){
  const panel=$('#score-coverage');panel.hidden=!loaded;
  if(!loaded)return;
  const report=GradaScores.coverage(scoreModel),format=new Intl.NumberFormat('es-ES').format;
  const cards=[['Jugadores',report.total],['Con score',report.valid],['Sin score',report.pending]];
  const validPercent=report.total?Math.round(report.valid/report.total*1000)/10:null,percentages={'Con score':validPercent,'Sin score':validPercent===null?null:100-validPercent};
  const percentLabel=label=>!Object.hasOwn(percentages,label)?'':'<small class="score-coverage-percent">'+(percentages[label]===null?'—':new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(percentages[label])+' %')+' del total</small>';
  panel.innerHTML='<div class="sectionhead"><div><h2 id="score-coverage-title">Cobertura del score</h2><p class="sub">Jugadores de la selección de competiciones · score de toda la temporada cargada.</p></div></div><div class="score-coverage-counts">'+cards.map(([label,value])=>'<div><span>'+label+'</span><strong>'+format(value)+'</strong>'+percentLabel(label)+'</div>').join('')+'</div><progress max="'+Math.max(report.total,1)+'" value="'+report.valid+'" aria-label="'+report.valid+' de '+report.total+' jugadores con score"></progress>'+(report.pending?'<h3>¿Por qué falta el score?</h3><ul class="score-coverage-reasons">'+report.reasons.map(reason=>'<li><span>'+esc(reason.label)+'</span><b>'+format(reason.count)+'</b></li>').join('')+'</ul><p class="sub">Cada jugador sin score figura una sola vez. Se priorizan identidad, minutos y posición; después se comprueban los ejes necesarios de su perfil.</p>':'<p class="sub">'+(report.total?'Todos los jugadores de esta selección tienen score.':'No hay jugadores en esta selección.')+'</p>')+(report.missingMetrics.length?'<details><summary>Métricas que faltan en los ejes</summary><ul class="score-coverage-reasons">'+report.missingMetrics.map(({key,count})=>'<li><span>'+esc(GradaRadar.axis(key)?.label||labels[key]||key)+'</span><b>'+format(count)+'</b></li>').join('')+'</ul><p class="sub">Jugadores con al menos '+report.minimumMinutes+' minutos y posición verificada. Un jugador puede carecer de varias métricas; estos recuentos no se suman.</p></details>':'')+'<p class="sub">Mínimo '+report.minimumMinutes+' minutos del jugador y de cada eje; porteros: se admite la alternativa de 2 PJ por eje si no hay minutos propios. Un cero publicado sí cuenta. Un dato ausente no equivale a cero. La ficha de cada jugador explica su caso.</p>';
}
function dashboard() {
  renderScoreCoverage();
  const ts = teams(), ps = players();
  const values = [['Goles',GradaMetrics.total(ts,'goals'),'Marcadores de equipos'],['Goles esperados · xG',GradaMetrics.total(ts,'xg'),'xG de los equipos'],['Asistencias',GradaMetrics.total(ps,'assists'),'Asistencias publicadas'],['Paradas',GradaMetrics.total(ps.filter(p=>p.pos==='POR'||GradaMetrics.number(p.saves)),'saves'),'Paradas publicadas']];
  $('#cards').innerHTML = values.map(([title,total,note])=>'<div class="card"><div class="label">'+title+'</div><strong>'+(total.value===null?'—':new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(total.value))+'</strong><small>'+note+' · '+(total.complete?'suma':'subtotal parcial')+' · '+total.known+'/'+total.total+' registros con dato</small></div>').join('');
  renderRankingPreviews();

}
function renderCompare() {
  const a = players();
  const alphabetical=[...a].sort((p,q)=>alphabet.compare(p.name,q.name)||alphabet.compare(p.team,q.team)||alphabet.compare(p.id,q.id));
  if (!a.length) { $('#comparegrid').innerHTML = '<p class="panel empty">Importa datos para comparar jugadores reales.</p>'; return; }
  if (!choices.length || choices.some(id=>!a.find(p=>String(p.id) === String(id)))) choices = a.slice(0,2).map(p=>String(p.id));
  $('#comparegrid').innerHTML = choices.map((id,i)=>{
    const p = a.find(p=>String(p.id) === String(id));
    return '<div class="panel"><p class="sub">JUGADOR '+(i+1)+'</p><select class="compareselect" data-compare="'+i+'" aria-label="Jugador '+(i+1)+'">'+alphabetical.map(q=>'<option value="'+esc(q.id)+'" '+(String(q.id) === String(id)?'selected':'')+'>'+esc(q.name)+' · '+esc(q.team)+'</option>').join('')+'</select><h2>'+esc(p.name)+'</h2><p class="sub">'+GradaBranding.playerClub(p,teams())+' · '+esc(p.pos)+'</p>'+scoreInsight(p,false)+'<details><summary>Fuentes y posición</summary>'+GradaDates.recordHTML(data,p)+combinationNote(p)+'</details>'+radarFor(p)+keysFor(p).map(k=>'<div class="comparestat"><span>'+columnLabel(k,false)+'</span><b>'+val(p,k)+originMark(p,k)+'</b></div>').join('')+'</div>';
  }).join('');
  $$('[data-compare]').forEach(e=>e.onchange=()=>{ choices[+e.dataset.compare] = e.value; renderCompare(); });
}
function unitCard(record,profile){return GradaComponents.squadArea(unitSummary(record,profile),{title:GradaSquads.unitKeys[profile].label,population:GradaSquads.unitKeys[profile].population,note:GradaSquads.unitDefinition(profile)});}
function detail(id,isTeam) {
  const p = (isTeam?teams():players()).find(p=>String(p.id) === String(id));
  if (!p) return;
  const unitKey=isTeam&&view==='rankings'?activeUnit():null;
  const title='<h1 class="detailtitle">'+(isTeam?GradaBranding.teamLabel(p,{size:'lg'}):esc(p.name))+'</h1><p class="sub">'+(isTeam?'':GradaBranding.playerClub(p,teams())+' · Nacimiento (FotMob) '+(birthInfo(p)?.label||'—')+' · ')+GradaBranding.leagueLabel(p.league_key||currentLeague,p.league||leagueConfig().name)+' · '+esc(data.metadata.season)+(unit === '90'?' · volumen por 90 min':'')+'</p>';
  const sources='<details class="score-sources"><summary>Fuentes y criterios</summary>'+GradaDates.recordHTML(data,p)+combinationNote(p)+'<p class="sub note">'+esc(data.metadata.notes)+'</p></details>';
  const chart=unitKey?unitCard(p,unitKey):radarFor(p);
  const lines=isTeam&&!unitKey?'<details><summary>Plantilla y scores por línea</summary>'+GradaComponents.squadArea(squad(p))+Object.keys(GradaSquads.unitKeys).map(key=>unitCard(p,key)).join('')+'</details>':'';
  const squadList=isTeam?teamPlayers(unitKey?unitSummary(p,unitKey):squad(p)):'';
  const stats=keysFor(p,isTeam).map(k=>'<div class="comparestat"><span>'+columnLabel(k,isTeam)+'</span><b>'+val(p,k)+originMark(p,k)+'</b></div>').join('');
  $('#detailbody').innerHTML=title+scoreInsight(p,isTeam)+chart+squadList+lines+sources+'<div class="detailstats">'+stats+'</div>';
  if(isTeam)$$('[data-squad-player]').forEach(button=>button.onclick=()=>detail(button.dataset.squadPlayer,false));
  if(!$('#detail').open)$('#detail').showModal();
}
function teamPlayers(summary){
  if(!summary)return '';

  const list=[...summary.players].sort((a,b)=>alphabet.compare(a.name,b.name));
  return '<details class="squad-area"'+(view==='rankings'?' open':'')+'><summary>Jugadores que forman este score</summary><p>Quien juega más minutos pesa más.</p><div class="tablewrap"><table><thead><tr><th>Score</th><th>Jugador</th><th>Minutos</th><th>Peso</th></tr></thead><tbody>'+list.map(p=>'<tr><td>'+(Number.isFinite(p.area)?Math.round(p.area*1000):'—')+'</td><td><button class="namebtn" data-squad-player="'+esc(p.id)+'">'+esc(p.name)+'</button>'+(p.included?'':'<small class="weight-detail">No cuenta · '+(p.area===null?'score pendiente':'sin minutos válidos')+'</small>')+'</td><td>'+seasonValue(p.minutes)+'</td><td>'+(p.included?seasonValue(p.weight*100)+' %':'—')+'</td></tr>').join('')+'</tbody></table></div></details>';
}
function nationRankBadge(rank){
  return rank===undefined?'':'<span class="nation-rank" aria-label="Puesto '+rank+'">#'+rank+'</span>';
}
function renderNations(){
  if(!loaded||!scoreModel){$('#nation-ranking').innerHTML='<p class="empty">Cargando países verificados…</p>';$('#nation-lineup').innerHTML='';return;}
  if(!nationCache.has(scoreModel))nationCache.set(scoreModel,GradaNations.build(scoreModel));
  const model=nationCache.get(scoreModel);
  const ranks=new Map(model.countries.filter(country=>Number.isFinite(country.score)).map((country,index)=>[country.code,index+1]));
  if(!model.countries.some(c=>c.code===selectedNation))selectedNation=model.countries.find(c=>c.complete)?.code||model.countries[0]?.code||'';
  const country=model.countries.find(c=>c.code===selectedNation);
  $('#nation-select').innerHTML=GradaNations.options(model,selectedNation);$('#nation-select').value=selectedNation;$('#nation-select').disabled=!model.countries.length;
  $('#nation-ranking').innerHTML=GradaNations.ranking(model,{onlyComplete:$('#nation-complete').checked!==false,selected:selectedNation,deltaFor:(id,value)=>lineupDelta('nation',id,value)});
  $('#nation-lineup').innerHTML=GradaNations.lineup(country,model,{scoreDelta:lineupDelta('nation',selectedNation,country?.score)});
  $('#nation-lineup .national-heading h2')?.insertAdjacentHTML('afterbegin',nationRankBadge(ranks.get(selectedNation)));
  const c=model.coverage;$('#nation-coverage').textContent='Candidatos: todas las ligas · '+c.availableLeagues+'/'+c.expectedLeagues+' disponibles · '+c.known+'/'+c.records+' fichas con país · '+c.complete+' onces completos. Siete sistemas con contención y creación. Media simple: cada titular pesa igual. Mismo score individual y mínimo '+GradaRadar.minimumScoreMinutes+' min. '+(c.duplicateRecords?c.duplicateRecords+' fichas repetidas por ID: se usa la de más minutos, sin sumar ligas. ':'')+(c.conflicts?c.conflicts+' identidades con países en conflicto, excluidas.':'');
  $$('[data-nation]').forEach(button=>{
    button.insertAdjacentHTML('beforebegin',nationRankBadge(ranks.get(button.dataset.nation)));
    button.onclick=()=>{
      selectedNation=button.dataset.nation;
      renderNations();
      $('#nation-select').focus();
      $('#nation-lineup').scrollIntoView({behavior:'smooth',block:'start'});
    };
  });
  $$('[data-national-player]').forEach(b=>b.onclick=()=>detail(b.dataset.nationalPlayer,false));
}
let birthdays={},idealAge='',idealMonth=0;
function birthInfo(player,day=calendarMadridDay.format(new Date())){
  const id=player.sourceRecords?.FotMob?.id;
  const date=id&&!player.identityConflict?birthdays[id]:null;
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>day||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return null;
  const age=Number(day.slice(0,4))-Number(date.slice(0,4))-Number(day.slice(5)<date.slice(5));
  return {age,month:Number(date.slice(5,7)),label:date.split('-').reverse().join('/')+' · '+age+' años'};
}
function birthFilteredInputs(inputs,{band,limit,month,day}){
  return inputs.map(data=>({...data,players:data.players.filter(player=>{
    const info=birthInfo(player,day);
    if(!info)return false;
    return (!band||(info.age>=band.min&&info.age<=band.max))&&(!limit||info.age<limit)&&(!month||info.month===month);
  })}));
}
function renderIdeal(){
  if(!loaded||!scoreModel){$('#ideal-ranking').innerHTML='<p class="empty">Cargando onces ideales…</p>';$('#ideal-lineup').innerHTML='';return;}
  if(!idealViewCache.has(scoreModel))idealViewCache.set(scoreModel,GradaIdeal.build(scoreModel,{datasets:scoreContext().inputs,includeTopSeven:true}));
  const day=calendarMadridDay.format(new Date());
  const band=GradaDistributions.ageBands.find(item=>item.id===idealAge);
  const limit=idealAge.startsWith('sub-')?Number(idealAge.slice(4)):0;
  const filtered=Boolean(band||limit||idealMonth);
  const model=filtered?GradaIdeal.build(scoreModel,{
    datasets:birthFilteredInputs(scoreContext().inputs,{band,limit,month:idealMonth,day}),includeTopSeven:true
  }):idealViewCache.get(scoreModel);
  const delta=(id,value)=>filtered||id==='europe-top7'?'':lineupDelta('ideal',id,value);
  if(!model.groups.some(group=>group.id===selectedIdeal))selectedIdeal='leagues';
  $('#ideal-select').innerHTML=GradaIdeal.options(model,selectedIdeal);$('#ideal-select').value=selectedIdeal;$('#ideal-select').disabled=!model.groups.length;
  const clubs=GradaIdeal.clubs(model,selectedIdeal);if(!clubs.some(t=>t.id===selectedIdealClub))selectedIdealClub='';
  const grouped=Boolean(GradaLeagues.group(selectedIdeal));
  $('#ideal-club').innerHTML='<option value="">Todos los equipos · once del ámbito</option>'+clubs.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name+(grouped?' · '+GradaBranding.competitionName(t.league_key,t.league):''))+'</option>').join('');$('#ideal-club').value=selectedIdealClub;$('#ideal-club').disabled=!clubs.length;
  $('#ideal-ranking').innerHTML=GradaIdeal.ranking(model,{selected:selectedIdeal,deltaFor:delta});
  const chosen=selectedIdealClub?GradaIdeal.club(model,selectedIdealClub):model.groups.find(group=>group.id===selectedIdeal),club=selectedIdealClub&&model.data.teams.find(t=>t.id===selectedIdealClub),historyId=club?'club:'+club.league_key+':'+club.sourceRecords?.FotMob?.id:selectedIdeal;
  $('#ideal-lineup').innerHTML=GradaIdeal.lineup(chosen&&{...chosen,name:GradaBranding.competitionName(chosen.club?chosen.league:chosen.id,chosen.name)},model,{scoreDelta:delta(historyId,chosen?.score)});
  const topSeven=selectedIdeal==='europe-top7'?model.groups.find(group=>group.id===selectedIdeal):null;
  const c=topSeven||model.coverage;
  $('#ideal-coverage').textContent=c.availableLeagues+'/'+c.expectedLeagues+' ligas disponibles · '+c.eligible+' jugadores con score · '+(topSeven?GradaLeagues.members(topSeven.id).map(league=>GradaBranding.competitionName(league.id,league.name)).join(', ')+'. ':c.complete+' onces de liga completos. ')+(c.availableLeagues<c.expectedLeagues?'Cobertura parcial: faltan ligas. ':'')+'Elige liga y, si quieres, un equipo. Evaluamos siete formaciones con defensa, contención y creación. Score del once: media simple, sin ponderar minutos. Cada jugador conserva su score de temporada: liga y todos los torneos cargados. Mínimo '+GradaRadar.minimumScoreMinutes+' min.';
  if(filtered){
    const labels=[band?.label||(limit?'Sub-'+limit:''),GradaDistributions.months[idealMonth-1]].filter(Boolean);
    $('#ideal-coverage').textContent=labels.join(' · ')+' · Fechas verificadas en FotMob. Edad a '+day.split('-').reverse().join('/')+'. '+$('#ideal-coverage').textContent;
  }
  const selectedDates=new Map();
  for(const slot of chosen?.slots||[]){
    const player=slot.candidate?.player;
    if(player)selectedDates.set(String(player.id),birthInfo(player,day));
  }
  for(const button of $$('#ideal-lineup [data-national-player]')){
    const info=selectedDates.get(button.dataset.nationalPlayer);
    if(!info)continue;
    if(button.classList.contains('nation-player')){
      const role=button.querySelector('small');
      if(role)role.textContent+=' · '+info.age+' años';
    }else{
      const note=document.createElement('small');note.className='birth-note';note.textContent=info.label;
      button.after(note);
    }
  }
  $$('[data-ideal]').forEach(button=>button.onclick=()=>{selectedIdeal=button.dataset.ideal;selectedIdealClub='';renderIdeal();$('#ideal-select').focus();$('#ideal-lineup').scrollIntoView({behavior:'smooth',block:'start'});});
  $$('[data-national-player]').forEach(button=>button.onclick=()=>detail(button.dataset.nationalPlayer,false));
}
function renderDistributions(){
  if(!loaded||!scoreModel)return;
  $('#analysis-profile').innerHTML=Object.entries(GradaDistributions.profiles).map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join('');$('#analysis-profile').value=analysisProfile;
  const axes=GradaDistributions.axes(scoreModel,analysisProfile),keys=axes.map(a=>a.key);
  if(!keys.includes(analysisX))analysisX=keys[0]||'';if(!keys.includes(analysisY))analysisY=keys.find(k=>k!==analysisX)||analysisX;
  for(const [id,value]of [['#analysis-x',analysisX],['#analysis-y',analysisY]]){$(id).innerHTML=axes.map(a=>'<option value="'+esc(a.key)+'">'+esc(a.label)+'</option>').join('');$(id).value=value;$(id).disabled=!axes.length;}
  const groups=GradaDistributions.histograms(scoreModel,analysisProfile),chartOptions={hidden:hiddenDistributionLeagues};
  const day=calendarMadridDay.format(new Date());
  const birth=GradaDistributions.birthGroups(scoreModel,analysisProfile,p=>birthInfo(p,day),hiddenDistributionLeagues);
  $('#birth-month-analysis').innerHTML=GradaDistributions.monthHTML(birth.birthMonths,birth.missing);
  const panel=$('#age-analysis');
  function drawAges(selected=-1){
    panel.innerHTML=GradaDistributions.ageHTML({groups:birth.ages,missing:birth.missing},selected);
    panel.onclick=event=>{
      const band=event.target.closest('[data-band]'),player=event.target.closest('[data-age-id]');
      if(band){
        const index=Number(band.dataset.band);
        drawAges(selected===index?-1:index);
        panel.querySelector('[data-band="'+index+'"]')?.focus({preventScroll:true});
      }else if(player)detail(player.dataset.ageId,false);
    };
  }
  drawAges();
  $('#analysis-kpis').innerHTML=GradaDistributions.overviewHTML(groups);
  $('#analysis-legend').innerHTML=GradaDistributions.legendHTML(groups,chartOptions);
  $('#analysis-histograms').innerHTML=GradaDistributions.histogramHTML(groups,{...chartOptions,legend:false});
  $('#analysis-heatmap').innerHTML=GradaDistributions.heatmapHTML(groups,chartOptions);
  $('#analysis-team-lines').innerHTML=GradaDistributions.teamLinesHTML(scoreModel,chartOptions);
  $('#analysis-summary').innerHTML=GradaDistributions.summaryHTML(groups);
  const matrix=GradaDistributions.relationship(scoreModel,analysisProfile,analysisX,analysisY,hiddenDistributionLeagues);
  const x=GradaRadar.axis(analysisX)?.label||'',y=GradaRadar.axis(analysisY)?.label||'';
  const explorer=$('#analysis-scatter'),results=$('#analysis-cell-players');
  explorer.innerHTML=GradaDistributions.relationshipHTML(matrix,x,y);
  results.innerHTML='';
  explorer.onclick=event=>{
    const button=event.target.closest('[data-relationship-cell]');
    if(!button)return;
    const cell=matrix.cells[Number(button.dataset.relationshipCell)];
    if(!cell?.length)return;
    for(const entry of explorer.querySelectorAll('[data-relationship-cell][aria-pressed="true"]'))entry.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    results.innerHTML=GradaDistributions.relationshipPlayersHTML(cell);
  };
  results.onclick=event=>{
    const player=event.target.closest('[data-analysis-player]');
    if(player)detail(player.dataset.analysisPlayer,false);
  };
  $$('[data-distribution-series]').forEach(button=>button.onclick=()=>{const id=button.dataset.distributionSeries;if(hiddenDistributionLeagues.has(id))hiddenDistributionLeagues.delete(id);else hiddenDistributionLeagues.add(id);renderDistributions();$$('[data-distribution-series]').find(b=>b.dataset.distributionSeries===id)?.focus();});
  $$('[data-distribution-reset]').forEach(button=>button.onclick=()=>{hiddenDistributionLeagues.clear();renderDistributions();$$('[data-distribution-series]')[0]?.focus();});
  $$('[data-analysis-team]').forEach(button=>button.onclick=()=>detail(button.dataset.analysisTeam,true));
}
const calendarDate=new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'});
const calendarMadridDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const calendarResults=new Map();
let calendarDay='',calendarExpires=0,calendarLoading=false;

function calendarTable(entries,partial){
  const rows=entries[0].days.map(({date},index)=>{
    const matches=entries.flatMap(({league,days})=>days[index].count?[{league,count:days[index].count}]:[]);
    const total=matches.reduce((sum,match)=>sum+match.count,0);
    const competitions=matches.length
      ? '<ul>'+matches.map(({league,count})=>{
        const icon=league.kind==='tournament'?'<span class="calendar-trophy" aria-hidden="true">🏆</span>':'';
        return '<li><span class="calendar-competition">'+icon+GradaBranding.leagueLabel(league.id,league.name)+'</span><b>'+count+'</b></li>';
      }).join('')+'</ul>'
      : partial?'Sin partidos confirmados':'Sin partidos';
    return '<tr><th scope="row"><time datetime="'+esc(date)+'">'+esc(calendarDate.format(new Date(date+'T00:00:00Z')))+'</time></th><td>'+competitions+'</td><td>'+total+(partial?' <small>parcial</small>':'')+'</td></tr>';
  });
  return '<table class="calendar-counts"><thead><tr><th scope="col">Día</th><th scope="col">Liga o torneo</th><th scope="col">Total del día</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><p class="note">Incluye partidos pendientes, en juego y terminados. Fuente ESPN · horario de Madrid</p>';
}

async function renderCalendar(retryFailed=false){
  if(calendarLoading)return;
  const today=calendarMadridDay.format(Date.now());
  const reuse=calendarDay===today&&Date.now()<calendarExpires;
  if(reuse&&!retryFailed)return;
  if(!reuse)calendarResults.clear();
  calendarDay=today;
  calendarLoading=true;

  const status=$('#calendar-status'),results=$('#calendar-results'),retry=$('#calendar-retry');
  const leagues=[...GradaLeagues.list()].sort((a,b)=>alphabet.compare(a.name,b.name));
  const pending=leagues.filter(league=>!calendarResults.has(league.id));
  let cursor=0;
  retry.hidden=true;
  status.textContent=reuse?'Reintentando competiciones pendientes…':'Cargando calendario…';
  if(!reuse)results.innerHTML='';

  async function loadNext(){
    while(cursor<pending.length){
      const league=pending[cursor++];
      try{
        const response=await fetch('/api/calendar?league='+encodeURIComponent(league.id),{cache:'no-store',signal:AbortSignal.timeout(35000)});
        if(!response.ok)continue;
        const payload=await response.json();
        if(payload.league!==league.id||!Array.isArray(payload.days)||payload.days.length!==14)continue;
        if(!payload.days.every(day=>/^\d{4}-\d{2}-\d{2}$/.test(day.date)&&Number.isSafeInteger(day.count)&&day.count>=0))continue;
        const reference=calendarResults.values().next().value;
        if(reference&&payload.days.some((day,index)=>day.date!==reference.days[index].date))continue;
        calendarResults.set(league.id,{league,days:payload.days});
      }catch(_){/* Leave this competition available for retry. */}
    }
  }

  try{
    await Promise.all(Array.from({length:Math.min(4,pending.length)},loadNext));
    const data=leagues.map(league=>calendarResults.get(league.id)).filter(Boolean);
    const missing=leagues.filter(league=>!calendarResults.has(league.id));
    retry.hidden=!missing.length;
    calendarExpires=Date.now()+600000;
    results.innerHTML=data.length?calendarTable(data,!!missing.length):'';
    if(!data.length)status.textContent='No se pudo cargar el calendario.';
    else if(missing.length)status.textContent='Totales parciales. Sin calendario de '+missing.map(l=>l.name).join(', ')+'.';
    else status.textContent='';
  }finally{calendarLoading=false;}
}
$('#calendar-retry').onclick=()=>renderCalendar(true);
function navigate(v,scroll=true,preserveSort=false){
  if(v==='fantasy'&&currentLeague!=='laliga'){view=v;activateLeague('laliga');if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(['nations','ideal'].includes(v)&&currentLeague!=='leagues'){view=v;activateLeague('leagues');if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(['players','overview'].includes(v)&&view!==v&&!activeLeaderKey&&!preserveSort){sort='radarArea';direction=-1;}
  if(v!=='players')activeLeaderKey=null;
  const previous=view;view=v;
  if(v==='rankings'){const def=GradaRadar.definition(rankingProfile);if(def.kind==='player')pos=def.position;if(previous!==v){rankingMinimum=def.minimum;$('#ranking-min').value=rankingMinimum;}if(!preserveSort){sort=rankingSort();direction=-1;}}
  if(v==='teams'&&previous!==v){sort='teamArea';direction=-1;}
  if(v!=='calendar')updateRadarProfiles();
  const info={calendar:['Próximos partidos','Próximos partidos','Partidos por día durante los próximos 14 días.'],history:['Evolución','Así cambia el score','Histórico privado desde su primera captura, con cambios y composición de los onces.'],distributions:['Distribuciones','Explora los scores','Mira cómo se reparten y compara dos habilidades. Usa el selector de ligas para cambiar la muestra.'],ideal:['Onces ideales','Onces ideales · liga y conjunto global','El mejor once por liga y de todas las primeras divisiones disponibles, con el mismo score de cada ficha.'],fantasy:['Análisis Fantasy','LaLiga · regresiones Fantasy','Asociaciones entre métricas del perfil y puntos acumulados.'],nations:['Selecciones','Selecciones · el mejor encaje','Jugadores de las ligas disponibles, con su score de club y país deportivo publicado.'],overview:['Vista general','Estadísticas de fútbol','Líderes y estadísticas de jugadores y equipos.'],players:['Jugadores','Estadísticas de jugadores','Datos de '+source()+'. Selecciona un jugador para explorar.'],teams:['Equipos','Estadísticas de equipos','Ataque, defensa y rendimiento de los equipos.'],rankings:['Rankings','Rankings por score de temporada','Elige un perfil y compara dentro de la liga o del conjunto seleccionado.'],compare:['Comparador','Comparador de jugadores','Contrasta perfiles y métricas en su contexto.'],glossary:['Glosario','Glosario de métricas','Definiciones y límites de los datos disponibles.']}[v];
  $('#crumb').textContent=info[0];$('#pagetitle').textContent=info[1];$('#pagesub').textContent=info[2];
  renderDataDates();
  $$('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));
  $('#overview').classList.toggle('hidden',v!=='overview');$('#listing').classList.toggle('hidden',!['overview','teams','players','rankings'].includes(v));$('#compare').classList.toggle('hidden',v!=='compare');$('#glossary').classList.toggle('hidden',v!=='glossary');
  $('#calendar').classList.toggle('hidden',v!=='calendar');$('#history').classList.toggle('hidden',v!=='history');$('#distributions').classList.toggle('hidden',v!=='distributions');$('#fantasy').classList.toggle('hidden',v!=='fantasy');$('#nations').classList.toggle('hidden',v!=='nations');$('#ideal').classList.toggle('hidden',v!=='ideal');$('#filters').classList.toggle('hidden',v==='history'||v==='glossary'||v==='nations'||v==='fantasy'||v==='ideal'||v==='calendar');$('#min-minutes').closest('label').classList.toggle('hidden',isTeamView());$('#positions').classList.toggle('hidden',isTeamView()||v==='rankings');$('#allplayers').classList.toggle('hidden',v!=='overview');
  $$('#filters .seg, #filters .divider').forEach(control=>control.classList.toggle('hidden',v==='overview'||v==='rankings'||v==='distributions'));$('#ranking-controls').classList.toggle('hidden',v!=='rankings');$('#ranking-min-caption').textContent=isTeamView()?'Partidos mínimos':'Minutos mínimos de temporada';$('#ranking-profile').value=rankingProfile;
  $('#ranking-note').textContent=isTeamView()&&activeUnit()?GradaSquads.unitDefinition(activeUnit()):isTeamView()?GradaSquads.definition:GradaRadar.definition(rankingProfile).roleKey?'Solo candidatos con puesto publicado compatible. Los polivalentes pueden aparecer en varios grupos; conservan su mismo score individual, mixto para los laterales/carrileros. No se conoce el reparto de minutos por puesto.':rankingProfile.startsWith('MED_')?'Perfil estadístico por percentiles de los índices ofensivo y defensivo. Solo una ventaja ofensiva superior a 10 puntos asigna perfil ofensivo; los demás se integran en defensivos. El perfil selecciona los ejes del score; no indica un puesto táctico. Sin ambos índices completos, el perfil queda sin clasificar; puede tener un score general explícito.':'Un score único de su posición y perfil, con muestra suficiente y todos los ejes. La referencia común de ligas se conserva en tablas, fichas y rankings.';
  $('#tabletitle').textContent=v==='rankings'?GradaRadar.definition(rankingProfile).label:isTeamView()?'Ranking de equipos':'Ranking de jugadores';$('#tablesub').textContent=isTeamView()?'Scores de equipo ponderados por minutos, entre 0 y 1000. Consulta pesos y contribuciones en la ficha.':activeLeaderKey?'Ranking de '+labels[activeLeaderKey]+(activeLeaderKey==='savesPer90'?' · porteros':' · jugadores de campo')+'. Misma selección que en portada.':'Selecciona un nombre para ver su radar. Score entre 0 y 1000; — = no disponible.';
  if(v==='overview'){dashboard();renderLeaders();}
  if(v==='calendar'){
    void renderCalendar();$('#team-comparison').hidden=true;
    if(scroll)window.scrollTo({top:0,behavior:'smooth'});
    return;
  }
  if(v==='history'){
    if(!applyingRemote){
      if(previous!=='history'&&!publishedCapture&&!refreshing&&!loadingCaptures&&!scoreHistory?.busy)void scoreHistory?.reload();
      else void scoreHistory?.open();
    }
    $('#team-comparison').hidden=true;if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(v==='fantasy'){GradaFantasy.open(document);$('#team-comparison').hidden=true;if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(v==='distributions'){renderDistributions();$('#team-comparison').hidden=true;if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(v==='ideal'){renderIdeal();$('#team-comparison').hidden=true;if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(v==='nations'){renderNations();$('#team-comparison').hidden=true;if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  if(v==='glossary'){renderTerms();if(scroll)window.scrollTo({top:0,behavior:'smooth'});return;}
  syncPositions();renderClubOptions();if(v==='compare')renderCompare();else renderTable();renderTeamComparison();if(scroll)window.scrollTo({top:0,behavior:'smooth'});
}
function syncPositions() { $$('[data-pos]').forEach(b=>b.classList.toggle('on',b.dataset.pos === pos));refreshRoleOptions(); }
function refreshRoleOptions(){
  const select=$('#rolefilter'),selected=select.value,position=pos==='Todos'?null:pos,candidates=players().filter(p=>!position||p.pos===position);
  select.innerHTML='<option value="">Todos los puestos publicados</option>'+Object.entries(GradaRoles.groups).filter(([,g])=>!position||g.position===position).map(([key,g])=>'<option value="'+key+'">'+esc(g.label)+'</option>').join('')+'<option value="UNKNOWN">Sin puesto compatible verificado</option>';
  select.value=[...select.options].some(o=>o.value===selected)?selected:'';select.hidden=isTeamView();
  const coverage=GradaRoles.coverage(candidates);$('#role-filter-note').hidden=isTeamView();$('#role-filter-note').textContent=coverage.known+'/'+coverage.total+' fichas con puestos publicados; '+coverage.classified+' compatibles con su posición canónica. Un jugador polivalente puede aparecer en varios grupos, siempre con el mismo score. Puesto táctico y perfil estadístico son distintos.';
}
function applyData(next) {
  const context=scoreContext();if(next){if(!context.aligned.has(next))context.aligned.set(next,GradaCompetitions.alignPositions(next,context.reference.players));next=context.aligned.get(next);}
  const scopeKey=meta=>meta?.league_key+(meta?.scope?'|'+(meta.requested_league_ids||[]).join(','):'');
  if(scopeKey(data?.metadata)!==scopeKey(next?.metadata)){selectedClubs.clear();teamCompareChoices=[];$('#club-filter-search').value='';$('#teamfilter').open=false;}
  data = next; loaded = !!(data?.metadata && Array.isArray(data.players) && (data.players.length||GradaLeagues.group(data.metadata.scope)) && Array.isArray(data.teams)); choices = [];
  updateRadarProfiles();
  $('#search').value='';selectedClubs=GradaExplore.selection(data?GradaClubs.options(data):[],selectedClubs);renderClubOptions();
  updateLeagueOptions();$('#season').innerHTML = '<option>'+esc(loaded?data.metadata.season:'2026/27 · pendiente')+'</option>';
  $$('[data-source]').forEach(e=>e.textContent = source()); $('.sidefoot').textContent = 'GRADA / '+GradaBranding.competitionName(currentLeague,leagueConfig().name).toUpperCase()+' 2026/27';
  $('.status').textContent = source();
  if (loaded) {
    const m=data.metadata;
    $('.scope').textContent=m.leagues?.length===0?'Sin datos':m.imported_matches+'/'+m.available_matches+' partidos';
    const coverage=Number.isInteger(m.imported_matches)?seasonValue(m.imported_matches)+' partidos':'Partidos sin recuento';
    $('#data-status').textContent=GradaBranding.competitionName(m.league_key,m.competition)+' · '+coverage+' · '+seasonValue(data.players.length)+(m.leagues&&!m.aggregation?' fichas':' jugadores');
    $('#active-source').textContent = isLeagueGroup()?'FotMob':primarySource(); $('#active-source').href = GradaSecurity.sourceURL(isLeagueGroup()?'FotMob':primarySource(),currentLeague); $('#secondary-source').hidden = !isCombined(); $('#secondary-source a').href=GradaSecurity.sourceURL('ESPN',currentLeague); $('#fotmob-source').hidden=primarySource()==='FotMob'||!m.sources?.FotMob; $('#fotmob-source a').href=GradaSecurity.sourceURL('FotMob',currentLeague);
    $('#coverage-details').hidden=!isCombined();
    const dates=items=>Object.entries(items||{}).map(([name,meta])=>name+' '+(Number.isFinite(Date.parse(meta.imported_at))?GradaHistory.date(meta.imported_at):'sin fecha')).join(', ');
    const sources=m.leagues?m.leagues.map(l=>GradaBranding.competitionName(l.id||l.league_key,l.name)+' · '+l.imported_matches+' partidos · '+dates(l.sources)).join('. '):dates(m.sources);
    $('#coverage-notes').textContent=[m.season,sources,m.notes].filter(Boolean).join('. ');
    if(currentLeague==='custom'&&!m.expected_leagues)$('#data-status').textContent='Selecciona una o más ligas para ver las estadísticas.';
  } else { $('.scope').textContent = 'Sin datos importados'; $('#data-status').textContent = 'Cargando datos…'; }
  updateRefreshButton();
  renderTerms(); navigate(view,false,true);
}
function updateRefreshButton(){
  const button=$('#refresh');button.disabled=!loaded||refreshing||loadingCaptures||!availableLeagueIds().length;button.classList.toggle('is-refreshing',refreshing);button.setAttribute('aria-busy',String(refreshing));button.title=refreshing?'Actualizando datos…':'Actualizar datos · acceso del propietario';
}
function searchLeagueOptions(){
  const normalize=value=>String(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
  const query=normalize($('#league-search').value).trim();let visible=0;
  $$('#league-options label').forEach(label=>{label.hidden=!normalize(label.textContent).includes(query);if(!label.hidden)visible++;});
  $('#league-filter-empty').hidden=visible>0;
}
function selectLeagues(ids){
  if(refreshing||!initialLoadsComplete)return;
  const selected=GradaLeagues.group('custom',ids).leagueIds,all=GradaLeagues.list().map(l=>l.id),onlyLeagues=GradaLeagues.group('leagues').leagueIds,top7=GradaLeagues.group('europe-top7').leagueIds;
  const same=values=>selected.length===values.length&&values.every(id=>selected.includes(id));
  customLeagueIds=selected;$('#refresh-status').textContent='';$('#refresh-report').hidden=true;
  activateLeague(same(all)?'all':same(onlyLeagues)?'leagues':same(top7)?'europe-top7':selected.length===1&&datasets.has(selected[0])?selected[0]:'custom');
}
function updateLeagueOptions(){
  const selected=new Set(activeLeagueIds()),available=GradaLeagues.list().filter(l=>datasets.has(l.id)),disabled=!available.length||refreshing||!initialLoadsComplete;
  $('#league').inert=disabled;$('#league-summary').setAttribute('aria-disabled',String(disabled));
  $('#league-summary').textContent=!initialLoadsComplete?'Cargando ligas…':currentLeague==='custom'?(selected.size===1?'1 competición seleccionada':selected.size?selected.size+' competiciones seleccionadas':'Selecciona competiciones'):GradaBranding.competitionName(currentLeague,leagueConfig().name);
  $('#league-options').innerHTML='<legend class="visually-hidden">Ligas incluidas</legend>'+GradaLeagues.list().map(l=>'<label><input type="checkbox" value="'+l.id+'"'+(selected.has(l.id)?' checked':'')+(!datasets.has(l.id)?' disabled':'')+'><span>'+esc(GradaBranding.competitionName(l.id,l.name))+(!datasets.has(l.id)?' · sin captura':'')+'</span></label>').join('');
  $('#league-country').innerHTML=GradaBranding.countryLabel(currentLeague,customLeagueIds);
  searchLeagueOptions();
}

function activateLeague(id){
  if(id!==currentLeague&&!refreshing){$('#refresh-status').textContent='';$('#refresh-report').hidden=true;}
  if(GradaLeagues.group(id)){
    if(!datasets.size&&id==='all')return;currentLeague=id;combinedData=groupData(id);
  }else{
    const state=datasets.get(id);if(!state)return;currentLeague=id;combinedData=state.combined;
  }
  applyData(combinedData);
}
function joinSources(state,espn=state.espn){
  const league=GradaLeagues.resolve(state.fotmob.metadata);
  const next=league.primary==='Understat'?GradaCombined.combine(state.understat,espn,state.fotmob):GradaCombined.combine(state.fotmob,espn);
  const coverage=GradaCombined.coverage(next);
  if(!coverage.complete)throw new Error('Falta cobertura para: '+coverage.missing.map(k=>labels[k]||k).join(', '));
  next.metadata.metric_coverage=coverage.counts;next.metadata.missing_metrics=coverage.missing;return next;
}
async function readProvider(key,league){
  const response=await fetch('/api/source/'+key+'?league='+encodeURIComponent(league.id),{signal:AbortSignal.timeout(120000),cache:'no-store'});
  if(!response.ok)throw new Error('No se pudo consultar '+GradaRefresh.names[key]+'.');
  const data=await response.json();if(key!=='fotmob')return data;
  GradaFotmob.validate(data);
  if(league.kind==='tournament')return data;
  const profiles=await GradaRefresh.loadProfiles(data,league,{onProgress:(done,total)=>{const text=GradaBranding.competitionName(league.id,league.name)+' · FotMob: fichas '+done+'/'+total;$('#refresh-status').textContent=text;$('#load-progress-detail').textContent=text;}});
  return GradaFotmob.validate(GradaProfiles.apply(data,profiles,datasets.get(league.id)?.fotmob));
}
function showRefreshReport(outcomes,ids){
  const rows=ids.map(id=>{
    const outcome=outcomes.find(o=>o.id===id),report=outcome.report,league=GradaLeagues.get(id);
    const count=report.players.added.length+report.players.modified.length;
    const coverage=report.sources.map(s=>esc(GradaRefresh.names[s.key])+': '+(s.matches===null?'sin recuento':s.matches+' partidos')+(s.coverageDelta?'<small>'+esc((s.coverageDelta>0?'+':'')+s.coverageDelta)+' en cobertura</small>':'')).join('<br>')||'Se conserva la cobertura anterior';
    const matchDetails=report.sources.filter(s=>s.matchesChanged).map(s=>{
      const matches=s.matchesChanged,items=[...matches.added.map(m=>({m,new:true})),...matches.modified.map(m=>({m,new:false}))];
      return '<p>'+esc(GradaRefresh.names[s.key])+': '+items.length+' partidos con cambios ('+matches.added.length+' nuevos).'+(matches.removed.length?' '+matches.removed.length+' retirados de la captura.':'')+'</p>'+(items.length?'<details><summary>Ver partidos actualizados</summary><ul class="refresh-items">'+items.map(({m,new:isNew})=>'<li>'+esc(m.home)+' — '+esc(m.away)+' · '+esc(m.date)+(isNew?' · nuevo':' · modificado')+'</li>').join('')+'</ul></details>':'');
    }).join('');
    const playerDetails=count?'<details><summary>Ver '+count+' jugadores con cambios</summary><ul class="refresh-items">'+[...report.players.added.map(p=>({p,new:true})),...report.players.modified.map(p=>({p,new:false}))].sort((a,b)=>a.p.name.localeCompare(b.p.name,'es')).map(({p,new:isNew})=>'<li>'+esc(p.name)+' · '+esc(p.team)+(isNew?' · nuevo':' · modificado')+'</li>').join('')+'</ul></details>':'';
    const profileDetails=report.sources.filter(s=>s.profiles).map(s=>'<p>Fichas FotMob verificadas: '+esc(s.profiles.matched)+'/'+esc(s.profiles.requested)+'.'+(s.profiles.matched<s.profiles.requested?' Se conservan los datos anteriores donde no hay ficha válida.':'')+'</p>').join('');
    const failures=outcome.failed.map(key=>GradaRefresh.names[key]).join(', ');
    const matchInfo=report.sources.length?GradaRefresh.matchText(report.matches):'Sin actualizar';
    const note=failures?'<small>Datos anteriores de '+esc(failures)+'</small>':'';
    return '<tr><th scope="row">'+esc(GradaBranding.competitionName(league.id,league.name))+'<small>'+esc(matchInfo)+'</small>'+note+'</th><td>'+count+' ('+report.players.added.length+' nuevos)'+(report.players.removed.length?'<small>'+report.players.removed.length+' retirados</small>':'')+'</td><td>'+coverage+'</td></tr><tr class="refresh-detail"><td colspan="3">'+playerDetails+matchDetails+profileDetails+(!report.sources.some(s=>s.matchesChanged)?'<p>Solo hay totales de temporada.</p>':'')+'</td></tr>';
  }).join('');
  const checked=outcomes.reduce((n,o)=>n+o.checked.length,0);
  const total=ids.reduce((n,id)=>n+GradaRefresh.refreshSources(GradaLeagues.get(id)).length,0);
  $('#refresh-report-body').innerHTML='<p>Fuentes consultadas: '+checked+'/'+total+'. Cada jugador cuenta una vez por competición. Los partidos cubiertos son el total de la temporada.</p><div class="tablewrap"><table><thead><tr><th>Competición</th><th>Jugadores con cambios</th><th>Partidos por fuente</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  $('#refresh-report').hidden=false;$('#refresh-report').open=false;
  return GradaRefresh.summary(outcomes);
}
function refreshScoreState(){
  const model=historyScopeModel('all');
  const teams=Array.from(model.teams,([team,profile])=>({
    key:GradaHistory.teamKey(team,'all'),name:team.name,kind:'team',score:profile.score,profile:'team.minutes_weighted_mean'
  })).filter(entry=>entry.key);
  return {modelHash:GradaHistory.modelHash,season:model.data.metadata.season,leagues:historyLeagues(),entities:[...currentPlayers(),...teams]};
}
async function refreshData(){
  if(refreshing||loadingCaptures||!loaded)return;
  const scope=currentLeague,ids=availableLeagueIds();if(!ids.length)return;
  refreshing=true;updateLeagueOptions();$('#refresh-report').hidden=true;$('#history-save-status').textContent='';updateRefreshButton();renderDataDates();
  const outcomes=[];let cursor=0,finishedSources=0;
  const sourceTotal=ids.reduce((n,id)=>n+GradaRefresh.refreshSources(GradaLeagues.get(id)).length,0);
  loadingProgress('Actualizando datos',0,sourceTotal,'Consultando fuentes verificadas…');await paintLoadingProgress();
  const fetchSource=async(key,league)=>{try{return await readProvider(key,league);}finally{loadingProgress('Actualizando datos',++finishedSources,sourceTotal,GradaBranding.competitionName(league.id,league.name)+' · '+GradaRefresh.names[key]+' revisada');}};
  async function worker(){while(cursor<ids.length){
    const id=ids[cursor++],league=GradaLeagues.get(id),state=datasets.get(id);
    try{
      const result=await GradaRefresh.refresh(state,league,{combine:next=>joinSources(next),onProgress:key=>{$('#refresh-status').textContent=GradaBranding.competitionName(league.id,league.name)+' · consultando '+GradaRefresh.names[key]+'…';},fetchers:{espn:l=>fetchSource('espn',l),fotmob:l=>fetchSource('fotmob',l),understat:l=>fetchSource('understat',l)}});
      try{const shared=await sharedCaptures.save(league,result.state);result.state={...result.state,...shared,combined:joinSources(shared)};syncIssues.delete(id);}catch(_){syncIssues.add(id);}
      datasets.set(id,result.state);
      if(result.checked.length===GradaRefresh.sources(league).length)loadIssues.delete(id);
      const saved=await Promise.all(GradaRefresh.sources(league).map(key=>captureStore.set(id,key,result.state[key])));
      recordRefreshDates(id,result);
      outcomes.push({id,...result,report:GradaRefresh.report(state,result),saved:saved.every(Boolean)});
    }catch(_){const result={state,checked:[],updated:[],failed:GradaRefresh.refreshSources(league)};recordRefreshDates(id,result);outcomes.push({id,...result,report:GradaRefresh.report(state,result),saved:true});}
  }}
  try{
    const scoresBefore=refreshScoreState();
    await Promise.all(Array.from({length:Math.min(2,ids.length)},worker));
    loadingProgress('Preparando rankings y scores',sourceTotal,sourceTotal,'Calculando scores…');await paintLoadingProgress();
    if(outcomes.length)activateLeague(scope);
    const summary=showRefreshReport(outcomes,ids);
    if(outcomes.some(o=>o.checked.length)){
      historyNeedsCapture=true;
      const movements=GradaHistory.scoreMovementsHTML(refreshScoreState(),scoresBefore);
      $('#refresh-report-body').insertAdjacentHTML('afterbegin',movements);
    }
    const historyMessage=await saveRefreshHistory();
    const backupWarning=outcomes.some(o=>!o.saved)?' No se guardó alguna copia local.':'';
    $('#refresh-status').textContent=summary+backupWarning+(historyNeedsCapture?historyMessage:'');
  }finally{refreshing=false;updateLeagueOptions();updateRefreshButton();renderDataDates();finishLoadingProgress('Actualización finalizada',syncIssues.size?loadingSummary():outcomes.some(o=>o.failed.length)?'Algunas fuentes no respondieron; se conservan sus capturas anteriores.':loadIssues.size?'Quedan ligas pendientes de carga.':'');}
}
const terms = [
  ['Evolución del score','Cada actualización válida añade una captura privada con los scores, sus muestras, fuentes y versión de cálculo. El cambio es una resta en la escala de 0 a 1000: +23 significa 23 puntos más. Solo se compara con el registro inmediatamente anterior, con el mismo modelo, perfil y competiciones cargadas. Si falta un score o cambian esas condiciones, se indica el motivo y se corta la línea del gráfico. Un cambio también puede venir de nuevas referencias, datos corregidos o de otra composición del once. La primera captura propia usa los datos cargados de tu sesión y conserva las fechas de sus fuentes. La referencia publicada queda aparte; no se reconstruyen puntuaciones pasadas.'],
  ['Nacionalidad y selecciones','Se muestra el país deportivo publicado por FotMob, con ID de jugador, club, liga, temporada y fecha verificados. No se deduce de nacimiento, nombre o liga, ni confirma doble ciudadanía o elegibilidad FIFA. Se comparan 4-3-3, 4-2-3-1, 4-4-2, 4-3-1-2, 3-5-2, 3-4-2-1 y 4-2-2-2. Todos exigen portero, centrales, bandas o carriles compatibles, un jugador de contención, otro de creación y al menos un delantero centro DEL con ST publicado. La contención admite CDM o CM con perfil defensivo; la creación, CAM o CM con perfil ofensivo según el puesto. Los perfiles no inventan una banda. Se asigna una sola plaza a cada persona y se maximiza la suma de scores de cada sistema. Entre esos siete onces se elige la mayor media simple de sus once scores. Cada titular pesa 1/11, sin ponderación ni desempate por minutos. Las líneas usan la media simple de sus integrantes; el global no es la media de los cuatro bloques. El detalle indica evidencia del encaje y los sistemas alternativos. El puesto teórico puede diferir de la posición amplia del score solo con un puesto publicado compatible; el score nunca cambia. Se conserva el score de su posición y perfil, sin recalcularlo para la selección. Entre fichas del mismo ID FotMob se conserva la de más minutos; no se suman competiciones ni se elige el score mayor. El score teórico del once completo es suma de los once scores / 11, de 0 a 1000. Un once incompleto conserva —; no se rellenan huecos con cero. Los candidatos proceden de todas las primeras divisiones disponibles. Países de todo el mundo, sin lesiones, convocatorias o rendimiento internacional.'],
  ['Juego limpio','Amarillas y rojas verificadas usan sus minutos propios. Descuento relativo = mínimo(1; 0,10 × (amarillas + 10 × rojas) × 90 / minutos). Cada tarjeta añade la misma penalización hasta un score mínimo de 0; una roja pesa diez amarillas. Ejemplo: 5 amarillas y 1 roja en 900 minutos descuentan el 15 %. Los pesos son manuales de GRADA, pendientes de calibración estadística. Las amarillas reflejan disciplina y riesgo de sanción, pero no se infieren partidos perdidos cada cinco tarjetas, ciclos por competición, dobles amarillas ni minutos en inferioridad. Sin tarjetas emparejadas o muestra suficiente se conserva la base con aviso de sin ajuste; no se imputan ceros.'],
  ['Laterales y carrileros','Entradas, intercepciones y recuperaciones forman el radar. Goles, asistencias, xG y xA aportan hasta el '+seasonValue(GradaRadar.attackWeights.DEF_FB*100)+' % de la base. Los percentiles por 90 usan como referencia laterales y carrileros con puesto publicado.'],
  ['Puestos publicados y perfiles estadísticos',descriptions.tacticalRole+' El perfil ofensivo/defensivo compara percentiles de dos índices MED; solo una ventaja ofensiva mayor de 10 puntos da perfil ofensivo, y el resto se integra en defensivos. Selecciona los ejes del único score MED.'],
  ['Calidad de ocasión · xG por tiro',descriptions.xgPerShot],
  ['Participación en goles y producción esperada',descriptions.goalInvolvementsPer90+' '+descriptions.xgXaPer90],
  ['Liga y torneos','Las sumas de temporada unen únicamente IDs FotMob inequívocos entre competiciones distintas. Se suman goles, asistencias y recuentos conocidos. Las tasas y los porcentajes publicados sin denominador usan minutos de su propia muestra, con cobertura explícita; no se reconstruyen recuentos desde tasas redondeadas. Los cocientes exigen los mismos componentes y proveedor. Los clubes distintos conservan la atribución pendiente. El score canónico utiliza todas las competiciones disponibles, con una posición conocida publicada: prioridad de liga y después minutos, nunca del mejor score. Las tarjetas se calculan en el subconjunto con amarillas y rojas emparejadas. En torneos se incluye solo la fase de liga publicada; no clasificatorias ni eliminatorias.'],
  ['Fuentes y cobertura','Selector de ligas combinadas 2026/27. Todas las ligas usan catálogo FotMob y complemento ESPN. LaLiga puede tener cobertura parcial de xG de equipo, que permanece desconocido cuando no se publica. Los modelos de xG/xA pueden diferir entre proveedores; las cifras conservan origen, fecha y denominador. Se declaran los huecos de cobertura sin inventar valores.'],
  ['xG · Goles esperados',descriptions.xg+' Los endpoints de ESPN usados aquí no lo incluyen.'],['xA derivada de tiros',descriptions.xa],['Conversión y goles − xG',descriptions.conversion+' '+descriptions.delta],
  ['Paradas y xG recibidos',descriptions.saves+' '+descriptions.xga],['Goles/xG y asistencias/xA',descriptions.goalsPerXg+' '+descriptions.assistsPerXa],['xG recibidos por partido',descriptions.xgaPerMatch],['Tasas de porteros por 90',descriptions.xga90+' '+descriptions.conceded90],['PSxG y goles evitados',descriptions.psxg+' '+descriptions.prevented],
  ['Recuperaciones e intercepciones',descriptions.recoveries+' '+descriptions.interceptions+' Las entradas son otra acción distinta; no se presentan como robos ganados si el proveedor no lo especifica.'],
  ['Pases precisos por 90',descriptions.completedPer90],
  ['Precisión de pase',descriptions.accuracy+' El panel de líderes exige al menos 30 intentos; si solo hay porcentaje publicado, exige '+defaultFieldLeaderMinutes+' minutos de su proveedor.'],['Pases clave y progresivos',descriptions.keypasses+' '+descriptions.progressive],['Minutos y por 90',descriptions.minutes+' Volumen × 90 ÷ minutos. Los porcentajes conservan su denominador. ESPN no proporciona minutos en esta consulta: las tasas se muestran —.'],
  ['Entradas e intercepciones',descriptions.tackles+' '+descriptions.interceptions],['Portería a cero y porcentaje de paradas',descriptions.clean+' '+descriptions.savepct],
  ['Vista combinada y filtros','Se conserva el catálogo y prioridad declarados para cada liga (FotMob → ESPN); se exige coincidencia inequívoca de nombre y equipo. Las tasas usan los denominadores de la fuente original. Los filtros de tabla se aplican a totales y se combinan con Y; un dato ausente no satisface un filtro. Cada métrica conserva su procedencia.'],
  ['Score de jugador',descriptions.radarArea],
  ['Score general de equipo',descriptions.teamArea],
  ['Centros del campo y delantera',GradaSquads.definition+' Los perfiles describen acciones y pueden solaparse; no identifican una posición detallada ni valoran el sistema táctico completo.'],
  ['Pases rompelíneas y métricas FotMob',descriptions.lineBreakingPasses+' '+descriptions.shotsOnTargetPer90+' '+descriptions.chancesCreated+' Más métricas disponibles en la ficha y en Añadir otra métrica; no todas las páginas publican todos los jugadores.'],
  ['Radar estadístico','Percentiles frente a jugadores de la misma posición: mínimo '+GradaRadar.minimumScoreMinutes+' minutos verificados del jugador y de cada eje (en porteros, 2 PJ por eje si su proveedor no publica minutos). Cada eje exige al menos cinco referencias; el gráfico necesita tres ejes. Los volúmenes usan /90 o /PJ según su etiqueta. En goles recibidos menos es mejor; el resto de ejes aumenta con el valor. Los scores comparan estas estadísticas y no están ajustados por la dificultad de cada liga.'],
  ['Actualizar datos','Consulta ESPN y FotMob desde el servidor de GRADA, con caché breve. Solo el propietario identificado puede iniciar una actualización; no se pide contraseña adicional. Cada captura se valida antes de combinar. Si falla una fuente se conserva su captura y fecha anterior. Las capturas válidas se guardan en este navegador y los scores se recalculan sin cambiar su fórmula.']
];
function renderTerms(){
  const concepts=terms.map(item=>{let t=[...item];if(t[0].startsWith('xG ·'))t[1]=description('xg');if(t[0]==='xA derivada de tiros')t=['xA · Asistencias esperadas',description('xa')];return '<article class="panel"><h2 class="detailtitle">'+esc(t[0])+'</h2><p>'+esc(t[1])+'</p></article>';}).join('');
  const fields=(keys,team)=>[...new Set(keys)].filter(k=>descriptions[k]).map(k=>'<div><dt>'+esc(k==='rank'?'Puesto (#)':columnLabel(k,team))+'</dt><dd>'+esc(description(k,team))+'</dd></div>').join('');
  $('#terms').innerHTML=concepts+'<section class="panel glossary-definitions"><h2>Definiciones completas de las columnas</h2><p>Las ayudas de tabla son breves. Aquí puedes consultar las fórmulas, fuentes, muestras y límites.</p><details><summary>Columnas de jugadores</summary><dl>'+fields(['radarArea','rank',...Object.keys(labels).filter(k=>k!=='leaguePosition'&&!squadMetricKeys.has(k))],false)+'</dl></details><details><summary>Columnas de equipos y líneas</summary><dl>'+fields(['teamArea','rank','name','league',...teamkeys],true)+'</dl></details></section>';
}
$('#ranking-profile').innerHTML=[['player','Jugadores'],['team','Equipos']].map(([kind,label])=>'<optgroup label="'+label+'">'+GradaRadar.rankingDefinitions.filter(d=>d.kind===kind).map(d=>'<option value="'+d.key+'">'+esc(d.label)+'</option>').join('')+'</optgroup>').join('');
$('#ranking-profile').onchange=()=>{$('#rolefilter').value='';rankingProfile=$('#ranking-profile').value;rankingMinimum=GradaRadar.definition(rankingProfile).minimum;$('#ranking-min').value=rankingMinimum;navigate('rankings',false);};
$('#ranking-min').oninput=()=>{rankingMinimum=Number($('#ranking-min').value);renderTable();};
$$('nav button').forEach(b=>b.onclick=()=>{activeLeaderKey=null;navigate(b.dataset.view);});
$$('[data-pos]').forEach(b=>b.onclick=()=>{activeLeaderKey=null;pos=b.dataset.pos;sort='radarArea';direction=-1;syncPositions();renderTable();});
$$('[data-unit]').forEach(b=>b.onclick=()=>{activeLeaderKey=null;unit=b.dataset.unit;if(unit==='90')sort=per90Columns[sort]||(GradaMetrics.fixedRates[sort]&&!Object.values(per90Columns).includes(sort)&&sort!=='completedPer90'?GradaMetrics.fixedRates[sort]:sort);else sort=Object.keys(per90Columns).find(k=>per90Columns[k]===sort)||sort;$$('[data-unit]').forEach(q=>q.classList.toggle('on',q===b));dashboard();renderTable();renderLeaders();renderCompare();});
$('#leader-field-min').oninput=()=>setLeaderMinimum('field',$('#leader-field-min').value);
$('#leader-saves-min').oninput=()=>setLeaderMinimum('saves',$('#leader-saves-min').value);
$('#leader-kpi-min').oninput=()=>{if(activeLeaderKey)setLeaderMinimum(activeLeaderKey==='savesPer90'?'saves':'field',$('#leader-kpi-min').value);};
$('#min-minutes').oninput = renderTable; $('#min-goals').oninput = renderTable;
$('#add-rule').onclick = addMetricRule;
$('#metric-rules').oninput = renderTable; $('#metric-rules').onchange = renderTable;
$('#metric-rules').onclick = e=>{ const button = e.target.closest('[data-rule-remove]'); if (button) { button.closest('.metric-rule').remove(); $('#add-rule').disabled = false; renderTable(); } };
$('#clear-metrics').onclick = ()=>{ $('#min-minutes').value = ''; $('#min-goals').value = ''; $('#metric-rules').innerHTML = ''; $('#add-rule').disabled = false; renderTable(); };
$('#rolefilter').onchange=renderTable; $('#search').oninput = renderTable;  $('#allplayers').onclick = ()=>navigate('players'); $('.close').onclick = ()=>$('#detail').close();
$('#club-filter-search').oninput=searchClubOptions;
$('#club-options').onchange=e=>{
  const input=e.target.closest('input[type="checkbox"]');if(!input)return;
  if(input.checked)selectedClubs.add(input.value);else selectedClubs.delete(input.value);
  updateClubSummary();renderTable();
};
$('#clear-clubs').onclick=()=>{clearClubSelection();renderTable();};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#teamfilter'))$('#teamfilter').open=false;});
$('#teamfilter').onkeydown=e=>{if(e.key==='Escape'){$('#teamfilter').open=false;$('#teamfilter summary').focus();}};
for(const [i,id]of ['#compare-team-left','#compare-team-right'].entries())$(id).onchange=()=>{teamCompareChoices[i]=$(id).value;renderTeamComparison();};
$('#compare-picked').onclick=()=>{if(selectedTeamIds().length===2){teamCompareChoices=selectedTeamIds();renderTeamComparison();$('#team-comparison').scrollIntoView({behavior:'smooth',block:'start'});}};
$('#team-comparison-body').onclick=e=>{const button=e.target.closest('[data-team-detail]');if(button)detail(button.dataset.teamDetail,true);};
$('#ideal-age').onchange=()=>{idealAge=$('#ideal-age').value;renderIdeal();};
$('#ideal-month').onchange=()=>{idealMonth=Number($('#ideal-month').value);renderIdeal();};
$('#ideal-select').onchange=()=>{selectedIdeal=$('#ideal-select').value;selectedIdealClub='';renderIdeal();};
$('#analysis-profile').onchange=()=>{analysisProfile=$('#analysis-profile').value;renderDistributions();};
$('#analysis-x').onchange=()=>{analysisX=$('#analysis-x').value;renderDistributions();};
$('#analysis-y').onchange=()=>{analysisY=$('#analysis-y').value;renderDistributions();};
$('#ideal-club').onchange=()=>{selectedIdealClub=$('#ideal-club').value;renderIdeal();};
$('#nation-select').onchange=()=>{selectedNation=$('#nation-select').value;renderNations();};
$('#nation-complete').onchange=renderNations;
scoreHistory=GradaHistoryUI.create({currentPlayers,synchronize:syncDevices,currentRecord:currentHistoryRecord,isVisible:()=>view==='history',canSaveCurrent:()=>!refreshing&&!loadingCaptures&&capturesSynced(),canInitialize:()=>!refreshing&&!loadingCaptures&&capturesSynced(),leagueName:(id,name)=>GradaBranding.competitionName(id,name),document:{getElementById:id=>$('#'+id)},fetcher:(...args)=>fetch(...args),history:GradaHistory,
  buildSnapshot:onProgress=>GradaHistoryData.build(scoreContext().inputs,{reference:scoreContext().reference,getModel:historicalModel,id:crypto.randomUUID(),onProgress}),
  onChange:()=>{
    if(!loaded)return;
    if(['overview','players','teams','rankings'].includes(view)){
      renderTable();
      if(view==='overview')renderRankingPreviews();
    }else if(view==='compare')renderCompare();
    else if(view==='nations')renderNations();
    else if(view==='ideal')renderIdeal();
  }
});
GradaOwner.init({onRefresh:refreshData});
$('#refresh').onclick = () => GradaOwner.open();
$('#league-search').oninput=searchLeagueOptions;
$('#league-options').onchange=e=>{
  const input=e.target.closest('input[type="checkbox"]');if(!input||input.disabled||refreshing||!initialLoadsComplete)return;
  const ids=new Set(activeLeagueIds());if(input.checked)ids.add(input.value);else ids.delete(input.value);selectLeagues([...ids]);
};
$('#league-all').onclick=()=>{if(!refreshing&&initialLoadsComplete)activateLeague('leagues');};
$('#league-competitions').onclick=()=>{if(!refreshing&&initialLoadsComplete)activateLeague('all');};
$('#league-top7').onclick=()=>{if(!refreshing&&initialLoadsComplete)activateLeague('europe-top7');};
$('#league-clear').onclick=()=>selectLeagues([]);
$('#league').onkeydown=e=>{if(e.key==='Escape'){$('#league').open=false;$('#league-summary').focus();}};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#league'))$('#league').open=false;});
document.addEventListener('pointerdown',()=>interaction++,true);
document.addEventListener('keydown',()=>interaction++,true);
async function readCapture(filename,validator){
  for(let attempt=0;attempt<2;attempt++){
    let payload;
    try{
      const r=await fetch('downloads/'+filename+(publishedCapture?'?capture=published':''),{signal:AbortSignal.timeout(30000),cache:'no-cache'});
      if(!r.ok){const error=new Error('No hay captura publicada: '+filename);error.retryable=[408,429,500,502,503,504].includes(r.status);throw error;}
      payload=await r.json();
    }catch(error){
      if(attempt||!(error.retryable||['TypeError','TimeoutError','AbortError'].includes(error.name)))throw error;
      await new Promise(resolve=>setTimeout(resolve,300));continue;
    }
    return validator(payload);
  }
}
async function loadLeague(l){
  const keys=GradaRefresh.sources(l),files={espn:l.espnFile,fotmob:'fotmob-'+l.id+'-2026-27.json',understat:'understat-'+l.id+'-2026-27.json'};
  const remotePromise=publishedCapture?Promise.resolve({ok:true,value:null}):sharedCaptures.read(l).then(value=>({ok:true,value}),()=>({ok:false,value:null}));
  const savedPromise=Promise.all(keys.map(async key=>{
    const candidates=[];
    if(!publishedCapture){try{const cached=await captureStore.get(l.id,key);if(cached)candidates.push(cached);}catch(_){}if(key==='espn')try{const legacy=JSON.parse(localStorage.getItem(cacheKey(l.id)));if(legacy)candidates.push(legacy);}catch(_){}}
    return [key,candidates];
  }));
  const captures=await Promise.allSettled(keys.map(key=>readCapture(files[key],value=>GradaRefresh.validate(value,key,l))));
  const remote=await remotePromise;
  const saved=new Map(await savedPromise);
  if(!publishedCapture){if(!remote.ok)syncIssues.add(l.id);for(const key of keys)if(remote.value?.[key])saved.get(key).push(remote.value[key]);}
  const state={espn:null,fotmob:null,understat:null,combined:null},original={...state},fallbacks=[],alternatives=new Map();
  for(let i=0;i<keys.length;i++){
    const key=keys[i],result=captures[i];
    if(result.status==='fulfilled')state[key]=original[key]=result.value;
    const validSaved=[];
    for(const candidate of saved.get(key))try{
      const valid=GradaRefresh.validate(candidate,key,l);validSaved.push(valid);
      if(valid===state[key])continue;
      state[key]=state[key]?GradaRefresh.selectCapture(state[key],valid,key,l):valid;
    }catch(_){/* Invalid storage cannot replace a verified source. */}
    if(!state[key])throw new Error('No hay captura válida de '+GradaRefresh.names[key]+'.');
    alternatives.set(key,[...new Set([state[key],original[key],...validSaved].filter(Boolean))]);
    if(result.status==='rejected')fallbacks.push(GradaRefresh.names[key]);
  }
  // Combine once after selecting sources. Fall back conservatively if a saved
  // capture passes its source schema but fails the combined metric contract.
  await paintLoadingProgress();
  try{state.combined=joinSources(state);}catch(error){
    // A missing published source must not discard another valid source mix.
    // At most published, IndexedDB and legacy candidates exist per source.
    function recover(index,candidate){
      if(index===keys.length){try{return {...candidate,combined:joinSources(candidate)};}catch(_){return null;}}
      const key=keys[index];
      for(const value of alternatives.get(key)){const next=recover(index+1,{...candidate,[key]:value});if(next)return next;}
      return null;
    }
    const recovered=recover(0,{...state});if(!recovered)throw error;
    Object.assign(state,recovered);
  }
  if(!publishedCapture){
    try{if(!remote.ok)throw Error('Sin conexión con las capturas compartidas.');
      const shared=await sharedCaptures.synchronize(l,state,remote.value);Object.assign(state,shared,{combined:joinSources(shared)});syncIssues.delete(l.id);
      await Promise.all(keys.map(key=>captureStore.set(l.id,key,state[key])));
    }catch(_){syncIssues.add(l.id);}
  }
  return {state,fallbacks};
}
async function loadLeagues(ids){
  if(loadingCaptures||refreshing)return;
  loadingCaptures=true;initialLoadsComplete=false;updateLeagueOptions();updateRefreshButton();
  const results=new Map();let cursor=0,done=0;
  loadingProgress('Cargando competiciones',0,ids.length,'Comprobando datos…');await paintLoadingProgress();
  async function worker(){while(cursor<ids.length){
    const id=ids[cursor++],league=GradaLeagues.get(id);
    try{const result=await loadLeague(league);results.set(id,result.state);if(result.fallbacks.length)loadIssues.set(id,{backup:true,text:result.fallbacks.join(', ')});else loadIssues.delete(id);}
    catch(error){loadIssues.set(id,{backup:datasets.has(id),text:error.message});}
    loadingProgress('Cargando competiciones',++done,ids.length,GradaBranding.competitionName(league.id,league.name)+' · '+(results.has(id)?'verificada':'pendiente'));
  }}
  try{
    await Promise.all(Array.from({length:Math.min(6,ids.length)},worker));
    loadingProgress('Preparando rankings y scores',done,ids.length,'Calculando scores…');await paintLoadingProgress();
    for(const [id,state]of results)datasets.set(id,state);
  }finally{loadingCaptures=false;initialLoadsComplete=true;updateLeagueOptions();updateRefreshButton();}
}
function loadingSummary(){
  const pending=[...loadIssues].filter(([,issue])=>!issue.backup).map(([id])=>GradaBranding.competitionName(id)),backups=[...loadIssues].filter(([,issue])=>issue.backup).map(([id])=>GradaBranding.competitionName(id));
  return (syncIssues.size?'Datos sin sincronizar en '+[...syncIssues].map(id=>GradaBranding.competitionName(id)).join(', ')+'. Este dispositivo usa su respaldo; puede diferir de otros. Reintenta la sincronización. ':'')+(pending.length?'Pendientes: '+pending.join(', ')+'. ':'')+(backups.length?'Conservando capturas anteriores verificadas: '+backups.join(', ')+'. Se conservan sus fechas originales. ':'');
}
async function saveRefreshHistory(){
  if(!historyNeedsCapture||!scoreHistory)return '';
  if(!capturesSynced())return ' El histórico está pendiente. Reintenta la carga de las competiciones.';
  historyNeedsCapture=false;
  const saved=await scoreHistory.save(true);
  return saved?' Histórico actualizado.':' No se pudo guardar la captura. Puedes reintentarlo en Evolución.';
}
// Compare lightweight R2 revisions before reloading only competitions changed
// on another device. A failed check must never replace a verified local copy.
let syncJob=null,applyingRemote=false;
async function syncDevices(){
  if(syncJob)return syncJob;
  if(publishedCapture)return true;
  if(!loaded||!initialLoadsComplete||refreshing||loadingCaptures||scoreHistory?.busy)return false;
  syncJob=checkSharedData();
  try{return await syncJob;}finally{syncJob=null;}
}
async function checkSharedData(){
  try{
    const changed=await sharedCaptures.changed(GradaLeagues.list().map(l=>l.id));
    if(refreshing||loadingCaptures||scoreHistory?.busy)return false;
    const missing=[...loadIssues].filter(([,issue])=>!issue.backup).map(([id])=>id);
    const ids=[...new Set([...changed,...syncIssues,...missing])];
    if(!ids.length)return true;
    for(const id of changed)syncIssues.add(id);
    await loadLeagues(ids);
    applyingRemote=true;
    const query=$('#search').value;
    try{
      if(datasets.size)activateLeague(currentLeague);
      if(query){$('#search').value=query;if(['overview','rankings','players','teams'].includes(view))renderTable();}
    }finally{applyingRemote=false;}
    const summary=loadingSummary();
    finishLoadingProgress('Datos compartidos revisados',summary);
    $('#refresh-status').textContent=summary||'Scores actualizados con los datos compartidos.';
    if(historyNeedsCapture)$('#refresh-status').textContent+=await saveRefreshHistory();
    return !syncIssues.size;
  }catch(_){
    $('#refresh-status').textContent='No se pudo comprobar la sincronización. Los scores de este dispositivo pueden diferir.';
    return false;
  }
}
async function resumeScores(){
  if(document.hidden||publishedCapture||!loaded||refreshing||loadingCaptures||scoreHistory?.busy)return;
  await scoreHistory.reload();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void resumeScores();});
window.addEventListener('pageshow',event=>{if(event.persisted)void resumeScores();});
window.addEventListener('online',()=>void resumeScores());
async function retryLeagueLoads(){
  if(loadingCaptures||refreshing||!loadIssues.size&&!syncIssues.size)return;
  const scope=currentLeague;$('#load-retry').disabled=true;
  await loadLeagues([...new Set([...loadIssues.keys(),...syncIssues])]);
  if(datasets.size)activateLeague(isLeagueGroup()||datasets.has(scope)?scope:GradaLeagues.list().find(l=>datasets.has(l.id)).id);
  const summary=loadingSummary();finishLoadingProgress(datasets.size+'/'+GradaLeagues.list().length+' competiciones disponibles',summary);
  $('#refresh-status').textContent=summary+await saveRefreshHistory();
  if(loaded&&!publishedCapture)void scoreHistory.initialize();
}
$('#load-retry').onclick=retryLeagueLoads;
async function start(){
  try{
    const standingsReady=GradaStandings.ready();
    const datesReady=fetch('downloads/birthdays.json').then(r=>r.ok?r.json():{}).then(dates=>{
      birthdays=dates||{};
    }).catch(()=>{});
    await GradaLeagues.ready;applyData(null);updateLeagueOptions();
    if(initialQuery.get('vista')==='calendar')navigate('calendar',false);
    let storage;try{storage=window.localStorage;}catch(_){}
    const cleaned=captureStore.prune(GradaLeagues.list().map(l=>l.id),storage);
    await Promise.all([standingsReady,datesReady,loadLeagues(GradaLeagues.list().map(l=>l.id))]);
    const ageSelect=$('#ideal-age'),monthSelect=$('#ideal-month');
    const options=GradaDistributions.ageBands.map(band=>'<option value="'+esc(band.id)+'">'+esc(band.label)+'</option>').join('');
    ageSelect.innerHTML='<option value="">Todas las edades</option><optgroup label="Tramos de edad">'+options+
      '</optgroup><optgroup label="Categorías juveniles"><option value="sub-18">Sub-18</option><option value="sub-21">Sub-21</option><option value="sub-23">Sub-23</option></optgroup>';
    monthSelect.innerHTML='<option value="0">Todos los meses</option>'+
      GradaDistributions.months.map((month,i)=>'<option value="'+(i+1)+'">'+esc(month)+'</option>').join('');
    ageSelect.disabled=monthSelect.disabled=!Object.keys(birthdays).length;
    const requestedLeague=initialQuery.get('liga');if(datasets.has(requestedLeague)||['all','leagues','europe-top7'].includes(requestedLeague))currentLeague=requestedLeague;
    if(datasets.size)activateLeague(isLeagueGroup()||datasets.has(currentLeague)?currentLeague:GradaLeagues.list().find(l=>datasets.has(l.id)).id);
    const summary=loadingSummary();finishLoadingProgress(datasets.size+'/'+GradaLeagues.list().length+' competiciones disponibles',summary);
    if(!loaded)$('#data-status').textContent='No se han podido cargar capturas combinadas válidas. Puedes reintentar las ligas pendientes. '+summary;
    else if(summary)$('#refresh-status').textContent=summary;
    else $('#refresh-status').textContent='';
    if(loaded&&publishedCapture)$('#refresh-status').textContent+=' Estás viendo las capturas de esta publicación. Tus datos guardados se conservan; recargar sin «datos=publicados» vuelve a usarlos.';
    if(!(await cleaned))$('#refresh-status').textContent+=' No se pudieron eliminar algunos datos guardados de ligas retiradas en este navegador.';
    if(loaded&&!publishedCapture)void scoreHistory.initialize();
    if(loaded&&initialQuery.get('vista')==='history'){navigate('history',false);return;}
    if(loaded&&initialQuery.get('vista')==='distributions'){navigate('distributions',false);return;}
    if(loaded&&initialQuery.get('vista')==='fantasy'){navigate('fantasy',false);return;}
    if(loaded&&initialQuery.get('vista')==='ideal'){selectedIdeal=initialQuery.get('once')||'leagues';navigate('ideal',false);return;}
    if(loaded&&initialQuery.get('vista')==='selecciones'){selectedNation=initialQuery.get('pais')||selectedNation;navigate('nations',false);return;}
    const requestedId=initialQuery.get('jugador');
    let requestedPlayer=data?.players.find(p=>p.id===requestedId);
    if(loaded&&requestedId&&!requestedPlayer&&/^combined:\d{1,12}$/.test(requestedId))try{
      const response=await fetch('legacy-player-links.json',{signal:AbortSignal.timeout(5000),cache:'no-store'});
      if(response.ok){const links=await response.json(),key=currentLeague+'|'+requestedId,target=Object.hasOwn(links,key)?links[key]:null;if(typeof target==='string'&&/^combined:\d{1,12}$/.test(target))requestedPlayer=data.players.find(p=>p.id===target);}
    }catch(_){/* A missing optional bookmark alias must not block the page. */}
    if(requestedPlayer){navigate('players');$('#search').value=requestedPlayer.name;renderTable();detail(requestedPlayer.id);}
  }catch(e){$('#data-status').textContent='No se pudieron cargar las ligas: '+e.message;finishLoadingProgress('No se pudo completar la carga','Recarga la página para volver a intentarlo.');}
}
start();
