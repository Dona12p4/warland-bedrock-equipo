import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bridgePath,HANDOFF_TICKS} from '../packs/behavior_packs/WARLAND_BP/scripts/past-bridge-path.js';
import {BRIDGE,bridgeFrame,bridgeVisible,createBridgeLook} from '../packs/behavior_packs/WARLAND_BP/scripts/past-encounter.js';

const first=bridgeFrame(0),sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a);
const unit=a=>a.map(v=>v/len(a));
const read=name=>JSON.parse(readFileSync('packs/resource_packs/WARLAND_UmbralLoading_RP/'+name,'utf8'));
const clips=Object.assign({},...['','_rise','_handoff'].map(t=>read('animations/pasado_coloso'+t+'.animation.json').animations));
const clip=k=>clips['animation.warland.pasado.'+k];
const incoming=clip('handoff'),original=clip('performance_v2');
assert.equal(HANDOFF_TICKS,40);
assert.equal(incoming.override_previous_animation,false);
assert.equal(incoming.blend_weight,'variable.warland_mix');
for(const key of ['rise','bridge_idle'])assert.equal(clip(key).blend_weight,'1.0 - variable.warland_mix');
assert.equal(incoming.bones.r4_orb,undefined);
const scripts=read('entity/pasado_coloso.entity.json')['minecraft:client_entity'].description.scripts;
assert.match(scripts.pre_animation.join(' '),/query.delta_time \* 0.5/);
assert.match(scripts.pre_animation.join(' '),/variable.warland_join \* variable.warland_join \* \(3.0 - 2.0 \* variable.warland_join\)/);
for(const [name,bone] of Object.entries(original.bones)){
 if(name==='r4_orb')continue;
 for(const [channel,track]of Object.entries(bone))assert.deepEqual(incoming.bones[name][channel],track['0.0'],name);
}
// Check every axis even for late starts halfway through a head turn.
const at=(tr,t,idx)=>{
 if(Array.isArray(tr))return tr;
 const keys=idx;let lo=0,hi=keys.length-1;
 while(lo+1<hi){const mid=(lo+hi)>>1;if(Number(keys[mid])<=t)lo=mid;else hi=mid;}
 const f=Math.min(1,Math.max(0,(t-keys[lo])/(keys[hi]-keys[lo])));
 return tr[keys[lo]].map((v,i)=>v+(tr[keys[hi]][i]-v)*f);
};
const stats=[];
for(const hz of [20,30,60,120]){
 let worst=0,final=0;
 for(const [key,from]of [['rise',8],['rise',8.25],...Array.from({length:24},(_,i)=>['bridge_idle',i])]){
  const source=clip(key),channels=[];
  for(const name of new Set([...Object.keys(source.bones),...Object.keys(incoming.bones)])){
   const tracks=source.bones[name]??{},to=incoming.bones[name]??{};
   for(const channel of new Set([...Object.keys(tracks),...Object.keys(to)])){
    const base=channel==='scale'?[1,1,1]:[0,0,0];
    const tr=tracks[channel]??base;
    const idx=Array.isArray(tr)?null:Object.keys(tr);
    channels.push({channel,tr,idx,target:to[channel]??base});
   }
  }
  for(let frame=0;frame<=2*hz;frame++){
   const t=frame/hz,x=t/2,w=x*x*(3-2*x);
   for(const ch of channels){
    const src=at(ch.tr,key==='rise'?Math.min(9.2,from+t):(from+t)%24,ch.idx);
    const pose=src.map((n,i)=>n+(ch.target[i]-n)*w);
    if(ch.last&&ch.channel==='rotation')worst=Math.max(worst,...sub(pose,ch.last).map(Math.abs));
    if(frame===2*hz)final=Math.max(final,...sub(pose,ch.target).map(Math.abs));
    ch.last=pose;
   }
  }
 }
 assert(worst<160/hz);assert(final<1e-10);
 stats.push({hz,worst,final});
}
let paths=0;
for(const radius of [3,6,17,26])for(let angle=-180;angle<180;angle+=5){
 const a=angle*Math.PI/180,eye={x:275+Math.cos(a)*radius,y:64.62,z:-782+Math.sin(a)*radius};
 const view={x:-Math.cos(a),y:.12,z:-Math.sin(a)},path=bridgePath(eye,view,BRIDGE.at,first);
 assert(len(sub(path(0).position,Object.values(eye)))<1e-9);
 assert(len(sub(unit(sub(path(0).target,path(0).position)),unit(Object.values(view))))<1e-9);
 assert.deepEqual(path(1),first);
 let prev=path(0);
 for(let i=1;i<=120;i++){
  const c=path(i/120);
  assert(Math.hypot(c.position[0]-275,c.position[2]+782)>=Math.min(radius,5)-1e-6);
  assert(len(sub(c.position,prev.position))<1);
  assert(len(sub(unit(sub(c.target,c.position)),unit(sub(prev.target,prev.position))))<.09);
  prev=c;
 }
 paths++;
}
console.log(JSON.stringify({paths,bones:Object.keys(incoming.bones).length,stats}));

