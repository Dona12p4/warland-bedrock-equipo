import test from 'node:test';
import assert from 'node:assert/strict';
import {FORGE_RECIPES,makeForgePlan,proportionalDamage,canonical,sameItem} from '../src/equipment/ForgePlan.js';
import {applyForge,recoverForge,assertForgeRecord} from '../src/equipment/ForgeRecovery.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const item=(typeId,amount=1,metadata={})=>({typeId,amount,metadata});
function fixture(){
 const r=FORGE_RECIPES.scythe,slots=Array(36).fill(null);
 slots[0]=item(r.baseId,1,{name:'Familia',enchants:[{id:'sharpness',level:5}],damage:37});
 slots[4]=item(r.materialId,1,{lore:['regalo']});slots[17]=item(r.materialId,5);
 const output=item(r.outputId,1,copy(slots[0].metadata));
 const plan=makeForgePlan('scythe',0,slots,output);
 return {slots,record:{schema:1,id:'test-1',playerId:'player-1',stage:'prepared',applied:0,plan}};
}
test('Costes únicos: lanza 1 Luz; guadaña 3 Oscuridad',()=>{
 assert.equal(FORGE_RECIPES.spear.count,1);assert.equal(FORGE_RECIPES.scythe.count,3);
 assert.equal(FORGE_RECIPES.spear.baseId,'minecraft:netherite_spear');
});
test('Plan distribuye lingotes y conserva metadata del sobrante; pieza última',()=>{
 const {slots,record}=fixture();assert.deepEqual(record.plan.changes.map(c=>c.slot),[4,17,0]);
 assert.equal(record.plan.changes[0].after,null);assert.equal(record.plan.changes[1].after.amount,3);
 assert.equal(slots[17].amount,5);assert.equal(record.plan.changes[2].after.metadata.name,'Familia');
});
test('Inventario lleno no necesita hueco para entregar',()=>{
 const r=FORGE_RECIPES.spear,slots=Array.from({length:36},()=>item('minecraft:stone',64));
 slots[0]=item(r.baseId);slots[35]=item(r.materialId,64);
 const p=makeForgePlan('spear',0,slots,item(r.outputId));
 assert.equal(p.changes.length,2);assert.equal(p.changes[0].after.amount,63);assert.equal(p.changes[1].slot,0);
});
test('Material escaso, tipo incorrecto o ranura cambiada rechazan sin mutar',()=>{
 const {slots}=fixture(),before=copy(slots);slots[17]=null;const scarce=copy(slots);
 assert.throws(()=>makeForgePlan('scythe',0,slots,item(FORGE_RECIPES.scythe.outputId)),/materials/);assert.deepEqual(slots,scarce);
 assert.throws(()=>makeForgePlan('spear',0,before,item(FORGE_RECIPES.spear.outputId)),/changed/);
 assert.throws(()=>makeForgePlan('scythe',1,before,item(FORGE_RECIPES.scythe.outputId)),/changed/);
});
test('Desgaste proporcional exacto: no redondea ni repara',()=>{
 assert.equal(proportionalDamage(37,2031,2031),37);assert.equal(proportionalDamage(5,10,20),10);
 for(const values of [[1,3,2],[-1,10,10],[10,10,10],[0,0,10],[0,10,0]])assert.throws(()=>proportionalDamage(...values));
});
test('Huella estructural no depende del orden de propiedades ni usa isStackableWith',()=>{
 assert.equal(canonical({z:1,a:{b:2,c:3}}),canonical({a:{c:3,b:2},z:1}));
 assert.equal(sameItem(item('x',1,{name:'A'}),item('x',1,{name:'B'})),false);
});
test('Aplicación completa cobra una vez y recovery committed no inspecciona ni reconstruye',()=>{
 const {slots,record}=fixture();let saved;let writes=0;
 const result=applyForge(record,{read:i=>slots[i],write:c=>{writes++;slots[c.slot]=copy(c.after);},save:r=>{saved=copy(r);}});
 assert.equal(result.stage,'committed');assert.equal(writes,3);assert.equal(slots[17].amount,3);
 assert.equal(recoverForge(saved,()=>{throw Error('No se debe leer inventario de una operación terminada');}),saved);
 assert.throws(()=>applyForge(result,{}),/ya iniciada/);
});
test('Pieza/material cambió antes de intención: cero guardados y escrituras',()=>{
 const {slots,record}=fixture();slots[17].amount=4;let touched=0;
 assert.throws(()=>applyForge(record,{read:i=>slots[i],write:()=>touched++,save:()=>touched++}));assert.equal(touched,0);
});
test('Setter arroja después de aplicar: readback evita repetir la escritura',()=>{
 const {slots,record}=fixture();let writes=0;
 const result=applyForge(record,{read:i=>slots[i],write:c=>{writes++;slots[c.slot]=copy(c.after);throw Error('after');},save:()=>{}});
 assert.equal(result.stage,'committed');assert.equal(writes,3);
});
test('Cada corte antes/después de escritura de inventario o diario recupera sin tocar objetos',()=>{
 for(const after of [false,true])for(let stop=1;stop<=10;stop++){
  const {slots,record}=fixture();let saved,calls=0;
  const mutation=fn=>{calls++;if(calls===stop&&!after)throw Error('cut');fn();if(calls===stop&&after)throw Error('cut');};
  try{applyForge(record,{read:i=>slots[i],write:c=>mutation(()=>{slots[c.slot]=copy(c.after);}),save:r=>mutation(()=>{saved=copy(r);})});}catch{}
  const unchanged=copy(slots);
  if(saved){const recovered=recoverForge(saved,i=>slots[i]);assertForgeRecord(recovered);assert.deepEqual(slots,unchanged);
   if(recovered.stage==='committed')assert.equal(slots[0].typeId,FORGE_RECIPES.scythe.outputId);
   if(recovered.stage==='aborted')assert.equal(slots[0].typeId,FORGE_RECIPES.scythe.baseId);
   assert.equal(recoverForge(recovered,i=>slots[i]),recovered);
  }
 }
});
test('Mixto, tercer estado o progreso contradictorio bloquean sin reembolso',()=>{
 const {slots,record}=fixture();slots[4]=null;
 assert.equal(recoverForge(record,i=>slots[i]).stage,'conflict');
 slots[0]=item('minecraft:diamond_sword');assert.equal(recoverForge(record,i=>slots[i]).stage,'conflict');
 const other=fixture();other.record.applied=1;other.record.stage='applying';assert.equal(recoverForge(other.record,i=>other.slots[i]).stage,'conflict');
});
test('Registro rechazado: costes, ranuras duplicadas, esquema y tipo de salida corruptos',()=>{
 const changes=[r=>r.schema=2,r=>r.plan.changes[0].slot=0,r=>r.plan.changes[1].after.amount=4,r=>r.plan.changes[2].after.typeId='minecraft:diamond',r=>r.stage='committed'];
 for(const mutate of changes){const {record}=fixture();mutate(record);assert.throws(()=>assertForgeRecord(record));}
});
