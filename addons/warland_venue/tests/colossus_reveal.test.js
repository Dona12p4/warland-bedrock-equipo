import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {revealFX} from '../src/bedrock/RevealFX.js';
const kinds=['astral_centipede','geode_colossus','coastal_crab','golden_owl','gorilla'];
const prefix='animation.warland_venue.';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const {animations}=read('resource_packs/animations/colossus_reveal.animation.json');
const studio=Object.assign({},...['acuaticos','terrestres','buho'].map(s=>
  read('../previews/entradas_colosos/revision_02/'+s+'.json').animations));
const clip=name=>animations[prefix+name];
const neutral=[0,0,0];
const at=(p,t)=>Array.isArray(p)?p:p[t];

test('R2 · 11 gestos privados de cuatro segundos, salida sostenida y cancelación neutra',()=>{
  assert.equal(Object.keys(animations).length,11);
  assert.equal(clip('reveal_clear'),undefined);
  for(const kind of kinds){
    const geometry=read('resource_packs/models/entity/'+kind+'.geo.json')['minecraft:geometry'][0];
    const rig=new Set(geometry.bones.map(b=>b.name));
    const base=read('resource_packs/animations/'+kind+'.animation.json').animations;
    const used=new Set(Object.values(base).flatMap(a=>Object.keys(a.bones??{})));
    for(const name of ['entry_'+kind,'exit_'+kind,...(kind==='golden_owl'?['entry_golden_owl_air']:[])]){
      const anim=clip(name);
      assert.equal(anim.animation_length,4);
      assert.equal(anim.override_previous_animation,true);
      assert.equal(anim.loop,name.startsWith('exit_')?'hold_on_last_frame':undefined);
      for(const n of used)if(n!=='root')assert.ok(anim.bones[n],name+' · '+n);
      for(const [n,b] of Object.entries(anim.bones)){
        assert.ok(rig.has(n),name+' · '+n);
        for(const values of Object.values(b)){
          if(!Array.isArray(values))assert.equal(Object.keys(values).length,81);
          for(const p of Array.isArray(values)?[values]:Object.values(values)){
            assert.equal(p.length,3);
            assert.ok(p.every(v=>Number.isFinite(v)||typeof v==='string'&&v.includes('v.')));
          }
        }
      }
    }
  }
});

test('R2 · conserva las coreografías de estudio con ajustes locales documentados',()=>{
  for(const [id,source] of Object.entries(studio)){
    for(const [bone,channels] of Object.entries(source.bones)){
      const crab=id.endsWith('coastal_crab');
      if(crab&&id.includes('.entry_')&&/^(raiz|torax|coxa_|tibia_)/.test(bone))continue;
      for(const [channel,track] of Object.entries(channels)){
        const deployed=animations[id].bones[bone][channel];
        for(const [key,v] of Object.entries(track)){
          const expected=crab&&bone==='raiz'&&channel==='position'?[v[0]*.33,v[1],v[2]*.33]:v;
          assert.ok(at(deployed,key).every((x,i)=>Math.abs(x-expected[i])<.00006),id+' · '+bone+' · '+key);
        }
      }
    }
  }
});

test('R2 · muestra la emergencia y aterrizaje originales, sin duplicar desembarco ni aterrizar en vuelo',()=>{
  for(const name of ['entry_coastal_crab','entry_golden_owl_air']){
    const root=clip(name).bones.raiz;
    assert.deepEqual(root.position??neutral,neutral);
    assert.deepEqual(root.rotation??neutral,neutral);
  }
  const owl=clip('entry_golden_owl').bones;
  assert.deepEqual(owl.raiz.position['0.0'],[-44,94,86]);
  assert.deepEqual(owl.raiz.position['1.65'],neutral);
  assert.ok(owl.hombro1.rotation['1.1'][2]>=99);
  assert.deepEqual(owl.hombro1.rotation['4.0'],neutral);
  for(const rot of Object.values(clip('entry_golden_owl_air').bones.hombro1.rotation))assert.ok(rot[2]>=55);
  const cent=clip('entry_astral_centipede').bones;
  assert.ok(cent.cabeza.position['0.0'][1]<-38);
  assert.ok(cent.seg_00.position['0.9'][1]<-38);
  assert.ok(cent.cabeza.position['2.15'][1]>48);
  assert.deepEqual(cent.cabeza.position['4.0'],neutral);
  assert.deepEqual(cent.pinza_der.rotation,studio[prefix+'entry_astral_centipede'].bones.pinza_der.rotation);
  assert.ok(clip('exit_astral_centipede').bones.seg_00.position['4.0'][1]<-38);
});

