'use strict';
const L=require('../../dist/leagues.js');
const moment='2026-12-09T12:00:00.000Z';
function snapshot({score=.4,createdAt=moment,id='11111111-1111-4111-8111-111111111111',modelHash='a'.repeat(64),profile='DEL'}={}){
 const leagues=L.list().map(l=>l.id);
 return {schema:1,id,createdAt,season:'2026/27',modelHash,leagues,expectedLeagues:leagues,sources:leagues.flatMap(league=>['FotMob','ESPN'].map(source=>({league,source,capturedAt:moment,profilesAt:null,matches:10}))),entities:[{key:'player:100',kind:'player',name:'Isolated test player',scope:'all',score,profile,minutes:900,units:{},members:[],formation:'—',missing:[]}]};
}
function bucket(){
 const objects=new Map();let serial=0;
 return {objects,async get(key){const o=objects.get(key);if(!o)return null;return {etag:o.etag,customMetadata:o.customMetadata,json:async()=>JSON.parse(o.value),arrayBuffer:async()=>o.value.slice(0)};},async put(key,value,options={}){
  const existing=objects.get(key);if(options.onlyIf?.etagDoesNotMatch==='*'&&existing)return null;
  const item={value,etag:String(++serial),customMetadata:options.customMetadata||{}};objects.set(key,item);return {etag:item.etag};
 },async list({prefix='',limit=40,cursor=null}={}){const rows=[...objects].filter(([key])=>key.startsWith(prefix)).sort(([a],[b])=>a.localeCompare(b)).map(([key,o])=>({key,customMetadata:o.customMetadata})),start=cursor?Number(cursor):0;return {objects:rows.slice(start,start+limit),truncated:rows.length>start+limit,cursor:String(start+limit)};}};
}
module.exports={snapshot,bucket,moment};
