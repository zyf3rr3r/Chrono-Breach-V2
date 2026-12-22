// Run with node --test tests/game.test.cjs. No requests leave the test browser.
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let browser;

before(async () => {
  browser = await chromium.launch(process.env.CHROME_PATH
    ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
});
after(async () => { await browser?.close(); });

async function open(t, {profile, storage = {}, api, touch = false} = {}) {
  const page = await browser.newPage({hasTouch:touch, viewport:{width:960,height:540}});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  // Only the test copy exposes private operations. Drive the frame clock explicitly.
  const source = html.replace('initMobileControls();\nbuildNebula(0);'.replace('\n',html.includes('\r\n')?'\r\n':'\n'),
    `window.gameTest = {
       run:(map=0)=>startRun(map), startBossIntro, onEscape, player, meta, settings,
       get lesson(){return practice?.step},get speed(){return slow},get score(){return score},
       get panel(){return screen},get plus(){return ngPlus},get touch(){return mobile.active},
       get bosses(){return activeBossList().map(e=>e.bossKey)},
       get practiceShots(){return enemyBullets.length},
       get target(){return bossRef},
       get targets(){return activeBossList()},damageEnemy,updateBoss,chronoSkill,
       get hazards(){return hazards},get incoming(){return enemyBullets},
       get outgoing(){return bullets},get pickups(){return pickups},
       get damageLabels(){return texts.filter(t=>t.target).map(t=>t.t)},
       updateHUD,damagePlayer,applyPower,sectorProgress,upgradeAvailable,
       bossAttack:i=>bossAbility(bossRef,i),
       frames(n){for(let i=0;i<n;i++)update(1/60)},
       clearBosses(){activeBossList().forEach(beginBossDeath)},
       finish(n){score=n;gameOver()},
       startEndlessBossChain,startEternalBossFight,draw,saveMeta,
       tick:update, drawFrame:loop, get phase(){return state},
       get seconds(){return runTime}, get boss(){return bossRef?.bossKey},
       get wave(){return wave}, saveSettings,
       defeat:()=>beginBossDeath(bossRef), rewardTick:updateBossDeath,
       resetClock(){last=0;frameDebt=0},
       setupFrameTest(){last=0;this.draws=0;draw=()=>{this.draws++};update=dt=>{runTime+=dt}},
       setPhase:setState, startEndlessContinuation, beginParadoxEmergence,
       startEternalBreach, gameOver, restoreBossCheckpoint,
       get opponents(){return enemies.filter(e=>!e.dead).length},
       get projectiles(){return bullets.length}
     };
     initMobileControls();buildNebula(0);`);
  if(profile) Object.assign(storage,{chronoCloudTokenV2:'test',chronoCloudProfileV2:JSON.stringify(profile)});
  await page.addInitScript(initial => {
    window.requestAnimationFrame=()=>0;
    if(sessionStorage.initialized)return;
    for (const [key,val] of Object.entries(initial)) localStorage.setItem(key,val);
    sessionStorage.initialized='1';
  },storage);
  await page.route('**/*', async route => {
    const req=route.request(), url = new URL(req.url());
    if(url.hostname!=='game.test')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:source});
    if(url.pathname==='/config.js')return route.fulfill({contentType:'text/javascript',
      body:'window.CHRONO_API_URL='+JSON.stringify(api?'https://game.test':'')});
    if(url.pathname==='/api/v1/announcements')return route.fulfill({json:{data:{announcements:[]}}});
    if(url.pathname==='/api/v1/leaderboard')return route.fulfill({json:{data:{entries:[]}}});
    if(api && url.pathname.startsWith('/api/')){
      const data=await api(url.pathname,req.postDataJSON());
      if(!data)return route.abort();
      return route.fulfill({json:{data}});
    }
    return route.abort();
  });
  await page.goto('https://game.test/');
  assert.equal(await page.evaluate(()=>!!window.gameTest),true,errors.join('; '));
  return page;
}

test('a boss pays exactly once while the reward screen stays open', async t => {
  const page=await open(t);
  const result=await page.evaluate(()=>{
    const g=gameTest;
    g.run(); g.startBossIntro(); g.tick(2.1); g.defeat();
    for(let f=0; f<3700 && g.phase==='BOSS_DEFEATED'; f++)g.rewardTick(1/60);
    return [g.meta.credits,g.meta.shards,g.phase];
  });
  assert.deepEqual(result,[4000,10,'REWARDS']);
});