// Real Bedrock reports a zero fractional offset on the positive face of a full cube.
const bridgeEye={x:287.553,y:67.25,z:-782};
function sightAt(wall,onlyHeight=0){
 const calls=[];
 const p={id:'eye',location:bridgeEye,getDynamicProperty:()=>false,getHeadLocation:()=>bridgeEye,getViewDirection:()=>({x:-1,y:0,z:0}),
  dimension:{id:'warland:el_pasado',getBlockFromRay(eye,dir,opts){
   calls.push(opts);
   if(!wall||onlyHeight&&Math.sign(dir.y)!==onlyHeight)return;
   const [x,offset]=wall;
   const d=(x+(offset||1)-eye.x)/dir.x;
   // Bedrock can miss an East entry within the final block of a short query.
   if(d+(offset?0:1)>Math.floor(opts.maxDistance))return;
   const y=eye.y+dir.y*d;
   return {block:{x,y:Math.floor(y),z:-782},face:'East',faceLocation:{x:offset,y:y-Math.floor(y),z:0}};
  }}};
 return {p,calls};
}
test('Bridge sight samples both heights up to the fractional limit',()=>{
 const {p,calls}=sightAt([276,.5625]);
 assert.equal(bridgeVisible(p),false);
 assert.equal(calls.length,2);
 assert.ok(calls.every(x=>x.maxDistance===14&&x.includeLiquidBlocks===false&&x.includePassableBlocks===false));
 for(const dy of [-1,1])assert.equal(bridgeVisible(sightAt([276,0],dy).p),true);
});
test('Bridge sight distinguishes the positive face from a bar in the 0.6 allowance',()=>{
 assert.equal(bridgeVisible(sightAt([275,0]).p),false);
 assert.equal(bridgeVisible(sightAt([275,.5625]).p),true);
 assert.equal(bridgeVisible(sightAt([274,0]).p),true);
});
test('Bridge sight starts the 30 ticks again after a blocked glance',()=>{
 const look=createBridgeLook(),{p}=sightAt();
 assert.equal(look.ready(p,0,true),false);
 assert.equal(look.ready(p,29,true),false);
 assert.equal(look.ready(sightAt([276,.5625]).p,30,true),false);
 assert.equal(look.ready(p,31,true),false);
 assert.equal(look.ready(p,60,true),false);
 assert.equal(look.ready(p,61,true),true);
 p.dimension.getBlockFromRay=()=>{throw Error('unloaded')};
 assert.equal(look.ready(p,62,true),false);
});

test('Bridge cannot start through an oblique wall near both sampled heights',()=>{
 const eye={x:290.29,y:67.25,z:-766.71};
 let clear=false;
 const p={id:'side',dimension:{id:'warland:el_pasado',getBlockFromRay:(v,dir,opts)=>{
  if(clear||opts.maxDistance<29)return;
  const t=(277-eye.x)/dir.x,y=eye.y+t*dir.y;
  return {face:'East',faceLocation:{x:0,y:y-Math.floor(y),z:0},block:{x:276,y:Math.floor(y),z:-780,isSolid:true}};
 }},location:eye,getHeadLocation:()=>eye,getDynamicProperty:()=>false,getViewDirection:()=>({x:-Math.SQRT1_2,y:0,z:-Math.SQRT1_2})};
 const f=createBridgeLook();
 assert.equal(bridgeVisible(p),false);
 assert.equal(f.ready(p,0,true),false);
 assert.equal(f.ready(p,30,true),false);
 clear=true;
 assert.equal(f.ready(p,31,true),false);
 assert.equal(f.ready(p,61,true),true);
});
