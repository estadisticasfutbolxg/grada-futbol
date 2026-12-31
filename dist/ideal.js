(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const leagues=node?require('./leagues.js'):root.GradaLeagues,competitions=node?require('./competitions.js'):root.GradaCompetitions,formations=node?require('./formations.js'):root.GradaFormations,nations=node?require('./nations.js'):root.GradaNations,branding=node?require('./branding.js'):root.GradaBranding;
 const minimumScoreMinutes=node?require('./sampling.js').minimumScoreMinutes:root.GradaSampling.minimumScoreMinutes;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=value=>Number.isFinite(value)?String(Math.round(value*1000)):'—';
 const method='league_ideal_xi_canonical_mean_v1';
 const knownPosition=pos=>Object.hasOwn(nations.positions,pos);
 const clubCache=new WeakMap(),alphabet=new Intl.Collator('es',{sensitivity:'base',numeric:true});
 const sourceOrder=(a,b)=>(Number.isFinite(b.player.minutes)?b.player.minutes:-1)-(Number.isFinite(a.player.minutes)?a.player.minutes:-1)||a.player.league_key.localeCompare(b.player.league_key)||String(a.player.id).localeCompare(String(b.player.id));
 function unique(rows){const people=new Map();for(const row of rows){if(!people.has(row.person))people.set(row.person,[]);people.get(row.person).push(row);}return [...people.values()].map(entries=>[...entries].sort(sourceOrder)[0]);}
 // When exact tactical roles leave gaps, keep the published position group
 // and avoid assigning an unverified side or specialist role.
 function byPosition(pool){
  const positions=['DEL','MED','DEF','POR'];
  const labels={DEL:'Delantero',MED:'Centrocampista',DEF:'Defensa',POR:'Portero'};
  const sorted=[...pool].sort((a,b)=>(b.score??-1)-(a.score??-1)||(b.player.minutes??0)-(a.player.minutes??0)||alphabet.compare(a.player.name,b.player.name)||alphabet.compare(a.person,b.person));
  const players=Object.fromEntries(positions.map(pos=>[pos,sorted.filter(p=>p.player.pos===pos)]));
  const shapes=[[4,3,3],[4,4,2],[4,5,1],[3,4,3],[3,5,2],[5,3,2],[5,4,1],[4,2,4],[5,2,3]];
  return shapes.map(([def,med,del])=>{
   const counts=[del,med,def,1];
   const slots=positions.flatMap((pos,row)=>Array.from({length:counts[row]},(_,index)=>{
    const candidate=players[pos][index]??null;
    return {key:pos+index,pos,row:row*2+Math.floor(index/4),label:labels[pos],candidate,evidence:candidate?'Posición general publicada. Encaje propuesto.':null};
   }));
   const chosen=slots.flatMap(slot=>slot.candidate?[slot.candidate]:[]);
   const scored=chosen.filter(p=>Number.isFinite(p.score));
   return {formation:[def,med,del].join('-')+' · por líneas',slots,complete:chosen.length===11,selected:chosen.length,scored:scored.length,
    score:scored.length===11?formations.mean(scored):null,quality:scored.reduce((sum,p)=>sum+p.score,0),positionFallback:true};
  });
 }
 function summary(group){
  const pool=group.players.filter(p=>p.score!==null&&Number.isFinite(p.scoreMinutes)&&p.scoreMinutes>=minimumScoreMinutes&&knownPosition(p.player.pos));
  const exact=formations.propose(pool);
  let lineup=exact;
  if(!exact.complete&&group.available){
   const fallback=group.club?group.players.filter(p=>knownPosition(p.player.pos)&&p.player.minutes>0):pool;
   const options=byPosition(fallback);
   const best=[...options].sort((a,b)=>b.selected-a.selected||b.scored-a.scored||b.quality-a.quality)[0];
   if(best.selected>exact.selected)lineup={...best,alternatives:[...exact.alternatives,...options]};
  }
  const result={...group,...lineup,eligible:pool.length};
  result.missing=result.slots.filter(s=>!s.candidate).map(s=>s.label);
  result.units=Object.fromEntries(Object.keys(nations.positions).map(pos=>{
   const slots=result.slots.filter(s=>s.pos===pos),items=slots.filter(s=>s.candidate).map(s=>s.candidate);
   return [pos,{score:items.length===slots.length&&items.every(p=>Number.isFinite(p.score))?formations.mean(items):null,known:items.length,total:slots.length}];
  }));
  return result;
 }
 function build(model,{datasets=[],includeTopSeven=false}={}){
  const scope=leagues.group('leagues'),input=model.data,byLeague=new Map(),canonical=new Map(),conflicts=new Set(),sourceKinds=new Map();
  for(const row of input.players){const person=competitions.identity(row);if(!person)continue;if(!canonical.has(person))canonical.set(person,[]);canonical.get(person).push(row);}
  for(const [person,rows]of canonical)if(rows.length!==1||rows[0].identityConflict||model.players.get(rows[0])?.identityConflict)conflicts.add(person);
  for(const data of datasets){const id=data.metadata?.league_key;if(!scope.leagueIds.includes(id))continue;if(byLeague.has(id))throw Error('Captura de liga duplicada.');byLeague.set(id,data);
   for(const row of data.players){const person=competitions.identity(row);if(!person||!knownPosition(row.pos))continue;if(!sourceKinds.has(person))sourceKinds.set(person,new Set());sourceKinds.get(person).add(row.pos==='POR'?'keeper':'field');}
  }
  for(const [person,kinds]of sourceKinds){const canonicalPlayer=canonical.get(person)?.[0];if(canonicalPlayer&&knownPosition(canonicalPlayer.pos))kinds.add(canonicalPlayer.pos==='POR'?'keeper':'field');if(kinds.size>1)conflicts.add(person);}
  const rows=[],teams=[],leagueRows=new Map();let records=0,unknownIdentity=0,unlinked=0;
  for(const [id,data]of byLeague){
   const league=leagues.get(id),members=[];records+=data.players.length;
   const namespace=value=>value===null||value===undefined?null:String(value).startsWith(id+':')?String(value):id+':'+value;
   teams.push(...data.teams.map(t=>({...t,id:namespace(t.id),league_key:id,league:league.name})));
   for(const original of data.players){
    const person=competitions.identity(original);if(!person){unknownIdentity++;continue;}if(conflicts.has(person))continue;
    const canonicalPlayer=canonical.get(person)?.[0],profile=canonicalPlayer&&model.players.get(canonicalPlayer);if(!profile){unlinked++;continue;}
    const score=profile.score,player={...original,id:canonicalPlayer.id,pos:canonicalPlayer.pos,team_id:namespace(original.team_id),league_key:id,league:league.name};
    members.push({person,player,score:Number.isFinite(score)&&score>=0&&score<=1?score:null,scoreMinutes:profile.scoreSample?.minutes??canonicalPlayer.minutes,midfieldProfile:model.roles?.get(canonicalPlayer)||null,profileLabel:profile.profileLabel||canonicalPlayer.pos});
   }
   rows.push(...members);leagueRows.set(id,unique(members));
  }
  const people=unique(rows),global=summary({id:scope.id,name:'Todas las ligas',available:byLeague.size>0,players:people}),groups=[global,...scope.leagueIds.map(id=>summary({id,name:leagues.get(id).name,available:byLeague.has(id),players:leagueRows.get(id)||[]}))];
  const coverage={records,people:people.length,eligible:global.eligible,availableLeagues:byLeague.size,expectedLeagues:scope.leagueIds.length,duplicateRecords:rows.length-people.length,conflicts:conflicts.size,unknownIdentity,unlinked,complete:groups.slice(1).filter(g=>g.complete).length};
  if(includeTopSeven){
   const topSeven=leagues.group('europe-top7'),availableLeagues=topSeven.leagueIds.filter(id=>byLeague.has(id)).length;
   const players=unique(topSeven.leagueIds.flatMap(id=>leagueRows.get(id)||[]));
   groups.splice(1,0,summary({
    id:topSeven.id,name:topSeven.name,available:availableLeagues>0,players,
    availableLeagues,expectedLeagues:topSeven.leagueIds.length
   }));
  }
  return {method,groups,data:{...input,teams},coverage};
 }
 function clubs(model,league='leagues'){
  const scope=leagues.group(league);
  return model.data.teams.filter(t=>scope?scope.leagueIds.includes(t.league_key):t.league_key===league).sort((a,b)=>alphabet.compare(a.name,b.name)||alphabet.compare(a.league||'',b.league||'')||alphabet.compare(a.id,b.id));}
 function club(model,id){
  const team=model.data.teams.find(t=>t.id===id);if(!team)return null;
  if(!clubCache.has(model))clubCache.set(model,new Map());const cache=clubCache.get(model);
  if(!cache.has(id)){const group=model.groups.find(g=>g.id===team.league_key);cache.set(id,summary({id,name:team.name,club:true,league:team.league_key,available:!!group?.available,players:(group?.players||[]).filter(p=>p.player.team_id===id)}));}
  return cache.get(id);
 }
 function options(model,selected){const order=id=>id==='leagues'?0:id==='europe-top7'?1:2;
  return [...model.groups].sort((a,b)=>order(a.id)-order(b.id)||alphabet.compare(a.name,b.name)).map(group=>'<option value="'+esc(group.id)+'"'+(group.id===selected?' selected':'')+'>'+esc(branding.competitionName(group.id,group.name))+(group.available?group.complete?'':' · XI incompleto':' · sin cargar')+'</option>').join('');}
 function ranking(model,{selected=null,deltaFor=()=>''}={}){
  const summaryIds=['leagues','europe-top7'];
  const grouped=summaryIds.flatMap(id=>model.groups.filter(group=>group.id===id));
  const rows=[...grouped,...model.groups.filter(g=>!summaryIds.includes(g.id)).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name,'es'))];
  return '<div class="tablewrap national-ranking"><table><thead><tr><th scope="col">Score teórico</th><th scope="col">Ámbito</th><th scope="col">Sistema</th><th scope="col">XI</th></tr></thead><tbody>'+rows.map(group=>'<tr'+(group.id===selected?' class="national-selected"':'')+'><td class="national-score">'+fmt(group.score)+deltaFor(group.id,group.score)+'</td><td><button type="button" class="nation-choice" data-ideal="'+esc(group.id)+'" aria-label="Ver once de '+esc(group.name)+'">'+branding.leagueLabel(group.id,group.name)+'</button></td><td>'+esc(group.formation)+'</td><td>'+(group.available?group.selected+'/11':'Sin cargar')+'</td></tr>').join('')+'</tbody></table></div>';
 }
 function lineup(group,model,{scoreDelta=''}={}){
  if(!group)return '<p class="empty">No hay competición seleccionada.</p>';
  const aggregate=group.id==='leagues'||group.id==='europe-top7';
  const coverage=group.id==='europe-top7'?group:model.coverage;
  const note=aggregate&&coverage.availableLeagues<coverage.expectedLeagues?'<p class="nation-warning">Ámbito parcial: '+coverage.availableLeagues+'/'+coverage.expectedLeagues+' ligas cargadas. El once puede cambiar al recuperar las pendientes.</p>':!group.available?'<p class="nation-warning">Esta liga todavía no se ha cargado. Reintenta las competiciones pendientes para incluir sus jugadores.</p>':'';
  const fallback=group.positionFallback?'<p class="nation-warning">Once por líneas, según la posición de cada jugador.</p>':'';
  return note+fallback+nations.lineup(group,model,{title:group.name,scoreDelta,showNationality:true,league:group.club||aggregate?null:group.id,scopeLabel:'este once',contextNote:group.club?'Solo jugadores de este equipo en la liga. Cada uno mantiene su score de toda la temporada.':'Jugadores de las ligas cargadas. Cada uno mantiene su score de toda la temporada, incluidos los torneos. No se ajusta la dificultad entre ligas.'});
 }
 const api={method,build,clubs,club,options,ranking,lineup};if(node)module.exports=api;else root.GradaIdeal=api;
})(typeof window==='object'?window:globalThis);
