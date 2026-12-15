import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';

// Lote 2 del equipo (0.1.181, estrella y lluvia actualizadas en 0.1.182 con WARLAND 0.8.106): estrella privada de eventos, lluvia radiante,
// avisos globales, primera ficha del Bestiario y recursos del equipo.
const api='data:text/javascript,'+encodeURIComponent(`
export const GameMode={Spectator:'Spectator',Survival:'Survival'};
export const system={currentTick:1000,runInterval(){}};
export const world={lost:[],sent:[],props:new Map(),afterEvents:{},getDynamicProperty(k){return this.props.get(k);},sendMessage(t){this.sent.push(t);}};
export class MolangVariableMap{setFloat(){}setVector3(){}}
`);
registerHooks({resolve(id,ctx,next){
  if(id==='@minecraft/server')return {url:api,shortCircuit:true};
  return next(id,ctx);
}});
const {system,world}=await import('@minecraft/server');
const star=await import('../src/core/EventStar.js');
const {eventNotice}=await import('../src/bedrock/EventNotice.js');
const {firstDiscovery}=await import('../src/bedrock/ColossusObservation.js');
const {nextStreak,previewStreaks,SHOWER_STREAKS}=await import('../src/events/meteor/RadiantShower.js');

const NOW=5_000;
test('Estrella: cada evento solo apunta en su fase visible, en el Overworld y con coordenadas válidas',()=>{
  const at={x:100,y:70,z:-40};
  assert.deepEqual(star.eventStar('meteor',{phase:'falling',center:at,id:'m1'},NOW),{style:1,token:'meteor/m1',at});
  assert.ok(star.eventStar('meteor',{phase:'open',center:at,id:'m',expiresAt:NOW+1},NOW));
  assert.equal(star.eventStar('meteor',{phase:'open',center:at,id:'m',expiresAt:NOW},NOW),undefined);
  assert.equal(star.eventStar('meteor',{phase:'cleaning',center:at,id:'m',expiresAt:NOW+9},NOW),undefined);
  assert.equal(star.eventStar('rift',{phase:'open',s:at,ends:NOW+1,id:'r'},NOW)?.style,2);
  assert.equal(star.eventStar('rift',{phase:'closing',s:at,ends:NOW+1,id:'r'},NOW),undefined);
  assert.equal(star.eventStar('smith',{phase:'open',anchor:at,id:'s',visit:{endsAt:NOW+1}},NOW)?.style,3);
  assert.equal(star.eventStar('smith',{phase:'open',anchor:at,id:'s',visit:{endsAt:NOW}},NOW),undefined);
  assert.equal(star.eventStar('colossus',{phase:'walk',position:at,token:'t',due:NOW+1},NOW)?.token,'colossus/t');
  assert.equal(star.eventStar('colossus',{phase:'walk',closing:true,position:at,token:'t',due:NOW+1},NOW),undefined);
  assert.equal(star.eventStar('meteor',{phase:'falling',center:at,id:'m',dimension:'minecraft:the_end'},NOW),undefined);
  assert.equal(star.eventStar('meteor',{phase:'falling',center:{x:NaN,y:0,z:0},id:'m'},NOW),undefined);
  assert.equal(star.eventStar('meteor',{phase:'falling',center:{x:40_000_000,y:0,z:0},id:'m'},NOW),undefined);
  assert.equal(star.eventStar('meteor',undefined,NOW),undefined);
});
test('Estrella: aparece desde 24 bloques, se oculta a 16 y entre ambos conserva su estado; coordenadas sin truncar',()=>{
  const at={x:0,y:70,z:0};
  assert.equal(star.farFromEvent({x:24,y:0,z:0},at,false),true);assert.equal(star.farFromEvent({x:23.9,y:0,z:0},at,false),false);
  assert.equal(star.farFromEvent({x:16,y:0,z:0},at,true),true);assert.equal(star.farFromEvent({x:15.9,y:0,z:0},at,true),false);
  // «Lejos» significa que la estrella debe mostrarse: con ella ya visible basta con 16; sin ella hacen falta 24.
  assert.equal(star.farFromEvent({x:20,y:0,z:0},at,true),true);assert.equal(star.farFromEvent({x:20,y:0,z:0},at,false),false);
  const c=star.starCoordinates({x:-12_345_678,y:70.4,z:9_000_001});
  assert.equal(c.hx*4096+c.x,-12_345_678);assert.equal(c.hz*4096+c.z,9_000_001);assert.equal(c.y,70);
});
test('Estrella: la partícula fixed_event de 0.1.182 ya no se emite ni se empaqueta; la guía de eventos la sustituye',()=>{
  for(let i=1;i<=4;i++)assert.ok(!fs.existsSync('resource_packs/particles/fixed_event_'+i+'.json'),'fixed_event_'+i);
  assert.ok(!fs.existsSync('src/bedrock/EventStars.ts'));
  assert.ok(fs.existsSync('src/bedrock/EventGuide.ts'));
});
test('Aviso global de eventos: prefijo §f y envío sustituible',async()=>{
  world.sent.length=0;eventNotice('[Venue] hola');assert.deepEqual(world.sent,['§f[Venue] hola']);
  const {registerEventNotice,eventNotice:live}=await import('../src/bedrock/EventNotice.js');
  const seen=[];registerEventNotice(t=>seen.push(t));
  const again=await import('../src/bedrock/EventNotice.js');again.eventNotice('x');assert.deepEqual(seen,['x']);void live;
});
test('Lluvia radiante: 270 estelas de vista previa y hasta 15 carriles por caída, sin emitir fuera de la caída',()=>{
  const shots=previewStreaks({x:0,y:70,z:0},45,320);
  assert.equal(shots.length,270);assert.equal(SHOWER_STREAKS,270);
  assert.ok(shots.every(s=>s.start.y>s.end.y&&Number.isFinite(s.start.x)));
  assert.equal(new Set(shots.map(s=>s.tick)).size>40,true);
  assert.equal(shots.at(-1).tick,1+53*4+(53%3),'grupos de cinco, unos 215 ticks');
  assert.deepEqual(previewStreaks({x:0,y:300,z:0},0,320),[],'sin altura libre no hay lluvia');
  const e={impactV3:true,phase:'falling',center:{x:0,y:64,z:0},sceneWarmupTicks:0};
  const count=Array.from({length:61},(_,t)=>nextStreak(e,t,{x:24,z:24})).filter(Boolean).length;
  assert.ok(count>0&&count<=15,'carriles de la caída: '+count);
  assert.equal(nextStreak({...e,impactV3:false},1,{x:24,z:24}),undefined);
  assert.equal(nextStreak({...e,phase:'open'},1,{x:24,z:24}),undefined);
  assert.equal(nextStreak(e,1,{x:24,z:24}),undefined,'un carril no se repite en el mismo tick');
});
test('Primera ficha del Bestiario: aviso privado completo, una sola vez por escritura',()=>{
  const log={bar:[],sound:[],chat:[]};
  const p={onScreenDisplay:{setActionBar:t=>log.bar.push(t)},playSound:(s,o)=>log.sound.push([s,o]),sendMessage:t=>log.chat.push(t)};
  firstDiscovery(p,'Gorila de la selva');
  assert.deepEqual(log.bar,['§6✦ §eBestiario desbloqueado  §fGorila de la selva']);
  assert.deepEqual(log.sound,[['random.levelup',{volume:.52,pitch:1.16}]]);
  assert.deepEqual(log.chat,['§6[Bestiario] §fGorila de la selva §7· Ficha desbloqueada']);
  const broken={onScreenDisplay:{setActionBar(){throw Error('x');}},playSound(){throw Error('y');},sendMessage:t=>log.chat.push(t)};
  assert.doesNotThrow(()=>firstDiscovery(broken,'Búho'));
});
test('Recursos del equipo: entidad, estrella, partículas, geometría de armadura y pose de dagas en los paquetes',()=>{
  const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
  assert.equal(json('behavior_packs/entities/event_star.json')['minecraft:entity'].description.identifier,'warland_venue:event_star');
  assert.equal(json('resource_packs/entity/event_star.entity.json')['minecraft:client_entity'].description.identifier,'warland_venue:event_star');
  for(const f of ['models/entity/event_star.geo.json','animations/event_star.animation.json','render_controllers/event_star.render.json','particles/radiante_cabeza.json','particles/radiante_cola.json'])assert.ok(json('resource_packs/'+f));
  assert.ok(fs.existsSync('resource_packs/textures/warland_venue/event_star.png'));
  assert.equal(json('resource_packs/particles/radiante_cabeza.json').particle_effect.description.identifier,'warland_meteor:radiante_cabeza');
  const tweaks=json('tools/armor_equipo_ajustes.json');
  assert.equal(Object.keys(tweaks).length,16);
  const [bone,cube,origin,size]=tweaks.chitin_boots[0];
  const written=json('resource_packs/models/entity/chitin_boots.geo.json')['minecraft:geometry'][0].bones[bone].cubes[cube];
  assert.deepEqual([written.origin,written.size],[origin,size]);
});
