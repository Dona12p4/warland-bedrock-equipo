import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {HERALD_ENTRANCE,heraldEntryPush} from '../src/config/HeraldEntrance.js';

const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const bb=read('../previews/heraldo_del_eclipse/revision_08/heraldo_del_eclipse.bbmodel');
const client=read('resource_packs/entity/rift_herald.entity.json')['minecraft:client_entity'].description;
const behavior=read('behavior_packs/entities/rift_herald.json')['minecraft:entity'];
const rig=read('resource_packs/models/entity/rift_herald.geo.json')['minecraft:geometry'][0];
const clips=read('resource_packs/animations/rift_herald.animation.json').animations;
const control=read('resource_packs/animation_controllers/rift_herald.json').animation_controllers[client.animations.combat];

test('La barra de jefe se apoya en un único depósito nativo de 400 PV',()=>{
  assert.deepEqual(behavior.components['minecraft:health'],{value:400,max:400});
  assert.ok(behavior.components['minecraft:boss']);
  for(const group of Object.values(behavior.component_groups))assert.equal(group['minecraft:health'],undefined);
});

test('Heraldo R8 conserva el atlas, los cubos, huesos y fotogramas de los seis clips aprobados',()=>{
  assert.equal(client.identifier,behavior.description.identifier);
  assert.equal(client.geometry.default,rig.description.identifier);
  assert.deepEqual(Buffer.from(bb.textures[0].source.split(',')[1],'base64'),fs.readFileSync('resource_packs/'+client.textures.default+'.png'));
  assert.equal(rig.bones.reduce((count,b)=>count+(b.cubes?.length??0),0),bb.elements.length);
  const names=new Set(rig.bones.map(b=>b.name));
  assert.deepEqual(names,new Set(bb.groups.map(g=>g.name)));
  assert.deepEqual(Object.keys(clips).sort(),bb.animations.map(c=>c.name).sort());
  for(const alias of ['entrada','guardia','marcha','tajo','barrido','estocada']){
    assert.deepEqual(control.states[alias].animations,[alias]);
    assert.ok(clips[client.animations[alias]]);
  }
  for(const source of bb.animations){
    const clip=clips[source.name];
    assert.equal(clip.animation_length,source.length);
    for(const track of Object.values(source.animators)){
      assert.ok(names.has(track.name));
      for(const key of track.keyframes){
        const {x,y,z}=key.data_points[0];
        const forward=source.name===client.animations.entrada&&track.name==='raiz'?65:0;
        const push=forward?16*heraldEntryPush(key.time):0;
        const expected=key.channel==='rotation'?[-x,-y,+z]:[-x,+y,+z+forward-push];
        const actual=clip.bones[track.name][key.channel][key.time];
        assert.ok(expected.every((n,i)=>Math.abs(actual[i]-n)<1e-8),track.name+' '+key.time);
      }
    }
  }
});

test('Heraldo inicia el duelo donde termina la entrada y acompasa el efecto a cada contacto',()=>{
  const entry=clips[client.animations.entrada];
  const timer=behavior.component_groups['warland_venue:entering']['minecraft:timer'];
  assert.equal(timer.time,entry.animation_length);
  assert.equal(timer.time*20,HERALD_ENTRANCE.end);
  assert.ok(entry.anim_time_update.includes(HERALD_ENTRANCE.clock));
  assert.equal(behavior.description.properties[HERALD_ENTRANCE.clock].client_sync,true);
  assert.deepEqual(entry.bones.raiz.position[entry.animation_length],[0,0,0]);
  for(const [name,tick] of Object.entries({tajo:42,barrido:28,estocada:22})){
    const strike=clips[client.animations[name]];
    assert.equal(strike.loop,'hold_on_last_frame');
    assert.deepEqual(Object.keys(strike.sound_effects),[String(tick/20)]);
    assert.ok(client.sound_effects[strike.sound_effects[tick/20].effect]);
    assert.ok(strike.particle_effects[tick/20].every(p=>client.particle_effects[p.effect]&&rig.bones.some(b=>b.locators?.[p.locator])));
  }
});

test('Heraldo separa la guardia de la marcha R8 y prioriza los tres ataques sincronizados',()=>{
  const property='warland_venue:duel_attack';
  assert.deepEqual(behavior.description.properties[property],{type:'int',range:[0,3],default:0,client_sync:true});
  for(const state of ['guardia','marcha']){
    assert.equal(clips[client.animations[state]].loop,true);
    const transitions=control.states[state].transitions;
    for(const [index,attack] of ['tajo','barrido','estocada'].entries()){
      assert.deepEqual(transitions[index],{[attack]:`q.property('${property}') == ${index+1}`});
      assert.deepEqual(control.states[attack].transitions,[{guardia:`q.property('${property}') != ${index+1}`}]);
    }
    assert.match(Object.values(transitions.at(-1))[0],/q\.ground_speed/);
  }
});
