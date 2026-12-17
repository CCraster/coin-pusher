import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CONFIG,initPhysics,spinPosition} from '../src/game.js';
await initPhysics();

test('作弊加币、免费投币和重新开局分别记账',()=>{
  const g=new Game({seed:0,layoutSeed:42});
  try{
    g.addCheatCoins();assert.equal(g.balance,150);assert.equal(g.won,0);assert.equal(g.cheatAdded,100);
    g.balance=0;g.infiniteCoins=true;assert.equal(g.drop(),true);assert.equal(g.balance,0);assert.equal(g.spent,1);assert.equal(g.cheatFreeDrops,1);assert.equal(g.snapshot().canRestart,false);
    g.infiniteCoins=false;g.time+=CONFIG.cooldown;assert.equal(g.drop(),false);
    g.queueCheatReward('spin');g.reset();assert.equal(g.balance,50);assert.equal(g.infiniteCoins,false);assert.equal(g.cheatAdded,0);assert.equal(g.cheatFreeDrops,0);assert.equal(g.cheatQueue.length,0);
  }finally{g.world.free();}
});

test('真实命中先兑现，作弊百币与火车大奖依次排队并正常释放',()=>{
  const events=[],g=new Game({seed:0,layoutSeed:42,onEvent:e=>events.push(e)});
  try{
    g.random=()=>0;g.station=2;
    const coin=g.addCoin(spinPosition(g.time,g.gatePhase),CONFIG.gateY-.01,CONFIG.boardZ,{vertical:true});g.crossSpin(coin);
    g.queueCheatReward('wheelJackpot');g.queueCheatReward('train');g.paused=true;
    for(let i=0;i<60;i++)g.step();assert.equal(g.cheatQueue.length,2);assert.equal(g.stats.spinsDrawn,0);g.paused=false;
    const late=g.addCoin(spinPosition(g.time,g.gatePhase),CONFIG.gateY-.01,CONFIG.boardZ,{vertical:true});g.crossSpin(late);g.rewards=false;
    for(let i=0;i<160/CONFIG.step&&events.filter(e=>e.type==='released').length<4;i++)g.step();
    assert.deepEqual(events.filter(e=>e.type==='prize').map(e=>e.prize),[2,'jackpot',2]);
    assert.deepEqual(events.filter(e=>e.type==='released').map(e=>e.amount),[2,100,60,2]);
    assert.equal(g.station,2);assert.equal(g.cheatQueue.length,0);assert.equal(g.snapshot().spinOutstanding,0);
    assert.equal(g.stats.spinsAccepted,3);assert.equal(g.stats.spinsDrawn,3);
  }finally{g.world.free();}
});

test('随机作弊 SPIN 沿用随机奖表并保留正常计数',()=>{
  const events=[],g=new Game({seed:0,layoutSeed:42,onEvent:e=>events.push(e)});
  try{
    g.random=()=>0;g.queueCheatReward('spin');g.rewards=false;
    for(let i=0;i<15/CONFIG.step&&!events.some(e=>e.type==='released');i++)g.step();
    assert.equal(events.find(e=>e.type==='prize').prize,2);assert.equal(events.find(e=>e.type==='released').amount,2);
    assert.equal(g.stats.spinsAccepted,1);assert.equal(g.stats.spinsDrawn,1);
  }finally{g.world.free();}
});
