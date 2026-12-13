import test from 'node:test';
import assert from 'node:assert/strict';
import {SHADOW,shadowMotion,sweptCells,shadowHeading,shadowGroundBoost,passableForShadow,shadowHudText} from '../src/equipment/ShadowStep.js';
test('Paso Umbrío: arranque aditivo quieto/corriendo, techo horizontal y sin tocar Y',()=>{
 const origin={x:0,y:64,z:0},direction=shadowHeading(-90);
 for(const forward of [0,.3,.39,.5]){
  const m=shadowMotion(origin,origin,direction,0,0,{x:forward,y:-.7,z:0},true);
  assert.equal(m.kind,'move');assert.ok(m.impulse.x>0);assert.ok(m.impulse.x<=.45);assert.ok(forward+m.impulse.x<=.85+1e-9);assert.equal(m.impulse.y,0);
 }
 for(const v of [{x:-.3,y:0,z:0},{x:0,y:0,z:.6},{x:2,y:0,z:0}])assert.equal(shadowMotion(origin,origin,direction,0,2,v,true).kind,'stop');
 assert.equal(shadowMotion(origin,{...origin,x:4},direction,1,2,{x:.4,y:0,z:0},true).kind,'stop');
 assert.equal(shadowMotion(origin,origin,direction,0,12,{x:0,y:0,z:0},true).kind,'stop');
 assert.equal(shadowMotion(origin,origin,direction,0,0,{x:NaN,y:0,z:0},true).kind,'stop');
});
function simulate({drag=.546,ground=true,input=0,start=0}={}){
 const origin={x:0,y:64,z:0},p={...origin},v={x:start,y:0,z:0},direction=shadowHeading(-90),impulses=[];
 let travelled=0,at12=0,lastBoostDistance=0;
 for(let tick=0;tick<40;tick++){
  let impulse=0;
  if(tick<SHADOW.dashTicks){
   const m=shadowMotion(origin,p,direction,travelled,tick,v,ground);
   if(m.kind==='move'){impulse=m.impulse.x;assert.equal(m.impulse.y,0);if(impulse>.001){impulses.push(impulse);lastBoostDistance=travelled;}}
  }
  v.x=v.x*drag+impulse+input;p.x+=v.x;travelled+=Math.abs(v.x);if(tick===11)at12=travelled;
 }
 return {at12,at40:travelled,impulses,lastBoostDistance};
}
test('Paso Umbrío: modelo suelo quieto cerca4, sprint con aporte y cese según recorrido real',()=>{
 const still=simulate(),sprint=simulate({input:.13,start:.3}),baseline=.3;
 assert.ok(still.at40>3.5&&still.at40<4.5);assert.ok(still.at12>3.5&&still.at12<4.5);
 assert.ok(sprint.impulses[0]>.3);assert.ok(sprint.impulses.length>1);assert.ok(sprint.lastBoostDistance<4);
 assert.ok(still.lastBoostDistance<4);assert.ok(sprint.at40>baseline); // Seguir andando no es distancia atribuible al dash.
});
test('Paso Umbrío: aire/hielo/agua son impulso único y no amplifican cola con refuerzos',()=>{
 for(const drag of [.91,.8]){
  const m=simulate({drag,ground:false});assert.equal(m.impulses.length,1);assert.equal(m.impulses[0],.39);
  assert.ok(m.at40<4.4);
 }
 const airRun=simulate({drag:.91,ground:false,start:.3});assert.equal(airRun.impulses.length,1);assert.ok(airRun.impulses[0]>0&&airRun.impulses[0]<=.25+1e-9);
});
test('Paso Umbrío: reconoce apoyo real resbaladizo; el input no se etiqueta como hielo',()=>{
 const base={onGround:true,inWater:false,flying:false,gliding:false,blocks:['minecraft:grass_block']};assert.equal(shadowGroundBoost(base),true);
 for(const id of ['ice','packed_ice','blue_ice','frosted_ice'])assert.equal(shadowGroundBoost({...base,blocks:['minecraft:'+id]}),false);
 for(const prop of ['inWater','flying','gliding'])assert.equal(shadowGroundBoost({...base,[prop]:true}),false);
 for(const blocks of [undefined,[],['warland:unknown'],Array(17).fill('minecraft:grass_block')])assert.equal(shadowGroundBoost({...base,blocks}),false);
 const origin={x:0,y:64,z:0},direction=shadowHeading(-90);
 for(const forward of [.3,.4,.5]){const m=shadowMotion(origin,origin,direction,1,2,{x:forward,y:0,z:0},true);assert.equal(m.kind,'move');assert.ok(m.impulse.x>0);}
});
test('Paso Umbrío: corredor incluye esquinas y cabeza sin incluir suelo de apoyo',()=>{
 const body={center:{x:.9,y:64.9,z:.9},extent:{x:.3,y:.9,z:.3}};
 const cells=sweptCells(body,{x:.35,y:0,z:.35});
 assert.deepEqual([...new Set(cells.map(c=>c.y))],[64,65]);
 for(const [x,z] of [[0,0],[1,0],[0,1],[1,1]])assert.ok(cells.some(c=>c.x===x&&c.z===z));
 assert.throws(()=>sweptCells(body,{x:4,y:0,z:0}),/Volumen/);
 assert.throws(()=>sweptCells({...body,extent:{x:10,y:1,z:1}},{x:0,y:0,z:0}),/Volumen/);
});
test('Paso Umbrío: natural sin colisión pasa; sólidos, waterlogged y descargados frenan',()=>{
 const block=(typeId,other={})=>({typeId,isAir:false,isLiquid:false,...other});
 for(const id of ['minecraft:seagrass','minecraft:tall_grass','minecraft:poppy','minecraft:carrots'])assert.equal(passableForShadow(block(id)),true);
 assert.equal(passableForShadow(block('minecraft:water',{isLiquid:true})),true);
 assert.equal(passableForShadow(block('minecraft:air',{isAir:true})),true);
 for(const id of ['minecraft:stone','minecraft:glass_pane','minecraft:oak_fence','minecraft:stone_slab','minecraft:oak_door','minecraft:unknown'])assert.equal(passableForShadow(block(id,{isWaterlogged:true})),false);
 assert.equal(passableForShadow(undefined),false);
});
test('Paso Umbrío: HUD informa recarga y control sin chat',()=>{
 assert.match(shadowHudText(5),/5 s/);assert.match(shadowHudText(0),/Listo.*Usar/);
 assert.match(shadowHudText(8,'Interrumpido'),/Interrumpido.*8 s/);
});

