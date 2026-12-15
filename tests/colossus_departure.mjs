import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../',import.meta.url);
const read=p=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
const rp='packs/resource_packs/WARLAND_UmbralLoading_RP/';
const clip=read(rp+'animations/pasado_coloso.animation.json').animations['animation.warland.pasado.performance_v2'];
const policy=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(new URL('packs/behavior_packs/WARLAND_BP/scripts/past-policy.js',root),'utf8')).toString('base64'));
const effect=read(rp+'particles/past_departure_piece.json').particle_effect;
const c=effect.components;
const event=Object.entries(clip.particle_effects).find(([,v])=>Array.isArray(v)&&v.some(e=>e.effect==='departure'));
assert(event&&event[1].length===10);
const burstAt=Number(event[0]);
assert(Math.abs(burstAt-(policy.ACTOR_VANISH-policy.ACTOR_START))<1e-6,'burst must remain on the hand closure frame');
assert(event[1].every(e=>e.bind_to_actor===false),'the cloud must survive removal of the hidden actor');
assert(!c['minecraft:emitter_local_space']?.position,'the residue must remain at the departure location');
assert(!c['minecraft:particle_lifetime_expression'].expiration_expression,'actor deletion must not expire the residue');
const count=event[1].length*c['minecraft:emitter_rate_instant'].num_particles;
assert(count>=1000&&count<=1500);
assert(!c['minecraft:emitter_rate_steady'],'one bounded burst, no continuous emitter');
const math={min:Math.min,max:Math.max,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))};
const expr=e=>typeof e==='number'?()=>e:new Function('variable','math','return '+e+';');
const lifetime=expr(c['minecraft:particle_lifetime_expression'].max_lifetime);
const alpha=expr(c['minecraft:particle_appearance_tinting'].color[3]);
const size=c['minecraft:particle_appearance_billboard'].size.map(expr);
const handoff=policy.PAST.duration-policy.ACTOR_VANISH;
assert(Math.abs(handoff-4.4)<1e-6);
for(const r of [0,.25,.5,.75,1]){
 const v={particle_age:0,particle_random_1:r,particle_random_2:r,particle_random_3:r};
 v.particle_lifetime=lifetime(v,math);
 assert(v.particle_lifetime-handoff>=4.5,'residue must last at least 4.5 seconds after returning controls');
 assert(v.particle_lifetime<=11,'finite shared particle budget');
 for(const fps of [20,30,60,120])for(let frame=0;frame<=Math.ceil(v.particle_lifetime*fps);frame++){
  v.particle_age=frame/fps;const a=alpha(v,math);
  assert(Number.isFinite(a)&&a>=0&&a<=1);
  for(const f of size){const s=f(v,math);assert(s>0&&s<=.4,'long life must not inflate translucent quads across the screen');}
 }
 for(const t of [handoff,handoff+.7,handoff+3]){
  v.particle_age=t;assert(alpha(v,math)>.25,'cloud must still read after the camera fade and during exploration');
 }
 v.particle_age=v.particle_lifetime;assert.equal(alpha(v,math),0,'clean ending without hard pop');
 // Maximum outward drift under drag, plus slow upward acceleration. No camera
 // following, expanding sphere or high-speed tail that vacates the body site.
 const drag=c['minecraft:particle_motion_dynamic'].linear_drag_coefficient;
 const speed=expr(c['minecraft:particle_initial_speed'])(v,math);
 const a=c['minecraft:particle_motion_dynamic'].linear_acceleration;
 assert(drag>0&&a[0]===0&&a[2]===0);
 const horizontal=speed/drag*(1-Math.exp(-drag*v.particle_lifetime));
 const vertical=horizontal+a[1]/drag*v.particle_lifetime;
 assert(horizontal<=1&&vertical<1.6,'residue must stay close to the original body');
}
console.log(`PASS: ${count} detached particles; burst frame preserved; 9-11 s life and 4.6-6.6 s after handoff; bounded size, drift and fade at 20/30/60/120 fps.`);
