import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../../packs/resource_packs/WARLAND_Dark_RP/'+f+'.json',import.meta.url),'utf8'));
const controllers=read('animation_controllers/warland_claude_umbral.animation_controllers').animation_controllers;
export function motionMap(id){
 const {animations,scripts}=read('entity/'+id+'.entity')['minecraft:client_entity'].description;
 const aliases=Object.keys(animations).filter(name=>!animations[name].startsWith('controller.'));
 const clips=aliases.map(a=>animations[a]),conditions={};
 if(animations.gestos){
  assert.deepEqual(scripts.animate,['gestos']);
  const ctl=controllers[animations.gestos];assert.ok(ctl.states[ctl.initial_state],id);
  assert.deepEqual(Object.keys(ctl.states).sort(),[...aliases].sort());
  for(const [from,state] of Object.entries(ctl.states)){
   assert.deepEqual(state.animations,[from]);assert.ok(state.blend_transition>=0);
   const links=Object.assign({},...state.transitions);
   assert.deepEqual(Object.keys(links).sort(),aliases.filter(a=>a!==from).sort());
   for(const [to,expr] of Object.entries(links)){
    if(conditions[to])assert.equal(conditions[to],expr);
    conditions[to]=expr;
   }
  }
 }else assert.deepEqual(scripts.animate.map(x=>Object.keys(x)[0]).sort(),[...aliases].sort());
 return {aliases,clips,conditions,animations};
}
const sorted=q=>Object.keys(q).sort((a,b)=>+a- +b);
export function stalkTest(){
 const {aliases,animations,conditions}=motionMap('astado');
 const clips=read('animations/astado.animation').animations;
 assert.equal(aliases.length,13);assert.equal(new Set(Object.values(conditions)).size,13);
 const loops=['sueno','alerta','marcha','acecho'];
 for(const name of aliases){
  const clip=clips[animations[name]];assert.ok(clip.animation_length>0);
  assert.equal(clip.loop,loops.includes(name)?true:'hold_on_last_frame');
  assert.match(conditions[name],/warland:gesto.*== \d+$/);
  if(['sueno','alerta','acecho'].includes(name)){
   const curves=Object.values(clip.bones).flatMap(b=>Object.values(b)).filter(t=>!Array.isArray(t));
   assert.ok(curves.length>=(name==='sueno'?3:5));
   for(const q of curves){
    const times=sorted(q);
    assert.deepEqual(q[times.at(-1)],q[times[0]]);
    assert.ok(new Set(Object.values(q).map(x=>JSON.stringify(x))).size>1);
   }
  }
 }
 const gait=clips[animations.acecho].bones;
 for(const s of ['FI','FD','PI','PD'])assert.ok(sorted(gait['muslo'+s].rotation).length>10);
 assert.match(conditions.acecho,/== 8$/);
}
export function spiderTest(){
 const {animations,conditions}=motionMap('pescador');
 assert.match(conditions.correr,/== 10$/);assert.match(conditions.agarre,/== 8$/);
 const clips=read('animations/pescador.animation').animations;
 const run=clips[animations.correr],bones=run.bones;
 assert.ok(run.loop===true&&run.anim_time_update.includes('q.delta_time'));
 assert.equal(Object.keys(bones).filter(n=>/^tarso[ID][0-3]$/.test(n)).length,8);
 for(const side of ['I','D'])for(let j=0;j<4;j++){
  const seg=side+j,q=bones['muslo'+seg].rotation,times=sorted(q);
  assert.deepEqual(q[times[0]],q[times.at(-1)]);assert.ok(times.length>=12);
  for(let i=1;i<times.length;i++)assert.ok(Math.abs(q[times[i]][2]-q[times[i-1]][2])<15);
  assert.ok(bones['rodilla'+seg]&&bones['tarso'+seg]);
 }
 const legs=read('animations/sierpe.animation').animations['animation.warland.sierpe.reptar'].bones;
 for(let j=0;j<2;j++)for(const [t,[x,y,z]] of Object.entries(legs['pataI'+j].rotation)){
  const [a,b,c]=legs['pataD'+(1-j)].rotation[t];
  assert.ok(Math.abs(x-a)+Math.abs(y+b)+Math.abs(z+c)<.005);
 }
 assert.ok(legs.pataI0.rotation['0.1'][0]*legs.pataI1.rotation['0.1'][0]<0);
}
