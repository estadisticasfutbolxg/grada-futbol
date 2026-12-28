'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),D=require('../dist/distributions'),{harness}=require('./helpers/app-harness.cjs'),{fixture}=require('./helpers/explore.cjs');
test('histogram bins conserve known scores, include zero and one and never turn missing into zero',()=>{
 const players=[0,0.1,0.99,1,null].map((score,i)=>({id:String(i),name:'Player '+i,league_key:'laliga',score})),model={data:{metadata:{},players},players:new Map(players.map(p=>[p,{score:p.score,profileKey:'DEL'}]))};
 const bins=D.histograms(model);assert.equal(bins.length,1);assert.equal(bins[0].count,4);assert.deepEqual(bins[0].bins,[1,1,0,0,0,0,0,0,0,2]);assert.equal(bins[0].bins.reduce((a,b)=>a+b),4);assert.equal(D.histograms(model,'POR').length,0);assert(D.histogramHTML(bins).includes('4'));assert(D.histogramHTML([]).includes('No hay scores'));
});
test('scatter uses each existing profile percentile, preserving zero and excluding incomplete pairs',()=>{
 const players=[{id:'one',name:'<unsafe>',team:'Club'},{id:'two',name:'Two',team:'Club'}],model={data:{metadata:{},players},players:new Map(players.map((p,i)=>[p,{score:0,profileKey:'DEL',displayAxes:[{key:'goals',value:1,percentile:0},...(i?[]:[{key:'xa',value:2,percentile:100}])]}]))};
 const report=D.scatter(model,'DEL','goals','xa');assert.equal(report.points.length,1);assert.equal(report.excluded,1);assert.equal(report.points[0].x,0);assert.equal(report.points[0].y,100);assert(D.scatterHTML(report,'Goles','xA').includes('&lt;unsafe&gt;'));assert(!D.scatterHTML(report,'Goles','xA').includes('<unsafe>'));assert.equal(D.axes(model).length,2);
});
test('boxplots keep the score axis fixed and the frequency map normalizes different populations',()=>{
 const players=[['laliga',0],['laliga',1],['portugal',0],['portugal',0],['portugal',1],['portugal',1]].map(([league_key,score],i)=>({id:String(i),league_key,score})),model={data:{metadata:{},players},players:new Map(players.map(p=>[p,{score:p.score,profileKey:'DEL'}]))};
 const groups=D.histograms(model),html=D.histogramHTML(groups),hidden=D.histogramHTML(groups,{hidden:new Set(['laliga'])});assert.equal((html.match(/<svg class="distribution-combined"/g)||[]).length,1);assert(html.includes('data-score-max="1"'));assert(hidden.includes('data-score-max="1"'));assert(!hidden.includes('data-distribution-trace="laliga"'));assert(hidden.includes('data-distribution-trace="portugal"'));assert.equal(groups.reduce((n,g)=>n+g.count,0),6);
 const peak={id:'peak',league_key:'serie-a'};model.data.players.push(peak);model.players.set(peak,{score:0,profileKey:'DEL'});const withPeak=D.histograms(model);assert(D.heatmapHTML(withPeak).includes('data-frequency-maximum="100"'));assert(D.heatmapHTML(withPeak,{hidden:new Set(['serie-a'])}).includes('data-frequency-maximum="100"'));
 assert.equal(groups.find(g=>g.id==='laliga').median,0.5);assert.equal(groups.find(g=>g.id==='laliga').p25,0.25);assert.equal(groups.find(g=>g.id==='portugal').p25,0);for(const column of ['Mediana','25 %','75 %','90 %'])assert(D.summaryHTML(groups).includes(column));
});
test('zoom window updates coordinates and ticks, culls outside points and keeps point sizes and original values',()=>{
 const result={excluded:0,points:[{id:'one',name:'One',team:'Club',league:'laliga',score:0.5,x:25,y:75},{id:'two',name:'Two',team:'Club',league:'laliga',score:0,x:0,y:0}]},before=JSON.stringify(result),html=D.scatterHTML(result,'X','Y',{viewport:{x0:20,x1:30,y0:70,y1:80}});assert(html.includes('cx="355" cy="220" r="4.5"'));assert(html.includes('data-x-min="20"'));assert(!html.includes('data-analysis-player="two"'));assert(html.includes('P25'));assert.equal(JSON.stringify(result),before);
});
test('single-player quantiles and summaries preserve exact scores and do not infer them from histogram bins',()=>{
 const p={id:'one',league_key:'laliga',minutes:200},model={data:{metadata:{},players:[p]},players:new Map([[p,{score:0.23456789,profileKey:'DEL'}]])};const group=D.histograms(model)[0];for(const k of ['median','p25','p75','p90','min','max','mean'])assert.equal(group[k],0.23456789);assert(D.overviewHTML([group]).includes('235'));
});
test('controller renders graphs and replaces their candidates after data or profile changes',()=>{
 const h=harness(),input=fixture();h.run("datasets.set('laliga',{combined:input});initialLoadsComplete=true;activateLeague('laliga');navigate('distributions',false)",{input});assert(h.node('#analysis-histograms').innerHTML.includes('LaLiga'));assert(h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));
 let prevented=false;h.run('detail=id=>{pickedPlayer=id}',{pickedPlayer:null});const point=h.queryAll('[data-analysis-player]')[0],target={closest:selector=>selector==='svg.distribution-scatter'?{}:selector==='[data-analysis-player]'?point:null};h.node('#analysis-scatter').dispatchEvent({type:'keydown',target,key:'Enter',preventDefault:()=>{prevented=true;}});assert(prevented);assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);h.node('#analysis-scatter').dispatchEvent({type:'click',target});assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);h.run('scatterZoom.zoom(2)');assert.equal(h.run('scatterViewport.x1-scatterViewport.x0'),50);
 const toggle=h.queryAll('[data-distribution-series]')[0];toggle.onclick();assert(!h.node('#analysis-histograms').innerHTML.includes('data-distribution-trace="laliga"'));assert(!h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));assert(h.node('#analysis-summary').innerHTML.includes('Mediana'));assert.equal(h.context.document.activeElement.dataset.distributionSeries,'laliga');h.queryAll('[data-distribution-reset]')[0].onclick();assert(h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));assert.equal(h.run('scatterViewport.x1-scatterViewport.x0'),50);
 h.node('#analysis-profile').value='POR';h.node('#analysis-profile').onchange();assert.equal(h.run('analysisProfile'),'POR');assert.equal(h.run('scatterViewport.x1-scatterViewport.x0'),100);assert(h.node('#analysis-scatter').innerHTML.includes('circle'));assert(!h.node('#analysis-x').disabled);
 h.run('data={metadata:{},players:[],teams:[]};scoreModel=GradaScores.build(data);renderDistributions()');assert(h.node('#analysis-histograms').innerHTML.includes('No hay scores'));assert(h.node('#analysis-x').disabled);assert(!/NaN|undefined/.test(h.node('#analysis-scatter').innerHTML));
});

