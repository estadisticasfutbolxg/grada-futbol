'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {verifyMatch}=require('../scripts/complete_match_interceptions.cjs');
const Profiles=require('../dist/profiles');
const league=require('../dist/leagues').get('champions-league');
const when='2026-10-13T19:00:00.000Z',capture='2027-01-01T10:00:00.000Z';
const player={id:'690516',team_id:'9906',matches:4,minutes:126,pos:'MED',interceptions:null};
const expected={id:6106267,minutesPlayed:19,matchDate:{utcTime:when}};
function page(value){
 return {general:{matchId:'6106267',leagueId:943230,parentLeagueId:42,finished:true,matchTimeUTCDate:when},content:{playerStats:{
  '690516':{id:690516,teamId:9906,stats:[{stats:{minutes:{key:'minutes_played',stat:{value:19}},interceptions:{key:'interceptions',stat:{value}}}}]}
 }}};
}
test('a verified match can contribute a published zero but not a missing value or a different match',()=>{
 assert.equal(verifyMatch(page(0),expected,player,league),0);
 assert.throws(()=>verifyMatch(page(undefined),expected,player,league),/Conteo ausente/);
 assert.throws(()=>verifyMatch(page(0),{...expected,id:999},player,league),/sin verificar/);
 assert.throws(()=>verifyMatch(page(0),{...expected,minutesPlayed:18},player,league),/sin verificar/);
 const defensive=page(0);
 defensive.content.playerStats['690516'].stats[0].stats.blocks={key:'shot_blocks',stat:{value:2}};
 assert.equal(verifyMatch(defensive,expected,player,league,'shot_blocks'),2);
 assert.throws(()=>verifyMatch(defensive,expected,player,league,'recoveries'),/Conteo ausente/);
});
test('match evidence restores missing interceptions while a known capture keeps precedence',()=>{
 const metadata={league_key:league.id,competition:league.name,season:league.season,season_id:league.fotmobSeason,league_id:league.fotmobId,source:'FotMob',imported_at:'2026-12-27T10:00:00.000Z'};
 const prior={metadata,players:[{...player,interceptions:0,metricContexts:{interceptions:{source:'FotMob',profileVerified:true,captured_at:capture,derived:'verified_match_partial_sum',minutes:100,matches:3}}}]};
 const restore=p=>Profiles.restore({metadata,players:[p]},prior).players[0];
 assert.equal(restore(player).interceptions,0);
 assert.equal(restore({...player,minutes:90}).interceptions,null);
 assert.equal(restore({...player,interceptions:2}).interceptions,2);
});
