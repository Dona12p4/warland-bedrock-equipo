import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const parent=path.resolve(import.meta.dirname,'..');
const root=path.basename(parent)==='.test'?path.dirname(parent):parent;
const source=path.resolve(root,'../models_src/items/weapons');
const {EQUIPMENT_CATALOG,EQUIPMENT_ITEMS,EQUIPMENT_RESOURCES,EQUIPMENT_ATLAS_ENTRIES,EQUIPMENT_TEXTS,EQUIPMENT_TEXTURES,EQUIPMENT_REMOVED_RESOURCES,SCYTHE_SWING_SETTINGS,SCYTHE_ATTACK_SECONDS,writeEquipmentAssets}=await import(pathToFileURL(path.join(root,'tools/equipment_assets.mjs')));
const spear=EQUIPMENT_ITEMS['astral_spear.json']['minecraft:item'];
const scythe=EQUIPMENT_ITEMS['void_scythe.json']['minecraft:item'];
const keyValue=k=>Array.isArray(k)?k:(k.post??k.pre);

test('Armas: primera pareja exclusivamente; IDs, idiomas y atlas sin recompensas/recetas adelantadas',()=>{
  assert.deepEqual(EQUIPMENT_CATALOG.map(i=>i.id),['warland_meteor:astral_spear','warland_meteor:void_scythe']);
  const writes=new Map(),copies=new Map(),removed=[];
  writeEquipmentAssets({write:(p,v)=>writes.set(p,v),copy:(p,v)=>copies.set(p,v),remove:p=>removed.push(p)});
  assert.deepEqual(removed,EQUIPMENT_REMOVED_RESOURCES);
  assert.equal(copies.size,3);
  assert.equal([...writes.keys()].filter(p=>p.startsWith('behavior_packs/items/')).length,2);
  assert.equal([...writes.keys()].filter(p=>/recipes|manifest|scripts/.test(p)).length,0);
  for(const item of EQUIPMENT_CATALOG){
    assert.equal(EQUIPMENT_ATLAS_ENTRIES[item.icon].textures,item.texture);
    for(const lang of Object.values(EQUIPMENT_TEXTS))assert.equal(lang.split('\n').filter(l=>l.startsWith(`${item.displayName}=`)).length,1);
  }
});

test('Lanza: conserva ataque cinético nativo, solo amplía máximos y no añade daño script ni raycast',()=>{
  const native=JSON.parse(fs.readFileSync(path.join(source,'referencias_oficiales/netherite_spear.jsonc'),'utf8').replace(/\/\/[^\n\r]*/g,''))['minecraft:item'].components;
  const c=spear.components;
  for(const key of ['minecraft:piercing_weapon','minecraft:kinetic_weapon']){
    const expected=structuredClone(native[key]);expected.reach.max+=1.5;expected.creative_reach.max+=1.5;
    assert.deepEqual(c[key],expected);
  }
  for(const key of ['minecraft:cooldown','minecraft:swing_duration','minecraft:swing_sounds','minecraft:enchantable'])assert.deepEqual(c[key],native[key]);
  assert.equal(c['minecraft:damage'].value,native['minecraft:damage'].value+3);
  assert.deepEqual(c['minecraft:durability'],native['minecraft:durability']);
  assert.ok(!('minecraft:shooter' in c));
});

test('Guadaña: daño separado, cooldown de ataque nativo y sin funciones de tala',()=>{
  const c=scythe.components;
  assert.deepEqual(c['minecraft:damage'],{value:10});
  assert.equal(c['minecraft:durability'].max_durability,2031);
  assert.deepEqual(c['minecraft:enchantable'],{slot:'axe',value:15});
  assert.equal(c['minecraft:max_stack_size'],1);
  assert.equal(c['minecraft:interact_button'],false);
  assert.deepEqual(c['warland_venue:scythe_use'],{});
  for(const key of ['minecraft:kinetic_weapon','minecraft:piercing_weapon','minecraft:digger','minecraft:food'])assert.ok(!(key in c));
});

