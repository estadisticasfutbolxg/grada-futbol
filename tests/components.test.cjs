'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const radar=require('../dist/radar.js'),metrics=require('../dist/metrics.js');
const root={GradaRadar:radar,GradaMetrics:metrics};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dist/components.js'),'utf8'),{window:root});
test('the player radar renders a valid zero score and preserves unknown metrics as pending',()=>{
 const peers=Array.from({length:6},(_,i)=>({id:String(i),pos:'DEL',minutes:600,matches:10,goals:i+1,xg:i+1,xa:i+1,shotsOnTargetPer90:i+1,dribblesPer90:i+1,conversion:i+1,shots:i+1}));
 const player={id:'zero',pos:'DEL',minutes:600,matches:10,goals:0,xg:0,xa:0,shotsOnTargetPer90:0,dribblesPer90:0,conversion:0,shots:0},metadata={source:'Isolated <source>',imported_at:'2026-11-10T12:00:00Z'};
 const profile=radar.profile(player,peers);assert.equal(profile.score,0);
 const html=root.GradaComponents.radar(player,peers,metadata,profile);assert.match(html,/<strong>0,000<\/strong>/);assert.match(html,/Los ceros publicados se incluyen/);assert(!html.includes('<source>'));
 assert.match(html,/Goles \/90/);assert.match(html,/xG \/90/);assert.match(html,/perfil completo/);assert.match(html,/contado una sola vez/);
 player.dribblesPer90=null;const pending=radar.profile(player,peers);assert.equal(pending.score,null);
 const missing=root.GradaComponents.radar(player,peers,metadata,pending);assert.match(missing,/<strong>—<\/strong>/);assert.match(missing,/Faltan métricas publicadas: Regates logrados/);
});

test('provenance explains newer goal selection and original same-source components without hiding their values',()=>{
 const c={source:'FotMob',captured_at:'2026-11-08T12:00:00Z',matches:12,minutes:930,profileVerified:true},raw={goals:8,xg:7.02,metricContexts:{goals:c,xg:c}},p={goals:8,xg:6.5,matches:10,metricContexts:{goals:{...c,selection:{method:'goal_sample_freshness_v1',preferred_source:'Understat'}},xg:{source:'Understat',matches:10,minutes:769,captured_at:'2026-11-01T12:00:00Z'}},sourceRecords:{FotMob:raw}},metadata={sources:{FotMob:{imported_at:c.captured_at}}};
 const goals=root.GradaComponents.provenance(p,'goals',metadata),ratio=root.GradaComponents.provenance(p,'goalsPerXg',metadata);assert(goals.text.includes('recuento posterior'));assert(goals.text.includes('Understat'));assert(ratio.text.includes('componentes originales de FotMob'));assert(ratio.text.includes('goles 8'));assert(ratio.text.includes('xG 7,02'));assert.equal(ratio.matches,12);
});

 test('weighted sector areas reproduce score including unequal attack weights and discipline',()=>{
 const p={kind:'player',score:0.22,axes:[{key:'tackles',label:'Entradas',percentile:20},{key:'recoveries',label:'Recuperaciones',percentile:50},{key:'interceptions',label:'Intercepciones',percentile:80}],attack:{usedWeight:0.2,entries:[{key:'goals',weight:0.2,percentile:50}]},fairPlay:{factor:0.8}};
 const base=(0.2*0.5+0.5*0.8+0.8*0.2)/3*0.8+0.2*0.5**2;p.score=base*0.8;
 const sectors=radar.scoreSectors(p);assert.equal(sectors.length,4);assert(Math.abs(sectors.reduce((s,a)=>s+a.weight,0)-1)<1e-12);assert(Math.abs(sectors.reduce((s,a)=>s+a.contribution,0)-p.score)<1e-12);assert.notEqual(sectors[0].weight,sectors[3].weight);
 assert.deepEqual(radar.scoreSectors({...p,score:null}),[]);assert.deepEqual(radar.scoreSectors({...p,kind:'team'}),[]);
 });

