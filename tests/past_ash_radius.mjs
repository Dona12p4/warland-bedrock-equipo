import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../packs/resource_packs/WARLAND_UmbralLoading_RP/particles/',import.meta.url);
const read=name=>JSON.parse(fs.readFileSync(new URL(name+'.json',root),'utf8')).particle_effect;
const far=read('past_ash_far').components;
const math={sqrt:Math.sqrt,cos:d=>Math.cos(d*Math.PI/180),sin:d=>Math.sin(d*Math.PI/180)};
const position=far['minecraft:emitter_shape_custom'].offset.map(e=>new Function('variable','math','return '+e));
const quadrants=new Set();let maxRadius=0,minRadius=Infinity;
for(let angle=0;angle<360;angle+=3)for(let fraction=0;fraction<=100;fraction++){
 const variable={particle_random_1:angle/360,particle_random_2:fraction/100,particle_random_3:.5};
 const [x,y,z]=position.map(f=>f(variable,math)),radius=Math.hypot(x,z);
 assert(radius>=24-1e-8&&radius<=64+1e-8,'outer ash must span a 24-64 block ring');
 assert(Number.isFinite(y));maxRadius=Math.max(maxRadius,radius);minRadius=Math.min(minRadius,radius);
 quadrants.add((x>=0?'+':'-')+(z>=0?'+':'-'));
}
assert.equal(quadrants.size,4);assert(Math.abs(maxRadius-64)<1e-8);assert(Math.abs(minRadius-24)<1e-8);
let live=0;
for(const name of ['past_ash','past_ash_near','past_ash_far']){
 const c=read(name).components;
 assert(c['minecraft:particle_motion_collision'].expire_on_contact);
 assert(!c['minecraft:emitter_local_space'],'ash must occupy world space');
 assert.equal(c['minecraft:particle_appearance_billboard'].facing_camera_mode,'direction_y');
 live+=c['minecraft:emitter_rate_instant'].num_particles*Math.ceil(c['minecraft:particle_lifetime_expression'].max_lifetime*4);
}
assert.equal(live,3264,'per-client ceiling must remain independent of player count');
console.log('PASS: complete 24-64 block ring, all directions, finite world-space ash, 3264 particles/client ceiling.');
