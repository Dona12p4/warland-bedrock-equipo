import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {emergenceAnchorLocal,updateEmergenceAnchor} from '../src/bedrock/CoastalAnchorVisual.js';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const anim=read('resource_packs/animations/coastal_crab.animation.json').animations;
const prefix='animation.warland_venue.crustaceo_costero.';
const geo=read('resource_packs/models/entity/coastal_crab.geo.json')['minecraft:geometry'][0];
const base={x:200001,y:64,z:-15807};
const point=(x,y,z)=>({x:base.x+x,y:base.y+y,z:base.z+z});
test('Costa: el ancla usa la pinza menor y los ejes giran con el cuerpo incluso lejos del origen',()=>{
  const front={dx:0,dz:1},east={dx:1,dz:0};
  assert.deepEqual(emergenceAnchorLocal(base,front,point(-24.3/16,15/16,28/16)),{x:0,y:0,z:0});
  const local=emergenceAnchorLocal(base,front,point(-1.5,2,7.5));
  assert.deepEqual(local,{x:-1,y:68,z:-368});
  assert.deepEqual(emergenceAnchorLocal(base,east,point(7.5,2,1.5)),local);
  assert.equal(emergenceAnchorLocal(point(0,0,1),front,point(-1.5,2,7.5)).z-local.z,64);
});

test('Costa: el ancla reconstruida desde la geometría sigue coincidiendo con la roca en los dos flancos y en diagonal',()=>{
  const socket=geo.bones.find(b=>b.name==='garfio').pivot;
  for(const heading of [{dx:0,dz:1},{dx:1,dz:0},{dx:-.6,dz:.8},{dx:0,dz:-1}]){
    for(const target of [point(-2.45,1.7,5.08),point(2.34,2.43,-6.01)]){
      const delta=emergenceAnchorLocal(base,heading,target);
      // Native geometry has its right arm on -X; its forward direction is -Z.
      const localX=socket[0]/16-delta.x/64,front=-socket[2]/16-delta.z/64;
      const world={
        x:base.x+localX*heading.dz+front*heading.dx,
        y:base.y+socket[1]/16+delta.y/64,
        z:base.z-localX*heading.dx+front*heading.dz,
      };
      assert.ok(Math.hypot(world.x-target.x,world.y-target.y,world.z-target.z)<=Math.sqrt(3)/128);
    }
  }
});

test('Costa: se conserva el punto, se acota el reloj y se limpian las tres coordenadas',()=>{
  const data=new Map(),sets=[];
  const mob={getProperty:k=>data.get(k),setProperty:(k,v)=>{data.set(k,v);sets.push(k);}};
  const heading={dx:0,dz:1},anchor=point(2,1,7);
  updateEmergenceAnchor(mob,base,heading,anchor,101);assert.equal(sets.length,4);
  updateEmergenceAnchor(mob,base,heading,anchor,101);assert.equal(sets.length,4);
  updateEmergenceAnchor(mob,base,heading,undefined,199);
  assert.equal(data.get('warland_venue:coast_entrance_tick'),112);
  for(const a of ['x','y','z'])assert.equal(data.get('warland_venue:coast_anchor_'+a),0);
});

test('Costa: los dos garfios fijan la punta durante el arrastre y recogen la única fibra de R3',()=>{
  for(const [name,start,end] of [['desembarco',1.56,3.44],['garfio',.70429,1.86429]]){
    const clip=anim[prefix+name];
    assert.equal(clip.anim_time_update,'v.coast_clock');
    for(const ch of [clip.bones.garfio.position,clip.bones.garfio.rotation,clip.bones.fibra.rotation]){
      const frames=Object.entries(ch).sort((a,b)=>+a[0]-+b[0]);
      assert.deepEqual(frames[0][1],[0,0,0]);assert.deepEqual(frames.at(-1)[1],[0,0,0]);
    }
    const hold=Object.entries(clip.bones.garfio.position).filter(([time])=>+time>=start&&+time<=end);
    assert.ok(hold.length>=2);
    assert.ok(hold.every(([,values])=>values.every(v=>v.endsWith(' * 1'))));
    const last=Object.entries(clip.bones.fibra.scale).sort((a,b)=>+a[0]-+b[0]).at(-1)[1];
    assert.deepEqual(last,[1,1,.15]);
    assert.equal(clip.bones.lanzador,undefined);
    assert.equal(clip.bones.torax,undefined);
  }
});