test('R2 · partículas privadas, acotadas y colocadas respecto al rumbo actual',()=>{
  const actor={location:{x:6,y:74,z:12}};
  const events=[];
  const observer={spawnParticle:(id,p)=>events.push({id,p})};
  const others=[];
  for(const kind of kinds)for(const entry of [true,false]){
    events.length=0;
    const t={kind,dx:0,dz:1};
    for(let elapsed=-1;elapsed<=85;elapsed++){
      const before=events.length;
      revealFX(t,actor,observer,entry,elapsed);
      assert.ok(events.length-before<=2);
      if(elapsed<0||elapsed>=80)assert.equal(events.length,before);
    }
    assert.ok(events.length>=2&&events.length<=28);
    for(const {id,p} of events){
      assert.ok(Object.values(p).every(Number.isFinite));
      const file='resource_packs/particles/'+id.split(':')[1]+'.json';
      const effect=read(file).particle_effect;
      assert.equal(effect.description.identifier,id);
      assert.ok(effect.components['minecraft:emitter_rate_instant'].num_particles<=12);
      assert.equal(effect.description.basic_render_parameters.texture,'textures/particle/colossus_reveal');
    }
  }
  assert.ok(readFileSync('resource_packs/textures/particle/colossus_reveal.png').length>100);
  const t={kind:'coastal_crab',dx:1,dz:0};
  revealFX(t,actor,{spawnParticle:(id,p)=>others.push(p)},true,50);
  assert.deepEqual(others,[{x:8,y:74.125,z:12-26/16}]);
  assert.doesNotThrow(()=>revealFX(t,actor,{spawnParticle(){throw Error('unloaded');}},true,50));
});

