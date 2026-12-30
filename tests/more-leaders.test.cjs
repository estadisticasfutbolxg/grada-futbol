'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),metrics=require('../dist/metrics'),{harness}=require('./helpers/app-harness.cjs'),{fixture}=require('./helpers/explore.cjs');
const keys=['dribblesPer90','tacklesPer90','interceptionsPer90','recoveriesPer90','clearancesPer90','blocksPer90','chancesCreatedPer90','lineBreakingPassesPer90'];
test('new per90 aliases use published rates and their own minutes, retaining zero and missing data',()=>{
 for(const key of keys.filter(k=>k!=='dribblesPer90')){const base=metrics.fixedRates[key],record={[base]:20,minutes:900,metricContexts:{[base]:{source:'FotMob',minutes:450,matches:5}}};assert.equal(metrics.metric(record,key),4);assert.equal(metrics.metric(record,key,'90'),4);record[base]=0;assert.equal(metrics.metric(record,key),0);record[base]=null;assert.equal(metrics.metric(record,key),null);record.metricContexts[base].reportedPer90=2.7;assert.equal(metrics.metric(record,key),2.7);record.metricContexts[base].rateContext={source:'FotMob',minutes:200,reportedPer90:3.1};assert.equal(metrics.metric(record,key),3.1);assert.equal(metrics.context(record,key).minutes,200);}
});
test('home leaders open the full matching ranking, sort by KPI, and enforce source minutes for all new rates',()=>{
 const h=harness(),d=fixture();
 d.players.find(p=>p.pos==='MED').minutes=200;
 h.run("datasets.set('laliga',{combined:incoming});initialLoadsComplete=true;activateLeague('laliga');navigate('overview',false)",{incoming:d});
 for(const key of keys){
  assert(h.node('#leaders').innerHTML.includes('data-leader-key="'+key+'"'));assert.equal(h.run('leaderMinimum(key)',{key}),200);
  h.queryAll('[data-leader-sort]').find(b=>b.dataset.leaderSort===key).onclick();assert.equal(h.run('activeLeaderKey'),key);assert.equal(h.run('sort'),key);assert.equal(h.run('unit'),'90');assert.equal(h.node('#leader-kpi-filter').hidden,false);assert.equal(h.run('columns()[0]'),key);assert(h.run("columns().includes('radarArea')"));
  const actual=h.run('rows()'),expected=d.players.filter(p=>p.pos!=='POR'&&metrics.metric(p,key)!==null&&p.minutes>=200).sort((a,b)=>metrics.metric(b,key)-metrics.metric(a,key)||a.name.localeCompare(b.name));assert.deepEqual(actual.map(p=>p.id),expected.map(p=>p.id));
 }
 const p=d.players.find(p=>p.pos==='MED');p.metricContexts={interceptions:{source:'FotMob',minutes:199,reportedPer90:99}};h.run('candidate=p',{p});assert.equal(h.run("leaderEligible(candidate,'interceptionsPer90')"),false);p.metricContexts.interceptions.minutes=200;assert.equal(h.run("leaderEligible(candidate,'interceptionsPer90')"),true);h.run("setLeaderMinimum('field',0)");assert.equal(h.run("leaderEligible(candidate,'interceptionsPer90')"),true);
});

test('leader links place their own metric first and keep it first after sorting another column',()=>{
 const h=harness(),data=fixture();
 h.run("datasets.set('laliga',{combined:incoming});initialLoadsComplete=true;activateLeague('laliga');navigate('overview',false)",{incoming:data});
 for(const key of ['goals','assists','completedPer90','xg','savesPer90']){
  h.queryAll('[data-leader-sort]').find(item=>item.dataset.leaderSort===key).onclick();
  assert.equal(h.run('columns()[0]'),key);
  assert.match(h.node('#thead').innerHTML,new RegExp('^<tr><th[^>]+><div class="column-head"><button data-sort="'+key+'"'));
  h.run("sort='minutes';renderTable()");
  assert.equal(h.run('columns()[0]'),key);
 }
 h.run("activeLeaderKey=null;navigate('players',false)");
 assert.equal(h.run('columns()[0]'),'radarArea');
});
