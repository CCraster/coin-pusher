import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CONFIG,PRIZES,PRIZE_WEIGHTS,initPhysics,spinPosition} from '../src/game.js';
import {routeState} from '../src/route-view.js';
import {RewardNotice} from '../src/feedback.js';
await initPhysics();

function hit(g){
 const coin=g.addCoin(spinPosition(g.time,g.gatePhase),CONFIG.gateY-.01,CONFIG.boardZ,{vertical:true});
 g.crossSpin(coin);return coin;
}
const stationIndex=PRIZES.indexOf('station1');
const stationDraw=(PRIZE_WEIGHTS.slice(0,stationIndex).reduce((s,n)=>s+n,0)+PRIZE_WEIGHTS[stationIndex]/2)/PRIZE_WEIGHTS.reduce((sum,n)=>sum+n,0);
const jackpotIndex=PRIZES.indexOf('jackpot');
const jackpotDraw=(PRIZE_WEIGHTS.slice(0,jackpotIndex).reduce((s,n)=>s+n,0)+PRIZE_WEIGHTS[jackpotIndex]/2)/PRIZE_WEIGHTS.reduce((sum,n)=>sum+n,0);

test('转盘连续两个百币大奖逐次从摆嘴兑现，保留火车载币、站点与队列身份',()=>{
 const events=[],g=new Game({seed:0,layoutSeed:42,onEvent:e=>events.push(e)});
 try{
  g.station=3;g.random=()=>jackpotDraw;
  const cargoIds=new Set(g.trainCargo.flat().map(c=>c.id)),ids=[hit(g).id,hit(g).id];
  // 停止后续物理连锁入队，只隔离检查这两个真实命中的奖励生命周期。
  g.rewards=false;
  for(let i=0;i<180&&g.stats.jackpots===0;i++)g.step();
  assert.equal(g.stats.jackpots,1);assert.equal(g.stats.spinsDrawn,1);
  assert.equal(g.rewardJob.direct,true);assert.equal(g.rewardJob.total,100);
  assert.deepEqual(routeState(g),{value:3,moving:false,jackpot:false});
  g.paused=true;const frozen=g.snapshot();for(let i=0;i<60;i++)g.step();assert.deepEqual(g.snapshot(),frozen);g.paused=false;
  for(let i=0;i<120/CONFIG.step&&events.filter(e=>e.type==='released').length<2;i++){
   g.step();
   assert.equal(g.station,3);
   assert.equal(routeState(g).value,3);
   assert.equal(g.trainUnloadCar,0);
  }
  const released=events.filter(e=>e.type==='released'),drops=events.filter(e=>e.type==='reward-drop'&&e.source==='bonus');
  assert.deepEqual(released.map(e=>[e.coinId,e.amount]),ids.map(id=>[id,100]));
  assert.deepEqual(events.filter(e=>e.type==='prize').map(e=>e.prize),['jackpot','jackpot']);
  assert.equal(g.stats.jackpots,2);assert.equal(g.rewardIssued,200);
  assert.equal(new Set(drops.map(e=>e.id)).size,200);
  assert.deepEqual(new Set(g.trainCargo.flat().map(c=>c.id)),cargoIds);
  assert.equal(events.filter(e=>e.type==='reward-drop'&&e.source==='train').length,0);
  assert.equal(g.coins.length+g.won+g.pendingWallet.length+g.lost,202);
  assert.equal(g.snapshot().spinOutstanding,0);
 }finally{g.world.free();}
});

test('百币大奖后集满六站，火车仍恰好卸出原载币 60 枚',()=>{
 const events=[],g=new Game({seed:0,layoutSeed:42,onEvent:e=>events.push(e)});
 try{
  g.station=5;g.random=()=>jackpotDraw;hit(g);g.rewards=false;
  for(let i=0;i<40/CONFIG.step&&!events.some(e=>e.type==='released');i++)g.step();
  assert.equal(g.rewardIssued,100);assert.equal(g.station,5);
  const cargoIds=new Set(g.trainCargo.flat().map(c=>c.id));
  g.rewards=true;g.random=()=>stationDraw;hit(g);g.rewards=false;
  for(let i=0;i<60/CONFIG.step&&events.filter(e=>e.type==='released').length<2;i++)g.step();
  assert.deepEqual(events.filter(e=>e.type==='released').map(e=>e.amount),[100,60]);
  assert.equal(g.rewardIssued,160);assert.equal(g.station,0);
  assert.deepEqual(new Set(events.filter(e=>e.type==='reward-drop'&&e.source==='train').map(e=>e.id)),cargoIds);
 }finally{g.world.free();}
});

test('直接大奖提示表达 100 枚金币，并保持高于普通开奖的优先级',()=>{
 const notice=new RewardNotice();
 notice.push({type:'prize',prize:'jackpot'},0);assert.equal(notice.message,'转盘大奖 · 100 枚金币');
 notice.push({type:'jackpot',direct:true},0);assert.equal(notice.message,'转盘大奖 · 投放 100 枚');
 assert.equal(notice.push({type:'prize',prize:3},.2),false);
});
