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
test('controller renders graphs and replaces their candidates after data or profile changes',()=>{
 const h=harness(),input=fixture();h.run("datasets.set('laliga',{combined:input});initialLoadsComplete=true;activateLeague('laliga');navigate('distributions',false)",{input});assert(h.node('#analysis-histograms').innerHTML.includes('LaLiga'));assert(h.node('#analysis-scatter').innerHTML.includes('data-analysis-player='));
 let prevented=false;h.run('detail=id=>{pickedPlayer=id}',{pickedPlayer:null});const point=h.queryAll('[data-analysis-player]')[0];point.onkeydown({key:'Enter',preventDefault:()=>{prevented=true;}});assert(prevented);assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);point.onclick();assert.equal(h.run('pickedPlayer'),point.dataset.analysisPlayer);
 h.node('#analysis-profile').value='POR';h.node('#analysis-profile').onchange();assert.equal(h.run('analysisProfile'),'POR');assert(h.node('#analysis-scatter').innerHTML.includes('circle'));assert(!h.node('#analysis-x').disabled);
 h.run('data={metadata:{},players:[],teams:[]};scoreModel=GradaScores.build(data);renderDistributions()');assert(h.node('#analysis-histograms').innerHTML.includes('No hay scores'));assert(h.node('#analysis-x').disabled);assert(!/NaN|undefined/.test(h.node('#analysis-scatter').innerHTML));
});
