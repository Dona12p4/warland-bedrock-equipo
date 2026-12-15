import vm from 'node:vm';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base='packs/behavior_packs/WARLAND_Venue_BP/scripts/equipment/';
const file=k=>fs.readFileSync(base+k+'.js','utf8').replaceAll('\r','').replace(/^import .*$/gm,'').replaceAll('export ','');
const lib=vm.runInNewContext(['ForgePlan','ForgeRecovery','ForgePurchase'].map(file).join('\n')+'\n;({ASSEMBLY_RECIPES,makeAssemblyPlan,FORGE_RECIPES,makeForgePlan,withForgeFuel,applyPurchase,retryPurchase,recoverPurchase,FORGE_RECEIPT})');
function scenario(count,op,progress=0) {
 const def=lib.FORGE_RECIPES.astral_light_helmet;
 const item=(typeId,amount=1,properties={})=>({typeId,amount,metadata:{properties}});
 const bag=[item(def.baseId),item(def.materialId),item(def.materialId,count),item('minecraft:blaze_powder',2),null,null];
 const out=item(def.outputId,1,{[lib.FORGE_RECEIPT]:'t1'});
 const plan=lib.withForgeFuel(lib.makeForgePlan('astral_light_helmet',0,bag,out),bag);
 let latest={schema:2,id:'t1',playerId:'sample',stage:'prepared',applied:0,sample:true,plan};
 let frozen=false, countWritten=0, recovering=false;
 const changed=[],beforeSlots=[];
 const port={read:i=>{if(frozen) throw Error('interruption');return bag[i]},
 save:r=>{latest=r;beforeSlots.push(r.applied)},
 write:c=>{if(op==='deliveryFail'&&c.slot===0)throw Error('delivery failed');
  if(op.startsWith('before')&&countWritten===progress){frozen=true;throw Error('interrupted before payment')}
  bag[c.slot]=c.after;changed.push(c.slot);countWritten++;
  if(!recovering&&!op.startsWith('before')&&op!=='deliveryFail'&&countWritten===progress+1){frozen=true;throw Error('interruption')}
 }};
 try {lib.applyPurchase(latest,port)}catch(e){if(!frozen&&op!=='deliveryFail')throw e}
 frozen=false;recovering=true;
 if(op.startsWith('before') || op==='afterRetry' || op==='afterRestock'){
  bag[4]=bag[0];bag[0]=null;
  latest=JSON.parse(JSON.stringify(lib.recoverPurchase(latest,port)));
  assert.equal(latest.stage,'conflict');
  bag[0]=bag[4];bag[4]=null;
  const c=plan.changes[progress];
  if(op==='beforeMove'||op==='afterRestock')bag[c.slot]=op==='afterRestock'?c.before:c.after;
  op=op==='beforeMove'?'changedBefore':op==='afterRestock'?'changedAfter':'normal';
 }
 if(op==='overpaid'||op==='legacy'){
  const c=plan.changes[progress];
  if(op==='overpaid')bag[c.slot]=item(def.materialId,count-2);
  bag[4]=bag[0];bag[0]=null;
  latest=JSON.parse(JSON.stringify(lib.recoverPurchase(latest,port)));
  assert.equal(latest.stage,'conflict');
  if(op==='legacy')delete latest.cursorState;
  bag[0]=bag[4];bag[4]=null;
  if(op==='overpaid')bag[c.slot]=c.before;
  op='changedAfter';
 }
 if(op==='tamper'){
  bag[4]=bag[0];bag[0]=null;
  latest=lib.recoverPurchase(latest,port);
  assert.equal(latest.stage,'conflict');
  bag[0]=bag[4];bag[4]=null;
  bag[5]=item(def.materialId);
  bag[2]=count===1?null:item(def.materialId,count-1);
 }
 if(op==='direct'){bag[5]=bag[3];bag[3]=null}
 let error;
 try{latest=lib.retryPurchase(latest,port)}catch(e){error=String(e)}
 return {count,op,progress,stage:latest.stage,applied:latest.applied,changes:changed,checkpoints:beforeSlots,delivered:bag.filter(x=>x?.typeId===out.typeId).length,error};
}
const cases=[scenario(4,'overpaid',1),scenario(1,'legacy',1),scenario(1,'beforeMove',1),scenario(4,'beforeMove',1),scenario(1,'beforeMove',2),
 scenario(1,'beforeRetry',1),scenario(1,'afterRetry',1),scenario(1,'afterRestock',1),scenario(1,'tamper'),scenario(4,'tamper'),scenario(1,'direct'),scenario(1,'deliveryFail'),...[0,1,2,3].map(i=>scenario(1,'normal',i))];
for(const x of cases){
 if(x.op==='normal'){
  assert.equal(x.delivered,1);assert.equal(x.stage,'committed');assert.equal(x.changes.length,4);
  assert(x.checkpoints.every((p,i,a)=>!i || a[i-1]<=p),JSON.stringify(x));
 }else if(x.op==='deliveryFail'){
  assert.equal(x.delivered,0);assert.equal(x.applied,3);assert(x.error);
 }else{
  assert.equal(x.stage,'conflict',JSON.stringify(x));assert.equal(x.delivered,0);
  assert.equal(x.changes.length,x.op==='changedBefore'?x.progress:x.op==='changedAfter'?x.progress+1:1);
 }
}
console.log('PASS: partial receipts, full and split stacks, fuel conflict, every interrupted write and no duplicate items');
for (const recipe of ['daggers','chitin_staff']) {
 for (const freed of [true,false]) {
  const spec=lib.ASSEMBLY_RECIPES[recipe];
  const stacks=Array(36).fill(null);
  spec.ingredients.forEach((v,i)=>stacks[i]={typeId:v.typeId,amount:v.count+(freed?0:2),metadata:{}});
  stacks[2]={typeId:'minecraft:blaze_powder',amount:3,metadata:{}};
  const gift={typeId:spec.outputId,amount:1,metadata:{properties:{[lib.FORGE_RECEIPT]:'s1'}}};
  const plan=lib.withForgeFuel(lib.makeAssemblyPlan(recipe,stacks,gift,[3]),stacks);
  assert.equal(plan.baseSlot,freed?0:3);
  for(let stop=0;stop<plan.changes.length;stop++){
   const live=stacks.slice(), saved=[], writes=[];
   let blocked=false;
   const io={read:i=>{if(blocked)throw Error('power cut');return live[i]},save:r=>saved.push(r),
    write(c){live[c.slot]=c.after;writes.push(c.slot);if(writes.length===stop+1){blocked=true;throw Error('power cut')}}};
   assert.throws(()=>lib.applyPurchase({schema:2,id:'s1',playerId:'sample',stage:'prepared',sample:false,applied:0,plan},io),/power cut/);
   blocked=false;
   const result=lib.recoverPurchase(saved.at(-1),io);
   assert.equal(result.stage,'committed');
   assert.equal(lib.recoverPurchase(saved.at(-1),io).stage,'committed');
   assert.equal(writes.length,plan.changes.length);
   assert.equal(new Set(writes).size,writes.length);
   assert.equal(live.filter(v=>v?.typeId===spec.outputId).length,1);
   assert.equal(live[2].amount,1);
   spec.ingredients.forEach((v,i)=>assert.equal(live.filter(x=>x?.typeId===v.typeId).reduce((n,v)=>n+v.amount,0),freed?0:2));
  }
 }
}
console.log('PASS: both assembly recipes recover once across every write using freed or empty slots');
