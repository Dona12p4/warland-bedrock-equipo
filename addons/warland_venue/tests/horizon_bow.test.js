import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceFlight,matchingArrow,shouldApplyAnchor,readGravity} from '../src/equipment/HorizonFlight.js';
import {BOW,bowHudText} from '../src/config/HorizonBow.js';
import {FORGE_RECIPES,makeForgePlan} from '../src/equipment/ForgePlan.js';
import {assertForgeRecord} from '../src/equipment/ForgeRecovery.js';
import {remainingCooldown,reserveCooldown} from '../src/equipment/Cooldowns.js';
const point=x=>({x,y:0,z:0});
test('Horizonte mide recorrido acumulado; volver al origen también agota los 40 bloques',()=>{
  let result=advanceFlight(point(0),point(20),0);assert.equal(result.reduced,true);
  result=advanceFlight(point(20),point(0),result.travelled);assert.deepEqual(result,{travelled:40,reduced:false});
  assert.equal(advanceFlight(point(0),point(39.99),0).reduced,true);
  assert.throws(()=>advanceFlight(point(0),point(NaN),0));
});
test('Horizonte atribuye solo una flecha, con dueño, dimensión y ventana temporal coincidentes',()=>{
  const r={owner:'player',tick:10,dimension:'overworld',origin:point(0)},a={...r,id:'one'};
  assert.equal(matchingArrow(r,[a]),'one');
  for(const change of [{owner:'other'},{tick:13},{dimension:'nether'},{origin:point(5)},{owner:''}])assert.equal(matchingArrow(r,[{...a,...change}]),undefined);
  assert.equal(matchingArrow(r,[a,{...a,id:'two'}]),undefined);
  assert.equal(matchingArrow(r,[a,{...a,id:'other',owner:'other'}]),'one');
});
test('Anclaje nunca acumula ni rebaja Lentitud ajena; guarda exactamente gravedad original',()=>{
  assert.equal(shouldApplyAnchor(undefined,6),true);
  assert.equal(shouldApplyAnchor({amplifier:0,duration:1},6),true);
  assert.equal(shouldApplyAnchor({amplifier:2,duration:6},6),false);
  assert.equal(shouldApplyAnchor({amplifier:3,duration:1},6),false);
  assert.equal(readGravity('{"schema":1,"original":0.049999997}'),.049999997);
  assert.throws(()=>readGravity('{"schema":2,"original":0.05}'));
});
test('Anclaje persiste una fecha de expiración y HUD muestra segundos restantes sin rearmar',()=>{
  const props=new Map(),store={getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v)};
  reserveCooldown(store,BOW.cooldownKey,100000,BOW.cooldownMs);
  assert.equal(remainingCooldown(props.get(BOW.cooldownKey),105000),9000);
  assert.throws(()=>reserveCooldown(store,BOW.cooldownKey,105000,BOW.cooldownMs));
  assert.equal(bowHudText(9),'§b[Disparo de Anclaje: 9s]');
});
test('Receta del arco cobra exactamente un lingote y conserva el diario de forja existente',()=>{
  const r=FORGE_RECIPES.bow,item=(id,amount=1)=>({typeId:id,amount,metadata:{name:'muestra',enchants:['power']}});
  const slots=[item(r.baseId),item(r.materialId,2)],plan=makeForgePlan('bow',0,slots,item(r.outputId));
  assert.equal(plan.changes[0].after.amount,1);assert.equal(plan.changes.at(-1).after.typeId,BOW.id);
  assert.doesNotThrow(()=>assertForgeRecord({schema:1,id:'bow',playerId:'p',stage:'prepared',applied:0,plan}));
  assert.throws(()=>assertForgeRecord({schema:1,id:'bow',playerId:'p',stage:'prepared',applied:0,plan:{...plan,recipe:'toString'}}));
});
