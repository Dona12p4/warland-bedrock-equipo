import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GUIDE_HIDE,GUIDE_SHOW,GUIDE_PITCH,GUIDE_HANDOFF_TICKS,guideSeed,guideRetired,GUIDE_CONE_SHOW,GUIDE_CONE_STAY,GUIDE_FADE_RATE,GUIDE_REANCHOR,EMBLEM_SLUGS,emblemIndex,guideAnchorStale,guideShown} from '../src/core/EventGuide.js';

const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const molang=()=>json('resource_packs/entity/event_star.entity.json')['minecraft:client_entity'].description.scripts.pre_animation.join('\n');

test('Guía 0.1.185 · histéresis 30/34 en horizontal',()=>{
  const c={x:0,y:70,z:0};
  assert.deepEqual([GUIDE_HIDE,GUIDE_SHOW],[30,34]);
  assert.equal(guideShown({x:34,y:0,z:0},c,false),false);assert.equal(guideShown({x:34.1,y:900,z:0},c,false),true);
  assert.equal(guideShown({x:30,y:0,z:0},c,true),false);assert.equal(guideShown({x:30.1,y:0,z:0},c,true),true);
});
test('Guía 0.1.185 · ocho emblemas indexados y ancla nueva solo al alejarse de la actual',()=>{
  assert.deepEqual([...EMBLEM_SLUGS],['gorilla','golden_owl','coastal_crab','geode_colossus','astral_centipede','meteor','smith','rift']);
  assert.equal(emblemIndex('rift'),7);assert.equal(emblemIndex('nada'),-1);
  const anchor={x:.5,y:77,z:.5};
  assert.equal(guideAnchorStale({x:0,y:72,z:0},anchor),false);
  assert.equal(guideAnchorStale({x:0,y:72,z:GUIDE_REANCHOR-4},anchor),false);
  assert.equal(guideAnchorStale({x:0,y:72,z:GUIDE_REANCHOR+1},anchor),true);
});
test('Guía 0.1.185 · el Molang del cliente usa dirección al infinito, cono de visión sin recorte, elevación acotada y fundido',()=>{
  const m=molang();
  // Constantes del servidor repetidas en el cliente.
  assert.deepEqual([GUIDE_PITCH,GUIDE_CONE_SHOW,GUIDE_CONE_STAY,GUIDE_FADE_RATE],[12,.829,.8,2.5]);
  // 0.1.186: elevación fija, sin depender de la distancia ni de dy.
  assert.ok(m.includes(`v.pitch=${GUIDE_PITCH};`));assert.doesNotMatch(m,/v\.pitch=math\.clamp/);assert.doesNotMatch(m,/v\.dy\+40/);
  assert.match(m,new RegExp(`v\\.cosv>\\(\\(v\\.vis\\?\\?0\\)>0\\.02\\?${GUIDE_CONE_STAY}:${GUIDE_CONE_SHOW}\\)`));
  assert.match(m,/v\.cosv=math\.cos\(v\.pitch\)\*math\.cos\(q\.camera_rotation\(0\)\)\*math\.cos\(v\.yaw-180-q\.camera_rotation\(1\)\)-math\.sin\(v\.pitch\)\*math\.sin\(q\.camera_rotation\(0\)\)/);
  // Fundido por tiempo: v.vis se acerca a 1 (visible) o 0 a GUIDE_FADE_RATE por segundo y se suaviza con smoothstep.
  assert.ok(m.includes(`v.vis=(v.vis??0)+math.clamp(v.want-(v.vis??0),-q.delta_time*${GUIDE_FADE_RATE},q.delta_time*${GUIDE_FADE_RATE});`));
  assert.ok(m.includes('v.live=v.on>0||(v.vis??0)>0.003'));
  assert.match(m,/v\.e=v\.vis\*v\.vis\*\(3-2\*v\.vis\)/);
  // Nada de recorte al borde de la pantalla (el recorte de 0.1.181: ±25° de giro y ±16° de cabeceo respecto a la cámara).
  assert.doesNotMatch(m,/clamp\(v\.turn|clamp\(v\.pitch,-q\.camera_rotation/);
  assert.doesNotMatch(m,/v\.turn/);
  // La distancia de las cifras es la 3D real, calculada antes de elevar el punto.
  assert.ok(m.includes('v.blocks=math.round(math.sqrt(v.flat*v.flat+v.dy*v.dy))'));
  // 0.1.186: el relevo de ancla nace ya visible (v.vis inicial = star_seed) solo la primera vez que star_on es 1.
  assert.ok(m.includes("v.on>0&&(v.init??0)<1?{v.vis=q.property('warland_venue:star_seed');v.init=1;};"));
  assert.ok(m.indexOf('v.init=1')<m.indexOf('v.live='));
  // Propiedades privadas por jugador.
  assert.match(m,/q\.property\('warland_venue:star_on'\)/);assert.match(m,/q\.property\('warland_venue:star_species'\)/);
  const entity=json('behavior_packs/entities/event_star.json')['minecraft:entity'].description.properties;
  assert.deepEqual(entity['warland_venue:star_on'].range,[0,1]);assert.equal(entity['warland_venue:star_on'].default,0);
  assert.deepEqual(entity['warland_venue:star_species'].range,[0,7]);assert.equal(entity['warland_venue:star_view'],undefined);
  assert.deepEqual(entity['warland_venue:star_seed'].range,[0,1]);assert.equal(entity['warland_venue:star_seed'].default,0);assert.equal(entity['warland_venue:star_seed'].client_sync,true);
  for(const k of ['x','z','hx','hz','y'])assert.equal(entity['warland_venue:star_'+k].client_sync,true);
});
test('Guía 0.1.185 · animación: marcador solo ahora a escala fundida; emblema 3,3° y cifras bajo el emblema',()=>{
  const a=json('resource_packs/animations/event_star.animation.json').animations['animation.warland_venue.event_star'].bones;
  assert.equal(a.pivot.scale,'0.048*v.e');
  assert.equal(a.star.scale,1.21);
  assert.deepEqual(a.digits.position,['3*(v.digits-1)',-2,0]);assert.equal(a.digits.scale,undefined,'la visibilidad de las cifras la deciden los controladores d0-d7');
  assert.deepEqual(a.pivot.position,['16*(v.dx*v.inv-v.rx)','16*(v.dy*v.inv-v.ry)','-16*(v.dz*v.inv+v.rz)']);
});
test('Guía 0.1.185 · controlador del emblema con textura por especie y cifras del atlas; material superpuesto',()=>{
  const rc=json('resource_packs/render_controllers/event_star.render.json').render_controllers;
  const star=rc['controller.render.warland_venue.star'];
  assert.deepEqual(star.textures,['Array.emblems[math.clamp(math.floor(v.sp),0,7)]']);
  assert.deepEqual(star.arrays.textures['Array.emblems'],EMBLEM_SLUGS.map(s=>'Texture.'+s));
  assert.deepEqual(star.part_visibility,[{'*':false},{star:true}]);
  const textures=json('resource_packs/entity/event_star.entity.json')['minecraft:client_entity'].description.textures;
  assert.equal(textures.default,'textures/warland_venue/event_star');
  for(const s of EMBLEM_SLUGS){
    assert.equal(textures[s],'textures/particle/beacon_emblem_'+s);
    assert.ok(fs.existsSync('resource_packs/textures/particle/beacon_emblem_'+s+'.png'),s);
  }
  for(let i=0;i<8;i++)assert.ok(rc['controller.render.warland_venue.d'+i],'d'+i);
  const mat=json('resource_packs/materials/entity.material').materials['warland_event_star:entity_alphatest'];
  assert.equal(mat.depthFunc,'Always');assert.ok(mat['+states'].includes('DisableDepthWrite')&&mat['+states'].includes('Blending'));
});
test('Guía 0.1.185 · la guía de partículas de 0.1.183 y 0.1.184 ya no existe',()=>{
  assert.deepEqual(fs.readdirSync('resource_packs/particles').filter(f=>f.startsWith('beacon_guide_')),[]);
  const src=fs.readFileSync('src/core/EventGuide.ts','utf8');
  assert.doesNotMatch(src,/GUIDE_RELAY|guideRelay|guideCandidates|guideLayout|guideRadius|GUIDE_ANCHOR_RANGE/);
});

test('Guía 0.1.186 · relevo de ancla sin fundido: semilla 1 solo si la anterior se dibujaba, retirada de golpe',()=>{
  assert.equal(guideSeed(true),1);assert.equal(guideSeed(false),0);
  assert.ok(GUIDE_HANDOFF_TICKS<=8);
  assert.equal(guideRetired(100,108),false);assert.equal(guideRetired(108,108),true);
  // Caminar hacia el objetivo: la elevación es la misma a 200 y a 35 bloques (constante, no hay fórmula por distancia).
  const m=molang();assert.equal(m.match(/v\.pitch=/g).length,2);assert.ok(m.includes('v.pitch=v.pitch-5*(1-v.e)'));
});