test('Regresión BDS1.26.62.1: fire_resistant y hand_equipped conservan forma objeto nativa',()=>{
  for(const item of Object.values(EQUIPMENT_ITEMS)){
    const c=item['minecraft:item'].components;
    assert.deepEqual(c['minecraft:fire_resistant'],{value:true});
    assert.deepEqual(c['minecraft:hand_equipped'],{value:true});
    assert.equal(typeof c['minecraft:damage'],'object');
  }
});

test('Lanza: profundidad independiente de resolución; silueta y animaciones nativas conservadas',()=>{
  const animations=Object.assign({},...Object.values(EQUIPMENT_RESOURCES).map(r=>r.animations??{}));
  const controllers=Object.assign({},...Object.values(EQUIPMENT_RESOURCES).map(r=>r.animation_controllers??{}));
  const a=EQUIPMENT_RESOURCES['resource_packs/attachables/astral_spear.json']['minecraft:attachable'].description;
  assert.equal(a.identifier,'warland_meteor:astral_spear');
  assert.equal(a.textures.default,'textures/entity/warland_venue/astral_spear');
  assert.notEqual(a.textures.default,EQUIPMENT_CATALOG[0].texture);
  const geo=EQUIPMENT_RESOURCES['resource_packs/models/entity/astral_spear.geo.json']['minecraft:geometry'][0];
  assert.equal(geo.description.identifier,'geometry.warland_venue.astral_spear');
  assert.equal(geo.bones[0].name,'spear');
  assert.equal(geo.bones[0].binding,'q.item_slot_to_bone_name(c.item_slot)');
  assert.deepEqual(geo.bones[0].pivot,[0,0,0]);
  assert.equal(geo.bones[1].parent,'spear');
  assert.deepEqual(geo.bones[1].rotation,[0,-45,90]);
  assert.ok(geo.bones.every(b=>!b.texture_meshes),'sin extrusión dependiente del motor');
  for(const [alias,id] of Object.entries(a.animations)){
    assert.ok(animations[id]||controllers[id],`${alias} -> ${id}`);
    if(controllers[id])for(const state of Object.values(controllers[id].states))for(const name of state.animations??[])assert.ok(a.animations[name],`controlador ${id} -> alias ${name}`);
  }
  const held=controllers[a.animations.held];assert.ok(held.states.first_person);assert.ok(held.states.third_person);
  const nativeAnimations=JSON.parse(fs.readFileSync(path.join(source,'referencias_oficiales/spear.animation.json'),'utf8').replaceAll('animation.spear.','animation.warland_venue.astral_spear.'));
  assert.deepEqual(EQUIPMENT_RESOURCES['resource_packs/animations/astral_spear.animation.json'],nativeAnimations);
  assert.match(controllers['controller.animation.warland_venue.astral_spear.hit'].states.default.transitions[0].hit,/ticks_since_last_kinetic_weapon_hit/);
});

