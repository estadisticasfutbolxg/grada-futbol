'use strict';

const {textResponse}=require('./providers.cjs');
const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const madridDay=time=>dateFormat.format(time);
const dayOffset=(day,offset)=>new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
const removedStatuses=new Set(['STATUS_POSTPONED','STATUS_CANCELED','STATUS_CANCELLED','STATUS_ABANDONED']);

async function daily(league,date,fetcher,signal){
 const url='https://site.api.espn.com/apis/site/v2/sports/soccer/'+league.espn+'/scoreboard?limit=100&dates='+date.replaceAll('-','');
 const data=JSON.parse(await textResponse(url,{fetcher,signal}));
 if(!data.leagues?.some(l=>l.slug===league.espn)||!Array.isArray(data.events)||data.events.length>=100)throw Error('Calendario incompleto.');
 return data.events;
}

async function upcoming(league,{fetcher=fetch,now=Date.now(),from=madridDay(now)}={}){
 const days=Array.from({length:14},(_,index)=>({date:dayOffset(from,index),count:0}));
 const byDate=new Map(days.map(d=>[d.date,d]));
 // ESPN buckets events by its own calendar date. Inspect both adjacent
 // dates and assign each kickoff to its actual day in Madrid.
 const dates=Array.from({length:16},(_,index)=>dayOffset(from,index-1));
 const controller=new AbortController();
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(27000)]);
 const pages=new Array(dates.length);
 let cursor=0;
 const read=async()=>{
  while(cursor<dates.length){
   const index=cursor++;
   pages[index]=await daily(league,dates[index],fetcher,signal);
  }
 };
 try{await Promise.all(Array.from({length:4},read));}
 catch(error){controller.abort();throw error;}
 const seen=new Set();
 for(const event of pages.flat()){
  const status=event.status?.type;
  if(removedStatuses.has(status?.name))continue;
  if(!['pre','in','post'].includes(status?.state))continue;
  const time=Date.parse(event.date);
  if(!/^\d{1,12}$/.test(String(event.id))||!Number.isFinite(time))throw Error('Partido programado sin fecha válida.');
  const day=byDate.get(madridDay(time));
  if(!day||seen.has(String(event.id)))continue;
  seen.add(String(event.id));
  day.count++;
 }
 return {league:league.id,days,source:'ESPN'};
}
module.exports={upcoming,madridDay};
