import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,CONFIG,PRIZES,PRIZE_WEIGHTS,drawPrize,initPhysics,spinPosition} from '../src/game.js';
import {lowerWidthAt} from '../src/deck.js';
await initPhysics();
const step=(g,seconds)=>{for(let i=0;i<Math.round(seconds/CONFIG.step);i++)g.step();};
test('A 奖表保留八格交错，同奖格等权，覆盖概率、抽样边界与长期奖励期望',()=>{
 const total=PRIZE_WEIGHTS.reduce((s,n)=>s+n,0);
 assert.equal(PRIZES.length,8);assert.equal(total,3000);
 assert.deepEqual(PRIZES.map(p=>typeof p==='string'),[false,true,false,true,false,true,false,true]);
 assert.equal(PRIZES.filter(p=>p==='jackpot').length,1);
 assert.equal(PRIZES.filter(p=>p==='station1').length,3);
 const samples=30000,counts=Array(8).fill(0);for(let i=0;i<samples;i++)counts[drawPrize(()=>(i+.5)/samples)]++;
 assert.deepEqual(counts,[11220,1000,3600,60,11220,1000,900,1000]);
 const byPrize=Object.create(null);for(let i=0;i<PRIZES.length;i++)byPrize[PRIZES[i]]=(byPrize[PRIZES[i]]??0)+counts[i];
 assert.deepEqual({...byPrize},{2:22440,4:3600,6:900,station1:3000,jackpot:60});
 let boundary=0;
 for(let i=0;i<8;i++){
  assert.equal(drawPrize(()=>boundary/total),i);
  boundary+=PRIZE_WEIGHTS[i];assert.equal(drawPrize(()=>(boundary-1e-7)/total),i);
 }
 const expected=PRIZES.reduce((sum,p,i)=>sum+(typeof p==='number'?p:p==='jackpot'?100:60/6)*counts[i]/samples,0);
 const stationProbability=PRIZES.reduce((sum,p,i)=>sum+(p==='station1'?counts[i]:0),0)/samples;
 const directProbability=counts[PRIZES.indexOf('jackpot')]/samples;
 assert.ok(Math.abs(expected-3.356)<1e-8);assert.equal(stationProbability,.1);assert.equal(directProbability,.002);
 assert.equal(6/stationProbability,60);assert.equal(1/directProbability,500);
 assert.deepEqual(PRIZES.filter(p=>typeof p==='number'),[2,4,2,6]);
});
test('左右侧槽有真实开口且只流失，正面落槽正常入袋，逐币总数与余额守恒',()=>{
 const events=[],g=new Game({seed:0,rewards:false,onEvent:e=>events.push(e)});
 for(const side of[-1,1]){
  const c=g.addCoin(side*(lowerWidthAt(CONFIG,2)+.16),CONFIG.radius+.02,2,{seed:true});
  c.body.quaternion.setFromEuler(0,0,Math.PI/2);
 }
 g.addCoin(0,.25,CONFIG.front+.4,{seed:true});step(g,2);
 assert.equal(g.lost,2);assert.equal(g.stats.sideLost,2);assert.equal(g.won,1);assert.equal(g.balance,51);assert.equal(g.coins.length,0);
 assert.equal(events.filter(e=>e.type==='collect').length,1);assert.equal(events.filter(e=>e.type==='loss').length,2);g.world.free();
});
test('已穿入侧槽的币即使移入正面收集槽也保持流失身份',()=>{
 const g=new Game({seed:0,rewards:false});const c=g.addCoin(lowerWidthAt(CONFIG,2)+.12,-.2,2,{seed:true});g.step();assert.equal(c.sideDrain,true);
 c.body.position.set(0,-1.215,CONFIG.front+.4);g.step();step(g,1);assert.equal(g.won,0);assert.equal(g.lost,1);assert.equal(g.stats.sideLost,1);g.world.free();
});
test('普通币和奖励币共享开口规则，门外经过保持无奖',()=>{
 const g=new Game({seed:0,layoutSeed:42}),x=spinPosition(g.time,g.gatePhase),clearance=CONFIG.gateHalfWidth;
 for(const source of['normal','bonus','train']){
  const c=g.addCoin(x,CONFIG.gateY-.01,CONFIG.boardZ,{source});g.crossSpin(c);g.crossSpin(c);
 }
 for(const side of[-1,1]){const c=g.addCoin(x+side*(clearance+.01),CONFIG.gateY-.01,CONFIG.boardZ);g.crossSpin(c);}
 assert.equal(g.stats.spinsAccepted,3);assert.equal(g.stats.normalHits,1);assert.equal(g.stats.rewardHits,2);assert.equal(g.spinQueue.length,3);g.world.free();
});
test('两侧漏斗真实向外下倾，硬币接触后向机壳侧面滑落并只计流失',()=>{
 for(const side of[-1,1]){
  const g=new Game({seed:0,rewards:false}),start=lowerWidthAt(CONFIG,2.1)+.10;
  const c=g.addCoin(side*start,-.35,2.1,{seed:true});let outward=0,contacted=false;
  // 此项单测位于完整穿口后的深槽，先观察原生碰撞，随后交给Game核对同一枚币的账本。
  // 游戏会在完整穿口时立即移除金币，因此入口/计分用例与深槽接触分别验证。
  for(let i=0;i<120&&c.body.position.y>-.85;i++){
   g.world.step(CONFIG.step);outward=Math.max(outward,side*c.body.position.x-start);
   contacted ||=g.world.contacts.some(({a,b})=>a.coin===c&&b.kind==='drain'||b.coin===c&&a.kind==='drain');
  }
  assert.ok(contacted,'实际原生接触钢质回收坡');g.step();
  assert.ok(outward>.01,`应沿斜板外滑，实际位移 ${outward}`);
  assert.equal(g.stats.sideLost,1);assert.equal(g.won,0);assert.equal(g.balance,50);g.world.free();
 }
});