test('Guadaña R12: fino84 aprobado exacto y TP conservada',async()=>{
  const {readScytheAlpha,makeScythePresentation}=await import(pathToFileURL(path.join(root,'tools/scythe_presentation.mjs')));
  const before=makeScythePresentation(readScytheAlpha(path.join(source,'void_scythe.png')))['resource_packs/models/entity/void_scythe.geo.json']['minecraft:geometry'][0];
  const geo=EQUIPMENT_RESOURCES['resource_packs/models/entity/void_scythe.geo.json']['minecraft:geometry'][0];
  const a=EQUIPMENT_RESOURCES['resource_packs/attachables/void_scythe.json']['minecraft:attachable'].description;
  const animations=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
  assert.equal(a.geometry.default,geo.description.identifier);
  assert.equal(geo.bones[0].binding,'q.item_slot_to_bone_name(c.item_slot)');
  assert.deepEqual(geo.bones[0].pivot,[0,24,0]);assert.deepEqual(geo.bones[0].rotation,before.bones[0].rotation);
  const pose=geo.bones.find(b=>b.name==='scythe_pose'),art=geo.bones.find(b=>b.name==='scythe_art');
  assert.equal(pose.parent,'scythe_grip');assert.equal(art.parent,pose.name);
  const angle=15*Math.PI/180;
  const world=p=>[6+p[0],22+(p[1]-31)*Math.cos(angle)-(p[2]+1)*Math.sin(angle),(p[1]-31)*Math.sin(angle)+(p[2]+1)*Math.cos(angle)];
  const hand=[6,22-7*Math.cos(angle)-Math.sin(angle),-7*Math.sin(angle)+Math.cos(angle)];
  const grip=world([-geo.bones[0].pivot[0],geo.bones[0].pivot[1],geo.bones[0].pivot[2]]);
  for(let k=0;k<3;k++)assert.ok(Math.abs(grip[k]-hand[k])<1e-6,'agarre dentro de rightItem');
  // Bounds de ambas poses obtenidos del sampler de Blockbench; no solo reposo.
  const bounds=geo.description;
  assert.ok(bounds.visible_bounds_width*8>=17.67);
  assert.ok(bounds.visible_bounds_offset[1]*16-bounds.visible_bounds_height*8<=6.232);
  assert.ok(bounds.visible_bounds_offset[1]*16+bounds.visible_bounds_height*8>=33.472);
  assert.deepEqual(pose.pivot,geo.bones[0].pivot);assert.deepEqual(art.rotation,before.bones[1].rotation);
  assert.deepEqual(a.scripts.animate,[{held_first:'context.is_first_person'},{held_third:'!context.is_first_person'},{attack_first:'context.is_first_person'},{attack_third:'!context.is_first_person'}]);
  assert.deepEqual(animations[a.animations.held_first].bones.scythe_pose.rotation['0.0'].map(Number),[-160.67,74.25,79.02]);
  assert.deepEqual(animations[a.animations.held_third].bones.scythe_pose.rotation['0.0'].map(Number),[-45,0,180]);
  const oldAnimations=JSON.parse(fs.readFileSync(path.join(source,'revision_06/void_scythe.animation.json'),'utf8')).animations;
  assert.deepEqual(animations[a.animations.held_third].bones.scythe_pose.rotation,oldAnimations[a.animations.held_third].bones.scythe_pose.rotation,'giro TP conservado');
  const fp=animations[a.animations.held_first].bones.scythe_pose;
  assert.deepEqual(fp.position['0.0'].map(Number),[0.66,2.19,0.86]);
  assert.deepEqual(fp.scale['0.0'].map(Number),[0.8,0.8,0.8]);
  // Caracterización: giro TP y toda la geometría siguen iguales a R8.
  const oldGeo=JSON.parse(fs.readFileSync(path.join(source,'revision_08/void_scythe.geo.json'),'utf8'))['minecraft:geometry'][0];
  assert.deepEqual(geo.bones,oldGeo.bones);
  const previous=JSON.parse(fs.readFileSync(path.join(source,'revision_08/void_scythe.animation.json'),'utf8')).animations;
  const installed=JSON.parse(fs.readFileSync(path.join(source,'revision_10/void_scythe.animation.json'),'utf8')).animations;
  assert.deepEqual(animations[a.animations.held_third],installed[a.animations.held_third],'TP instalada sin cambios');
  const approved=JSON.parse(fs.readFileSync(path.join(source,'revision_11/afinado.json'),'utf8')).find(p=>p.id==='fino84');
  assert.deepEqual(fp.rotation['0.0'].map(Number),approved.rotation);
  assert.deepEqual(fp.position['0.0'].map(Number),approved.position);
  assert.deepEqual(fp.scale['0.0'].map(Number),approved.scale);
  const tp=animations[a.animations.held_third].bones.scythe_pose;
  assert.deepEqual(tp.rotation,previous[a.animations.held_third].bones.scythe_pose.rotation);
  assert.deepEqual(tp.position['0.0'].map(Number),[0,2.46,-1.33]);
  // Con raíz BB -125°X, el desplazamiento baja el agarre 2,5 y lo adelanta 1,25.
  const [tx,ty,tz]=tp.position['0.0'].map(Number),theta=-125*Math.PI/180;
  assert.equal(tx,0);
  assert.ok(Math.abs(ty*Math.cos(theta)-tz*Math.sin(theta)+2.5)<0.01);
  assert.ok(Math.abs(ty*Math.sin(theta)+tz*Math.cos(theta)+1.25)<0.01);
  // Sin regresión basada en la homografía/preset que no reprodujo el cliente.

  assert.equal(art.cubes.length,before.bones[1].cubes.length);
  for(let i=0;i<art.cubes.length;i++){
    const c=art.cubes[i],old=before.bones[1].cubes[i];
    assert.equal(c.size[0],1);
    assert.ok(Math.abs(c.origin[0]+c.size[0]/2)<1e-6,'espesor centrado en la mano');
    for(let k=1;k<3;k++){
      assert.ok(Math.abs(c.origin[k]-old.origin[k]-[0,5,6][k])<1e-6);
      assert.ok(Math.abs(c.size[k]-old.size[k])<1e-6);
    }
    for(const [face,uv] of Object.entries(c.uv)){
      const lo=uv.uv.map((v,k)=>Math.min(v,v+uv.uv_size[k]));
      assert.deepEqual(lo,old.uv[face].uv);assert.deepEqual(uv.uv_size.map(Math.abs),[1,1]);
    }
  }
  assert.ok(JSON.stringify(EQUIPMENT_RESOURCES['resource_packs/attachables/void_scythe.json']).includes('c.owning_entity->v.attack_time'));assert.ok(!Object.keys(EQUIPMENT_RESOURCES).some(file=>file.includes('player.')));
  assert.deepEqual(EQUIPMENT_REMOVED_RESOURCES,['resource_packs/animation_controllers/void_scythe.animation_controllers.json']);
});

