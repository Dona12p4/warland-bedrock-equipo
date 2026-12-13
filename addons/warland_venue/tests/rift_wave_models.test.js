import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const cases=[
  ['rift_stalker','default','revision_01/avanzada/acechador_umbrio'],
  ['rift_archer','default','revision_02/tirador_umbrio'],
  ['rift_archer','perch','revision_02/tirador_del_vacio'],
  ['rift_invoker','default','revision_02/invocador_menor'],
  ['rift_brute','default','revision_01/rompedores/bruto_de_obsidiana'],
  ['rift_ravager','default','revision_01/rompedores/devastador_de_obsidiana']
];
for(const [entity,variant,source] of cases)test('Modelo aprobado en la oleada: '+source,()=>{
  const bb=read('../previews/criaturas_oleadas/'+source+'.bbmodel');
  const bp=read('behavior_packs/entities/'+entity+'.json')['minecraft:entity'];
  const rp=read('resource_packs/entity/'+entity+'.entity.json')['minecraft:client_entity'].description;
  assert.equal(rp.identifier,bp.description.identifier);
  const name=variant==='perch'?'rift_perch_archer':entity;
  const geo=read('resource_packs/models/entity/'+name+'.geo.json')['minecraft:geometry'][0];
  assert.equal(geo.description.identifier,rp.geometry[variant]);
  const texture=readFileSync('resource_packs/'+rp.textures[variant]+'.png');
  assert.deepEqual(texture,Buffer.from(bb.textures[0].source.split(',')[1],'base64'));
  assert.deepEqual([texture.readUInt32BE(16),texture.readUInt32BE(20)],[geo.description.texture_width,geo.description.texture_height]);
  assert.equal(geo.bones.reduce((n,b)=>n+(b.cubes?.length??0),0),bb.elements.length);
  const bones=new Set(geo.bones.map(b=>b.name));
  for(const group of bb.groups)assert.ok(bones.has(group.name));
  for(const bone of geo.bones)if(bone.parent)assert.ok(bones.has(bone.parent));
  if(entity==='rift_archer'){
    const controller=read('resource_packs/render_controllers/rift_archer.json').render_controllers[rp.render_controllers[0]];
    const perch=bp.events['warland_venue:hold_perch'].add.component_groups[0];
    const index=variant==='perch'?bp.component_groups[perch]['minecraft:variant'].value:bp.components['minecraft:variant'].value;
    assert.equal(controller.arrays.geometries['Array.shapes'][index],'Geometry.'+variant);
    assert.equal(controller.arrays.textures['Array.skins'][index],'Texture.'+variant);
    assert.equal(rp.enable_attachables??false,false);
    for(const name of ['rightArm','leftArm','arco'])assert.equal(geo.bones.find(b=>b.name===name).parent,'bow_aim');
  }
});

const waveClips=read('resource_packs/animations/rift_wave_actions.animation.json').animations;
const waveControllers=read('resource_packs/animation_controllers/rift_wave_actions.json').animation_controllers;
for(const [entity,variant] of cases)test('Animación de oleada con señal de combate y huesos presentes en '+entity+'/'+variant,()=>{
  const client=read('resource_packs/entity/'+entity+'.entity.json')['minecraft:client_entity'].description;
  const behavior=read('behavior_packs/entities/'+entity+'.json')['minecraft:entity'];
  const model=variant==='perch'?'rift_perch_archer':entity;
  const bones=new Set(read('resource_packs/models/entity/'+model+'.geo.json')['minecraft:geometry'][0].bones.map(b=>b.name));
  const states=waveControllers[client.animations.actions].states;
  for(const name of ['rest','walk',...Object.values(states).flatMap(state=>state.animations??[])]){
    const clip=waveClips[client.animations[name]];
    assert.ok(clip,name);
    for(const bone of Object.keys(clip.bones))assert.ok(bones.has(bone),bone);
    if(name!=='rest'&&name!=='walk')assert.ok(clip.animation_length>0&&!clip.loop);
  }
  if(entity==='rift_archer'){
    const goals=variant==='perch'?behavior.component_groups['warland_venue:perched']:behavior.components;
    assert.equal(goals['minecraft:behavior.ranged_attack'].swing,true);
    assert.equal(states.ready.transitions[0].release,'v.attack_time > 0.0');
    assert.equal(behavior.components['minecraft:shooter'].def,'minecraft:arrow');
    const heldArrow=waveClips[client.animations.release].bones.nocked_arrow.scale;
    assert.deepEqual(heldArrow['0'],[0,0,0]);assert.deepEqual(heldArrow['0.92'],[1,1,1]);
  }else{
    const event=behavior.components['minecraft:behavior.melee_attack'].on_attack.event;
    for(const action of (entity==='rift_invoker'?['strike','cast']:['strike'])){
      const key='warland_venue:showing_'+action;
      const trigger=behavior.events[action==='strike'?event:'warland_venue:show_cast'];
      const change=trigger.sequence?.[0]??trigger;
      assert.equal(behavior.description.properties[key].client_sync,true);
      assert.ok(states.ready.transitions.some(tr=>tr[action]==="q.property('"+key+"')"));
      const group=change.add.component_groups[0],timer=behavior.component_groups[group]['minecraft:timer'];
      assert.equal(change.set_property[key],true);
      assert.ok(timer.time>=waveClips[client.animations[action]].animation_length);
      const end=behavior.events[timer.time_down_event.event];
      assert.equal(end.set_property[key],false);assert.ok(end.remove.component_groups.includes(group));
    }
  }
});
