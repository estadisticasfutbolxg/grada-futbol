'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),D=require('../dist/distributions');
function distributions(){
 const players=[['laliga',0],['laliga',1],['portugal',0],['portugal',0],['portugal',1],['portugal',1],['serie-a',0.9]].map(([league_key,score],i)=>({id:String(i),league_key,score,minutes:i===1?2000:200}));
 return D.histograms({data:{metadata:{},players},players:new Map(players.map(p=>[p,{score:p.score,profileKey:'DEL'}]))});
}
test('aligned boxplots order by minutes-weighted mean, expose exact quartiles and never overlay league rows',()=>{
 const groups=distributions(),before=JSON.stringify(groups),html=D.histogramHTML(groups,{legend:false});
 assert(html.includes('data-score-min="0" data-score-max="1"'));assert.equal((html.match(/data-distribution-trace=/g)||[]).length,3);assert(html.indexOf('data-distribution-trace="laliga"')<html.indexOf('data-distribution-trace="serie-a"'));assert(!html.includes('data-distribution-series='));assert(html.includes('mediana 900'));assert(html.includes('mitad central 250 a 750'));assert.equal(JSON.stringify(groups),before);
 const hidden=D.histogramHTML(groups,{hidden:new Set(['serie-a'])});assert(!hidden.includes('data-distribution-trace="serie-a"'));assert(hidden.includes('data-score-min="0" data-score-max="1"'));assert(hidden.includes('data-distribution-series="serie-a" aria-pressed="false"'));assert(hidden.includes('data-distribution-reset="true"'));
 const zero={...groups[0],id:'zero',min:0,max:0,mean:0,weightedMean:0,median:0,p25:0,p75:0};const degenerate=D.histogramHTML([zero]);assert(!/NaN|undefined/.test(degenerate));assert(degenerate.includes('width="0"'));assert(degenerate.includes('mínimo 0'));
});
test('shared legend is separate and keeps hidden states while all rows can be hidden safely',()=>{
 const groups=distributions(),hidden=new Set(groups.map(g=>g.id));assert(D.legendHTML(groups,{hidden}).includes('aria-pressed="false"'));assert(D.histogramHTML(groups,{hidden}).includes('Activa alguna liga'));assert(D.heatmapHTML(groups,{hidden}).includes('Muestra alguna liga'));
});
test('frequency heatmap normalizes unequal populations and fixes its common scale when a peak league is hidden',()=>{
 const groups=distributions(),html=D.heatmapHTML(groups),hidden=D.heatmapHTML(groups,{hidden:new Set(['serie-a'])});assert(html.includes('data-frequency-maximum="100"'));assert(hidden.includes('data-frequency-maximum="100"'));
 const values=[...html.matchAll(/data-frequency="([^"]*)"/g)].map(m=>Number(m[1]));assert.equal(values.length,30);assert(Math.abs(values.reduce((a,b)=>a+b,0)-300)<1e-10);const fifty=values.filter(v=>v===50);assert.equal(fifty.length,4);assert(html.includes('0 de 4 jugadores'));assert(!/NaN|undefined/.test(html));
});
function teamModel(){
 const teams=Array.from({length:23},(_,i)=>({id:String(i),name:i===0?'<Club>':'Club '+i,league_key:i<2?'portugal':'laliga',matches:i===22?4:5}));
 const overall={teams:new Map(teams.map((team,i)=>[team.id,{area:i===21?0:i===22?1:0.9-i/100,validPlayers:10,totalPlayers:12}]))};
 const units=new Map(['POR','DEF','MED','DEL'].map(key=>[key,{teams:new Map(teams.map(t=>[t.id,{area:key==='POR'?0:key==='DEL'?null:0.54321,validPlayers:key==='DEL'?0:2,totalPlayers:3}]))}]));
 return {data:{metadata:{},teams},overall,units};
}
test('team lines reuse existing scores and coverage, preserve zero and missing, enforce 5 matches and top 20',()=>{
 const model=teamModel(),html=D.teamLinesHTML(model);assert.equal((html.match(/data-analysis-team=/g)||[]).length,20);assert(!html.includes('data-analysis-team="22"'));assert(html.includes('&lt;Club&gt;'));assert(!html.includes('<Club>'));assert(html.includes('543'));assert(html.includes('<strong>0</strong>'));assert(html.includes('team-line-pending'));assert(html.includes('0/3 jugadores'));assert(html.includes('10/12 jugadores'));assert(html.indexOf('Score general')<html.indexOf('Equipo'));
 const hidden=D.teamLinesHTML(model,{hidden:new Set(['portugal'])});assert(!hidden.includes('data-analysis-team="0"'));assert(hidden.includes('data-analysis-team="21"'));assert(hidden.includes('<strong>0</strong>'));assert(D.teamLinesHTML(model,{hidden:new Set(['portugal','laliga'])}).includes('No hay equipos visibles'));
});
test('chart text and team IDs are escaped and renderers do not mutate source summaries',()=>{
 const groups=distributions();groups[0].name='<svg onload="bad()">';groups[0].id='id" onclick="bad()';const before=JSON.stringify(groups);for(const html of [D.histogramHTML(groups),D.heatmapHTML(groups),D.legendHTML(groups)]){assert(!html.includes('<svg onload'));assert(html.includes('&lt;svg'));assert(!/NaN|undefined/.test(html));}assert.equal(JSON.stringify(groups),before);
 const model=teamModel(),old=JSON.stringify([...model.overall.teams]);D.teamLinesHTML(model);assert.equal(JSON.stringify([...model.overall.teams]),old);
});