test('contribution ring labels each slice, keeps exact coloured annular areas and escapes labels',()=>{
 const axes=[{key:'tackles',label:'Entradas',percentile:20,value:1},{key:'recoveries',label:'Recuperaciones <unsafe>',percentile:50,value:2},{key:'interceptions',label:'Intercepciones',percentile:80,value:3}],p={kind:'player',axes,displayAxes:axes,score:.2,profileLabel:'Isolated profile',attack:{usedWeight:.2,entries:[{key:'goals',weight:.199,percentile:50},{key:'assists',weight:.001,percentile:0}]},fairPlay:{factor:.8},referenceRule:'Isolated reference'};
 const sectors=radar.scoreSectors(p);p.score=sectors.reduce((n,s)=>n+s.contribution,0);const html=root.GradaComponents.radar({pos:'DEF'},[],{source:'Test',imported_at:'2026-11-10T12:00:00Z'},p);
 assert(html.includes('score-ring-center'));assert(html.includes('score-breakdown'));assert(!html.includes('<unsafe>'));assert(html.includes('&lt;unsafe&gt;'));const graphic=html.slice(html.indexOf('<div class="score-weighted">'),html.indexOf('<details><summary>Radar descriptivo'));assert(!/NaN|Infinity|style=/.test(graphic));
 for(const sector of sectors){const group=new RegExp('<g class="score-sector" data-score-key="'+sector.key+'"[\\s\\S]*?<\\/g>').exec(html)?.[0];assert(group,sector.key);assert(group.includes('score-sector-name'));assert(group.includes('<tspan'));assert(group.includes('<title>'));const radius=/data-score-radius="([^"]+)"/.exec(group)?.[1];const contribution=radius?sector.weight*(Number(radius)**2-43**2)/(100**2-43**2):0;assert(Math.abs(contribution-sector.contribution)<1e-12);}
 assert.equal((html.match(/<g class="score-sector"/g)||[]).length,sectors.length);
});

test('player summaries describe four distinct metrics with reliable samples and retain valid zeros',()=>{
 const summarize=root.GradaComponents.playerSummary;
 const axis=(key,percentile,value=1)=>({key,value,percentile,referenceCount:50});
 const player={score:.61,displayAxes:[axis('accuracy',19),axis('dribblesPer90',92,2.4),axis('goals',50),axis('xa',86),axis('shots',39)]};
 const lines=summarize(player);
 assert.equal(lines.length,4);
 assert.match(lines[0],/más regates.*2,4/);
 assert.match(lines[1],/ocasiones de mucho peligro/);
 assert.match(lines[2],/precisión de sus pases/);
 assert.match(lines[3],/zona media/);
 const keeper={score:.55,displayAxes:[{...axis('concededPerMatch',90,0),lowerBetter:true},axis('savepct',51),axis('goals',99,null)]};
 assert.equal(summarize(keeper).length,2);
 assert.match(summarize(keeper)[0],/menos goles reciben.* · 0/);
 assert.match(summarize({score:0,axes:[axis('shots',0,0)]})[0],/Tira poco.* · 0/);
 assert.equal(summarize({score:null},180)[0],'Le faltan 20 min para llegar al mínimo del score.');
 assert.equal(summarize({score:.4,axes:[{...axis('goals',99),referenceCount:3}]}).length,0);
});

test('team summaries cover all four lines and compare with the same competition only',()=>{
 const teams=Array.from({length:20},(_,i)=>({id:String(i),league_key:i<5?'laliga':'premier-league'}));
 const line=values=>({teams:new Map(teams.map((t,i)=>[t.id,{area:i<5?values[i]:.99}]))});
 const units=new Map([
  ['POR',line([.4,.4,.4,.4,.4])],['MED',line([.44,.43,.42,.41,.4])],['DEF',line([.6,.7,.8,.9,.95])],['DEL',line([0,.5,.5,.5,.5])]
 ]);
 const model={data:{teams},units},summary=root.GradaComponents.teamSummary;
 const lines=summary(model,teams[0]);
 assert.equal(lines.length,4);
 assert.match(lines[0],/Portería · en la zona media/);
 assert.match(lines[1],/Defensa · con margen de mejora/);
 assert.match(lines[2],/Centro del campo · entre las mejores/);
 assert.match(lines[3],/Delantera.*0,000/);
 assert.equal(summary({data:{teams:teams.slice(0,4)},units},teams[0]).length,0);
 const html=root.GradaComponents.insight(lines,'LaLiga','<img>');
 assert.equal((html.match(/<li>/g)||[]).length,4);
 assert.doesNotMatch(html,/<img>/);
});