test('shop filters do not take over loadout tabs and shard purchases survive reload',async t=>{
  const p=await open(t);
  await p.evaluate(()=>{gameTest.meta.credits=1600;gameTest.saveMeta()});
  await p.click('#btnShop');
  await p.click('.systemFilters button:nth-child(2)');
  await p.click('#shopBack');
  await p.click('#btnLoadout');
  const tab=p.locator('#equipmentTabs button');
  await tab.nth(1).click();
  assert.ok(await p.locator('#chronoSkillGrid').isVisible());
  await tab.nth(2).click();
  const rapid=p.locator('.loadCard').filter({hasText:'RAPID SHARD'}).locator('.lcBtn');
  await rapid.click();
  if((await rapid.textContent()).trim()==='EQUIP')await rapid.click();
  assert.equal(await p.locator('#equipmentTabs .active').count(),1);
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[gameTest.meta.credits,gameTest.meta.equippedShards]),[100,['rapid']]);
});

test('HUD clears the flight path, returns when safe and shows the final boss score',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;g.run();
    const panel=document.querySelector('#hud .tl');
    const faded=()=>panel.classList.contains('shipOverlap');
    g.player.x=70;g.player.y=64;g.updateHUD();const near=faded();
    g.player.x=480;g.player.y=360;g.updateHUD();const far=faded();
    g.incoming.push({});g.outgoing.push({});g.hazards.push({});
    g.startBossIntro();g.tick(2.1);g.frames(2);
    const intro=[g.incoming.length,g.outgoing.length,g.hazards.length,g.sectorProgress(0)];
    g.defeat();
    const score=document.getElementById('spScore').textContent;
    g.rewardTick(2);
    return [near,far,intro,g.sectorProgress(0),score===g.score.toLocaleString(),
      document.getElementById('rwSaved').textContent,JSON.parse(localStorage.chronoBoard).map(r=>r.s)];
  });
  assert.deepEqual(result,[true,false,[0,0,0,'80%'],'100%',true,'Saved on this device',[5000]]);
});

test('piercing spends one charge per target and a parry reverses the incoming shot',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;g.run();g.startBossIntro();g.tick(2.1);
    const b=g.target;b.y=132;
    const bullet={x:b.x,y:b.y,vx:0,vy:0,life:1,r:3,pierce:2,damage:10};
    g.outgoing.push(bullet);g.frames(4);
    const first=[b.maxHp-b.hp,bullet.pierce];
    g.outgoing.push({...bullet,hitEnemies:undefined,pierce:0});
    g.frames(1);
    const hits=[b.maxHp-b.hp,g.damageLabels];
    g.player.parryWindow=.2;
    g.incoming.push({x:g.player.x,y:g.player.y-50,vx:0,vy:140,r:4,life:1,damage:5});
    g.frames(1);
    return [first,hits,g.incoming.length,g.outgoing.at(-1).vy];
  });
  assert.deepEqual(result,[[10,1],[20,['20 · 2 hits']],0,-800]);
});

test('a shield blocks consecutive hits, a fatal hit prevents same-frame repairs',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;g.run();const ship=g.player;
    const empty=g.upgradeAvailable('shieldweave',false);
    ship.shieldPool=ship.maxShield=10;
    g.damagePlayer(10,0,0);g.damagePlayer(20,0,0);
    const defended=[ship.hp,ship.shieldPool,g.upgradeAvailable('shieldweave',false)];
    ship.inv=0;ship.hp=1;ship.shieldRegen=0;ship.emergency=true;
    g.incoming.push({x:ship.x,y:ship.y,vx:0,vy:0,life:1,r:5,damage:5});
    g.pickups.push({type:'repair',x:ship.x,y:ship.y,t:0,life:1});
    g.frames(1);
    return [empty,defended,g.phase,ship.hp<=0,ship.aegis];
  });
  assert.deepEqual(result,[false,[100,0,true],'GAME_OVER',true,0]);
});

test('boss patterns advance above the entry line and sweeping beams follow their warning',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;
    g.run(2);g.startBossIntro();g.tick(2.1);
    g.target.y=140;g.frames(1);g.target.y=80;g.target.shoot=0;
    g.frames(1);const high=g.incoming.length;
    g.incoming.length=0;g.bossAttack(1);
    const angles=new Set(g.incoming.map(b=>Math.atan2(b.vy,b.vx).toFixed(5))).size;
    g.run(3);g.startBossIntro();g.tick(2.1);g.target.y=150;
    g.player.y=410;g.target.overloadT=.01;g.frames(1);
    const beam=g.hazards.find(h=>h.sweep);
    const start=beam.y;g.frames(30);const warning=beam.y;g.draw();
    g.frames(38);const middle=beam.y;g.frames(24);
    return [high,angles,start,warning,middle>0&&middle<270,beam.y>middle];
  });
  assert.deepEqual(result,[1,36,0,0,true,true]);
});