test('Lanza R4: PNG aprobado exacto y píxeles intactos en mano; sin regeneración',()=>{
  const data=JSON.parse(fs.readFileSync(path.join(source,'revision_04/procedencia.json'),'utf8'));
  assert.deepEqual(EQUIPMENT_TEXTURES.map(t=>t.size),[1254,1254,32]);
  for(const texture of EQUIPMENT_TEXTURES){
    const bytes=fs.readFileSync(path.join(source,texture.file));
    assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),texture.size);assert.equal(bytes.readUInt32BE(20),texture.size);assert.equal(bytes[25],6);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),texture.sha256);
  }
  const pixels=(file,flop=false)=>execFileSync('magick',[path.join(source,'revision_04',file),...(flop?['-flop']:[]),'-depth','8','rgba:-'],{maxBuffer:16*1024*1024});
  assert.deepEqual(pixels(data.items[0].file),pixels(data.items[1].file,true),'Mismo acabado con orientación de icono/entidad opuesta');
  assert.deepEqual(fs.readFileSync(path.join(source,'revision_04',data.items[0].file)),fs.readFileSync(path.resolve(source,'revision_04',data.source)));
  const previous=JSON.parse(fs.readFileSync(path.join(source,'procedencia.json'),'utf8'));
  for(const item of EQUIPMENT_CATALOG){
    const bytes=fs.readFileSync(path.join(source,item.name+'.png'));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),previous.items[item.name].sha256,'Fuentes R1 intactas');
  }
});

