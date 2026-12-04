import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ACTOR_START,ACTOR_VANISH,ACTOR_DESPAWN,cameraAt} from '../packs/behavior_packs/WARLAND_BP/scripts/past-policy.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const client=read('packs/resource_packs/WARLAND_UmbralLoading_RP/entity/pasado_coloso.entity.json')['minecraft:client_entity'].description;
const clip=read('packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json').animations['animation.warland.pasado.performance'];
// Exercise the expression consumed by the animation engine, with no external
// pre_animation evaluation and while a free camera leaves the actor offscreen.
assert.equal(client.scripts.should_update_bones_and_effects_offscreen,'1.0');
assert.equal(client.scripts.pre_animation,undefined);
const script=new vm.Script('(function(){'+clip.anim_time_update+'})()');
assert.equal(ACTOR_START,1337/30);assert(Math.abs(ACTOR_VANISH-59.1)<1e-8);assert.equal(ACTOR_DESPAWN,ACTOR_VANISH+1);
assert.deepEqual(cameraAt(ACTOR_START).position,[365.25,70.4,-766.6]);
const runs=[];
for(const fps of [24,30,60,120]){
 let serverTime=0,active=false;const variable={wl_colossus_time:0};
 const query={anim_time:0,delta_time:1/fps,property:name=>name==='warland:performance'?active:serverTime};
 const ctx=vm.createContext({variable,query,math:{min:Math.min,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}});
 const frame=()=>{query.anim_time=script.runInContext(ctx);assert.equal(query.anim_time,variable.wl_colossus_time);};
 for(let n=0;n<fps*5;n++)frame();
 assert.equal(variable.wl_colossus_time,0,'waiting pose must not consume animation');active=true;
 let last=0,maxLead=0,maxLag=0;const snapSamples=new Set();
 for(let n=0;n<fps*19;n++){
   const t=n/fps;serverTime=Math.min(568/30,Math.floor((t+1e-9)*20)/20);frame();
   const c=variable.wl_colossus_time;assert(c>=last-1e-9);assert(c<=serverTime+.0500001);last=c;
   maxLead=Math.max(maxLead,c-t);maxLag=Math.max(maxLag,t-c);
   if(c>=14.4&&c<14.533333333)snapSamples.add(Math.floor((c-14.4)*30+1e-7));
 }
 if(fps>=30)assert.equal(snapSamples.size,4,'all source snap poses can be rendered at '+fps+' FPS');
 assert(maxLead<=1/fps+1e-6);assert(maxLag<.1);
 active=false;frame();assert.equal(variable.wl_colossus_time,0);
 // Joining late resumes the current pose; a stalled server cannot run away.
 active=true;serverTime=8;frame();assert.equal(variable.wl_colossus_time,8);
 for(let n=0;n<fps*3;n++)frame();assert.equal(variable.wl_colossus_time,8.05);
 runs.push({fps,maxLead,maxLag,snapPoses:snapSamples.size});
}
console.log(JSON.stringify({passed:true,runs}));