test('nova respects a shield and a lethal blast awards the boss exactly once',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;
    g.run();g.startBossIntro();g.tick(2.1);g.target.hp=45;g.target.shieldT=2;
    g.applyPower('nova',0,0);const hp=g.target.hp;
    g.target.shieldT=0;g.applyPower('nova',0,0);g.applyPower('nova',0,0);
    g.rewardTick(2);
    return [hp,g.phase,g.score,g.meta.credits];
  });
  assert.deepEqual(result,[45,'REWARDS',5000,4000]);
});

test('campaign summary shows actual clears, real level and all next steps without desktop scrolling',async t=>{
  const p=await open(t);
  const records=await p.evaluate(()=>{
    const g=gameTest;
    for(let i=0;i<5;i++){
      g.run(i);g.startBossIntro();g.tick(2.1);
      if(i===4){g.player.tier=5;g.player.level=6}
      g.defeat();g.rewardTick(2);
    }
    const queue=JSON.parse(localStorage.chronoCloudOutboxV2).filter(x=>x.type==='run');
    return [queue.length,queue.at(-1).run.level,queue.at(-1).run.shipLevel,
      JSON.parse(localStorage.chronoBoard).map(r=>r.m).sort()];
  });
  assert.deepEqual(records,[5,5,6,[0,1,2,3,4]]);
  assert.match(await p.locator('#vCampaign').textContent(),/5 of 5 sectors cleared/);
  assert.equal(await p.locator('#vRows .rwRow').filter({hasText:'Ship level'}).locator('b').textContent(),'6');
  for(const [width,height] of [[1120,700],[960,540],[844,390],[667,375],[568,320],[390,844]]){
    await p.setViewportSize({width,height});
    const layout=await p.evaluate(()=>{
      const panel=document.getElementById('victory');
      const controls=Array.from(panel.querySelectorAll('.btnRow button'));
      const rect=panel.querySelector('.rwPanel').getBoundingClientRect();
      return [controls.length,panel.scrollWidth<=innerWidth,rect.top>=0,
        controls.every(c=>c.getBoundingClientRect().bottom<=innerHeight)];
    });
    assert.deepEqual(layout,[4,true,true,true],width+'x'+height);
  }
  await p.click('#vLeaderboard');
  assert.match(await p.locator('#lbRows').textContent(),/LV 6/);
  await p.click('#lbBack');
  assert.ok(await p.locator('#victory').isVisible());
});

test('boss and score panels stay separate at laptop and landscape phone widths',async t=>{
  const p=await open(t);
  await p.evaluate(()=>{const g=gameTest;g.run(4);g.startBossIntro();g.tick(2.1)});
  for(const [width,height] of [[1366,768],[1080,720],[1000,640],[844,390],[667,375],[568,320]]){
    await p.setViewportSize({width,height});
    const fit=await p.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const bar=rect('#bossbar'),left=rect('#hud .tl'),score=rect('#hud .tr'),pause=rect('#hudPause');
      const separate=(a,b)=>a.right<=b.left||a.bottom<=b.top||a.top>=b.bottom;
      return [separate(left,bar),separate(bar,score),separate(score,pause),separate(bar,pause)];
    });
    assert.deepEqual(fit,[true,true,true,true],width+'x'+height);
  }
});

test('pause and settings restore the boss warning and its spawn timer',async t=>{
  const page=await open(t);
  const result=await page.evaluate(()=>{
    const g=gameTest;
    g.run();g.startBossIntro();g.tick(1);g.onEscape();
    document.getElementById('pSettings').click();document.getElementById('setBack').click();
    const paused=g.phase;
    g.onEscape();const warning=g.phase;
    g.tick(1.1);g.frames(8);
    return [paused,warning,g.boss,document.getElementById('hudEnemies').textContent];
  });
  assert.deepEqual(result,['PAUSED','BOSS_INTRO','sentinel','1 LEFT']);
});

test('retry keeps earned upgrades and clears stale boss and wave readouts until spawn',async t=>{
  const page=await open(t);
  const result=await page.evaluate(()=>{
    const g=gameTest;
    g.run();g.player.owned.push('regen');g.player.regen=2;
    g.startBossIntro();g.tick(2.1);
    g.player.hp=0;g.gameOver();
    document.getElementById('goBossRetry').click();
    const visible=id=>!!document.getElementById(id).getClientRects().length;
    const warning=[g.phase,visible('bossbar'),visible('hudEnemies')];
    g.tick(2.1);
    return [warning,g.boss,visible('bossbar'),visible('hudEnemies'),
      document.getElementById('hudEnemies').textContent,g.player.hp===g.player.maxHp,
      g.player.owned,g.player.regen];
  });
  assert.deepEqual(result,[['BOSS_INTRO',false,false],'sentinel',true,true,'1 LEFT',true,['regen'],2]);
});

