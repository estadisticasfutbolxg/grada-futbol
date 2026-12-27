'use strict';
// Published reference, separate from owner history. Retain it across builds.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.resolve(__dirname,'..'),H=require('../dist/history.js'),data=require('../dist/history-data.js'),L=require('../dist/leagues.js'),C=require('../dist/combined.js');
async function main(){
 const file=path.join(root,'dist/downloads/score-history-baseline.json');
 if(fs.existsSync(file)){const s=H.validate(JSON.parse(fs.readFileSync(file)));console.log(JSON.stringify({retained:true,createdAt:s.createdAt,entities:s.entities.length,modelHash:s.modelHash}));return;}
 const inputs=L.list().map(l=>C.combine(JSON.parse(fs.readFileSync(path.join(root,'dist/downloads/fotmob-'+l.id+'-2026-27.json'))),JSON.parse(fs.readFileSync(path.join(root,'dist/downloads/'+l.espnFile)))));
 const start=Date.now(),snapshot=await data.build(inputs,{modelHash:require('./history-model-hash.cjs'),id:crypto.randomUUID()});fs.writeFileSync(file,JSON.stringify(snapshot));
 console.log(JSON.stringify({file,createdAt:snapshot.createdAt,entities:snapshot.entities.length,bytes:fs.statSync(file).size,buildMs:Date.now()-start,modelHash:snapshot.modelHash}));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