const graphs=read('resource_packs/animation_controllers/colossus_reveal.json').animation_controllers;
for(const kind of kinds)test('R2 · '+kind+' el selector visual excluye marcha, caduca y permite volver a entrar',()=>{
  const bp=read('behavior_packs/entities/'+kind+'.json')['minecraft:entity'].description;
  const rp=read('resource_packs/entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
  assert.equal(bp.identifier,rp.identifier);
  const segmented=kind==='astral_centipede';
  const signal=segmented?'warland_venue:grade_rear':'warland_venue:reveal';
  assert.deepEqual(bp.properties[signal],{type:'int',default:0,range:segmented?[-100,103]:[0,3],client_sync:true});
  assert.ok(Object.keys(bp.properties).length<=32);
  const graph=graphs[rp.animations.wv_reveal];
  const compile=expr=>Function('v','q','math','return ('+expr.replace(/;$/,'')+')');
  const lines=field=>rp.scripts[field].filter(row=>row.startsWith('v.reveal_')).map(compile);
  const initialize=lines('initialize'),pre=lines('pre_animation');
  const math={clamp:(x,a,b)=>Math.min(b,Math.max(a,x))};
  const player=()=>{
    let state=graph.initial_state,value=0;
    const v={},q={life_time:0,property(key){assert.equal(key,signal);return value;}};
    const evalLine=fn=>fn(v,q,math);
    initialize.forEach(evalLine);
    return (time,override)=>{
      q.life_time=time;value=override;pre.forEach(evalLine);
      for(const edge of graph.states[state].transitions){
        const [[next,guard]]=Object.entries(edge);
        if(evalLine(compile(guard))){state=next;break;}
      }
      const active=rp.scripts.animate.filter(a=>typeof a==='string'||evalLine(compile(Object.values(a)[0])));
      if(state==='idle'){
        assert.equal(active.length,rp.scripts.animate.length);
        return undefined;
      }
      assert.deepEqual(active,['wv_reveal']);
      const key=rp.animations[graph.states[state].animations[0]];
      assert.ok(animations[key]);
      return key;
    };
  };
  const first=player(),second=player(),offset=segmented?100:0;
  for(let i=segmented?-100:0;i<=offset;i++)assert.equal(first(20,i),undefined);
  assert.equal(first(20.1,offset+1),prefix+'entry_'+kind);
  assert.equal(second(20.1,0),undefined);
  assert.equal(first(24.08,offset+1),prefix+'entry_'+kind);
  assert.equal(first(24.3,offset+1),undefined);
  assert.equal(first(45,offset+1),undefined);
  assert.equal(first(46,0),undefined);
  assert.equal(first(47,offset+1),prefix+'entry_'+kind);
  assert.equal(first(47.2,0),undefined);
  assert.equal(first(47.3,offset+2),prefix+'exit_'+kind);
  assert.equal(first(47.5,offset+3),kind==='golden_owl'?prefix+'entry_golden_owl_air':undefined);
  assert.equal(first(48,0),undefined);
  if(kind==='golden_owl'){
    // The private camera can close while the rest of the world is still watching.
    const exit=prefix+'exit_golden_owl';
    for(const elapsed of [0,1.2,4,4.05,4.2,5.4]){
      assert.equal(first(60+elapsed,2),exit);
      assert.equal(second(60+elapsed,2),exit);
    }
    assert.equal(second(65.6,2),undefined);
    assert.equal(first(65.44,0),undefined);
  }
});

test('R2 · la caja visual incluye los extremos aéreos de las despedidas',()=>{
  for(const [kind,maxHeight,width] of [['golden_owl',373,356],['gorilla',223,292]]){
    const d=read('resource_packs/models/entity/'+kind+'.geo.json')['minecraft:geometry'][0].description;
    assert.ok(16*(d.visible_bounds_offset[1]+d.visible_bounds_height/2)>=maxHeight);
    assert.ok(d.visible_bounds_width*16>=width);
  }
});

test('Geoda · al plegarse baja el cuerpo y los cuatro cascos conservan el suelo en plano',()=>{
  const bones=clip('exit_geode_colossus').bones;
  const geo=read('resource_packs/models/entity/geode_colossus.geo.json')['minecraft:geometry'][0];
  const rig=new Map(geo.bones.map(b=>[b.name,b]));
  // Bedrock model space. Convert relative to each actual parent pivot and
  // apply its rotation before translation in the same order as the study.
  function world(foot,key){
    let [x,y,z]=rig.get(foot).pivot;
    for(let name=foot;name!=='root';name=rig.get(name).parent){
      const [a,b,c]=rig.get(name).pivot;
      const [i,j,k]=at(bones[name].position??neutral,key);
      const [u,v,w]=at(bones[name].rotation??neutral,key).map((deg,axis)=>deg*Math.PI/180*(axis===1?1:-1));
      const {cos,sin}=Math;
      x-=a;y-=b;z-=c;
      [y,z]=[y*cos(u)-z*sin(u),z*cos(u)+y*sin(u)];
      [x,z]=[x*cos(v)+z*sin(v),z*cos(v)-x*sin(v)];
      [x,y]=[x*cos(w)-y*sin(w),y*cos(w)+x*sin(w)];
      x+=a+i;y+=b+j;z+=c+k;
    }
    return [x,y,z];
  }
  for(const name of ['front_right_foot','front_left_foot','back_right_foot','back_left_foot']){
    for(const key of Object.keys(bones.body.position)){
      const [x,y,z]=world(name,key);
      assert.ok(Math.abs(y-9)<.001,name+' '+key);
      assert.ok(name.includes('right')?x>0:x<0);
      assert.ok(name.startsWith('front')?z<0:z>0);
    }
  }
  assert.equal(bones.body.position['4.0'][1],-14);
});

test('Búho · ninguna pose de retirada elige piedra, incluso con el valor histórico 7',()=>{
  const desc=read('resource_packs/entity/golden_owl.entity.json')['minecraft:client_entity'].description;
  const render=read('resource_packs/render_controllers/golden_owl.json').render_controllers[desc.render_controllers[0]];
  const graph=read('resource_packs/animation_controllers/golden_owl.json').animation_controllers[desc.animations.movement];
  assert.deepEqual(graph.states.estatua.animations,['reposo']);
  assert.equal(desc.textures.stone,undefined);
  assert.deepEqual(render.textures,['Array.wl_skins[v.wl_skin]']);
  for(const name of render.arrays.textures['Array.wl_skins']){
    const texture=desc.textures[name.split('.')[1]];
    assert.ok(texture&&!texture.includes('stone'));
  }
  const exit=animations[desc.animations.wv_exit];
  assert.equal(exit.loop,'hold_on_last_frame');
  assert.ok(exit.bones.raiz.position['4.0'][1]>240);
});