test('ten seconds elapse once on different refresh rates',async t=>{
  const page=await open(t);
  for(const hz of [30,60,90,120,144]){
    const seconds=await page.evaluate(rate=>{
      const g=gameTest;g.run();g.setupFrameTest();
      for(let i=0;i<=rate*10;i++)g.drawFrame(100+i*1000/rate);
      return g.seconds;
    },hz);
    assert.ok(Math.abs(10-seconds)<0.02, hz+' Hz advanced '+seconds+' s');
  }
});

test('a linked pilot starts and a delayed save cannot consume the next edit',async t=>{
  let release,started;
  const pending=new Promise(r=>{release=r}), start=new Promise(r=>{started=r});
  const writes=[];
  const profile={id:'p',displayName:'ION',discriminator:'1000',revision:1,save:{meta:{},settings:{volume:1}}};
  const page=await open(t,{profile,api:async (url,body)=>{
    if(url.endsWith('/save')){
      writes.push([body.baseRevision,body.save.settings.volume]);
      if(writes.length===1){started();await pending}
      if(body.baseRevision!==profile.revision)return {profile,conflict:true};
      profile.save=body.save;profile.revision++;
    }
    return {profile,conflict:false};
  }});
  await page.waitForFunction(()=>chronoCloud.status()==='SYNCED',null,{polling:20,timeout:2500});
  const setVolume=v=>page.evaluate(volume=>{gameTest.settings.volume=volume;gameTest.saveSettings()},v);
  await setVolume(.4);
  await Promise.race([start,new Promise((_,reject)=>setTimeout(()=>reject(Error('save did not start')),2500))]);
  await setVolume(.8);release();
  await page.waitForFunction(()=>chronoCloud.status()==='SYNCED',null,{polling:20,timeout:3000});
  assert.deepEqual(writes,[[1,.4],[2,.8]]);
  assert.equal(await page.evaluate(()=>gameTest.settings.volume),.8);
});

test('the upgrade earned on a sector clear is applied once, after the ship reset',async t=>{
  const p=await open(t);
  await p.evaluate(()=>{
    const g=gameTest;g.run();g.startBossIntro();g.tick(2.1);g.defeat();g.rewardTick(2);
    document.getElementById('rwContinue').click();
    document.querySelector('#cards .card').click();
  });
  const reward=await p.evaluate(()=>gameTest.meta.nextUpgrade.id);
  await p.reload();await click(p,'btnPlay');
  assert.deepEqual(await p.evaluate(()=>gameTest.player.owned),[reward]);
  await p.evaluate(()=>gameTest.run(1));
  assert.deepEqual(await p.evaluate(()=>gameTest.player.owned),[]);
});

test('a disconnected pilot can retry immediately and reconnect without losing a run',async t=>{
  let online=true;
  const profile={id:'p',displayName:'SKY',discriminator:'1001',revision:2,save:{meta:{},settings:{}}};
  const submitted=[];
  const p=await open(t,{profile,api:(url,body)=>{
    if(!online)return null;
    if(body){
      assert.equal(body.baseRevision,profile.revision);
      if(url.endsWith('/runs'))submitted.push(body.score);
      profile.save=body.save;profile.revision++;
    }
    return {profile};
  }});
  await synced(p);online=false;
  await p.evaluate(()=>{gameTest.run();gameTest.finish(1200)});
  await p.waitForFunction(()=>chronoCloud.status()==='OFFLINE',null,{polling:20,timeout:2500});
  assert.match(await p.locator('#autoLogged').textContent(),/pending/);
  await click(p,'goRetry');
  online=true;await p.evaluate(()=>window.dispatchEvent(new Event('online')));await synced(p);
  assert.equal(await p.evaluate(()=>gameTest.phase),'PLAYING');
  assert.deepEqual(submitted,[1200]);
  assert.equal(profile.save.meta.best[0],1200);
});

test('keyboard controls, reduced motion and a blocked storage device',async t=>{
  const p=await open(t);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.addInitScript(()=>{
    Object.defineProperty(Storage.prototype,'setItem',{value(){throw new DOMException('Full','QuotaExceededError')}});
  });
  await p.reload();
  assert.equal(await p.evaluate(()=>document.body.classList.contains('still')),true);
  await p.locator('#btnMap').focus();await p.keyboard.press('Enter');
  await p.locator('#smapSvg [data-map="0"]').focus();await p.keyboard.press('Space');
  await p.keyboard.press('Tab');await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(()=>gameTest.panel),'loadoutPanel');
  await p.keyboard.press('Escape');await p.keyboard.press('Escape');
  await p.locator('#btnPlay').focus();await p.keyboard.press('Enter');
  await click(p,'skipLesson');await p.evaluate(()=>gameTest.finish(17));
  assert.match(await p.locator('#autoLogged').textContent(),/tab only/);
  await click(p,'goRetry');assert.equal(await p.evaluate(()=>gameTest.phase),'PLAYING');
});

