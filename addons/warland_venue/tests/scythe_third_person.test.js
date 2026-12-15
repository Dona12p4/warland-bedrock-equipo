import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const root=path.resolve(import.meta.dirname,'../../');
const source=path.resolve(root,'../models_src/items/weapons');
const {EQUIPMENT_RESOURCES}=await import(pathToFileURL(path.join(root,'tools/equipment_assets.mjs')));
const scripts=EQUIPMENT_RESOURCES['resource_packs/attachables/void_scythe.json']['minecraft:attachable'].description.scripts;
const D=Math.PI/180;
const math={sin:x=>Math.sin(x*D),cos:x=>Math.cos(x*D),atan2:(y,x)=>Math.atan2(y,x)/D,asin:x=>Math.asin(x)/D,pow:Math.pow,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))};
const run=new Function('v','t','math','raw','fp',scripts.pre_animation[1].replaceAll('context.is_first_person','fp').replaceAll('c.owning_entity->v.attack_time','raw'));
const mul=(a,b)=>a.map((r,i)=>b[0].map((_,j)=>r.reduce((s,x,k)=>s+x*b[k][j],0)));
const rx=d=>{let c=math.cos(d),s=math.sin(d);return [[1,0,0],[0,c,-s],[0,s,c]];};
const ry=d=>{let c=math.cos(d),s=math.sin(d);return [[c,0,s],[0,1,0],[-s,0,c]];};
const rz=d=>{let c=math.cos(d),s=math.sin(d);return [[c,-s,0],[s,c,0],[0,0,1]];};
const mat=v=>mul(rz(v[2]),mul(ry(v[1]),rx(v[0])));
const vec=(m,v)=>m.map(r=>r.reduce((s,n,i)=>s+n*v[i],0));
const near=(a,b)=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-9,`${v} != ${b[i]}`));
const values=(p,fp=false)=>{let v={};run(v,{},math,p,fp);return v;};

test('TP: compensa el giro vanilla del brazo por matrices, manteniendo el agarre en 999 fases',()=>{
 const grip0=rx(-125),parent0=rx(18),target=mul(parent0,grip0),h=[0,2.46,-1.33];
 for(let i=1;i<1000;i++){
  const p=i/1000,v=values(p),s=math.sin((1-(1-p)**4)*180);
  // Conversión independiente de los canales JSON del brazo nativo a Blockbench.
  const armX=-(s*1.2+math.sin(p*180))*30,armY=90*s-30;
  const parent=mul(ry(-armY),rx(18-armX));
  const grip=mat([-125+v.venue_tp_rx,v.venue_tp_ry,v.venue_tp_rz]);
  const actual=mul(parent,grip);actual.forEach((row,j)=>near(row,target[j]));
  const position=[v.venue_tp_px,v.venue_tp_py,v.venue_tp_pz];
  near(vec(grip,h).map((n,j)=>n+position[j]),vec(grip0,h));
 }
});

test('TP: compensación exactamente nula fuera del ataque y siempre nula en FP',()=>{
 for(const phase of [0,1,-1,2])assert.ok(Object.values(values(phase)).every(v=>v===0));
 for(let i=0;i<=100;i++)assert.ok(Object.values(values(i/100,true)).every(v=>v===0));
});

test('FP aceptada: clip, reposos, reloj y geometría intactos; BP conserva los ajustes de interfaz y balance',()=>{
 const release=path.resolve(root,'../integracion_servidor/releases/0.1.44_70921b25c1e7f2cf');
 const read=f=>JSON.parse(fs.readFileSync(path.join(release,f),'utf8'));
 const old=read('resource_packs/animations/void_scythe.animation.json').animations;
 const current=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 for(const key of Object.keys(old).filter(k=>!k.endsWith('attack_third_person')))assert.deepEqual(current[key],old[key],key);
 const previousScripts=read('resource_packs/attachables/void_scythe.json')['minecraft:attachable'].description.scripts;
 assert.deepEqual(scripts.initialize,previousScripts.initialize);
 assert.deepEqual(scripts.animate,previousScripts.animate);
 assert.deepEqual(scripts.pre_animation.slice(0,1),previousScripts.pre_animation);
 assert.equal(fs.readFileSync(path.join(source,'revision_20/reloj.mjs'),'utf8'),fs.readFileSync(path.join(source,'revision_19/reloj.mjs'),'utf8'));
 assert.deepEqual(EQUIPMENT_RESOURCES['resource_packs/models/entity/void_scythe.geo.json'],read('resource_packs/models/entity/void_scythe.geo.json'));
 const expectedItem=read('behavior_packs/items/void_scythe.json');
 expectedItem['minecraft:item'].components['minecraft:interact_button']=false;
 expectedItem['minecraft:item'].components['minecraft:damage']={value:10};
 expectedItem['minecraft:item'].description.menu_category={category:'equipment',group:'minecraft:itemGroup.name.axe'};
 expectedItem['minecraft:item'].components['minecraft:repairable'].repair_items.push({items:['warland_meteor:astral_repair_core'],repair_amount:'query.max_durability'});
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'behavior_packs/items/void_scythe.json'),'utf8')),expectedItem);
});

test('TP: solo el clip TP aplica compensación sobre el hueso de agarre',()=>{
 const a=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 assert.equal(a['animation.warland_venue.scythe.attack_first_person'].bones.scythe_grip,undefined);
 const b=a['animation.warland_venue.scythe.attack_third_person'].bones.scythe_grip;
 assert.deepEqual(b.rotation['0.0'],['-v.venue_tp_rx','-v.venue_tp_ry','v.venue_tp_rz']);
 assert.deepEqual(b.position['0.0'],['-v.venue_tp_px','v.venue_tp_py','v.venue_tp_pz']);
});
