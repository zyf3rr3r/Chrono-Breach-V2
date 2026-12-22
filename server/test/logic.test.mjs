import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shouldReplaceScore } from '../dist/logic.js';
import { isCallsignAllowed } from '../dist/moderation.js';
import { createAdminToken, hashSecret, newRecoveryCode, normalizeRecoveryCode, verifyAdminToken } from '../dist/security.js';
import { isPlausibleRun, runSchema } from '../dist/validation.js';

const save={meta:{credits:0,shards:0,cores:0,unlocked:0,best:[0,0,0,0,0],prog:[0,0,0,0,0],cleared:[false,false,false,false,false],titanCore:false,perm:{},shardOwned:{},equippedShards:[],skillOwned:{parry:true,fracture:true},equippedSkills:{tactical:'parry',chrono:'fracture'}},settings:{volume:1,shake:true,density:2,reducedMotion:false}};
describe('run validation',()=>{
  it('preserves earned levels beyond the final ship tier without changing legacy scores',()=>{
    const run={clientEventId:crypto.randomUUID(),score:81011,sector:5,wave:4,mode:'standard',level:5,kills:71,bossKills:1,clearTime:79,titan:true,save};
    assert.equal(runSchema.parse(run).level,5);
    assert.equal(runSchema.parse({...run,shipLevel:6}).level,6);
    assert.throws(()=>runSchema.parse({...run,shipLevel:32768}));
    assert.throws(()=>runSchema.parse({...run,level:3,shipLevel:7}));
  });
  it('accepts plausible V2 records',()=>{const run=runSchema.parse({clientEventId:crypto.randomUUID(),score:5000,sector:1,wave:5,mode:'standard',level:3,kills:40,bossKills:1,clearTime:300,titan:false,save});assert.equal(isPlausibleRun(run),true)});
  it('requires Titan records to use sector five',()=>assert.throws(()=>runSchema.parse({clientEventId:crypto.randomUUID(),score:1,sector:4,wave:5,mode:'standard',level:1,kills:0,bossKills:1,clearTime:1,titan:true,save})));
  it('accepts Paradox and Eternal records after a Titan clear',()=>{const run=runSchema.parse({clientEventId:crypto.randomUUID(),score:500000,sector:5,wave:25,mode:'endless',level:5,kills:400,bossKills:12,clearTime:1800,titan:true,paradox:true,eternalLevel:3,save});assert.equal(run.paradox,true);assert.equal(run.eternalLevel,3)});
  it('rejects Paradox records without a Titan clear',()=>assert.throws(()=>runSchema.parse({clientEventId:crypto.randomUUID(),score:500000,sector:5,wave:25,mode:'endless',level:5,kills:400,bossKills:12,clearTime:1800,titan:false,paradox:true,save})));
  it('keeps the earned score allowance when Eternal Breach returns to wave one', () => {
    const run = runSchema.parse({
      clientEventId: crypto.randomUUID(), score: 6_200_000, sector: 5, wave: 1,
      mode: 'endless', level: 5, shipLevel: 13, kills: 485, bossKills: 16,
      clearTime: 980, titan: true, paradox: true, eternalLevel: 1, save,
    });
    assert.equal(isPlausibleRun(run), true);
    assert.equal(isPlausibleRun({...run, eternalLevel: 0, paradox: false}), false);
    assert.equal(isPlausibleRun({...run, bossKills: 1}), false);
    assert.equal(isPlausibleRun({...run, score: 90_000_000}), false);
  });
  it('replaces only lower leaderboard scores',()=>{assert.equal(shouldReplaceScore(10,{score:11}),true);assert.equal(shouldReplaceScore(10,{score:9}),false)});
});
describe('recovery secrets',()=>it('normalizes and hashes recovery codes',()=>{const code=newRecoveryCode();assert.match(code,/^CB-[A-F0-9]{6}(?:-[A-F0-9]{6}){3}$/);assert.equal(hashSecret(normalizeRecoveryCode(code.toLowerCase()),'a'.repeat(24)),hashSecret(code,'a'.repeat(24)))}));
describe('admin sessions',()=>it('signs expiring admin tokens',()=>{const secret='s'.repeat(32),token=createAdminToken('admin',secret,1000);assert.equal(verifyAdminToken(token,secret,2000),'admin');assert.equal(verifyAdminToken(token,secret,1000+8*60*60*1000+1),null)}));
describe('callsign moderation',()=>{
  it('allows normal names and known false positives',()=>{for(const name of ['STARCADE','BAYANI','SUGBO','ASSASSIN','PASSION','PUTAHE','GRAPE','THERAPIST','BILATERAL'])assert.equal(isCallsignAllowed(name),true,name)});
  it('blocks English profanity and separator/repeat evasions',()=>{for(const name of ['F_U_C_K','FUUUCK','SHIT','P0RNHUB'])assert.equal(isCallsignAllowed(name),false,name)});
  it('blocks Filipino and Bisaya/Cebuano profanity with leetspeak',()=>{for(const name of ['P0TANG1NA','B0B0','Y4W4','K4Y4T4'])assert.equal(isCallsignAllowed(name),false,name)});
});
