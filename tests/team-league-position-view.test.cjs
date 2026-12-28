'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{harness}=require('./helpers/app-harness.cjs'),{fixture}=require('./helpers/explore.cjs');
const capturedAt='2026-12-04T00:01:00Z';
function standing(position,teamID){return {position,source:'ESPN',league_key:'laliga',competition:'LaLiga',season:'2026/27',captured_at:capturedAt,url:'https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings?season=2026',phase:'league',matches:14,team_id:teamID,table_size:20,season_id:2026};}
function setup({unknownFirst=false}={}){
 const h=harness(),data=fixture();data.metadata.competition='LaLiga';
 for(const [index,team]of data.teams.entries())Object.assign(team,{league_key:'laliga',league:'LaLiga',leaguePosition:index?7:3,leagueStanding:standing(index?7:3,String(9000002+index*2)),sourceRecords:{FotMob:{id:String(9000001+index*2)},ESPN:{id:String(9000002+index*2)}}});
 if(unknownFirst){data.teams[0].leaguePosition=null;data.teams[0].leagueStanding=null;}
 h.run("data=input;loaded=true;datasets.set('laliga',{combined:input});view='teams';updateRadarProfiles();renderTable()",{input:data});return {h,data};
}
function cells(h){return [...h.node('#tbody').innerHTML.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(row=>[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]));}
test('team and line rankings keep score first and show the domestic standing separately from GRADA rank',()=>{
 const {h}=setup();
 for(const [view,profile,first]of [['teams',null,'teamArea'],['rankings','TEAM_OVERALL','teamArea'],['rankings','TEAM_DEFENSE','defenseArea']]){
  h.run("if(nextProfile)openRanking(nextProfile);else{navigate(nextView,false);sort='teamArea';direction=-1;renderTable();}",{nextView:view,nextProfile:profile});
  const headers=h.node('#thead').innerHTML.match(/<th\b[\s\S]*?<\/th>/g);assert(headers[0].includes('data-sort="'+first+'"'));assert(h.node('#thead').innerHTML.includes('data-sort="leaguePosition"'));assert(h.node('#thead').innerHTML.includes('data-help="rank"'));
  const positions=h.run("rows().map(p=>metric(p,'leaguePosition')).join(',')");assert.equal(positions,'7,3');
  const rankIndex=h.run("columns().indexOf('rank')"),positionIndex=h.run("columns().indexOf('leaguePosition')"),rendered=cells(h);assert.match(rendered[0][rankIndex],/^01$/);assert.match(rendered[0][positionIndex],/7\.º/);assert.match(rendered[1][positionIndex],/3\.º/);assert.notEqual(rankIndex,positionIndex);
 }
});
test('standing sorts ascending on its first click and unavailable positions stay unknown and last',()=>{
 const {h}=setup(),button=h.queryAll('[data-sort]').find(b=>b.dataset.sort==='leaguePosition');button.onclick();assert.equal(h.run('sort'),'leaguePosition');assert.equal(h.run('direction'),1);assert.equal(h.run("rows().map(p=>p.id).join(',')"),'1,2');
 const missing=setup({unknownFirst:true}).h;missing.queryAll('[data-sort]').find(b=>b.dataset.sort==='leaguePosition').onclick();assert.equal(missing.run("metric(data.teams[0],'leaguePosition')"),null);assert.equal(missing.run("rows().map(p=>p.id).join(',')"),'2,1');
 const positionIndex=missing.run("columns().indexOf('leaguePosition')");assert.match(cells(missing).at(-1)[positionIndex],/class="unavailable"/);assert.match(cells(missing).at(-1)[positionIndex],/—/);
});
test('standing labels show source and dated provenance safely while the column help stays short',()=>{
 const {h}=setup(),mark=h.run("originMark(data.teams[0],'leaguePosition')");assert(mark.includes('LaLiga · España · ESPN'));assert(mark.includes('2026'));assert(mark.includes('Madrid'));assert(mark.includes('14 PJ de origen'));
 const help=h.queryAll('[data-help]').find(b=>b.dataset.help==='leaguePosition');help.onclick();assert(h.node('#column-tooltip').textContent.length<=170);assert.match(h.node('#column-tooltip').textContent,/Puesto/);
 const trusted=h.context.GradaStandings;h.context.GradaStandings={...trusted,lookup:()=>({...standing(3,'9000002'),competition:'Liga <img src=x>',source:'ESPN" onmouseover="bad',phase:'league"><script>bad</script>'})};
 const escaped=h.run("originMark(data.teams[0],'leaguePosition')");assert(escaped.includes('&lt;img'));assert(escaped.includes('&quot;'));assert(!escaped.includes('<script>'));assert(!escaped.includes('<img src=x>'));assert(!escaped.includes('title="Liga <'));
});
test('home team previews include their standing and dashboard works without the removed goals versus xG chart',()=>{
 const {h}=setup();const query=h.context.document.querySelector;let obsoleteReads=0;h.context.document.querySelector=selector=>{if(['#chart','#insight'].includes(selector)){obsoleteReads++;return null;}return query(selector);};
 assert.doesNotThrow(()=>h.run("view='overview';dashboard()"));assert.equal(obsoleteReads,0);assert(h.node('#cards').innerHTML.includes('Goles esperados'));assert(h.node('#overall-team-leaders').innerHTML.includes('3.º en LaLiga'));assert(h.node('#overall-team-leaders').innerHTML.includes('7.º en LaLiga'));assert(h.node('#defense-leaders').innerHTML.includes('3.º en LaLiga'));
 const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');for(const obsolete of ['id="chart"','id="insight"','Goles vs. goles esperados','Acumulado de los partidos importados'])assert(!html.includes(obsolete));
});
