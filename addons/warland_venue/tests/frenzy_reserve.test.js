import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateColossi} from '../src/core/Colossi.js';
import {enoughFrenzyTime,frenzyBudget,reserveFrenzy,retainsCoastalFinish} from '../src/core/FrenzyReserve.js';

const at={x:0,y:64,z:0};
function trip(){return {kind:'geode_colossus',duel:true,quick:true,frenzy:true,token:'durable',entityId:'actor',origin:at,position:at,dx:0,dz:1,distance:96,start:0,due:60000,phase:'walk',endAt:0,paid:3,owed:5,rewards:Array(10).fill(2),rocks:[],cursor:0};}
function hp(v){return {currentValue:v,effectiveMax:500,setCurrentValue(n){this.currentValue=n;return true;}};}
test('Frenesí · registro optativo, rechaza estados imposibles y conserva 2.3',()=>{
 const t=trip();
 const check=(delta,flag)=>validateColossi({schema:1,trip:{...t,...delta},disableFrenzy:flag});
 check({frenzy:undefined});check({frenzyStage:5});check({frenzy:undefined,duel:undefined},true);
 for(const x of [4,10,5.3,NaN,'5'])assert.throws(()=>check({frenzyStage:x}));
 assert.throws(()=>check({frenzy:undefined,frenzyStage:5}));
 assert.throws(()=>check({duel:undefined}));assert.throws(()=>check({},1));
});
test('Frenesí · reserva antes de curar, máximo histórico y pagos estables al recargar',()=>{
 for(const [before,expected,stage] of [[250,250,5],[249,250,5],[245,250,5],[199,209,6],[2,12,9]]){
   const t=trip(),h=hp(before);let checkpoint;
   const healed=reserveFrenzy(t,h,()=>{assert.equal(h.currentValue,before);checkpoint=structuredClone(t);},()=>2);
   assert.equal(healed,expected-before);assert.equal(h.currentValue,expected);
   assert.equal(checkpoint.frenzyStage,stage);assert.equal(checkpoint.paid,3);assert.equal(checkpoint.owed,5);
   for(const restored of [hp(before),h])assert.equal(reserveFrenzy(checkpoint,restored,assert.fail,()=>4),undefined);
 }
});
test('Frenesí · sin curación en cierre, retirada, escritura fallida, vida fuera de rango o rechazo del motor',()=>{
 for(const v of [1,251,NaN])assert.equal(reserveFrenzy(trip(),hp(v),assert.fail,()=>2),undefined);
 const t=trip(),h=hp(200);
 assert.throws(()=>reserveFrenzy(t,h,()=>{throw Error('lleno');},()=>1));assert.equal(t.frenzyStage,undefined);
 assert.equal(reserveFrenzy(t,h,assert.fail,()=>t.due),undefined);
 let now=59999;assert.equal(reserveFrenzy(t,h,()=>now++,()=>now),undefined);assert.equal(h.currentValue,200);
 h.setCurrentValue=()=>false;const rejected=trip();
 assert.equal(reserveFrenzy(rejected,h,()=>{},()=>2),0);
 assert.equal(rejected.frenzyStage,6);
});
test('Frenesí · reserva por especie y límite exacto de carga costera',()=>{
 for(const [kind,ticks] of Object.entries(frenzyBudget)){
   const t={...trip(),kind};
   assert.ok(enoughFrenzyTime(t,t.due-50*ticks));
   assert.ok(!enoughFrenzyTime(t,t.due-50*(ticks-1)));
 }
 const c={...trip(),kind:'coastal_crab'};
 assert.ok(retainsCoastalFinish(c,c.due-148*50));
 assert.ok(!retainsCoastalFinish(c,c.due-147*50));
});

import {frenzyVisual} from '../src/core/FrenzyReserve.js';
test('Ojos rojos · solo mientras avisa o combate, sin persistir el desenlace en registros nuevos ni antiguos',()=>{
 const current=trip();
 reserveFrenzy(current,hp(230),()=>{},()=>20);
 assert.equal(current.frenzyStage,5);assert.ok(!('frenzyBroken' in current));
 for(const t of [trip(),current,{...current,frenzyBroken:true}]){
   validateColossi({schema:1,trip:t});
   for(const base of [0,1,2,3]){
     assert.deepEqual([0,1,2,3,4,0].map(a=>frenzyVisual(t,base,a)),[0,4,28,32,16,0].map(n=>n+base));
     assert.equal(frenzyVisual(structuredClone(t),base,0),base);
   }
 }
 assert.equal(frenzyVisual({...trip(),frenzy:undefined},2,3),2);
 assert.throws(()=>validateColossi({schema:1,trip:{...trip(),frenzyBroken:true}}));
});

