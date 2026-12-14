import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {ACTOR_START,ACTOR_VANISH,ACTOR_DESPAWN,cameraAt} from '../packs/behavior_packs/WARLAND_BP/scripts/past-policy.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const client=read('packs/resource_packs/WARLAND_UmbralLoading_RP/entity/pasado_coloso.entity.json')['minecraft:client_entity'].description;
const clip=read('packs/resource_packs/WARLAND_UmbralLoading_RP/animations/pasado_coloso.animation.json').animations[client.animations.performance];
// Only the approach uses client Molang clocks. The approved performance_v2
// now starts from playAnimation once, with Bedrock advancing it natively.
assert.equal(client.scripts.should_update_bones_and_effects_offscreen,'1.0');
assert.equal(clip.anim_time_update,undefined);
assert.equal(clip.animation_length,568/30);
const program=lines=>new vm.Script(lines.join('\n'));
const init=program(client.scripts.initialize),advance=program(client.scripts.pre_animation);
assert.equal(ACTOR_START,1337/30);assert(Math.abs(ACTOR_VANISH-59.1)<1e-8);assert.equal(ACTOR_DESPAWN,ACTOR_VANISH+1);
assert.deepEqual(cameraAt(ACTOR_START).position,[365.25,70.4,-766.6]);
const runs=[];
for(const fps of [20,24,30,60,120]){
 const props={'warland:rest_state':2,'warland:rest_time':0,'warland:handoff':0,'warland:performance':false};
 const variable={},query={delta_time:1/fps,property:k=>props[k]};
 const ctx=vm.createContext({variable,query,math:{min:Math.min,max:Math.max,mod:(a,b)=>a%b}});
 init.runInContext(ctx);
 for(let n=0;n<8*fps;n++){
  props['warland:rest_time']=Math.floor(n*4/fps)/4;
  advance.runInContext(ctx);
  assert.equal(variable.warland_mix,0);
 }
 assert(Math.abs(variable.warland_rise_time-8)<1e-7);
 props['warland:rest_time']=8;
 let last=0,worst=0;
 for(let n=0;n<2*fps;n++){
  props['warland:handoff']=(Math.floor(n*10/fps)*2+1)/40;
  advance.runInContext(ctx);
  const mix=variable.warland_mix;
  assert(mix>=last&&mix<=1);
  worst=Math.max(worst,mix-last);last=mix;
 }
 assert(Math.abs(last-1)<1e-8);
 assert(worst<1/fps);
 assert.equal(variable.warland_rise_time,9.2);
 // Without the marker the next entity cannot inherit the previous blend.
 props['warland:handoff']=0;props['warland:rest_state']=1;advance.runInContext(ctx);
 assert.equal(variable.warland_mix,0);assert.equal(variable.warland_rise_time,0);
 // Recreate the client mid-approach with a replicated late phase.
 init.runInContext(ctx);props['warland:rest_state']=3;props['warland:handoff']=.75;
 advance.runInContext(ctx);assert.equal(variable.warland_mix,.84375);
 for(let i=0;i<fps*3;i++)advance.runInContext(ctx);
 assert.equal(variable.warland_mix,1);
 const poses=new Set();
 for(let n=0;n<fps*clip.animation_length;n++){
  const c=n/fps;
  if(c>=14.4&&c<14.533333333)poses.add(Math.floor((c-14.4)*30+1e-7));
 }
 if(fps>=30)assert.equal(poses.size,4);
 runs.push({fps,worst,snapPoses:poses.size});
}
console.log(JSON.stringify({passed:true,runs}));