test('Paso Umbrío: yaw permanece horizontal mirando arriba/abajo y rechaza NaN',()=>{
 assert.deepEqual(shadowHeading(0),{x:-0,y:0,z:1});
 assert.ok(Math.abs(shadowHeading(-90).x-1)<1e-9);assert.ok(Math.abs(shadowHeading(90).x+1)<1e-9);
 assert.equal(shadowHeading(NaN),undefined);
});

test('Ventana de cinco segundos y doce de recarga por reloj persistente, incluidos registros anteriores',async()=>{
 const {shadowPhase}=await import('../src/equipment/ShadowStep.js');
 const cd={started:1000,expires:18000};
 assert.deepEqual(shadowPhase(cd,5999),{phase:'active',seconds:1});
 assert.deepEqual(shadowPhase(cd,6000),{phase:'cooldown',seconds:12});
 assert.deepEqual(shadowPhase(cd,17999),{phase:'cooldown',seconds:1});
 assert.deepEqual(shadowPhase(cd,18000),{phase:'ready',seconds:0});
 assert.deepEqual(shadowPhase({started:1000,expires:6000},4000),{phase:'cooldown',seconds:2});
});

test('Un dash activo permite girar con su inercia anterior y conserva el límite frente a empujes ajenos',()=>{
 const at={x:0,y:64,z:0},north=shadowHeading(180),east=shadowHeading(-90);
 const move=v=>shadowMotion(at,at,east,0,0,v,true,north);
 const turned=move({x:0,y:0,z:-.5});assert.equal(turned.kind,'move');assert.ok(turned.impulse.x>0);
 assert.equal(move({x:0,y:0,z:.55}).kind,'stop');
});