test('Costa: los ocho apoyos, ambos ojos, palpos y pinzas tienen huesos inequívocos y sus cubos R3 completos',()=>{
  const bones=new Map(geo.bones.map(b=>[b.name,b]));
  assert.equal(bones.size,geo.bones.length);
  let cubes=0;
  for(const [name,bone] of bones){
    assert.match(name,/^[a-z][a-z0-9_]*$/);
    if(bone.parent)assert.ok(bones.has(bone.parent));
    for(const cube of bone.cubes??[]){
      cubes++;
      for(const face of Object.values(cube.uv)){
        for(const [axis,size] of [geo.description.texture_width,geo.description.texture_height].entries()){
          const start=face.uv[axis],end=start+face.uv_size[axis];
          assert.ok(start!==end && Math.min(start,end)>=0 && Math.max(start,end)<=size);
        }
      }
    }
  }
  assert.equal(cubes,128);
  for(const side of ['izq','der']){
    for(const kind of ['ojo','palpo'])assert.ok(bones.get(kind+'_'+side).cubes.length);
    for(let i=0;i<4;i++){
      const upper='coxa_'+side+'_'+i,lower='tibia_'+side+'_'+i;
      assert.equal(bones.get(upper).cubes.length,3);
      assert.equal(bones.get(lower).cubes.length,4);
      assert.equal(bones.get(lower).parent,upper);
      for(const name of ['marcha','roquedo','suelo']){
        assert.ok(anim[prefix+name].bones[upper].rotation);
        assert.ok(anim[prefix+name].bones[lower].rotation);
      }
    }
  }
  for(const claw of ['maza','lanzador','garfio'])assert.ok(bones.get(claw).cubes.length);
  for(const clip of Object.values(anim))for(const name of Object.keys(clip.bones))assert.ok(bones.has(name),name);
});

test('Costa: el torso gira alrededor de su pivote con el contrato de inclinación y queda neutro al nadar o lanzar el garfio',()=>{
  const bp=read('behavior_packs/entities/coastal_crab.json')['minecraft:entity'].description;
  const terrain=anim[prefix+'suelo'];
  assert.deepEqual(geo.bones.find(b=>b.name==='torax').pivot,[0,13,0]);
  assert.deepEqual(terrain.bones.torax.rotation,['-v.ground_pitch',0,'-v.ground_roll']);
  for(const axis of ['roll','pitch'])assert.deepEqual(bp.properties['warland_venue:coast_'+axis],{type:'int',range:[-250,250],default:0,client_sync:true});
  for(const n of [3,4,6])assert.ok(terrain.blend_weight.includes('!= '+n));
});

test('Costa · las poses de desplazamiento no lanzan pistas largas al reiniciarse',async()=>{
  const {execFileSync}=await import('node:child_process');
  const entity=read('resource_packs/entity/coastal_crab.entity.json')['minecraft:client_entity'].description;
  const sounds=read('resource_packs/sounds/sound_definitions.json').sound_definitions;
  for(const key of ['marcha','roquedo','nado']){
    assert.equal(anim[prefix+key].loop,true);
    assert.equal(anim[prefix+key].sound_effects,undefined);
    assert.equal(entity.sound_effects[key],undefined);
    assert.equal(sounds['warland_venue.coastal_'+key],undefined);
  }
  for(const k of ['reposo','garfio','barrido','desembarco','muda','carga_de_costado','chorro_de_salmuera']){
    assert.equal(anim[prefix+k].sound_effects['0.0'].effect,k);
    assert.equal(entity.sound_effects[k],'warland_venue.coastal_'+k);
  }
  for(const key of ['pisada','nado_breve']){
    const sound=sounds['warland_venue.coastal_'+key],file='resource_packs/'+sound.sounds[0]+'.ogg';
    const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=channels,duration','-of','json',file]));
    assert.equal(info.streams[0].channels,1);
    assert.ok(Math.abs(Number(info.streams[0].duration)-.25)<.01);
  }
});