test('a busy five-boss encounter keeps the same simulation time across displays',async t=>{
  const p=await open(t);
  for(const hz of [30,60,90,120,144]){
    const data=await p.evaluate(rate=>{
      const g=gameTest;
      g.run(4);g.startEndlessContinuation();
      for(let wave=1;wave<=4;wave++){
        g.startEndlessBossChain();g.tick(2.1);
        if(wave<4)g.clearBosses();
      }
      g.player.inv=30;
      const baseline=g.seconds;
      g.resetClock();
      const start=performance.now();
      for(let i=0;i<=rate*3;i++)g.drawFrame(100+i*1000/rate);
      return [g.phase,g.bosses.length,g.seconds-baseline,Math.round(performance.now()-start)];
    },hz);
    assert.deepEqual(data.slice(0,2),['PLAYING',5]);
    assert.ok(Math.abs(data[2]-3)<.02,hz+' Hz advanced '+data[2]);
    t.diagnostic(hz+' Hz, 180 updates and canvas draws in '+data[3]+' ms');
  }
});

// These helpers work with the paused animation clock used by the fixture.
const click=(page,id)=>page.evaluate(name=>document.getElementById(name).click(),id);
const frames=(page,n)=>page.evaluate(count=>gameTest.frames(count),n);
const synced=page=>page.waitForFunction(()=>chronoCloud.status()==='SYNCED',null,{polling:20,timeout:4000});
async function tap(page,id){
  const {x,y,width,height}=await page.locator('#'+id).boundingBox();
  await page.touchscreen.tap(x+width/2,y+height/2);
}

test('guided flight advances by actions, pauses, and starts a clean run',async t=>{
  const p=await open(t);
  await click(p,'btnPlay');
  await frames(p,180);
  assert.equal(await p.evaluate(()=>gameTest.lesson),0);
  await p.keyboard.down('d');await frames(p,90);await p.keyboard.up('d');
  assert.equal(await p.evaluate(()=>gameTest.lesson),1);
  await p.keyboard.press('Escape');await click(p,'pSettings');await click(p,'setBack');
  await click(p,'pResume');
  await p.mouse.move(336,292);await p.mouse.down();await frames(p,90);await p.mouse.up();
  assert.deepEqual(await p.evaluate(()=>[gameTest.lesson,gameTest.player.chrono,gameTest.player.chronoMax]),
    await p.evaluate(()=>[2,gameTest.player.chronoMax,gameTest.player.chronoMax]));
  await p.keyboard.down('q');await frames(p,10);await p.keyboard.up('q');
  assert.deepEqual(await p.evaluate(()=>[gameTest.lesson,gameTest.speed,gameTest.practiceShots>0]),[3,.13,true]);
  await frames(p,125);
  const result=await p.evaluate(()=>{
    const g=gameTest;
    return [g.phase,g.wave,g.score,g.speed,g.player.hp===g.player.maxHp,g.player.chrono,
      g.projectiles,g.practiceShots,localStorage.chronoTutorialV2,localStorage.chronoCloudOutboxV2];
  });
  assert.deepEqual(result,['PLAYING',1,0,1,true,0,0,0,'1',undefined]);
  await p.reload();await click(p,'btnPlay');
  assert.equal(await p.evaluate(()=>gameTest.phase),'PLAYING');
});

test('touch training handles rotation, restart, exit, skip and mouse takeover',async t=>{
  const p=await open(t,{touch:true});
  await tap(p,'btnPlay');
  const session=await p.context().newCDPSession(p);
  const hold=async(id,dir)=>{
    const {x,y,width,height}=await p.locator('#'+id).boundingBox();
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width*(.5+dir*.37),y:y+height/2}]});
    await frames(p,90);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await hold('mMoveZone',1);
  assert.equal(await p.evaluate(()=>gameTest.lesson),1);
  await p.setViewportSize({width:540,height:960});
  await p.evaluate(()=>window.dispatchEvent(new Event('resize')));await frames(p,2);
  assert.equal(await p.evaluate(()=>gameTest.phase),'PAUSED');
  await p.setViewportSize({width:960,height:540});
  await p.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await tap(p,'pResume');
  assert.equal(await p.evaluate(()=>gameTest.lesson),1);
  await hold('mAimZone',-1);
  assert.equal(await p.evaluate(()=>gameTest.lesson),2);
  await tap(p,'mUltBtn');await frames(p,2);
  assert.equal(await p.evaluate(()=>gameTest.speed),.13);
  await tap(p,'mPauseBtn');await tap(p,'pRestart');
  assert.equal(await p.evaluate(()=>gameTest.lesson),0);
  await tap(p,'mPauseBtn');await tap(p,'pMenu');
  assert.equal(await p.evaluate(()=>localStorage.chronoTutorialV2),undefined);
  await tap(p,'btnPlay');await tap(p,'skipLesson');
  await p.mouse.move(520,240);
  assert.deepEqual(await p.evaluate(()=>[gameTest.phase,gameTest.touch,localStorage.chronoTutorialV2]),['PLAYING',false,'1']);
});