test('Activas: identidad turquesa/violeta con emisión breve, acotada y textura existente',()=>{
  const effects=Object.values(EQUIPMENT_RESOURCES).flatMap(resource=>resource.particle_effect?[resource.particle_effect]:[]);
  assert.deepEqual(effects.map(e=>e.description.identifier).sort(),['warland_venue:astral_lift','warland_venue:astral_pulse','warland_venue:void_cut','warland_venue:void_drain','warland_venue:void_ready','warland_venue:void_sweep_hit','warland_venue:void_wither_hit']);
  for(const effect of effects){
    assert.equal(effect.description.basic_render_parameters.texture,'textures/particle/estela_astral');
    const c=effect.components,count=c['minecraft:emitter_rate_instant'].num_particles;
    assert.ok(count>=3&&count<=40);
    assert.ok(c['minecraft:particle_lifetime_expression'].max_lifetime<=0.7);
    assert.ok(c['minecraft:emitter_lifetime_once'].active_time<=0.1);
    assert.ok(c['minecraft:emitter_shape_sphere']||c['minecraft:emitter_shape_point']||c['minecraft:emitter_shape_box']||c['minecraft:emitter_shape_disc']);
    assert.equal(c['minecraft:particle_appearance_billboard'].uv.texture_width,8);
    assert.equal(c['minecraft:particle_appearance_billboard'].uv.texture_height,8);
    assert.ok(!c['minecraft:emitter_rate_steady']);assert.ok(!c['minecraft:emitter_lifetime_looping']);assert.ok(!c['minecraft:particle_initial_spin']);
    const gradient=c['minecraft:particle_appearance_tinting'].color.gradient;
    assert.equal(gradient['1.0'][3],0);
    const [r,g,b]=gradient['0.0'];
    if(effect.description.identifier.includes(':astral_'))assert.ok(g>r&&b>r);
    else assert.ok(r>g&&b>g);
  }
});

// Regresión del canto hueco de0.1.32: sólidos finitos y cobertura exacta del
// contorno alfa de la fuente, sin inferir validación del render de Bedrock.
test('Lanza R6: 190 prismas cerrados cubren la máscara aprobada sin agujeros ni solapes',()=>{
  const geo=EQUIPMENT_RESOURCES['resource_packs/models/entity/astral_spear.geo.json']['minecraft:geometry'][0];
  const art=geo.bones.find(b=>b.name==='spear_art');
  const pixels=execFileSync('magick',[path.join(source,'revision_04/astral_spear_entity.png'),'-depth','8','rgba:-'],{maxBuffer:16*1024*1024});
  const n=1254,scale=n/32,covered=new Uint8Array(n*n);
  assert.equal(art.cubes.length,190);
  for(const c of art.cubes){
    assert.equal(c.origin[1],-.5);assert.equal(c.size[1],1);
    assert.deepEqual(Object.keys(c.uv).sort(),['down','east','north','south','up','west']);
    const x0=Math.round(c.origin[0]*scale),x1=Math.round((c.origin[0]+c.size[0])*scale);
    const y0=Math.round(c.origin[2]*scale),y1=Math.round((c.origin[2]+c.size[2])*scale);
    assert.ok(x0>=0&&y0>=0&&x1<=n&&y1<=n&&x1>x0&&y1>y0);
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=y*n+x;if(covered[i])assert.fail('solape');covered[i]=1;
    }
    for(const f of ['up','down']){
      const uv=c.uv[f],limits=uv.uv.map((v,k)=>[Math.min(v,v+uv.uv_size[k]),Math.max(v,v+uv.uv_size[k])]);
      for(const [actual,expected] of [[limits[0][0]*scale,x0],[limits[0][1]*scale,x1],[limits[1][0]*scale,y0],[limits[1][1]*scale,y1]])assert.ok(Math.abs(actual-expected)<1e-5,'mismos píxeles frontales/traseros');
    }
    for(const f of ['north','south','east','west']){
      const uv=c.uv[f],x=Math.floor((uv.uv[0]+uv.uv_size[0]/2)*scale),y=Math.floor((uv.uv[1]+uv.uv_size[1]/2)*scale);
      assert.ok(pixels[(y*n+x)*4+3]>140,'canto opaco con color de fuente');
    }
  }
  for(let i=0;i<covered.length;i++)if(covered[i]!==Number(pixels[i*4+3]>140))assert.fail(`máscara alterada en${i}`);
});

