import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {duelProperty,DuelPhase,roarTicks} from '../src/core/DuelPhase.js';
import {scoreSpecies} from '../src/core/ColossusScore.js';
test('Transición única, espera al ataque y no reproduce el rugido tras recarga',()=>{
 const p=new DuelPhase();
 p.step(4,0,false,false);p.step(5,2,true,false);
 assert.equal(p.visual(false),0);
 p.step(6,12,false,false);assert.ok(p.beginning);
 p.step(6,42,false,false);assert.equal(p.visual(true),1);assert.ok(!p.beginning);
 p.step(6,44,false,false);assert.equal(p.visual(true),3);assert.equal(p.visual(false),2);
 p.step(7,46,false,true);assert.equal(p.visual(true),0);
 const reload=new DuelPhase();reload.step(6,1,false,false);assert.equal(reload.visual(false),2);
});
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'));
for(const kind of Object.keys(scoreSpecies))test(kind+' conserva sus estados base y enlaza diez clips entre las cinco especies',()=>{
 const props=read('behavior_packs/entities/'+kind+'.json')['minecraft:entity'].description.properties;
 assert.ok(Object.keys(props).length<=32);
 assert.equal(props[duelProperty].default,0);
 const d=read('resource_packs/entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
 const clips=read('resource_packs/animations/'+kind+'.animation.json').animations;
 const bones=read('resource_packs/models/entity/'+kind+'.geo.json')['minecraft:geometry'][0].bones.map(b=>b.name);
 const states=read('resource_packs/animation_controllers/'+kind+'.json').animation_controllers[d.animations.motion??d.animations.movement].states;
 for(const key of ['duel_special','duel_rage']){
   const clip=clips[d.animations[key]];
   if(key==='duel_rage')assert.equal(clip.animation_length*20,roarTicks);
   for(const bone of Object.keys(clip.bones))assert.ok(bones.includes(bone),bone);
   for(const [other,state] of Object.entries(states))if(key!==other){
     assert.ok(state.transitions.some(t=>t[key]?.includes('v.wl_act')));
     assert.ok(states[key].transitions.some(t=>t[other]?.includes('v.wl_act')));
   }
 }
});
