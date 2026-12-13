import test from 'node:test';
import assert from 'node:assert/strict';
import {FORGE_RECIPES,DAGGERS_FORGE_RECIPE,makeForgePlan,makeDaggersForgePlan,canonical} from '../src/equipment/ForgePlan.js';
import {applyForge,recoverForge,assertForgeRecord} from '../src/equipment/ForgeRecovery.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const item=(typeId,amount=1,metadata={})=>({typeId,amount,metadata});
const stick=(n,metadata={})=>item('minecraft:stick',n,metadata);
const ingot=(n,metadata={})=>item('warland_meteor:dark_ingot',n,metadata);
const output=()=>item(DAGGERS_FORGE_RECIPE.outputId,1,{lore:['MUESTRA'],properties:{sample:'new'}});
function fixture(empty=false){
 const slots=Array(36).fill(null);slots[0]=stick(empty?64:2,{name:'Palo personal marcado',custom:17});slots[1]=ingot(64,{lore:['material']});
 const plan=makeDaggersForgePlan(slots,output(),empty?[2]:[]);
 // Un diario persistido se serializa: sus snapshots no son los objetos del inventario.
 return {slots,record:{schema:1,id:'daggers-1',playerId:'player-1',stage:'prepared',applied:0,plan:copy(plan)}};
}
test('Dagas: coste2 palos+2 Oscuridad, entregaúltima sin heredar metadata de los palos',()=>{
 const {slots,record}=fixture();const before=copy(slots);
 assert.deepEqual(record.plan.changes.map(c=>c.slot),[1,0]);
 assert.equal(record.plan.baseSlot,0);assert.equal(record.plan.changes[0].after.amount,62);
 assert.equal(record.plan.changes[1].before.amount,2);assert.deepEqual(record.plan.changes[1].after,output());
 assert.equal(record.plan.changes[1].after.metadata.name,undefined);assert.deepEqual(slots,before);
 assert.doesNotThrow(()=>assertForgeRecord(record));
});
test('Dagas: reparte ingredientes y conserva todos los sobrantes, metadatos y slots ajenos',()=>{
 const slots=Array(36).fill(null);slots[2]=stick(1,{a:1});slots[7]=stick(6,{b:2});slots[3]=ingot(1,{c:3});slots[19]=ingot(5,{d:4});slots[4]=item('minecraft:diamond',64);
 const before=copy(slots),plan=makeDaggersForgePlan(slots,output(),[]);
 assert.deepEqual(plan.changes.map(c=>c.slot),[7,3,19,2]);
 assert.deepEqual(plan.changes.find(c=>c.slot===7).after,stick(5,{b:2}));
 assert.deepEqual(plan.changes.find(c=>c.slot===19).after,ingot(4,{d:4}));
 assert.equal(plan.changes.find(c=>c.slot===3).after,null);assert.deepEqual(slots,before);
 const record={schema:1,id:'split',playerId:'p',stage:'prepared',applied:0,plan};assertForgeRecord(record);
 applyForge(record,{read:i=>slots[i],write:c=>{slots[c.slot]=copy(c.after);},save:()=>{}});
 assert.equal(slots[4].typeId,'minecraft:diamond');assert.equal(slots[2].typeId,DAGGERS_FORGE_RECIPE.outputId);
});
test('Dagas: inventario lleno admite salida en pila consumida pero nunca pisa sobrantes',()=>{
 const slots=Array.from({length:36},()=>item('minecraft:stone',64));slots[6]=stick(64);slots[20]=ingot(2);
 const plan=makeDaggersForgePlan(slots,output(),[]);assert.equal(plan.baseSlot,20);assert.equal(plan.changes.at(-1).slot,20);assert.equal(plan.changes[0].after.amount,62);
 slots[20]=ingot(64);const before=copy(slots);assert.throws(()=>makeDaggersForgePlan(slots,output(),[]),/incompatible/);assert.deepEqual(slots,before);
});
test('Dagas: hueco autorizado explícitamente; null filtrado no autoriza escribir sobre objetos ocultos',()=>{
 const {slots,record}=fixture(true);assert.equal(record.plan.baseSlot,2);assert.equal(record.plan.changes.at(-1).before,null);assertForgeRecord(record);
 assert.throws(()=>makeDaggersForgePlan(slots,output(),[]),/incompatible/);
 for(const empty of [[0],[36],[-1],[2,2],[2.5]])assert.throws(()=>makeDaggersForgePlan(slots,output(),empty),/changed/);
});
test('Dagas: falta de cada ingrediente o salida equivocada rechaza antes de mutar',()=>{
 for(const absent of [0,1]){
  const {slots}=fixture();slots[absent]=null;const before=copy(slots);
  assert.throws(()=>makeDaggersForgePlan(slots,output(),[8]),/materials/);assert.deepEqual(slots,before);
 }
 const {slots}=fixture();assert.throws(()=>makeDaggersForgePlan(slots,item('minecraft:diamond'),[]),/changed/);
 assert.throws(()=>makeDaggersForgePlan(slots,item(DAGGERS_FORGE_RECIPE.outputId,2),[]),/changed/);
});
test('Dagas: diario rechaza precios, salidas anticipadas, metadata alterada y ranuras duplicadas',()=>{
 const corruptions=[
  r=>r.plan.changes[0].after.amount++,
  r=>r.plan.changes[0].after.metadata.injected=true,
  r=>r.plan.changes[0].after.typeId='minecraft:stone',
  r=>r.plan.changes[0].before=null,
  r=>r.plan.changes.at(-1).after.typeId='minecraft:diamond_sword',
  r=>r.plan.changes.at(-1).after.amount=2,
  r=>r.plan.changes.at(-1).before=item('minecraft:diamond'),
  r=>r.plan.changes[0].slot=r.plan.baseSlot,
  r=>r.plan.changes.reverse(),
  r=>r.plan.baseSlot=4,
  r=>r.plan.recipe='constructor',
  r=>r.stage='committed',
 ];
 for(const mutation of corruptions){const {record}=fixture(true);mutation(record);assert.throws(()=>assertForgeRecord(record));}
});
test('Dagas: salida que reutiliza stack no puede borrar más ingredientes de los aprobados',()=>{
 const {record}=fixture();record.plan.changes.at(-1).before.amount=3;assert.throws(()=>assertForgeRecord(record),/Coste/);
});
test('Dagas: cada corte del diario/inventario recupera sin reconstruir ni reembolsar',()=>{
 for(const empty of [false,true])for(const after of [false,true]){
  const count=fixture(empty).record.plan.changes.length;
  for(let stop=1;stop<=3+count*2;stop++){
   const {slots,record}=fixture(empty);let saved,calls=0;
   const mutation=fn=>{calls++;if(calls===stop&&!after)throw Error('cut');fn();if(calls===stop&&after)throw Error('cut');};
   try{applyForge(record,{read:i=>slots[i],write:c=>mutation(()=>{slots[c.slot]=copy(c.after);}),save:r=>mutation(()=>{saved=copy(r);})});}catch{}
   const untouched=canonical(slots);
   if(saved){
    const next=recoverForge(saved,i=>slots[i]);assertForgeRecord(next);assert.equal(canonical(slots),untouched);
    if(next.stage==='committed')assert.equal(slots[next.plan.baseSlot].typeId,DAGGERS_FORGE_RECIPE.outputId);
    if(next.stage==='aborted')assert.deepEqual(slots,fixture(empty).slots);
    assert.equal(recoverForge(next,()=>{throw Error('Estado terminado no relee inventario');}),next);
   }
  }
 }
});
test('Dagas: material escrito sin entrega queda en conflicto, no crea arma ni repite coste',()=>{
 const {slots,record}=fixture();slots[1].amount=62;
 const snapshot=copy(slots),next=recoverForge(record,i=>slots[i]);assert.equal(next.stage,'conflict');assert.deepEqual(slots,snapshot);
 assert.equal(slots.some(i=>i?.typeId===DAGGERS_FORGE_RECIPE.outputId),false);
 assert.throws(()=>applyForge(next,{}),/ya iniciada/);
});
test('Dagas: cambio en ranura vacía reservada cancela antes del primer guardado',()=>{
 const {slots,record}=fixture(true);slots[record.plan.baseSlot]=item('minecraft:diamond');let writes=0;
 assert.throws(()=>applyForge(record,{read:i=>slots[i],write:()=>writes++,save:()=>writes++}),/cambió/);assert.equal(writes,0);
});
test('Forja anterior: los tres planes schema1 siguen aceptados y no se reordenan',()=>{
 for(const [id,r] of Object.entries(FORGE_RECIPES)){
  const slots=Array(36).fill(null);slots[9]=item(r.baseId);slots[2]=item(r.materialId,64);
  const plan=makeForgePlan(id,9,slots,item(r.outputId));assert.deepEqual(plan.changes.map(c=>c.slot),[2,9]);
  const record={schema:1,id:'old-'+id,playerId:'p',stage:'prepared',applied:0,plan},before=canonical(record);assertForgeRecord(record);assert.equal(canonical(record),before);
  assert.equal(recoverForge(record,i=>slots[i]).stage,'aborted');
 }
});