test('Ataque Guadaña: fase nativa, delta nulo en reposo/fin, poses aprobadas conservadas',()=>{
 const anim=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 const baseline=JSON.parse(fs.readFileSync(path.join(source,'revision_12/void_scythe.animation.json'),'utf8')).animations;
 for(const view of ['first','third']){
  const held='animation.warland_venue.scythe.held_'+view+'_person';assert.deepEqual(anim[held],baseline[held]);
  const attack=anim['animation.warland_venue.scythe.attack_'+view+'_person'];
  assert.equal(attack.anim_time_update,'v.venue_scythe_phase');
  const keys=Object.entries(attack.bones.scythe_pose.rotation).sort((a,b)=>Number(a[0])-Number(b[0]));
  assert.deepEqual(keyValue(keys[0][1]).map(Number),[0,0,0]);assert.deepEqual(keyValue(keys.at(-1)[1]).map(Number),[0,0,0]);
  for(let i=1;i<keys.length;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(Number(keyValue(keys[i][1])[j])-Number(keyValue(keys[i-1][1])[j]))<35,'sin salto Euler durante el recorrido');
  assert.ok(keys.some(([,v])=>keyValue(v).some(x=>Math.abs(Number(x))>20)),'movimiento visible, no pose estática');
 }
});

test('Barrido: cooldown nativo configurable, categoría aislada y misma duración de swing',()=>{
 const cfg=JSON.parse(fs.readFileSync(path.join(source,'revision_20/barrido.config.json'),'utf8'));
 const c=scythe['minecraft:item']?.components??scythe.components;
 assert.deepEqual(c['minecraft:cooldown'],{category:cfg.cooldown_category,duration:SCYTHE_ATTACK_SECONDS,type:'attack'});
 assert.equal(c['minecraft:swing_duration'].value,SCYTHE_ATTACK_SECONDS);
 assert.notEqual(c['minecraft:cooldown'].category,spear.components['minecraft:cooldown'].category);
 assert.ok(SCYTHE_ATTACK_SECONDS>=.5&&SCYTHE_ATTACK_SECONDS<=.8);
 assert.deepEqual(SCYTHE_SWING_SETTINGS,cfg);
 assert.equal(Math.round(Object.values(cfg.phases).reduce((a,b)=>a+b,0)*100),100);
});
test('Barrido: deltas completos nulos en extremos, recorrido derecha→izquierda y daño intacto',()=>{
 const anim=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 const baseline=JSON.parse(fs.readFileSync(path.join(source,'revision_13/void_scythe.animation.json'),'utf8')).animations;
 for(const view of ['first','third']){
  const held='animation.warland_venue.scythe.held_'+view+'_person';assert.deepEqual(anim[held],baseline[held]);
  const bone=anim['animation.warland_venue.scythe.attack_'+view+'_person'].bones.scythe_pose;
  for(const channel of ['position','rotation']){
   const keys=Object.entries(bone[channel]).sort((a,b)=>Number(a[0])-Number(b[0]));
   assert.deepEqual(keyValue(keys[0][1]).map(Number),[0,0,0]);assert.deepEqual(keyValue(keys.at(-1)[1]).map(Number),[0,0,0]);
  }
 }
 const cfg=SCYTHE_SWING_SETTINGS;
 assert.ok(cfg.fp.prepare_position[0]<0&&cfg.fp.sweep_position[0]>0,'X de estudio negativo=derecha; positivo=izquierda');
 assert.ok(cfg.fp.sweep_position[2]>0,'avance hacia delante');
 const c=scythe.components;assert.equal(c['minecraft:damage'].value,10);
 assert.ok(!c['minecraft:piercing_weapon']&&!c['minecraft:kinetic_weapon'],'sin alcance/hitbox nuevos');
});

