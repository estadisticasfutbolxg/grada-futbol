'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const app=require('../worker/app.cjs');
const now=()=>Date.parse('2026-03-26T23:30:00Z');
const route='https://grada.test/api/calendar?league=laliga';

function mockFetch(){
 const days=[];
 const match=(id,date,name='STATUS_SCHEDULED',state='pre')=>({id,date,status:{type:{name,state,completed:name==='STATUS_FULL_TIME'}}});
 const late=match('12','2026-03-28T23:30Z');
 const fixtures={
  20260326:[match('10','2026-03-26T23:40Z')],
  20260327:[match('10','2026-03-26T23:40Z'),match('11','2026-03-27T18:00Z','STATUS_POSTPONED','post'),
   match('16','2026-03-27T13:00Z','STATUS_CANCELED','post'),match('17','2026-03-27T15:00Z','STATUS_ABANDONED','post')],
  20260328:[late,match('13','2026-03-28T13:00Z','STATUS_FULL_TIME','post')],
  20260329:[late,match('14','2026-03-29T22:30Z')],
  20260410:[match('15','2026-04-10T18:00Z')]
 };
 return {days,fetcher:async input=>{
  const url=new URL(input);
  assert.equal(url.host,'site.api.espn.com');
  assert.match(url.pathname,/\/esp\.1\/scoreboard$/);
  const date=url.searchParams.get('dates');
  days.push(date);
  return Response.json({leagues:[{slug:'esp.1'}],events:fixtures[date]||[]});
 }};
}

test('calendar counts 14 Madrid dates, including the clock change, excludes postponed games and deduplicates',async()=>{
 const {days,fetcher}=mockFetch(),cache=new Map([
  ['https://grada.test/api/calendar?league=laliga&from=2026-03-27',Response.json({days:[]})]
 ]);
 const options={now,fetcher,cache:{match:async k=>cache.get(k)?.clone(),put:async(k,v)=>cache.set(k,v.clone())}};
 const result=await app.handle(new Request(route),{},options);
 assert.equal(result.status,200);
 assert.equal(result.headers.get('Cache-Control'),'private, no-store');
 const body=await result.json();
 assert.equal(body.league,'laliga');
 assert.equal(body.days.length,14);
 assert.equal(days.length,16);
 assert.deepEqual(body.days.slice(0,4),[
  {date:'2026-03-27',count:1},{date:'2026-03-28',count:1},
  {date:'2026-03-29',count:1},{date:'2026-03-30',count:1}
 ]);
 assert.deepEqual(body.days.at(-1),{date:'2026-04-09',count:0});
 await app.handle(new Request(route),{},options);
 assert.equal(days.length,16);
});

test('the first day keeps its seven matches after kickoffs and final whistles',async()=>{
 const names=['STATUS_FULL_TIME','STATUS_FULL_TIME','STATUS_FULL_TIME','STATUS_HALFTIME','STATUS_IN_PROGRESS','STATUS_SCHEDULED','STATUS_SCHEDULED'];
 const date='2026-12-26',league={id:'premier-league',espn:'eng.1'};
 const fetcher=async input=>Response.json({leagues:[{slug:league.espn}],events:new URL(input).searchParams.get('dates')==='20261226'
  ?names.map((name,i)=>({id:String(i+1),date:date+'T'+(i<3?'12':i<5?'15':'19')+':00Z',
   status:{type:{name,state:i<3?'post':i<5?'in':'pre',completed:i<3}}})) : []});
 const {upcoming}=require('../worker/calendar.cjs');
 const result=await upcoming(league,{fetcher,now:Date.parse(date+'T16:30Z')});
 assert.deepEqual(result.days[0],{date,count:7});
});

test('calendar rejects unknown competitions and reports provider errors without inventing zeroes',async()=>{
 const options={now,cache:{match:async()=>null},fetcher:async()=>Response.json({error:'Unavailable'},{status:503})};
 for(const path of ['?league=all','?league=laliga&league=laliga','?league=foo']){
  assert.equal((await app.handle(new Request('https://grada.test/api/calendar'+path),{},options)).status,400);
 }
 assert.equal((await app.handle(new Request(route,{headers:{Origin:'https://other.test'}}),{},options)).status,403);
 assert.equal((await app.handle(new Request(route),{},options)).status,503);
});

test('summary displays each day with all leagues and tournaments, and retries only missing data',async()=>{
 const {harness}=require('./helpers/app-harness.cjs');
 const h=harness(),calls=[];
 let fail=true;
 h.context.AbortSignal=AbortSignal;
 h.context.fetch=async input=>{
  const id=new URL(input,'https://grada.test').searchParams.get('league');
  calls.push(id);
  if(id==='champions-league'&&fail)return new Response(null,{status:503});
  return Response.json({league:id,days:Array.from({length:14},(_,index)=>({
   date:new Date(Date.UTC(2026,11,24+index)).toISOString().slice(0,10),
   count:index===0?({'laliga':2,'champions-league':3}[id]||0):0
  }))});
 };
 await h.run('renderCalendar()');
 const rows=()=>h.node('#calendar-results').innerHTML;
 assert.equal((rows().match(/<tr>/g)||[]).length,15);
 assert.match(rows(),/\/assets\/flags\/es\.svg.*LaLiga.*<b>2<\/b>/);
 assert.match(rows(),/<td>2 <small>parcial<\/small><\/td>/);
 assert.match(h.node('#calendar-status').textContent,/Champions League/);
 assert.equal(h.node('#calendar-retry').hidden,false);
 calls.length=0;fail=false;
 await h.node('#calendar-retry').onclick();
 assert.deepEqual(calls,['champions-league']);
 assert.match(rows(),/calendar-trophy.*Champions League.*<b>3<\/b>/);
 assert.match(rows(),/<td>5<\/td>/);
 assert.match(rows(),/Sin partidos<\/td><td>0<\/td>/);
 assert.equal(h.node('#calendar-retry').hidden,true);
});
