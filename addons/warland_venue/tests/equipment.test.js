import test from 'node:test';
import assert from 'node:assert/strict';
import {canAffectTarget,inCombatCone} from '../src/equipment/CombatPolicy.js';
import {reserveCooldown,remainingCooldown,canPayLight,AbilityClock} from '../src/equipment/Cooldowns.js';
const allowed={valid:true,self:false,sameDimension:true,protected:false};
test('Combate: sin restricciones de especie, mascotas ni PvP propias del arma',()=>{
  assert.equal(canAffectTarget(allowed).allowed,true);
  for(const override of [{protected:true},{self:true},{sameDimension:false},{valid:false}])assert.equal(canAffectTarget({...allowed,...override}).allowed,false);
  for(const oldFlags of [{hostile:false},{tamed:true},{player:true,regionalPvp:false}])assert.equal(canAffectTarget({...allowed,...oldFlags}).allowed,true);
});
test('Cono: detrás, encima del alcance, bordes y valores inválidos',()=>{
  const o={x:0,y:0,z:0},d={x:0,y:0,z:1};
  for(const p of [{x:0,y:0,z:4},{x:2,y:0,z:2}])assert.equal(inCombatCone(o,d,p,4,90),true);
  for(const p of [{x:0,y:0,z:-1},{x:3,y:0,z:1},{x:0,y:4,z:1},{x:NaN,y:0,z:0}])assert.equal(inCombatCone(o,d,p,4,90),false);
});
test('Recargas: copia, reconexión y datos corruptos nunca restauran disponibilidad',()=>{
  const values=new Map(),store={getDynamicProperty:k=>values.get(k),setDynamicProperty:(k,v)=>values.set(k,v)};
  reserveCooldown(store,'pulse',1000,12000);
  assert.throws(()=>reserveCooldown(store,'pulse',1001,12000));
  const saved=values.get('pulse');assert.equal(remainingCooldown(saved,6000),7000);
  assert.equal(remainingCooldown(saved,13000),0);
  assert.equal(remainingCooldown(saved,500),12500);
  for(const raw of [0,'{}','{"schema":1,"started":2,"expires":1}','{"schema":1,"started":0,"expires":900000}'])assert.throws(()=>remainingCooldown(raw,100));
});
test('Reserva: excepción posterior a escritura confirmada no vuelve a activar; pérdida se rechaza',()=>{
  let raw;const store={getDynamicProperty:()=>raw,setDynamicProperty:(_,v)=>{raw=v;throw Error('after write');}};
  assert.doesNotThrow(()=>reserveCooldown(store,'x',10,12000));
  assert.throws(()=>reserveCooldown(store,'x',11,12000));
  assert.throws(()=>reserveCooldown({getDynamicProperty:()=>undefined,setDynamicProperty:()=>{}},'x',10,12000));
});
test('Coste Luz: no rotura sorpresa en último uso ni exención silenciosa por irrompible',()=>{
  assert.equal(canPayLight(2017,2030,false),true);
  assert.equal(canPayLight(2018,2030,false),false);
  assert.equal(canPayLight(0,2030,true),false);
  assert.equal(canPayLight(-1,2030,false),false);
});
test('Reloj de sesión no retrocede',()=>{
  const c=new AbilityClock();assert.equal(c.now(100),100);assert.equal(c.now(90),100);assert.equal(c.now(110),110);
});