test('R20: curvas FP intactas y barrido TP delante del jugador, ambos horizontales en su base',()=>{
 const D=Math.PI/180,mul=(a,b)=>a.map((r,i)=>b[0].map((_,j)=>r.reduce((s,x,k)=>s+x*b[k][j],0)));
 const rx=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return [[1,0,0],[0,c,-s],[0,s,c]];};
 const ry=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return [[c,0,s],[0,1,0],[-s,0,c]];};
 const rz=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return [[c,-s,0],[s,c,0],[0,0,1]];};
 const mat=v=>mul(rz(v[2]),mul(ry(v[1]),rx(v[0]))),cfg=SCYTHE_SWING_SETTINGS;
 const anim=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 const a=cfg.phases.prepare,b=a+cfg.phases.sweep;assert.equal(cfg.sweep_degrees,180);
 for(const [view,config,pre] of [['first',cfg.fp,mul(mat([-95,45,115]),rx(-125))],['third',cfg.tp,rx(-107)]]){
  const held=anim['animation.warland_venue.scythe.held_'+view+'_person'].bones.scythe_pose.rotation['0.0'].map(Number);
  const base=[-held[0],-held[1],held[2]],bone=anim['animation.warland_venue.scythe.attack_'+view+'_person'].bones.scythe_pose;
  const keys=Object.keys(bone.rotation).filter(k=>Number(k)>=a&&Number(k)<=b).sort((x,y)=>Number(x)-Number(y));
  assert.equal(Number(keys[0]),a);assert.equal(Number(keys.at(-1)),b);
  for(const key of keys){
   const t=(Number(key)-a)/(b-a),u=t*t*(3-2*t),yaw=cfg.sweep_degrees*u;
   const d=keyValue(bone.rotation[key]).map(Number),pos=keyValue(bone.position[key]).map(Number),local=[-pos[0],pos[1],pos[2]];
   const actual=mul(pre,mat([base[0]-d[0],base[1]-d[1],base[2]+d[2]]));
   const expected=mul(ry(yaw+(view==='first'?-90:90)),rz(90));
   for(let i=0;i<3;i++){
    const position=config.prepare_position[i]+(config.sweep_position[i]-config.prepare_position[i])*u;
    assert.ok(Math.abs(pre[i].reduce((sum,v,k)=>sum+v*local[k],0)-position)<.002);
    for(let j=0;j<3;j++)assert.ok(Math.abs(actual[i][j]-expected[i][j])<.001);
   }
   assert.ok(Math.abs(actual[1][2])<.00002,'mango horizontal');assert.ok(actual[1][0]>.99998,'normal de hoja vertical');
  }
 }
});