test('manual practice respects the saved build and never charges or submits a run',async t=>{
  const saved={credits:240,unlocked:2,skillOwned:{nova:true},equippedSkills:{chrono:'nova'}};
  const p=await open(t,{storage:{chronoMeta:JSON.stringify(saved)}});
  await click(p,'btnHow');await click(p,'howTutorial');
  await p.keyboard.down('d');await frames(p,90);await p.keyboard.up('d');
  await p.mouse.move(336,292);await p.mouse.down();await frames(p,90);await p.mouse.up();
  await p.keyboard.down('q');await frames(p,5);await p.keyboard.up('q');
  assert.equal(await p.evaluate(()=>gameTest.speed),.13);
  await frames(p,140);
  assert.deepEqual(await p.evaluate(()=>[gameTest.panel,gameTest.meta.equippedSkills.chrono,
    JSON.parse(localStorage.chronoMeta),localStorage.chronoBoard,localStorage.chronoCloudOutboxV2]),
    ['howtoPanel','nova',saved,undefined,undefined]);
});

test('Endless retries keep the Titan build, checkpoint payouts and loadout separate',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest,el=id=>document.getElementById(id);
    g.run(4);g.player.level=7;g.startBossIntro();g.tick(2.1);g.defeat();g.rewardTick(2);
    g.meta.skillOwned.overclock=true;g.meta.equippedSkills.chrono='overclock';
    const best=g.meta.best[4];
    g.startEndlessContinuation(true);g.startEndlessBossChain();g.tick(2.1);
    const meters=()=>Array.from(document.querySelectorAll('#bossMeters .bossMeter'),n=>n.getAttribute('aria-valuenow'));
    const initial=meters(),credits=g.meta.credits;
    g.defeat();g.updateHUD();
    const paid=g.meta.credits,after=meters();
    g.gameOver();
    const summary=el('finalMeta').textContent;
    el('goBossRetry').click();g.tick(2.1);
    const retry=meters();
    g.defeat();g.gameOver();
    const noDoublePay=g.meta.credits===paid;
    g.player.level=13;el('goRetry').click();
    return {initial,after,retry,summary,paid:paid>credits,noDoublePay,best:g.meta.best[4]===best,
      level:g.player.level,phase:g.phase,saved:g.meta.equippedSkills.chrono,active:g.chronoSkill().id};
  });
  assert.match(result.summary,/Cycle 1 · 1 of 2/);
  delete result.summary;
  assert.deepEqual(result,{initial:['100','100'],after:['0','100'],retry:['100','100'],paid:true,
    noDoublePay:true,best:true,level:7,phase:'PLAYING',saved:'overclock',active:'fracture'});
});

test('Sovereign overkill enters a timed shield, clears hazards and grants one victory',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest,el=id=>document.getElementById(id);
    g.run(4);g.startEndlessContinuation();
    for(let i=1;i<=4;i++){g.startEndlessBossChain();g.tick(2.1);g.clearBosses()}
    g.tick(4.1);g.gameOver();
    const label=el('goBossRetry').textContent;
    el('goBossRetry').click();g.tick(4.1);
    const e=g.target;
    g.hazards.push({kind:'beam'});g.incoming.push({});g.player.pslow=3;
    g.damageEnemy(e,e.maxHp*2);g.updateHUD();
    const shield=[e.hp===e.maxHp*.1,e.phase,el('bbPhase').textContent,g.hazards.length,g.incoming.length,g.player.pslow];
    g.updateBoss(e,.2,2.3);
    const blocked=!g.damageEnemy(e,e.maxHp);
    g.updateBoss(e,.02,.2);
    g.damageEnemy(e,e.maxHp);g.damageEnemy(e,e.maxHp);
    const stats=[g.phase,g.meta.paradoxDefeats,g.meta.paradoxFragments,el('pvProgress').textContent];
    el('pvLeaderboard').click();el('lbBack').click();el('pvDefy').click();
    g.startEternalBossFight();
    const roster=()=>g.targets.map(b=>[b.bossKey,b.eternalModifier]);
    const first=roster();
    g.gameOver();el('goBossRetry').click();
    return {label,shield,blocked,stats,first,second:roster()};
  });
  assert.equal(result.label,'Retry Sovereign');
  assert.deepEqual(result.shield,[true,4,'SHIELDED 2.4s',0,0,0]);
  assert.ok(result.blocked);
  assert.deepEqual(result.stats,['PARADOX_VICTORY',1,1,'Endless · 4 cycles cleared']);
  assert.equal(result.first.length,1);
  assert.deepEqual(result.first,result.second);
});

