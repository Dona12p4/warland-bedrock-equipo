import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const source=fs.readFileSync(new URL('packs/behavior_packs/WARLAND_BP/scripts/past-guide-motion.js',root),'utf8');
class Vars{constructor(){this.values={}} setFloat(k,v){this.values[k.replace('variable.','')]=v}}
const ctx=vm.createContext({MolangVariableMap:Vars});
vm.runInContext(source.replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,''),ctx);
const {guideMotion,createGuidePulse}=vm.runInContext('({guideMotion,createGuidePulse})',ctx);
// Right-angle banks and stairs: no diagonal shortcut through the water/wall.
const route=[[0,63,0],[1,63,0],[2,63,0],[2,63,1],[2,63,2],[2,64,3],[3,64,3],[4,64,3],[4,64,4],[4,64,5],[5,64,5],[6,64,5],[7,64,5],[7,64,6],[7,64,7]];
const calls=[],p={id:'one',location:{x:.5,y:63,z:.5},spawnParticle:(...a)=>calls.push(a)};
const pulse=createGuidePulse();
assert(pulse.emit(p,route,100));assert.equal(calls.length,2);
assert(!pulse.emit(p,route,120));assert(!pulse.emit(p,route,139));assert(pulse.emit(p,route,140));
assert(pulse.emit({...p,id:'two'},route,141),'another player has their own cadence');
pulse.forget('one');assert(pulse.emit(p,route,141),'reconnect must not retain a stale timer');
assert.equal(guideMotion(route,{x:100,y:63,z:0}),null);
assert.equal(guideMotion(route,{x:NaN,y:63,z:0}),null);
assert.equal(guideMotion(route,{x:7.5,y:64,z:7.5}),null);
const retraced=[[0,63,0],[1,63,0],[2,63,0],[1,63,0],[1,63,1],[1,63,2]];
assert.equal(guideMotion(retraced,{x:1.5,y:63,z:.5}).origin.z,1.5,'return must advance toward exit, not replay bridge approach');

const path=guideMotion(route,p.location),vars=calls[0][2].values;
const parse=e=>new Function('variable','math',e);
const math={min:Math.min,max:Math.max,clamp:(v,a,b)=>Math.min(b,Math.max(a,v))};
function distanceToSegment(p,a,b){
 const delta=['x','y','z'].map(k=>b[k]-a[k]);
 const len=delta.reduce((s,v)=>s+v*v,0);
 const t=len?math.clamp(delta.reduce((s,v,i)=>s+v*(p[['x','y','z'][i]]-a[['x','y','z'][i]]),0)/len,0,1):0;
 return Math.hypot(...delta.map((v,i)=>p[['x','y','z'][i]]-a[['x','y','z'][i]]-t*v));
}
let count=0;
for(const name of ['past_path_light','past_path_trail']){
 const resource=JSON.parse(fs.readFileSync(new URL(`packs/resource_packs/WARLAND_UmbralLoading_RP/particles/${name}.json`,root),'utf8'));
 const c=resource.particle_effect.components,expr=c['minecraft:particle_motion_parametric'].relative_position.map(parse);
 count+=c['minecraft:emitter_rate_instant'].num_particles;
 assert(c['minecraft:particle_lifetime_expression'].max_lifetime<2,'no accumulating pulses');
 assert(!c['minecraft:particle_appearance_lighting'],'guide remains luminous in darkness');
 for(const fps of [20,30,60,120])for(let frame=0;frame<1.95*fps;frame++)for(const random of [0,.5,1]){
  const v={...vars,particle_age:frame/fps,particle_random_1:random};
  const point=Object.fromEntries(['x','y','z'].map((k,i)=>[k,path.origin[k]+expr[i](v,math)]));
  assert(Object.values(point).every(Number.isFinite));
  const distance=Math.min(...path.points.slice(1).map((b,i)=>distanceToSegment(point,path.points[i],b)));
  assert(distance<1e-8,`${name} cut a corner at ${fps} fps: ${distance}`);
 }
 if(name==='past_path_light'){
  const v={...vars,particle_age:1.85,particle_random_1:.5};
  ['x','y','z'].forEach((k,i)=>assert(Math.abs(path.origin[k]+expr[i](v,math)-path.points[12][k])<1e-8));
 }
}
assert.equal(count,15,'bounded client particles per pulse');
console.log('PASS: two-second private pulses; reconnect; route corners, stairs and motion at 20/30/60/120 fps; 15 live particles.');
