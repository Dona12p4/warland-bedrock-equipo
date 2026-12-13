import test from 'node:test';
import assert from 'node:assert/strict';
import {formationContactTick,formationOrder,FORMATION_BODY_BOUNDS,FORMATION_CAMERA_SETTLE_TICKS,formationCameraReleaseTick} from '../src/events/meteor/ImpactFormation.js';
import {impactTick,visualPositionForEvent} from '../src/events/meteor/PresentationPlan.js';
import {adaptiveCraterPlan} from '../src/events/meteor/AdaptiveCraterPlan.js';
import {craterSurveyCells} from '../src/events/meteor/CraterSurvey.js';
import {keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';

const variant={impactV3:true,fallHeight:120,sceneWarmupTicks:40,visualOffsetY:6};
const points=[{x:0,y:12,z:0},{x:0,y:8,z:0},{x:0,y:0,z:0},{x:7,y:8,z:0},{x:-7,y:0,z:0},{x:0,y:-3,z:0}];

test('Formación: bounds derivados recuperan origen geométrico R3 sin duplicar offset6',()=>{
 assert.deepEqual(FORMATION_BODY_BOUNDS,{min:{x:-4,y:0,z:-4},max:{x:4,y:9,z:5}});
 const position=visualPositionForEvent({...variant,center:{x:0,y:0,z:0}},impactTick(variant)+20);
 assert.equal(position.y+FORMATION_BODY_BOUNDS.min.y,0);
 assert.equal(position.y+FORMATION_BODY_BOUNDS.max.y,9);
 assert.equal(FORMATION_CAMERA_SETTLE_TICKS,80);assert.equal(formationCameraReleaseTick(variant),180);
 assert.equal(formationCameraReleaseTick({...variant,sceneWarmupTicks:0}),140);
});

test('Formación: no retira un bloque inferior antes de su superior aunque la trayectoria lo cruce antes',()=>{
 const low={p:{x:-4,y:11,z:-5}},high={p:{x:-4,y:12,z:-5}},early={p:{x:0,y:12,z:0}},v={...variant,fallHeight:48};
 assert.equal(formationContactTick(low,v),98);assert.equal(formationContactTick(high,v),100);
 const ordered=formationOrder([low,high,early],v);
 assert.deepEqual(ordered,[early,high,low]);
 let cursor=0;
 while(cursor<ordered.length&&formationContactTick(ordered[cursor],v)<=99)cursor++;
 assert.equal(cursor,1,'El cursor espera al superior; no salta a la celda inferior ya elegible');
});

test('Formación: tiempos caracterizados de paso y halo a48/120/360bloques de altura',()=>{
 const expected=new Map([[48,[89,92,100,92,100,100]],[120,[96,97,100,100,100,100]],[360,[99,99,100,100,100,100]]]);
 for(const [fallHeight,ticks] of expected)
  assert.deepEqual(points.map(p=>formationContactTick({p},{...variant,fallHeight})),ticks);
 assert.deepEqual(points.map(p=>formationContactTick({p},{...variant,sceneWarmupTicks:0})),[56,57,60,60,60,60]);
 for(const p of points)assert.ok(formationContactTick({p},variant)<=impactTick(variant));
});

test('Formación: el barrido alcanza celdas cruzadas entre ticks y no espera a que coincida una posición exacta',()=>{
 const e={...variant,fallHeight:360,center:{x:0,y:0,z:0}},p={x:0,y:12,z:0};
 const before=visualPositionForEvent(e,98),after=visualPositionForEvent(e,99);
 assert.ok(before.y>p.y+1,'Antes del segmento el frente está sobre la celda');
 assert.ok(after.y<p.y+1,'Después del segmento el frente ya atravesó el techo de la celda');
 assert.equal(formationContactTick({p},e),99);
 assert.equal(formationContactTick({p:{x:-7,y:12,z:6}},e),impactTick(e),'El halo fuera de trayectoria se reserva al impacto');
});

test('Formación: ordenar conserva todos los destinos finales y metadatos; ningún before ni coordenada se duplican',()=>{
 const samples=new Map([...craterSurveyCells()].map(p=>[keyOf(p),{type:p.y<0?'minecraft:stone':'minecraft:air',states:{}}]));
 const planned=adaptiveCraterPlan(1,samples,undefined,true);
 const plan=planned.cells.map((c,i)=>({...c,before:samples.get(keyOf({...c.p,y:c.p.y+planned.centerOffsetY})),marker:i}));
 const original=structuredClone(plan),ordered=formationOrder(plan,variant);
 assert.notEqual(ordered,plan);assert.deepEqual(plan,original);assert.equal(ordered.length,plan.length);
 assert.equal(new Set(ordered.map(c=>keyOf(c.p))).size,ordered.length);
 assert.equal(ordered.filter(c=>c.after.type===IDS.core).length,24);
 assert.ok(ordered.every(c=>plan[c.marker]===c),'Solo cambia el orden; no fabrica celdas temporales de aire');
 for(let i=1;i<ordered.length;i++){
  const a=ordered[i-1],b=ordered[i],ta=formationContactTick(a,variant),tb=formationContactTick(b,variant);
  assert.ok(ta<=tb);if(ta===tb)assert.ok(a.p.y>=b.p.y);
 }
 assert.deepEqual(formationOrder(plan,variant),ordered,'La recuperación puede conservar un orden determinista');
});
