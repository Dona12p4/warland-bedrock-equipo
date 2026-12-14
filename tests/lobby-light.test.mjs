import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {stageLight,lightTints,dimmingLevel,lightVariant} from '../packs/behavior_packs/WARLAND_Lobby_BP/scripts/lobby-timeline-policy.js';
const lobby='packs/behavior_packs/WARLAND_Lobby_BP/scripts/';
const particle=id=>JSON.parse(fs.readFileSync('packs/resource_packs/WARLAND_Lobby_RP/particles/lobby_'+id+'.json','utf8')).particle_effect.components;
const tint=id=>particle(id)['minecraft:particle_appearance_tinting'].color;
const luminance=([r,g,b])=>.2126*r+.7152*g+.0722*b;
test('Seven distinct light levels and tints inside and outside, day seven still visible',()=>{
 assert.deepEqual(lightTints[0],[1,1,1]);
 for(let d=1;d<=7;d++){
  for(const id of ['light','light_inner','birth']){
   const c=tint(id+'_d'+d);assert.deepEqual(c.slice(0,3),lightTints[d-1]);
   assert(+c[3].split('*').at(-1)>0);
  }
  if(d>1){assert(stageLight(d)<stageLight(d-1));assert(luminance(lightTints[d-1])<luminance(lightTints[d-2]));}
 }
 assert.equal(stageLight(7),2);assert(luminance(lightTints[6])<.1);
 assert.deepEqual([8,15,22,29].map(stageLight),[12,8,13,15]);
});
test('Every lobby beam from day 8 to 30 has an inside and outside weekly tint',()=>{
 assert.deepEqual([8,15,22,29,30].map(lightVariant),[8,9,10,11,11]);
 assert.equal(new Set(lightTints.map(rgb=>rgb.join(','))).size,11);
 for(let day=8;day<=30;day++)for(const prefix of ['light_d','light_inner_d']){
  const index=lightVariant(day);
  assert.deepEqual(tint(prefix+index).slice(0,3),lightTints[index-1]);
 }
});
const frame=tint('light_shift').map(expr=>new Function('variable','math','return '+expr));
const math={...Object.fromEntries(['min','max','abs'].map(k=>[k,Math[k]])),lerp:(a,b,x)=>a+(b-a)*x,clamp:(x,a,b)=>Math.min(Math.max(x,a),b)};
function pixel(from,to,seconds,age){
 const v={lobby_time:seconds,particle_age:age,particle_lifetime:1.45,lobby_alpha:.89};
 for(const [i,key] of ['r','g','b'].entries()){
  v['lobby_before_'+key]=lightTints[from-1][i];v['lobby_after_'+key]=lightTints[to-1][i];
 }
 return frame.map(f=>f(v,math));
}
test('Every forward jump: two dips in sync with the block, smooth monotone last 1.5s, emitter overlap',()=>{
 for(let from=1;from<7;from++)for(let to=from+1;to<=7;to++){
  const y=t=>luminance(pixel(from,to,Math.floor(t),t%1));
  for(const t of [.5,1]){
   assert(y(t)<y(t-.25)&&y(t)<y(t+.25));
   assert(dimmingLevel(from,to,t*20)<stageLight(from));
  }
  for(let i=1;i<=180;i++){
   const t=i/60;
   for(const value of pixel(from,to,Math.floor(t),t%1))assert(value>=0&&value<=1);
   if(t>=1.5)assert(y(t)<=y(t-1/60)+1e-8);
   if(t>=1&&t%1<=.44)assert(Math.abs(y(t)-luminance(pixel(from,to,Math.floor(t)-1,t%1+1)))<1e-7);
  }
  assert(Math.abs(y(3)-luminance(lightTints[to-1]))<1e-8);
  assert.equal(dimmingLevel(from,to,60),stageLight(to));
 }
});
test('No writes while steady, interruption by a rewind, reloading the day and protecting a builder block',()=>{
 let saved,loaded=true,reads=0,writes=0;
 const block={typeId:'minecraft:light_block_15',setType(id){writes++;this.typeId=id}};
 const dim={getBlock(){reads++;return loaded?block:undefined},runCommand(){}};
 const system={currentTick:0},world={afterEvents:new Proxy({},{get:()=>({subscribe(){}})}),getDynamicProperty:()=>saved,setDynamicProperty:(_,s)=>saved=s,getDimension:()=>dim,getAllPlayers:()=>[]};
 function init(){
  const ctx=vm.createContext({system,world,console:{warn(){}},timelineChunks:[]});
  for(const file of ['policy','runtime']){
   const src=fs.readFileSync(lobby+'lobby-timeline-'+file+'.js','utf8').split('system.beforeEvents.startup.subscribe')[0];
   vm.runInContext(src.replace(/^import .*;$/gm,'').replace(/export /g,''),ctx);
  }
  return ctx;
 }
 let c=init();
 const go=day=>vm.runInContext('readState().job={from:currentDay(),to:'+day+',actor:{}};complete()',c);
 c.ensureTimelineLight();go(7);
 assert.equal(c.lightFrame(false),undefined);
 assert.equal(c.lightFrame(true).seconds,0);
 system.currentTick+=10;c.lightFrame(false);assert.equal(block.typeId,'minecraft:light_block_9');
 go(1);assert.equal(block.typeId,'minecraft:light_block_15');assert.equal(c.lightFrame(true),undefined);
 go(7);c.lightFrame(true);c=init();loaded=false;c.ensureTimelineLight();loaded=true;c.ensureTimelineLight();
 assert.equal(block.typeId,'minecraft:light_block_2');
 const prior=[reads,writes];for(let i=0;i<200;i++){system.currentTick+=5;c.lightFrame(i%4===0);c.ensureTimelineLight()}
 assert.deepEqual([reads,writes],prior);
 block.typeId='minecraft:chest';go(1);go(7);
 for(let i=0;i<=60;i+=5){system.currentTick+=5;c.lightFrame(i%20===0);}
 assert.equal(block.typeId,'minecraft:chest');
 let queries=0;
 world.scoreboard={getObjective:()=>({getScore:()=>{queries++;return 15}})};
 system.currentTick++;
 for(let i=0;i<16;i++)assert.equal(c.beamDay(),15);
 assert.equal(queries,1);
 vm.runInContext('readState().manual=true',c);
 assert.equal(c.beamDay(),7);
 vm.runInContext('readState().manual=false',c);
 assert.equal(c.beamDay(),15);
});