test('R19 conserva curvas R18 exactamente desde Blockbench; reposos y arte anteriores intactos',()=>{
 const sourceAnim=JSON.parse(fs.readFileSync(path.join(source,'revision_20/void_scythe.animation.json'),'utf8'));
 const generated=structuredClone(EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json']);
 for(const v of ['first','third'])delete generated.animations['animation.warland_venue.scythe.attack_'+v+'_person'].anim_time_update;
 assert.deepEqual(generated,sourceAnim);
 const previous=JSON.parse(fs.readFileSync(path.join(source,'revision_15/guadana.bbmodel'),'utf8'));
 const current=JSON.parse(fs.readFileSync(path.join(source,'revision_20/guadana.bbmodel'),'utf8'));
 for(const field of ['elements','groups','outliner','textures','resolution'])assert.deepEqual(current[field],previous[field],field);
 for(const [index,clip] of current.animations.slice(0,2).entries())assert.deepEqual(clip,previous.animations[index]);
});

test('Guadaña impide destruir en creativo con componente nativo, sin cambiar estadísticas',()=>{
 const c=scythe.components;assert.deepEqual(c['minecraft:can_destroy_in_creative'],{value:false});
 const proposed=JSON.parse(fs.readFileSync(path.join(source,'revision_20/propuesta_item.json'),'utf8'));
 // R20 permanece inmutable; se aplican los cambios posteriores de interfaz y balance.
 proposed['minecraft:item'].components['minecraft:interact_button']=false;
 proposed['minecraft:item'].components['minecraft:damage']={value:10};
 proposed['minecraft:item'].description.menu_category={category:'equipment',group:'minecraft:itemGroup.name.axe'};
 proposed['minecraft:item'].components['minecraft:repairable'].repair_items.push({items:['warland_meteor:astral_repair_core'],repair_amount:'query.max_durability'});
 assert.deepEqual(EQUIPMENT_ITEMS['void_scythe.json'],proposed,'R20 conserva mecánicas y estadísticas');
 assert.equal(c['minecraft:damage'].value,10);assert.equal(c['minecraft:durability'].max_durability,2031);
 assert.deepEqual(c['minecraft:enchantable'],{slot:'axe',value:15});
});

test('R19: conserva claves y Catmull-Rom de R18, fases y duración',()=>{
 const anim=EQUIPMENT_RESOURCES['resource_packs/animations/void_scythe.animation.json'].animations;
 const old=JSON.parse(fs.readFileSync(path.join(source,'revision_17/void_scythe.animation.json'),'utf8')).animations;
 const oldConfig=JSON.parse(fs.readFileSync(path.join(source,'revision_17/barrido.config.json'),'utf8'));
 assert.deepEqual(SCYTHE_SWING_SETTINGS.phases,oldConfig.phases);assert.equal(SCYTHE_SWING_SETTINGS.sweep_degrees,oldConfig.sweep_degrees);
 for(const view of ['first','third']){
  const name='animation.warland_venue.scythe.attack_'+view+'_person';
  for(const channel of ['rotation','position']){
   const keys=Object.entries(anim[name].bones.scythe_pose[channel]);
   assert.equal(keys.length,121);assert.ok(keys.length>Object.keys(old[name].bones.scythe_pose[channel]).length);
   for(const [,key] of keys){assert.equal(key.lerp_mode,'catmullrom');assert.equal(keyValue(key).length,3);assert.ok(keyValue(key).every(v=>Number.isFinite(Number(v))));}
  }
 }
});

test('Reacción alternativa: gesto finito y aditivo con extremos cero, sin huesos del arma',()=>{
 const resource=EQUIPMENT_RESOURCES['resource_packs/animations/sacrifice_reaction.animation.json'];
 const a=resource.animations['animation.warland_venue.sacrifice_reaction'];
 assert.equal(resource.format_version,'1.8.0');assert.equal(a.loop,false);assert.equal(a.override_previous_animation,false);
 assert.equal(a.animation_length,.16);assert.deepEqual(Object.keys(a.bones),['body']);
 assert.deepEqual(a.bones.body.rotation['0.0'],[0,0,0]);assert.deepEqual(a.bones.body.rotation['0.16'],[0,0,0]);
 assert.deepEqual(resource,JSON.parse(fs.readFileSync(path.join(source,'revision_21/sacrifice_reaction.animation.json'),'utf8')));
});


test('UX móvil: ambas armas ocultan botón contextual conservando el uso de la habilidad',()=>{
 for(const def of Object.values(EQUIPMENT_ITEMS))assert.equal(def['minecraft:item'].components['minecraft:interact_button'],false);
 assert.ok(spear.components['minecraft:kinetic_weapon']);
 assert.ok(scythe.components['warland_venue:scythe_use']);
 assert.equal(scythe.components['minecraft:use_modifiers'].use_duration,72000);
});
