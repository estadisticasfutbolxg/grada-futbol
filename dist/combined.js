(function(root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const understat = node ? require('./understat.js') : root.GradaUnderstat;
  const espn = node ? require('./laliga.js') : root.GradaLaLiga;
  const fotmob = node ? require('./fotmob.js') : root.GradaFotmob;
  const leagues = node ? require('./leagues.js') : root.GradaLeagues;
  const metrics = node ? require('./metrics.js') : root.GradaMetrics;
  const identitiesAPI = node ? require('./identity.js') : root.GradaIdentity;
  const positions = node ? require('./positions.js') : root.GradaPositions;
  const nationality = node ? require('./nationality.js') : root.GradaNationality;
  const standings = node ? require('./standings.js') : root.GradaStandings;
  const SOURCE = 'Understat + ESPN';
  const fields = [...new Set(['matches','minutes','goals','assists','xg','xa','shots','shotsOnTarget','shotsPer90','passes','completed','accuracy','conversion','delta','saves','savepct','conceded','xga','xgaOnTarget','clean','tackles','interceptions','recoveries','keypasses','progressive','psxg','prevented','points','bigChances','shotsOnTargetPerMatch','possession',...fotmob.fields])];
  const numeric = n => typeof n === 'number' && Number.isFinite(n);
  function normalize(value) { return String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,''); }
  function teamKey(name,league) {
    const key = normalize(name);
    if(league?.teamAliases&&Object.hasOwn(league.teamAliases,key))return league.teamAliases[key];
    // Public names in the validated league snapshots; no fuzzy matching.
    return ({deportivo:'deportivolacoruna',deportivoacoruna:'deportivolacoruna',deportivoalaves:'alaves',racingdesantander:'racingsantander',
      internazionale:'inter',acmilan:'milan',asroma:'roma',bayernmunich:'bayernmunchen',scfreiburg:'freiburg',svelversberg:'elversberg',hamburgsv:'hamburgersv',mainz:'mainz05',fcaugsburg:'augsburg',tsghoffenheim:'hoffenheim',fccologne:'1fckoln',scpaderborn07:'paderborn','1fcunionberlin':'unionberlin',staderennais:'rennes',asmonaco:'monaco',ajauxerre:'auxerre',lehavreac:'lehavre'})[key] || key;
  }
  // Reviewed source identities. IDs, club and original name must all agree.
  // Evidence and maintenance rules: docs/COMBINED.md#identidades-verificadas.
  const identities = [{club:'realmadrid',Understat:{id:'3423',name:'Kylian Mbappe-Lottin'},ESPN:{id:'86:231388',name:'Kylian Mbappé'},FotMob:{id:'701154',name:'Kylian Mbappé'}}];
  function identity(record,provider,club){
    return identities.find(entry=>entry.club===club&&entry[provider]?.id===String(record.id)&&normalize(entry[provider].name)===normalize(record.name));
  }
  function playerKey(record,provider,club){
    const known=identity(record,provider,club);
    return club+'|'+(known?'@'+known.Understat.id:normalize(record.name));
  }
  function index(rows,key) {
    const map = new Map();
    for (const row of rows) {
      const k = key(row);
      if (!map.has(k)) map.set(k,[]);
      map.get(k).push(row);
    }
    return map;
  }
  function combine(u,e,f=null) {
    const primarySource=u?.metadata?.source;
    const league=leagues.resolve(u?.metadata);
    if(primarySource==='Understat')understat.validate(u);
    else if(primarySource==='FotMob'&&(u.metadata.profile==='full'||league.optionalMetrics?.length))fotmob.validate(u);
    else throw new Error('Falta la fuente principal completa.');
    espn.validate(e); if(f) fotmob.validate(f);
    if(primarySource!==league.primary&&primarySource!==league.archivedPrimary)throw new Error('Fuente principal no admitida para esta liga.');
    if (u.metadata.competition !== e.metadata.competition || u.metadata.season !== e.metadata.season) throw new Error('Las fuentes no corresponden a la misma competición y temporada.');
    if(f&&(f.metadata.competition!==u.metadata.competition||f.metadata.season!==u.metadata.season||primarySource==='FotMob'))throw new Error('Combinación de fuentes o ligas inválida.');
    const clubKey=name=>teamKey(name,league);
    const uTeams = new Map(u.teams.map(t=>[String(t.id),clubKey(t.name)]));
    const eTeams = new Map(e.teams.map(t=>[String(t.id),clubKey(t.name)]));
    // An aggregated transfer row has no single team_id; keep it solely Understat.
    const uKey = p => playerKey(p,primarySource,uTeams.get(String(p.team_id)));
    const eKey = p => playerKey(p,'ESPN',eTeams.get(String(p.team_id)));
    const uTeamIndex = index(u.teams,t=>clubKey(t.name)), eTeamIndex = index(e.teams,t=>clubKey(t.name));
    const fTeams = new Map((f?.teams||[]).map(t=>[String(t.id),clubKey(t.name)]));
    const fTeamIndex = index(f?.teams||[],t=>clubKey(t.name));
    const matchedIDs = new Set(), matchedFotmobIDs = new Set();
    const sourceMetadata={[primarySource]:u.metadata,ESPN:e.metadata,...(f?{FotMob:f.metadata}:{})};
    const configuredPriority=primarySource===league.primary?league.metricPriority:league.archivedMetricPriority;
    const priority=(configuredPriority||[primarySource,'ESPN',...(f?['FotMob']:[])]).filter(source=>sourceMetadata[source]);
    function fieldContext(record,key,source){
      const original=record.metricContexts?.[key];
      return {...original,source,captured_at:original?.captured_at||sourceMetadata[source].imported_at,matches:original&&Object.hasOwn(original,'matches')?original.matches:record.matches??null,minutes:original&&Object.hasOwn(original,'minutes')?original.minutes:record.minutes??null};
    }
    const stats = {matched_players:0,understat_only_players:0,ambiguous_players:0,conflicting_players:0,espn_matched_players:0,fotmob_matched_players:0};
    function goalCapture([source,record]){
      if(!record||!Number.isInteger(record.goals)||record.goals<0)return null;
      const context=record.metricContexts?.goals;
      if(context?.source&&context.source!==source)return null;
      const matches=context&&Object.hasOwn(context,'matches')?context.matches:record.matches;
      const captured=Date.parse(context?.captured_at||sourceMetadata[source].imported_at);
      return Number.isInteger(matches)&&matches>=0&&Number.isFinite(captured)&&captured<=Date.now()+300000&&(!context?.league_key||context.league_key===league.id)?{matches,captured}:null;
    }
    function currentGoals(candidates,preferred){
      if(!preferred)return preferred;
      let chosen=preferred,proof=goalCapture(chosen);
      if(!proof)return chosen;
      for(const candidate of candidates){
        const next=goalCapture(candidate);
        // Retrieval time is not the date of the last match. A newly downloaded
        // but shorter season must not replace a more complete known sample.
        if(next&&(next.matches>proof.matches||next.matches===proof.matches&&next.captured>proof.captured)){chosen=candidate;proof=next;}
      }
      // Equal counters keep the preferred provider and its original sample.
      return chosen[1].goals===preferred[1].goals?preferred:chosen;
    }
    function merge(primary,other,kind,additional=null) {
      const row = {...primary,id:(kind === 'player'?'combined:':'')+primary.id,fieldSources:{name:primarySource,team:primarySource,pos:primarySource},metricContexts:{},sourceRecords:{[primarySource]:{...primary}}};
      if (other) row.sourceRecords.ESPN = {...other};
      if(additional) row.sourceRecords.FotMob = {...additional};
      if(kind==='player'){row.positionResolution=positions.resolve(row.sourceRecords,primarySource);row.pos=row.positionResolution.position;row.fieldSources.pos=row.positionResolution.source;}
      if(kind==='player'){const country=nationality.info(row);delete row.nationality;if(country){row.nationality={...country,context:{...country.context}};row.fieldSources.nationality='FotMob';}}
      const differences = [];
      const candidates=priority.map(source=>[source,row.sourceRecords[source]]);
      for (const key of fields) {
        // A rate alone cannot replace a known total in the migration. Keep the
        // total's cohort; explicitly published rate fields remain independent.
        const knownTotal=configuredPriority?candidates.find(([,r])=>r&&numeric(r[key])):null;
        const preferred=knownTotal||candidates.find(([,r])=>r&&(numeric(r[key])||numeric(r.metricContexts?.[key]?.reportedPer90)));
        const chosen=key==='goals'?currentGoals(candidates,preferred):preferred;
        const source = chosen?.[0], sourceRow = chosen?.[1];
        row[key] = sourceRow && numeric(sourceRow[key]) ? sourceRow[key] : null;
        if (source) {
          row.fieldSources[key] = source;
          row.metricContexts[key] = fieldContext(sourceRow,key,source);
          if(chosen!==preferred)row.metricContexts[key].selection={method:'goal_sample_freshness_v1',preferred_source:preferred[0],basis:goalCapture(chosen).matches>goalCapture(preferred).matches?'more_matches':'newer_capture'};
          if(key==='goals'&&kind==='team'&&row.metricContexts[key].minutes===null&&Number.isInteger(row.metricContexts[key].matches)){
            row.metricContexts[key].minutes=row.metricContexts[key].matches*90;
            row.metricContexts[key].minutes_derived='team_nominal_90';
          }
        }
        if (new Set([primary,other,additional].filter(Boolean).map(r=>r[key]).filter(numeric)).size>1) differences.push(key);
      }
      if(kind==='team'){const standing=standings.lookup({...row,league_key:league.id});if(standing){row.leaguePosition=standing.position;row.leagueStanding=standing;row.fieldSources.leaguePosition=standing.source;row.metricContexts.leaguePosition={...standing};}}
      row.combination = {matched:!!other||!!additional,conflicting_fields:differences};
      // A verified season with no shots and no goals has an empty xG sum.
      // Preserve the raw source record and expose this as a proved derivation.
      const shotProof=row.metricContexts.shots,goalProof=row.metricContexts.goals;
      if(kind==='player'&&row.xg===null&&row.shots===0&&row.goals===0&&shotProof?.source==='FotMob'&&shotProof.profileVerified===true&&shotProof.reportedValue===true&&goalProof?.profileVerified===true&&goalProof.reportedValue===true&&metrics.sameSample(shotProof,goalProof)){
        row.xg=0;row.fieldSources.xg='FotMob';
        row.metricContexts.xg={...shotProof,reportedValue:false,derived:'zero_shot_xg',components:['shots','goals']};delete row.metricContexts.xg.reportedPer90;
      }
      // Derived values must describe the same numerator/denominator cohort.
      function derived(key,a,b,calculate) {
        if (row.metricContexts[key]?.reportedValue && numeric(row[key]) && !(a==='goals'&&row.metricContexts.goals?.selection)) return;
        const pair=metrics.pair(row,a,b,key==='delta'?'same_source_difference':'same_source_ratio');
        if (pair&&numeric(pair.first)&&numeric(pair.second)) {
          const value=calculate(pair.first,pair.second);
          // A fresher goal count can come without playing time (ESPN). Keep
          // the independent conversion cohort when it has its own minutes;
          // never attach the preferred provider's minutes to the new ratio.
          if(key==='conversion'&&kind==='player'&&numeric(value)&&!(numeric(pair.context.minutes)&&pair.context.minutes>0)&&numeric(row[key])&&numeric(row.metricContexts[key]?.minutes)&&row.metricContexts[key].minutes>0)return;
          row[key] = value;
          if (numeric(row[key])) { row.fieldSources[key] = pair.context.source; row.metricContexts[key] = pair.context;return; }
        }
        // When the newly preferred provider lacks a component, retain the whole
        // derived measure from one backup cohort. Never mix visible columns or
        // hide a sample conflict when that provider does publish both components.
        const main=row.sourceRecords[priority[0]];
        if(configuredPriority&&(!numeric(main?.[a])||!numeric(main?.[b])))for(const source of priority.slice(1)){
          const raw=row.sourceRecords[source];if(!raw||!numeric(raw[a])||!numeric(raw[b]))continue;
          const original=metrics.pair({...raw,metricContexts:{[a]:fieldContext(raw,a,source),[b]:fieldContext(raw,b,source)}},a,b,key==='delta'?'same_source_difference':'same_source_ratio');
          if(!original)continue;
          const value=calculate(original.first,original.second);if(!numeric(value))continue;
          row[key]=value;row.fieldSources[key]=source;row.metricContexts[key]={...original.context,fromSourceRecord:true,componentValues:{[a]:original.first,[b]:original.second}};return;
        }
        row[key] = null; delete row.fieldSources[key]; delete row.metricContexts[key];
      }
      derived('conversion','goals','shots',(a,b)=>b>0&&a<=b?a/b*100:null);
      derived('delta','goals','xg',(a,b)=>a-b);
      derived('accuracy','completed','passes',(a,b)=>b>0?a/b*100:null);
      derived('savepct','saves','conceded',(a,b)=>a+b>0?a/(a+b)*100:null);
      if(kind==='player'){
        // A rate may use a different provider from the absolute total, but its
        // own numerator and minutes must always describe the same sample.
        row.savesPer90=null;
        for(const [source,record] of candidates){
          if(!record)continue;
          const value=metrics.metric(record,'saves','90');if(!numeric(value)||value<0)continue;
          const original=metrics.context(record,'saves');
          row.savesPer90=value;row.fieldSources.savesPer90=source;
          row.metricContexts.savesPer90={...original,source,minutes:original&&Object.hasOwn(original,'minutes')?original.minutes:record.minutes??null,matches:original&&Object.hasOwn(original,'matches')?original.matches:record.matches??null,captured_at:original?.captured_at||({[primarySource]:u.metadata,ESPN:e.metadata,FotMob:f?.metadata||u.metadata})[source].imported_at,derived:numeric(original?.reportedPer90)?'published_per90':'same_source_per90'};
          break;
        }
      }
      return row;
    }
    function clubFor(teamMap,teamIndex){return p=>{const club=teamMap.get(String(p.team_id));return club&&teamIndex.get(club)?.length===1?club:null;};}
    const primaryClub=clubFor(uTeams,uTeamIndex);
    const espnLinks=identitiesAPI.link(u.players,e.players,{primaryClub,secondaryClub:clubFor(eTeams,eTeamIndex),primaryKey:uKey,secondaryKey:eKey});
    // Only an exact, reviewed or equal-token ESPN match may supply published
    // aliases as a bridge to the third provider. Never propagate a guessed alias.
    const fotmobInputs=new Map(u.players.map(p=>{
      const linked=espnLinks.matches.get(p);
      return [p,linked?.confidence>=4?{...p,nameAliases:[...new Set([p.name,...identitiesAPI.publishedNames(linked.record),...identitiesAPI.publishedNames(p)])].slice(0,8)}:p];
    }));
    const fotmobLinks=identitiesAPI.link([...fotmobInputs.values()],f?.players||[],{primaryClub,secondaryClub:clubFor(fTeams,fTeamIndex),primaryKey:uKey,secondaryKey:p=>playerKey(p,'FotMob',fTeams.get(String(p.team_id)))});
    const players = u.players.map(p=>{
      const em=espnLinks.matches.get(p),fm=fotmobLinks.matches.get(fotmobInputs.get(p)),other=em?.record||null,extra=fm?.record||null;
      const row=merge(p,other,'player',extra);row.combination.match_methods={};row.combination.match_evidence={};
      if(em)row.combination.match_methods.ESPN=em.method;
      if(fm)row.combination.match_methods.FotMob=fm.method;
      if(em)row.combination.match_evidence.ESPN={names:em.names,source_id:other.id};
      if(fm)row.combination.match_evidence.FotMob={names:fm.names,source_id:extra.id,...(fm.method==='provider_alias_team'&&em?.confidence>=4?{alias_bridge_source:'ESPN',alias_bridge_id:other.id}:{})};
      row.combination.ambiguous=espnLinks.states.get(p)?.ambiguous||fotmobLinks.states.get(fotmobInputs.get(p))?.ambiguous||false;
      if(other||extra)stats.matched_players++;else stats.understat_only_players++;
      if(other){stats.espn_matched_players++;matchedIDs.add(other.id);}
      if(extra){stats.fotmob_matched_players++;matchedFotmobIDs.add(extra.id);}
      if(row.combination.ambiguous)stats.ambiguous_players++;
      if(row.combination.conflicting_fields.length)stats.conflicting_players++;
      return row;
    });
    const et = index(e.teams,t=>clubKey(t.name)), ut = index(u.teams,t=>clubKey(t.name));
    const teams = u.teams.map(t=>{
      const club = clubKey(t.name), candidates = et.get(club) || [];
      const fc=fTeamIndex.get(club)||[],extra=fc.length===1&&ut.get(club)?.length===1?fc[0]:null;
      return merge(t,club && candidates.length === 1 && ut.get(clubKey(t.name)).length === 1 ? candidates[0] : null,'team',extra);
    });
    stats.position_corrected_players=players.filter(p=>p.pos!==p.sourceRecords[primarySource].pos).length;
    stats.position_conflicting_players=players.filter(p=>p.positionResolution.conflicting).length;
    stats.generic_name_matches=players.reduce((n,p)=>n+Object.values(p.combination.match_methods).filter(m=>!['name_team','verified_identity'].includes(m)).length,0);
    const sources=Object.fromEntries(priority.map(source=>[source,{...sourceMetadata[source]}]));
    return {metadata:{...u.metadata,league_key:league.id,calendar_phase:league.calendarPhase||null,catalog_source:primarySource,primary_source:priority[0],metric_priority:priority,understat_refresh:league.understatRefresh!==false,kind:'combined',source:priority.join(' + '),url:sourceMetadata[priority[0]].url,complete:false,sources,combination:{...stats,understat_only_players:primarySource==='Understat'?stats.understat_only_players:0,primary_only_players:stats.understat_only_players,espn_players_not_joined:e.players.length-matchedIDs.size,fotmob_players_not_joined:f?f.players.length-matchedFotmobIDs.size:0},
      imported_at:new Date(Math.min(...Object.values(sources).map(m=>Date.parse(m.imported_at)))).toISOString(),
      notes:'Catálogo e IDs de '+primarySource+'. Prioridad de métricas: '+priority.join(' → ')+'. Los proveedores completan solo coincidencias inequívocas de nombres y club o identidades revisadas. Las posiciones usan consenso y ficha FotMob como respaldo, con independencia de esta prioridad. Un recuento de goles distinto con más PJ verificados o, con iguales PJ, una captura posterior puede sustituir al prioritario; sus derivados conservan componentes originales de una sola fuente y muestra. '+stats.matched_players+'/'+players.length+' jugadores complementados. Cada campo conserva fuente, fecha, minutos y PJ propios; los huecos no se rellenan con cero. No se equiparan pases clave y ocasiones creadas. '+(priority.includes('Understat')&&league.understatRefresh===false?'La actualización general de Understat está pausada; su captura conservada y código permanecen disponibles. ':'')+(league.optionalMetrics?.length?'Cobertura parcial: los xG de equipo pueden no estar disponibles. ':'')+(league.kind==='tournament'?'Solo fase de liga UEFA publicada; no incluye clasificación previa ni eliminatorias. ':league.calendarPhase==='regular'?'Cobertura de la fase regular publicada; las fases posteriores no se incluyen. ':'')+'Las tasas usan la muestra del numerador o su tasa publicada; no se infieren minutos de ESPN ni xG de equipo para porteros.'},
      players,teams,matches:u.matches.map(m=>({...m}))};
  }
  function isCombined(data){return data?.metadata?.kind==='combined'||data?.metadata?.source===SOURCE;}
  function coverage(data){
    const metrics=node?require('./metrics.js'):root.GradaMetrics;
    const keys=['goals','assists','shots','xg','xa','minutes','completedPer90','accuracy','lineBreakingPasses','tackles','interceptions','recoveries','clearances','blocks','shotsOnTargetPer90','dribblesPer90','longBallsPer90','chancesCreated','bigChancesCreated','bigChancesMissed','yellowCards','redCards','saves','savepct','conceded','prevented','clean','highClaims','sweeperActions','penaltiesSaved'];
    const counts=Object.fromEntries(keys.map(k=>[k,data.players.filter(p=>metrics.metric(p,k,'total')!==null).length]));
    const teamKeys=['goals','conceded','xg','xga','matches','points','clean','shotsOnTargetPerMatch','bigChances'];
    const team_counts=Object.fromEntries(teamKeys.map(k=>[k,data.teams.filter(t=>metrics.metric(t,k,'total')!==null).length]));
    const missing=[...keys.filter(k=>!counts[k]),...teamKeys.filter(k=>!team_counts[k]).map(k=>'equipos: '+k)];
    const optional=leagues.resolve(data.metadata).optionalMetrics||[],requiredMissing=missing.filter(k=>!optional.includes(k));
    return {counts,team_counts,missing,requiredMissing,partial:!!missing.length,complete:!requiredMissing.length};
  }
  const api = {combine,normalize,SOURCE,isCombined,coverage};
  if (node) module.exports = api; else root.GradaCombined = api;
})(typeof window === 'object' ? window : globalThis);
