import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const src=k=>readFileSync(new URL('../packs/behavior_packs/WARLAND_BP/scripts/'+k+'.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
const ctx=vm.createContext({});
vm.runInContext(src('warland3/domain'),ctx);
const acct=(hp,balance=150)=>Object.assign(ctx.createAccount('visitor','visitante',false,balance),{maximumHealth:hp});
test('Paid and free quotes match every attainable health cap and the journal down to a single half',()=>{
 for(let hp=1;hp<=20;hp++)for(const free of [false,true]){
  const a=acct(hp),points=Math.min(20-hp,2),cost=free?0:50*points;
  const q=ctx.heartQuote(a,free);
  assert.equal(q.points,points);assert.equal(q.cost,cost);
  if(!points){assert.throws(()=>ctx.purchase(a,'heart',0,'max',cost),/diez/);assert.equal(a.balance,150);continue}
  const tx=ctx.purchase(a,'heart',0,'buy',free?0:undefined);
  assert.equal(a.balance,150-cost);assert.equal(tx.delta,-cost);assert.equal(tx.unitPrice,cost);assert.equal(tx.quantity,1);assert.equal(tx.healthPoints,points);
  assert.equal(a.spentShop,cost);assert.equal(a.maximumHealth,hp+points);
  assert.equal(a.sequence,1);assert.equal(a.pending.length,1);
  assert.throws(()=>ctx.purchase(a,'heart',0,'buy',cost));
  assert.equal(a.pending.length,1);assert.equal(a.balance,150-cost);
 }
});
test('Wrong prices and insufficient funds leave health, spending and balance untouched',()=>{
 for(const [hp,balance,amount] of [[19,49,50],[19,100,100],[18,100,50],[18,99,100]]){
  const a=acct(hp,balance),before=JSON.stringify(a);
  assert.throws(()=>ctx.purchase(a,'heart',0,'wrong',amount));
  assert.equal(JSON.stringify(a),before);
 }
 const a=acct(19,50);ctx.purchase(a,'heart',0,'last');assert.equal(a.balance,0);assert.equal(a.maximumHealth,20);
});
function counter(hp,free=false,change=()=>{}){
 const account=acct(hp),forms=[],messages=[],restored=[],row={id:'visitor'},ctxData={free};
 const p={id:row.id,isValid:true,playSound(){}};
 const c=vm.createContext({
  world:{afterEvents:{playerLeave:{subscribe(){}}}},freeBetaShop:()=>ctxData.free,isBeta:()=>true,inMarket:()=>true,
  updateWarcoinSidebar(){},ActionFormData:class{
   constructor(){this.buttons=[]}title(t){this.t=t;return this}body(b){this.b=b;return this}
   button(text){this.buttons.push(text);return this}
   async show(){forms.push(this);if(forms.length===2)change(account,ctxData);return {selection:forms.length===1?1:0}}
  }
 });
 for(const s of ['warland3/domain','market-sales'])vm.runInContext(src(s),c);
 c.configureMarket({ready:()=>true,persistPlayer(){},message:(p,msg)=>messages.push(msg),
  w3:{insurance:{unavailable:()=>null},ensure:()=>row,repo:{get:()=>structuredClone(account),mutate:(_,fn)=>fn(account)},health:{restore:(_,initial,value)=>restored.push(value)}}});
 return {forms,messages,restored,account,run:()=>c.showStall(p,0,()=>true)};
}
test('Stall lists, confirms, debits and restores exactly half a heart at 19, including free beta',async()=>{
 for(const free of [false,true]){
  const t=counter(19,free);await t.run();
  assert.equal(t.forms.length,2);assert.match(t.forms[0].buttons[1],/medio corazón/);
  assert.match(t.forms[0].buttons[1],/50 WC/);assert.match(t.forms[1].b,/medio corazón/);
  assert.match(t.forms[1].b,free?/Gratis en beta/:/50 WC/);
  assert.equal(t.account.balance,free?150:100);assert.equal(t.account.maximumHealth,20);
  assert.deepEqual(t.restored,[1]);assert.match(t.messages[0],/medio corazón/);
 }
 const t=counter(18);await t.run();assert.deepEqual(t.restored,[2]);assert.equal(t.account.balance,50);
});
test('A stale modal is rejected after a change of health, balance or free beta, including same-price changes',async()=>{
 for(const free of [true,false])for(const change of [a=>a.maximumHealth=18,a=>a.balance--,(_,c)=>c.free=!c.free]){
  const t=counter(19,free,change);await t.run();
  assert.equal(t.account.sequence,0);assert.equal(t.account.spentShop,0);assert.equal(t.restored.length,0);
  assert.match(t.messages[0],/cambió/);
 }
});
test('Admin confirmation and command use the same quote. A stale snapshot has no effect',()=>{
 const inventory=src('inventory-menu'),runtime=src('warland3/runtime');
 for(const free of [false,true])for(const stale of ['no','hp','balance','price']){
  const a=acct(19),msgs=[],rec=[],row={id:'visitor'},mode={free},p={};
  const c=vm.createContext({p,art:'',a,world:{getDynamicProperty:()=>true},freeBetaShop:()=>mode.free,updateWarcoinSidebar(){},
   ctx:{recordFor:()=>row,message:(_,msg)=>msgs.push(msg),persistPlayer(){}},
   health:{restore:(_,initial,value)=>rec.push(value)},repo:{get:()=>structuredClone(a),mutate:(_,f)=>f(a)},
   command:(name,desc,fn)=>c.handler=fn,confirm:(_,txt,fn)=>{c.confirmation=txt;c.accept=fn},
   performAction:(action,player,quote)=>{assert.equal(action,'corazon');c.handler(player,quote)}});
  vm.runInContext(src('warland3/domain'),c);
  vm.runInContext(inventory.slice(inventory.indexOf('function buyHeartRow('),inventory.indexOf('async function confirm(')),c);
  vm.runInContext(runtime.slice(runtime.indexOf("command('corazon'"),runtime.indexOf("command('seguro'")),c);
  const button=c.buyHeartRow(p,structuredClone(a));
  assert.match(button.text,/medio corazón/);button.run();assert.match(c.confirmation,free?/Gratis en beta/:/50 WC/);
  if(stale!=='no'){
   if(stale==='hp')a.maximumHealth=18;
   if(stale==='balance')a.balance=100;
   if(stale==='price')mode.free=!free;
   assert.throws(c.accept,/cambió/);assert.equal(a.spentShop,0);assert.equal(rec.length,0);continue;
  }
  c.accept();assert.deepEqual(rec,[1]);assert.match(msgs[0],/medio corazón/);
  assert.equal(row.coins,free?150:100);
 }
});

test('All three relevant book entries specify the same full and last-half tariff and free option',()=>{
 const lines=[src('guide-links'),src('bitacora-guide')].join('\n').split('\n');
 for(const id of ['market','insurance','mandate']){
  const title={market:'Tienda',insurance:'Seguro',mandate:'Primer Mandato'}[id];
  const row=lines.find(x=>x.trim().startsWith("['"+id+"','"+title+"',"));
  assert.ok(row,id);
  assert.match(row,/100 WC/);assert.match(row,/50 WC/);assert.match(row,/medio/);assert.match(row,/gratuita/);assert.match(row,/solo en (la )?beta/i);
 }
});

test('Half points in profile and health menu use a comma and singular labels',()=>{
 for(let h=1;h<=20;h++){
  assert.equal(ctx.heartCount(h,true),String(h/2).replace('.',','));
  assert.ok(ctx.heartCount(h,true).length<=3);
 }
 assert.equal(ctx.heartCount(1),'medio corazón');assert.equal(ctx.heartCount(2),'un corazón');
 assert.equal(ctx.heartCount(19),'9,5 corazones');
});
test('Export distinguishes even free half purchases without assuming old prices or changing lot counts',()=>{
 const report=readFileSync(new URL('../tools/reporting/build-report.mjs',import.meta.url),'utf8');
 const c=vm.createContext({text:String});
 vm.runInContext(report.slice(report.indexOf('const concepts='),report.indexOf('const transactionRows=')),c);
 for(const price of [0,undefined]){
  const a=acct(19),b=acct(18);
  assert.equal(c.movementLabel(ctx.purchase(a,'heart',0,'half',price)),'Medio corazón');
  assert.equal(c.movementLabel(ctx.purchase(b,'heart',0,'full',price)),'Un corazón');
  const tx=ctx.purchase(b,'insurance',0,'policy',price);
  assert.equal(c.movementLabel(tx),'Compra de seguro');assert.equal('healthPoints' in tx,false);
 }
 assert.equal(c.movementLabel({kind:'heart_purchase',unitPrice:50}),'Compra de corazón');
 assert.match(c.rateLabel(ctx.shopPrices()),/seguro 40 WC · corazón 100 WC · medio corazón 50 WC/);
 assert.match(c.rateLabel({insurance:20,heart:120}),/corazón 120 WC$/);
 assert.doesNotMatch(c.rateLabel(null),/100|50|undefined/);
});

test('Unavailable insurance has no price or payment prompt and leaves the account untouched',async()=>{
 for(const [free,why] of [[true,'No necesario'],[false,'No disponible'],[false,'En prueba']]){
  const a=acct(20),p={isValid:true,id:'visitor'},forms=[],msgs=[],reason=why+' hoy.';
  const c=vm.createContext({inMarket:()=>true,freeBetaShop:()=>free,isBeta:()=>true,world:{afterEvents:{playerLeave:{subscribe(){}}}},
   ActionFormData:class{
    buttons=[];title(){return this}body(){return this}button(t){this.buttons.push(t);return this}
    async show(){forms.push(this);return {selection:0}}
   }});
  for(const s of ['warland3/domain','market-sales'])vm.runInContext(src(s),c);
  c.configureMarket({ready:()=>true,w3:{ensure:()=>p,repo:{get:()=>a},insurance:{unavailable:()=>({title:why,reason})}},message:(p,m)=>msgs.push(m)});
  await c.showStall(p,0,()=>true);
  assert.equal(forms.length,1);assert.ok(forms[0].buttons[0].endsWith(why));
  assert.doesNotMatch(forms[0].buttons[0],/40 WC|Gratis/);assert.ok(msgs[0].includes(reason));assert.equal(a.sequence,0);
 }
});
test('Admin insurance quote cannot turn from free to paid on confirm',()=>{
 const inventory=src('inventory-menu'),a=acct(19),p={},blocked={title:'No necesario',reason:'Ya conservas todo.'};
 let free=true,charged=0,denied=false;
 const c=vm.createContext({ctx:{w3:{insurance:{unavailable:()=>denied?blocked:null}}},W3:{insurancePrice:40},
  freeBetaShop:()=>free,confirm:(_,txt,fn)=>{c.accept=fn},performAction:()=>charged++});
 vm.runInContext(inventory.slice(inventory.indexOf('function buyInsuranceRow('),inventory.indexOf('async function confirm(')),c);
 const button=c.buyInsuranceRow(p,a);assert.match(button.text,/Gratis/);button.run();
 free=false;assert.throws(c.accept,/precio cambió/);assert.equal(charged,0);
 assert.match(c.buyInsuranceRow(p,a).text,/40 WC/);denied=true;
 assert.match(c.buyInsuranceRow(p,a).text,/No necesario/);
});
