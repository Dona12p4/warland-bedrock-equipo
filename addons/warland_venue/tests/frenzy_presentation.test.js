import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>JSON.parse(readFileSync('resource_packs/'+p,'utf8'));
const path=kind=>'behavior_packs/entities/'+kind+'.json';
const id='warland_venue:duel_phase';
const sounds=read('sounds/sound_definitions.json').sound_definitions;
// Run the small, numeric Molang subset used for this layer. In particular,
// test the phase selector itself, not a copy of the expected transition table.
function signalPlayer(d){
 const v={},math={sin:x=>Math.sin(Math.PI*x/180),clamp:(x,a,b)=>Math.min(b,Math.max(a,x))};
 const q={life_time:5,delta_time:1/20,property:()=>0};
 const compile=expr=>Function('v','q','math','return ('+expr.replace(/;$/,'')+')');
 const run=fn=>fn(v,q,math);
 const select=code=>code.filter(line=>line.startsWith('v.wl_')).map(compile);
 select(d.scripts.initialize).forEach(run);
 v.duel_start=-10;
 const pre=select(d.scripts.pre_animation);
 const predicates=new Map();
 return (phase,pose=0)=>{
   q.property=key=>key===id?phase:pose;
   q.life_time+=q.delta_time;
   pre.forEach(run);
   return {v,passes:expr=>{
     if(!predicates.has(expr))predicates.set(expr,compile(expr));
     return run(predicates.get(expr));
   }};
 };
}
for(const kind of ['geode_colossus','astral_centipede','golden_owl','coastal_crab','gorilla']){
 test(kind+' · el cuarto impacto no corta ataques, rugidos ni la capa de apoyo',()=>{
  const d=read('entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
  const props=JSON.parse(readFileSync(path(kind),'utf8'))['minecraft:entity'].description.properties;
  assert.deepEqual(props[id],{type:'int',range:[0,239],default:0,client_sync:true});
  assert.ok(Object.keys(props).length<=32);
  const graph=read('animation_controllers/'+kind+'.json').animation_controllers;
  const states=graph[d.animations.motion??d.animations.movement].states;
  assert.equal(Object.keys(graph).length,1);
  const frame=signalPlayer(d);
  const step=(key,phase,pose=0)=>{
    const {passes}=frame(phase,pose);
    for(const edge of states[key].transitions){
      const [[next,expr]]=Object.entries(edge);
      if(passes(expr))return next;
    }
    return key;
  };
  const idle=states.idle?'idle':'reposo';
  const normal=step(idle,2,1);
  assert.notEqual(normal,idle);
  assert.equal(step(normal,6,1),normal);
  assert.equal(step('duel_rage',5),'duel_rage');
  assert.equal(step('duel_special',7),'duel_special');
  assert.equal(step('duel_special',15),'duel_special');
  assert.equal(step('duel_special',14),idle);
  assert.equal(step('duel_warn',15),'duel_special');
  for(const state of Object.keys(states)){
    assert.equal(step(state,10),'duel_warn');
    assert.equal(step(state,18),'duel_break');
  }
  assert.equal(step('duel_warn',35),'duel_special');
  assert.equal(step('duel_special',34),idle);
  assert.equal(step('duel_special',18),'duel_break');
  assert.equal(step('duel_rage',25),'duel_rage');
  assert.equal(step('duel_special',27),'duel_special');
  assert.equal(step(idle,30),'duel_warn');
  // First-phase signals reach the same poses before and after a break.
  for(const offset of (kind==='geode_colossus'?[0,40,120,160]:[0,40])){
    assert.equal(step(idle,offset+4),'duel_tension');
    assert.equal(step(normal,offset+4,1),normal);
    assert.equal(step('duel_tension',offset+28),'duel_warn');
    assert.equal(frame(offset+28).v.wl_red,true);
    assert.equal(step('duel_warn',offset+32,1),normal);
    assert.equal(frame(offset+32).v.wl_red,true);
    assert.equal(step(normal,offset+35),'duel_special');
    assert.equal(step('duel_special',offset+16),'duel_break');
    assert.equal(frame(offset+16).v.wl_red,false);
    assert.equal(step('duel_break',offset),idle);
    assert.equal(step(idle,offset+28),'duel_warn');
  }
  const renderer=read('render_controllers/'+kind+'.json').render_controllers[d.render_controllers[0]];
  assert.ok(existsSync('resource_packs/'+d.textures.frenzy+'.png'));
  const skins=renderer.arrays.textures['Array.wl_skins'];
  assert.ok(renderer.textures[0].includes('Array.wl_skins[v.wl_skin]'));
  assert.equal(skins.length,kind==='geode_colossus'?12:6);
  for(const slot of skins){
    const key=slot.split('.')[1],texture=d.textures[key];
    assert.ok(existsSync('resource_packs/'+texture+'.png'),key);
  }
  for(let raw=0;raw<skins.length*20;raw++){
    const {v}=frame(raw);
    const index=raw%40;
    assert.equal(v.wl_raw,index);
    assert.equal(v.wl_phase,index%20);
    assert.equal(v.wl_wear,Math.floor(raw%120/40));
    assert.equal(v.wl_red,index>=28&&index<36);
    assert.equal(v.wl_skin,Math.floor(raw/40)*2+Number(v.wl_red));
    const texture=d.textures[skins[v.wl_skin].split('.')[1]];
    assert.equal(texture.includes('_rare'),raw>=120);
    assert.equal(texture.endsWith('_frenzy'),v.wl_red);
    if(v.wl_wear)assert.ok(texture.includes('_wear'+v.wl_wear));
  }
  for(let raw=0;raw<40;raw++){
    const {v}=frame(raw);
    assert.equal(v.wl_phase,raw%20);
    assert.equal(v.wl_red,raw>=28&&raw<36);
  }
  for(const phase of [0,2,14,22])assert.equal(step('duel_break',phase),idle);
  assert.equal(step(idle,6),'duel_tension');
  assert.deepEqual(states.duel_tension.animations,[idle,'duel_tension']);
  assert.equal(step('duel_tension',6,1),normal);
  assert.equal(step('duel_tension',30),'duel_warn');
  assert.equal(step('duel_tension',2),idle);
  for(const state of Object.keys(states)){
    const edges=states[state].transitions;
    assert.equal(new Set(edges.map(edge=>Object.keys(edge)[0])).size,Object.keys(states).length-1);
    for(const e of edges){
      const guard=Object.values(e)[0];
      assert.ok(guard.length<=96,guard);
      assert.doesNotMatch(guard,/math\.mod|\|\||!\(/);
    }
  }
  const branches=[...Object.values(renderer.overlay_color),...renderer.textures];
  for(const expr of branches)if(typeof expr==='string'){
    assert.ok(expr.length<=128,expr);
    assert.doesNotMatch(expr,/math\.mod/);
  }
  // Two visible peaks during pressure even when a special is active.
  frame(2);
  const peaks=Array.from({length:12},()=>frame(7).v.wl_blink);
  assert.ok(peaks[2]>.2&&peaks[5]<.01&&peaks[8]>.2);
  assert.equal(frame(18).v.wl_blink,.19);
  assert.equal(frame(2).v.wl_blink,0);
  const base=['motion' in d.animations?'motion':'movement',...('terrain' in d.animations?['terrain']:[])];
  assert.deepEqual(d.scripts.animate,[...base.map(name=>({[name]:'v.reveal_active == 0'})),'wv_reveal']);
 });
 test(kind+' · ritmos de Blockbench, anclajes y avisos sonoros del frenesí',()=>{
  const d=read('entity/'+kind+'.entity.json')['minecraft:client_entity'].description;
  const original=read('animations/'+kind+'.animation.json').animations;
  const clips=read('animations/'+kind+'_frenzy.animation.json').animations;
  assert.equal(Object.keys(clips).length,3);
  for(const key of Object.keys(clips))assert.ok(!Object.hasOwn(original,key));
  const geo=read('models/entity/'+kind+'.geo.json')['minecraft:geometry'][0];
  const locators=geo.bones.flatMap(b=>Object.keys(b.locators??{}));
  for(const [key,ticks,beats] of [['duel_warn',30,6],['duel_break',60,9],['duel_tension',12,2]]){
    const clip=clips[d.animations[key]];
    assert.equal(clip.animation_length*20,ticks);
    assert.ok(Object.keys(clip.bones).length>0);
    for(const [name,channels] of Object.entries(clip.bones)){
      assert.ok(geo.bones.some(b=>b.name===name));
      for(const values of Object.values(channels)){
        const points=Object.entries(values).sort(([a],[b])=>Number(a)-Number(b));
        assert.ok(points.every(([,vec])=>vec.length===3&&vec.every(Number.isFinite)));
        assert.equal(Number(points.at(-1)[0])*20,ticks);
        assert.deepEqual(points[0][1],points.at(-1)[1]);
      }
    }
    const events=Object.entries(clip.particle_effects??{});
    assert.equal(events.length,beats);
    for(const [time,{locator,effect,bind_to_actor}] of events){
      assert.ok(Number(time)>0&&Number(time)<clip.animation_length);
      assert.equal(locators.filter(n=>n===locator).length,1);
      assert.equal(bind_to_actor,false);
      const fx=read('particles/'+effect+'_'+kind+'.json').particle_effect;
      assert.equal(fx.description.identifier,d.particle_effects[effect]);
      assert.equal(fx.components['minecraft:emitter_rate_instant'].num_particles,3);
    }
    if(ticks===12)continue;
    const sound=sounds[d.sound_effects[clip.sound_effects['0.05'].effect]].sounds[0];
    assert.equal(sound.is3D,true);
    assert.ok(existsSync('resource_packs/'+sound.name+'.ogg'));
  }
 });
}

test('Los cinco atlas cambian exclusivamente los iris y conservan los UV base, incluida la piedra',()=>{
 execFileSync('python3',['tools/frenzy_eyes.py',process.cwd(),'--check']);
});