import {rememberWear,exceptionalGeode,recordFinishTime} from '../src/core/ColossusWear.js';
test('Desgaste · cura y recarga mantienen el máximo y el tono sin rearmar los ojos',()=>{
 for(const quick of [false,true]){
  const t={...trip(),quick,exceptional:true},writes=[],save=()=>writes.push(structuredClone(t));
  for(const value of [351,350,302,176,175,178,235])rememberWear(t,value,500,save);
  assert.deepEqual(writes.map(s=>s.wear),[1,2]);
  const h=hp(175);reserveFrenzy(t,h,save,()=>1);assert.equal(h.currentValue,185);
  const restored=JSON.parse(JSON.stringify(t));
  validateColossi({schema:1,trip:restored,disableFrenzy:true});
  rememberWear(restored,185,500,assert.fail);
  assert.equal(frenzyVisual(restored,3,0),203);
  assert.equal(frenzyVisual(restored,3,3),235);
  assert.equal(frenzyVisual(restored,3,4),219);
  assert.equal(frenzyVisual(trip(),3,0),3);
 }
 const t=trip();
 assert.throws(()=>rememberWear(t,30,500,assert.fail));assert.equal(t.wear,undefined);
 for(const bad of [{wear:3},{wear:0},{exceptional:true,kind:'astral_centipede'},{quick:false,frenzy:undefined},{quick:true,completedMs:700}]){
   assert.throws(()=>validateColossi({schema:1,trip:{...trip(),...bad}}));
 }
 validateColossi({schema:1,trip:{...trip(),quick:false,frenzy:undefined,duel:undefined}});
});
test('Maestría · una sola marca completa por vida, separada de ensayos y cierres por reloj',()=>{
 const t=trip();
 recordFinishTime(t,10,1,assert.fail);t.quick=false;
 recordFinishTime(t,9,1,assert.fail);recordFinishTime(t,10,t.due,assert.fail);
 recordFinishTime(t,10,46000,()=>validateColossi({schema:1,trip:t}));
 recordFinishTime(t,10,48000,assert.fail);assert.equal(t.completedMs,46000);
});
test('Geoda · excepcional una de diez al iniciar, únicamente en su especie',()=>{
 assert.equal(exceptionalGeode('geode_colossus',true,false,()=>.099999),true);
 assert.equal(exceptionalGeode('geode_colossus',true,false,()=>.1),undefined);
 assert.equal(exceptionalGeode('geode_colossus',true,true,assert.fail),true);
 assert.equal(exceptionalGeode('astral_centipede',true,true,assert.fail),undefined);
});

test('Frenesí repetible · un solo pago por reserva persistida, sin salto de fase y máximo de cinco curas',()=>{
 let t={...trip(),frenzyCycles:0,due:600000,quick:false},now=10;
 const h=hp(360);
 for(let n=1;n<=6;n++){
   const before=h.currentValue;
   const heal=reserveFrenzy(t,h,()=>validateColossi({schema:1,trip:t}),()=>now);
   assert.equal(heal,n<=5?10:0);assert.equal(h.currentValue-before,heal);
   assert.equal(t.frenzyCycles,n);assert.equal(t.frenzyStage,2);
   t=structuredClone(t);
   assert.equal(reserveFrenzy(t,h,assert.fail,()=>now),undefined);
   t.frenzyReadyAt=now+12000;now+=12000;
   assert.equal(reserveFrenzy(t,h,assert.fail,()=>now-1),undefined);
 }
 assert.equal(h.currentValue,410);assert.equal(t.owed,5);
 t={...trip(),frenzyCycles:0,wear:2};
 assert.equal(reserveFrenzy(t,hp(249),()=>{},()=>1),1);assert.equal(t.frenzyStage,5);assert.equal(t.wear,2);
 t.frenzyReadyAt=12001;
 assert.throws(()=>reserveFrenzy(t,hp(175),assert.fail,()=>12001));
 assert.equal(t.frenzyCycles,1);assert.equal(t.frenzyStage,5);assert.equal(t.frenzyReadyAt,12001);
 for(const patch of [{frenzyCycles:0},{frenzyCycles:-1},{frenzyReadyAt:-1},{frenzyStage:10}])
   assert.throws(()=>validateColossi({schema:1,trip:{...t,...patch}}));
});