test('convergence timing leaves gaps between effects and locks the Titan dash path',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;g.run(4);g.startEndlessContinuation();
    for(let i=1;i<=4;i++){g.startEndlessBossChain();g.tick(2.1);if(i!==4)g.clearBosses()}
    const byKey=Object.fromEntries(g.targets.map(e=>[e.bossKey,e]));
    const {sentinel,hydra,reaper,oblivion,titan}=byKey;
    for(const e of g.targets){
      e.hp=e.maxHp*.25;e.y=150;e.enteredArena=true;e.shoot=e.chargeT=20;
      e.ab.forEach(a=>a.t=20);
    }
    const attack=(e,i)=>{e.ab[i].t=0;g.updateBoss(e,.01,.01);return e.ab[i].t};
    const gaps=[attack(sentinel,2)-sentinel.shieldT,attack(hydra,2)-hydra.barrierT,
      attack(reaper,0)-reaper.pullT];
    attack(oblivion,1);
    const waiting=!g.player.pslow;
    reaper.pullT=0;g.updateBoss(oblivion,.26,.26);
    gaps.push(oblivion.ab[1].t-g.player.pslow);
    const duration=g.player.pslow;
    attack(reaper,0);attack(oblivion,2);
    const deferred=!reaper.pullT&&!oblivion.overloadT;
    g.player.pslow=0;
    const cooldown=attack(titan,0);
    const zones=g.hazards.filter(h=>h.kind==='zone');
    titan.hp=titan.maxHp;titan.x=300;titan.y=325;titan.chargeT=0;
    g.player.x=420;g.player.y=500;
    g.updateBoss(titan,.01,.01);
    const expectedX=titan.x+titan.cvx*titan.dashDuration;
    const expectedY=titan.y+titan.cvy*titan.dashDuration;
    titan.hp=titan.maxHp*.2;g.player.x=0;
    for(const dt of [.66,.35,.26])g.updateBoss(titan,dt,dt);
    return {gaps,waiting,duration,deferred,zones:zones.length,separated:zones.every(h=>h.life<cooldown),
      dashError:Math.hypot(titan.x-expectedX,titan.y-expectedY),expectedY};
  });
  assert.ok(result.gaps.every(n=>n>=1));
  assert.ok(result.waiting&&result.deferred&&result.duration>0&&result.duration<2);
  assert.ok(result.zones===6&&result.separated);
  assert.ok(result.dashError<.01);
  assert.equal(result.expectedY,540*.66);
});

test('low power limits drawing to 30 FPS and keeps the same combat clock',async t=>{
  const p=await open(t);
  await p.evaluate(()=>document.getElementById('setLowPower').click());
  await p.reload();
  const results=await p.evaluate(()=>{
    const g=gameTest;
    return [30,60,90,120,144].map(hz=>{
      g.run();g.setupFrameTest();
      for(let i=0;i<=hz*2;i++)g.drawFrame(100+i*1000/hz);
      return [g.draws,Math.round(g.seconds*1000)];
    });
  });
  for(const result of results)assert.deepEqual(result,[60,2000]);
});

test('the last convergence kill safely retires the entire volley',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest;
    g.run(4);g.startEndlessContinuation();g.startEndlessBossChain();g.tick(2.1);
    g.defeat();
    const e=g.targets[0];
    e.x=400;e.y=140;e.enteredArena=true;
    for(let i=0;i<3;i++)g.outgoing.push({x:e.x,y:e.y,vx:0,vy:0,life:1,r:3,damage:e.maxHp,split:1});
    g.frames(2);
    return [g.phase,g.opponents,g.projectiles,g.wave];
  });
  assert.deepEqual(result,['PLAYING',0,0,1]);
});

test('shots at the edge of a large Sovereign hit across two grid cells',async t=>{
  const p=await open(t);
  const damage=await p.evaluate(()=>{
    const g=gameTest;
    g.run(4);g.startEndlessContinuation();
    for(let i=1;i<=4;i++){g.startEndlessBossChain();g.tick(2.1);g.clearBosses()}
    g.tick(4.1);
    const e=g.target;
    e.enteredArena=true;e.r=122;e.x=389;e.y=140;
    g.outgoing.push({x:280,y:140,vx:0,vy:0,life:1,r:3,damage:20});
    g.frames(1);
    return e.maxHp-e.hp;
  });
  assert.equal(damage,20);
});

