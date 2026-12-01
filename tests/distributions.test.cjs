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
test('one shared plot normalizes unequal populations and keeps its scale when leagues are hidden',()=>{
 const players=[['laliga',0],['laliga',1],['portugal',0],['portugal',0],['portugal',1],['portugal',1]].map(([league_key,score],i)=>({id:String(i),league_key,score})),model={data:{metadata:{},players},players:new Map(players.map(p=>[p,{score:p.score,profileKey:'DEL'}]))};
 const groups=D.histograms(model),html=D.histogramHTML(groups),paths=[...html.matchAll(/<path d="([^"]*)" fill="none" stroke="#[a-f0-9]+" stroke-width="2.4"/g)].map(m=>m[1]);
 assert.equal((html.match(/<svg class="distribution-combined"/g)||[]).length,1);assert.equal(paths.length,2);assert.equal(paths[0],paths[1]);assert.equal(groups.reduce((n,g)=>n+g.count,0),6);
 const hidden=D.histogramHTML(groups,{hidden:new Set(['laliga'])});assert(!hidden.includes('data-distribution-trace="laliga"'));assert(hidden.includes('data-distribution-trace="portugal"'));assert.equal(html.match(/data-frequency-maximum="([^"]+)"/)[1],hidden.match(/data-frequency-maximum="([^"]+)"/)[1]);assert(hidden.includes('aria-pressed="false"'));assert(hidden.includes('Mostrar todas'));
 const summary=D.summaryHTML(groups);for(const column of ['Jugadores','Media','Mediana','25 %','75 %','90 %','Mínimo','Máximo'])assert(summary.includes(column));assert.equal(groups.find(g=>g.id==='laliga').median,0.5);assert.equal(groups.find(g=>g.id==='laliga').p25,0.25);assert.equal(groups.find(g=>g.id==='portugal').p25,0);
});
test('single-player quantiles and summaries preserve exact scores and do not infer them from histogram bins',()=>{
 const p={id:'one',league_key:'laliga'},model={data:{metadata:{},players:[p]},players:new Map([[p,{score:0.23456789,profileKey:'DEL'}]])};const group=D.histograms(model)[0];for(const k of ['median','p25','p75','p90','min','max','mean'])assert.equal(group[k],0.23456789);assert(D.overviewHTML([group]).includes('0,235'));
});
test('controller renders graphs and replaces their candidates after data or profile changes',()=>{
 const h=harness(),input=fixture();h.run("datasets.set('laliga',{combined:input});initialLoadsComplete=true;activateLeague('laliga');navigate('distributions',false)",{input});assert(h.node('#analysis-histograms').innerHTML.includes('LaLiga'));assert(h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));
 let prevented=false;h.run('detail=id=>{pickedPlayer=id}',{pickedPlayer:null});const point=h.queryAll('[data-analysis-player]')[0];point.onkeydown({key:'Enter',preventDefault:()=>{prevented=true;}});assert(prevented);assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);point.onclick();assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);
 const toggle=h.queryAll('[data-distribution-series]')[0];toggle.onclick();assert(!h.node('#analysis-histograms').innerHTML.includes('data-distribution-trace="laliga"'));assert(!h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));assert(h.node('#analysis-summary').innerHTML.includes('Mediana'));assert.equal(h.context.document.activeElement.dataset.distributionSeries,'laliga');h.queryAll('[data-distribution-reset]')[0].onclick();assert(h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));
 h.node('#analysis-profile').value='POR';h.node('#analysis-profile').onchange();assert.equal(h.run('analysisProfile'),'POR');assert(h.node('#analysis-scatter').innerHTML.includes('circle'));assert(!h.node('#analysis-x').disabled);
 h.run('data={metadata:{},players:[],teams:[]};scoreModel=GradaScores.build(data);renderDistributions()');assert(h.node('#analysis-histograms').innerHTML.includes('No hay scores'));assert(h.node('#analysis-x').disabled);assert(!/NaN|undefined/.test(h.node('#analysis-scatter').innerHTML));
});
