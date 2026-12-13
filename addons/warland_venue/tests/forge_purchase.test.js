import test from 'node:test';import assert from 'node:assert/strict';
import {makeForgePlan,makeDaggersForgePlan,sameItem} from '../src/equipment/ForgePlan.js';
import {assertForgeRecord} from '../src/equipment/ForgeRecovery.js';
import {FORGE_FUEL,FORGE_RECEIPT,withForgeFuel,applyPurchase,recoverPurchase,retryPurchase,assertPurchase} from '../src/equipment/ForgePurchase.js';
const clone=x=>structuredClone(x),item=(typeId,amount=1)=>({typeId,amount,metadata:{name:'original',properties:{}}});
function fixture(recipe='scythe'){
 const slots=Array(36).fill(null);slots[0]=item(recipe==='daggers'?'minecraft:stick':'minecraft:netherite_axe',recipe==='daggers'?2:1);
 slots[3]=item('warland_meteor:dark_ingot',5);slots[8]=item(FORGE_FUEL.typeId,1);slots[17]=item(FORGE_FUEL.typeId,4);
 const output=item('warland_meteor:'+(recipe==='daggers'?'shadow_daggers':'void_scythe'));output.metadata.properties[FORGE_RECEIPT]='purchase-1';
 const legacy=recipe==='daggers'?makeDaggersForgePlan(slots,output,slots.flatMap((x,i)=>x?[]:[i])):makeForgePlan('scythe',0,slots,output);
 const record={schema:2,id:'purchase-1',playerId:'p',sample:false,stage:'prepared',applied:0,plan:withForgeFuel(legacy,slots)};
 return {slots,record,legacy};
}
test('Combustible común: dos polvos repartidos, precio exacto y esquema antiguo intacto',()=>{
 const {record,legacy,slots}=fixture();assertPurchase(record);assert.equal(FORGE_FUEL.count,2);
 assert.deepEqual(record.plan.changes.map(c=>c.slot),[3,8,17,0]);assert.equal(record.plan.changes[2].after.amount,3);
 assert.throws(()=>assertForgeRecord({...record,schema:1}));assertForgeRecord({...record,schema:1,plan:legacy});
 slots[8]=null;slots[17].amount=1;assert.throws(()=>withForgeFuel(legacy,slots),/materials/);slots[17]=null;assert.throws(()=>withForgeFuel(legacy,slots),/materials/);
});
test('Recibo estricto: rechaza coste de combustible, metadata, duplicado y salida sin identidad',()=>{
 for(const change of [r=>r.plan.changes[2].after.amount=2,r=>r.plan.changes[2].after.metadata.name='otro',r=>r.plan.changes[1].slot=0,r=>r.plan.changes.at(-1).after.metadata.properties={},r=>r.applied=99,r=>r.sample='yes']){
  const record=JSON.parse(JSON.stringify(fixture().record));change(record);assert.throws(()=>assertPurchase(record));
 }
});
test('Cada mezcla before/after reanuda una sola vez, incluido guardado fuera de orden; Dagas y conversión',()=>{
 for(const recipe of ['scythe','daggers'])for(let mask=0;mask<16;mask++){
  const {slots,record}=fixture(recipe);record.stage='applying';record.applied=2;
  record.plan.changes.forEach((c,i)=>{if(mask&(1<<i))slots[c.slot]=clone(c.after);});
  let saved,writes=0;const io={read:i=>slots[i],write:c=>{writes++;slots[c.slot]=clone(c.after);},save:r=>{assertPurchase(r);saved=clone(r);}};
  const result=recoverPurchase(record,io);
  if(mask===0){assert.equal(result.stage,'aborted');assert.equal(writes,0);}
  else{assert.equal(result.stage,'committed');for(const c of record.plan.changes)assert.ok(sameItem(slots[c.slot],c.after));}
  const once=writes;assert.equal(recoverPurchase(result,io),result);assert.equal(writes,once);assert.deepEqual(saved,result);
 }
});
test('Tercer estado bloquea antes de escribir cualquier ranura, sin devolución especulativa',()=>{
 for(const index of [0,1,2,3]){
  const {slots,record}=fixture();slots[record.plan.changes[0].slot]=clone(record.plan.changes[0].after);slots[record.plan.changes[index].slot]=item('minecraft:diamond',64);
  const before=clone(slots);let writes=0;
  const result=recoverPurchase(record,{read:i=>slots[i],write:()=>writes++,save:()=>{}});
  assert.equal(result.stage,'conflict');assert.equal(writes,0);assert.deepEqual(slots,before);
 }
});
test('Cortes antes/después de cada escritura/guardado: recuperación conocida sin doble cobro',()=>{
 for(const after of [false,true])for(let stop=1;stop<=13;stop++){
  const {slots,record}=fixture();let saved,calls=0;
  const mutation=fn=>{calls++;if(calls===stop&&!after)throw Error('cut');fn();if(calls===stop&&after)throw Error('cut');};
  try{applyPurchase(record,{read:i=>slots[i],write:c=>mutation(()=>{slots[c.slot]=clone(c.after);}),save:r=>mutation(()=>{saved=clone(r);})});}catch{}
  if(!saved){for(const c of record.plan.changes)assert.ok(sameItem(slots[c.slot],c.before));continue;}
  const result=recoverPurchase(saved,{read:i=>slots[i],write:c=>{slots[c.slot]=clone(c.after);},save:r=>{saved=clone(r);}});
  assert.ok(['committed','aborted'].includes(result.stage));
  for(const c of record.plan.changes)assert.ok(sameItem(slots[c.slot],result.stage==='committed'?c.after:c.before));
 }
});
test('Recibo terminado no reinterpreta movimientos legítimos posteriores ni vuelve a cobrar',()=>{
 const {slots,record}=fixture();const io={read:i=>slots[i],write:c=>{slots[c.slot]=clone(c.after);},save:()=>{}};
 const result=applyPurchase(record,io);slots.fill(null);
 assert.equal(recoverPurchase(result,{read:()=>{throw Error('No inspeccionar operación terminada');},write:()=>{throw Error('No escribir');},save:()=>{throw Error('No guardar');}}),result);
});

test('Revisión explícita: conflicto desconocido no escribe; restaurar ranuras nativas permite recuperar una sola vez',()=>{
 const {slots,record}=fixture();record.visitId='visit-A';assertPurchase(record);
 slots[3]=clone(record.plan.changes[0].after);slots[0]=item('minecraft:diamond',3);
 let writes=0;const io={read:i=>slots[i],write:c=>{writes++;slots[c.slot]=clone(c.after);},save:r=>assertPurchase(r)};
 const conflict=recoverPurchase(record,io);assert.equal(conflict.stage,'conflict');assert.equal(writes,0);
 assert.equal(retryPurchase(conflict,io),conflict);assert.equal(writes,0);
 slots[0]=clone(record.plan.changes.at(-1).before);
 const done=retryPurchase(conflict,io);assert.equal(done.stage,'committed');assert.equal(done.visitId,'visit-A');
 const count=writes;retryPurchase(done,io);assert.equal(writes,count);
});