test('campaign checkpoints, all convergences, Paradox, Eternal retry and New Game+',async t=>{
  const p=await open(t);
  const result=await p.evaluate(()=>{
    const g=gameTest,history=[];
    for(let i=0;i<5;i++){
      g.run(i);g.startBossIntro();g.tick(2.1);
      if(!i){g.gameOver();g.restoreBossCheckpoint();g.tick(2.1)}
      history.push(g.boss);g.defeat();g.rewardTick(2);
    }
    history.push(g.phase,g.meta.titanCore,g.meta.cleared.every(Boolean));
    g.startEndlessContinuation(true);
    for(let cycle=1;cycle<=4;cycle++){
      g.startEndlessBossChain();g.tick(2.1);history.push(g.bosses.length);
      g.frames(10);g.draw();g.clearBosses();
    }
    history.push(g.phase);g.tick(1.5);g.onEscape();g.onEscape();g.tick(2.6);
    history.push(g.boss);g.defeat();g.defeat();history.push(g.phase,g.meta.paradoxDefeats);
    g.startEternalBreach();g.startEternalBossFight();g.gameOver();g.restoreBossCheckpoint();
    history.push(g.phase,g.bosses.length);g.clearBosses();history.push(g.meta.bestEternal);
    g.onEscape();document.getElementById('pMenu').click();
    document.getElementById('btnNGPlus').click();document.getElementById('loadoutStart').click();
    history.push(g.phase,g.plus);
    return history;
  });
  assert.deepEqual(result,['sentinel','hydra','reaper','oblivion','titan','VICTORY',true,true,
    2,3,4,5,'PARADOX_INTRO','paradox','PARADOX_VICTORY',1,'PLAYING',1,1,'PLAYING',true]);
});

test('guest runs survive a reload and import only the latest upgraded save',async t=>{
  let profile,imported;
  const runs=[];
  const p=await open(t,{storage:{chronoMeta:'{"credits":10000}'},api:(url,body)=>{
    if(url.endsWith('/pilots')){
      imported=body.importedSave;
      profile={id:'user',displayName:body.displayName,discriminator:'1001',save:imported,revision:1};
      return {profile,sessionToken:'new',recoveryCode:'test-code'};
    }
    if(url.endsWith('/runs'))runs.push(body);
    return {profile};
  }});
  const credits=await p.evaluate(()=>{
    const g=gameTest;
    for(const score of [456,789]){g.run();g.finish(score)}
    document.getElementById('btnShop').click();
    document.querySelector('.buyBtn:enabled').click();
    return g.meta.credits;
  });
  assert.ok(credits<10000);
  await p.reload();await click(p,'gearBtn');
  await p.locator('#cloudName').fill('ION');await click(p,'cloudCreate');await synced(p);
  await p.reload();await synced(p);
  assert.equal(imported.meta.credits,credits);
  assert.deepEqual(runs.map(r=>[r.score,r.scoreOnly]),[[456,true],[789,true]]);
  assert.equal(new Set(runs.map(r=>r.clientEventId)).size,2);
  assert.deepEqual(await p.evaluate(()=>[gameTest.meta.credits,JSON.parse(localStorage.chronoCloudOutboxV2)]),[credits,[]]);
});

test('recovery preserves a separate backup and does not submit guest scores',async t=>{
  const calls=[];
  const profile={id:'other',displayName:'SKY',discriminator:'1000',revision:4,save:{meta:{credits:30},settings:{}}};
  const p=await open(t,{storage:{chronoMeta:'{"credits":2000,"unlocked":3}'},api:url=>{
    calls.push(url);return {profile,sessionToken:'recovered',recoveryCode:'replacement'};
  }});
  await p.evaluate(()=>{gameTest.run();gameTest.finish(250)});
  await click(p,'gearBtn');p.on('dialog',d=>d.accept('sample-code'));
  await click(p,'cloudRecover');await synced(p);
  const saved=await p.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('chronoPilotBackup:'));
    const backup=JSON.parse(localStorage[key]);
    return [gameTest.meta.credits,gameTest.meta.unlocked,backup.save.meta.credits,backup.outbox[0].run.score,
      backup.board[0].s,JSON.parse(localStorage.chronoCloudOutboxV2)];
  });
  assert.deepEqual(saved,[30,0,2000,250,250,[]]);
  assert.deepEqual(calls,['/api/v1/pilots/recover']);
});