test('identical league titles include their countries in graph labels',()=>{const players=[{id:'one',league_key:'austria'},{id:'two',league_key:'bundesliga'}],model={data:{metadata:{},players},players:new Map(players.map(p=>[p,{score:0.5,profileKey:'DEF'}]))};const names=D.histograms(model).map(g=>g.name);assert(names.includes('Bundesliga · Alemania'));assert(names.includes('Bundesliga · Austria'));});

test('league ranking uses only each competition’s own minutes and retains valid zero scores',()=>{
 const players=[
  {id:'a',league_key:'laliga',minutes:1000,competitionBreakdown:[{competition:'laliga',minutes:200},{competition:'champions-league',minutes:800}]},
  {id:'b',league_key:'laliga',minutes:800},
  {id:'c',league_key:'premier-league',minutes:200},
  {id:'d',league_key:'premier-league',minutes:800},
  {id:'e',league_key:'serie-a',minutes:null}
 ];
 const model={data:{metadata:{},players},players:new Map(players.map((p,i)=>[p,{score:[1,0,0,.7,.9][i],profileKey:'DEL'}]))};
 const groups=D.histograms(model);
 assert.deepEqual(groups.map(g=>g.id),['champions-league','premier-league','laliga','serie-a']);
 assert.deepEqual(groups.map(g=>g.weightedMean),[1,.56,.2,null]);
 assert.equal(groups[2].mean,.5);
 assert.equal(groups[2].minutes,1000);
 assert.equal(groups[0].minutes,800);
 const table=D.summaryHTML([...groups].reverse());
 assert.match(table,/Champions League.*Premier League.*LaLiga.*Serie A/);
 assert.match(table,/aria-sort="descending"/);
 assert.match(table,/<strong>200<\/strong>/);
 assert.match(table,/<strong>—<\/strong>/);
 assert.match(D.overviewHTML(groups),/557/);
 const plot=D.histogramHTML(groups);
 assert.match(plot,/media ponderada por minutos 200/);
 assert(!/NaN|undefined/.test(plot));
});
test('birth distributions count players once and weight only visible minutes',()=>{
 const players=[17,20,21,23,24,27,30,33,null].map((age,id)=>({
  age,id,name:'<name>',competitionBreakdown:[{competition:'laliga',minutes:1000},{competition:'austria',minutes:100*(id+1)}]
 }));
 const model={data:{players},players:new Map(players.map((p,i)=>[p,{score:i/10,profileKey:'DEF'}]))};
 const births=p=>p.age===null?null:{age:p.age,month:12};
 const summary=D.birthGroups(model,'DEF',births,new Set(['laliga']));
 assert.deepEqual(summary.ages.map(g=>g.players.length),[2,2,1,1,1,1]);
 assert.equal(Math.round(summary.ages[0].weightedMean*1000),67);
 assert.equal(summary.missing,1);
 assert.equal(summary.birthMonths[11].players.length,8);
 assert.equal(summary.birthMonths[11].minutes,3600);
 assert.equal(summary.birthMonths[0].weightedMean,null);
 assert.match(D.monthHTML(summary.birthMonths,summary.missing),/Diciembre/);
 const html=D.ageHTML({groups:summary.ages,missing:summary.missing},1);
 assert.equal((html.match(/<circle /g)||[]).length,2);
 assert(!html.includes('<name>'));
 const hidden=D.birthGroups(model,'all',births,new Set(['laliga','austria']));
 assert.match(D.ageHTML({groups:hidden.ages,missing:hidden.missing}),/Sin jugadores/);
});
