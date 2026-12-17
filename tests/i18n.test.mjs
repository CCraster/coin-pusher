import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {t,setLanguage,getLanguage,normalizeLanguage} from '../src/i18n.js';
import {loadSettings,saveSettings} from '../src/settings.js';
import {RewardNotice} from '../src/feedback.js';
import {drawWheelFace,wheelPrizeLabel} from '../src/wheel-art.js';

test('默认中文，语言可持久化，声音和画面设置保留选择',()=>{
  let saved;const storage={getItem:()=>saved,setItem:(_,value)=>saved=value};
  assert.equal(loadSettings(storage).language,'zh');
  saveSettings({musicEnabled:false,soundEnabled:true,qualityMode:'smooth',language:'en'},storage);
  const settings=loadSettings(storage);assert.equal(settings.language,'en');assert.equal(settings.qualityMode,'smooth');
  saveSettings({...settings,soundEnabled:false},storage);assert.equal(loadSettings(storage).language,'en');
  for(const value of[undefined,null,'fr','en-US',{},true])assert.equal(normalizeLanguage(value),'zh');
});

test('切换语言即时更新在途奖励提示，保持开奖事件、优先级和剩余时间',()=>{
  const notice=new RewardNotice();notice.push({type:'prize',prize:8},10);
  try{
    assert.equal(getLanguage(),'zh');assert.equal(notice.message,'奖励投放 8 枚');
    setLanguage('en');assert.equal(notice.message,'Reward: 8 coins');assert.equal(notice.until,11.6);assert.equal(notice.priority,2);
    assert.equal(t('已开奖 {drawn}/{accepted} · 待开 {pending} 次',{drawn:1,accepted:4,pending:3}),'Drawn 1/4 · Pending 3');
    notice.push({type:'jackpot'},12);assert.equal(notice.message,'Jackpot station · Train unloading soon');
    setLanguage('zh');assert.equal(notice.message,'到达大奖站 · 专列即将卸货');
  }finally{setLanguage('zh');}
});

test('转盘数字和单位共用游戏内币面与路线徽章，奖额语义保持',()=>{
  assert.deepEqual(wheelPrizeLabel(3),{text:'3',icon:'coin'});
  assert.deepEqual(wheelPrizeLabel('station1'),{text:'+1',icon:'train'});
  assert.deepEqual(wheelPrizeLabel('jackpot'),{text:'',icon:'jackpot'});
  const calls=[],text=[],coin={width:512,height:512},train={width:512,height:512};
  const ctx={setTransform(){},clearRect(){},translate(){},save(){},restore(){},beginPath(){},arc(){},clip(){},
    fillRect(){},createLinearGradient:()=>({addColorStop(){}}),
    measureText:value=>({width:value.length*40,actualBoundingBoxAscent:54,actualBoundingBoxDescent:0}),fillText:value=>text.push(value),drawImage:image=>calls.push(image)};
  drawWheelFace({width:1024,height:1024,getContext:()=>ctx},[3,'station1',5,'jackpot',3,'station1',8,'station1'],coin,train);
  assert.deepEqual(text,['3','+1','5','3','+1','8','+1']);
  assert.equal(calls.filter(image=>image===coin).length,4);assert.equal(calls.filter(image=>image===train).length,3);
});

test('全部版本包含双语说明和更新时间，新增版本必须精确到时间',async()=>{
  const releases=JSON.parse(await readFile(new URL('../src/release-notes.json',import.meta.url),'utf8'));
  const dateOnlyHistory=new Set(['0.5.9','0.5.10','0.5.11','0.5.12']);
  for(const release of releases){
    assert.ok(release.titleEn);assert.equal(release.changesEn.length,release.changes.length);
    assert.ok(!/\p{Script=Han}/u.test(release.titleEn+' '+release.changesEn.join(' ')));
    assert.match(release.updatedAt,dateOnlyHistory.has(release.version)?/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+08:00)?$/:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/,release.version);
    assert.ok(Number.isFinite(Date.parse(release.updatedAt)),release.version);
    const date=release.updatedAt.slice(0,10);
    assert.equal(new Date(date+'T00:00:00Z').toISOString().slice(0,10),date,release.version);
  }
});

test('启动前 HTML 文案与游戏内字典保持一致',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  try{
    setLanguage('en');
    for(const match of html.matchAll(/<[^>]*\bdata-i18n="([^"]+)"[^>]*\bdata-en="([^"]*)"[^>]*>/g))assert.equal(t(match[1]),match[2]);
    for(const match of html.matchAll(/<[^>]*\bdata-i18n-aria="([^"]+)"[^>]*\bdata-en-aria="([^"]*)"[^>]*>/g))assert.equal(t(match[1]),match[2]);
  }finally{setLanguage('zh');}
});
