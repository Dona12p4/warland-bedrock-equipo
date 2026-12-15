// Lab-only probe. Native stores, inventory and entity. UI input not simulated here.
import {world,system,GameMode,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {labATM as atm} from './components/warland_bp/main.js';
const checks=[],wait=n=>new Promise(r=>system.runTimeout(r,n));
function check(name,passed,detail){ checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+' '+JSON.stringify(detail)); }
system.runTimeout(async()=>{
 let p,other,e;
 const d=world.getDimension('overworld'), coin='warland:warcoin';
 try{
  d.runCommand('tickingarea add circle 10000 180 10000 1 cash120 true');
  await wait(45);d.runCommand('fill 9996 179 9996 10004 179 10004 stone');
  const spawn=(name,x)=>{
   const s=spawnSimulatedPlayer({dimension:d,x,y:180,z:10000.5},name,GameMode.Survival);
   s.setDynamicProperty('warland:welcome_hud_107',true);
   s.setDynamicProperty('warland:first_journey_v1','complete');
   s.setDynamicProperty('warland:lobby_arrived_v1',true);
   return s;
  };
  p=spawn('Cajas120',10000.5);other=spawn('Otro120',10002.5);await wait(45);
  e=d.spawnEntity('warland:cajero',{x:10001.5,y:180,z:9999.5});
  const box=e.getComponent('minecraft:inventory').container,inv=p.getComponent('minecraft:inventory').container;
  const id=p.getDynamicProperty('warland:player_id'),otherId=other.getDynamicProperty('warland:player_id');
  const bank=atm.bank,repo=bank.repo,balance=()=>repo.get(id).balance,base=balance(),second=repo.get(otherId).balance;
  check('native ATM ready',atm.ready&&box.size>=27&&id!==otherId,box.size);
  atm.beginDeposit(p,e);
  let denied=false;try{atm.beginDeposit(other,e)}catch{denied=true}
  check('second player stays outside',denied);
  box.setItem(0,new ItemStack(coin,3));box.setItem(1,new ItemStack(coin,3));
  const save=repo.save;let failed=false;
  try{repo.save=()=>{throw Error('test interrupted save')};atm.deposit(p,e)}
  catch(err){failed=String(err).includes('test interrupted save')}
  finally{repo.save=save}
  check('transaction interrupted before posting',failed);
  check('before recovery no credit',balance()===base);
  atm.release(e,p);bank.recover();bank.recover();
  const purse=()=>{let n=0;for(let i=0;i<inv.size;i++){const item=inv.getItem(i);if(item?.typeId===coin)n+=item.amount}return n};
  check('exactly six physical coins after two recoveries',purse()===6&&balance()===base,[purse(),balance(),base]);
  atm.beginDeposit(p,e);
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId===coin)inv.transferItem(i,box);
  atm.deposit(p,e);
  check('committed exactly once',balance()===base+6&&purse()===0);
  atm.release(e,p);
  atm.withdraw(p,6);
  check('withdrawal',balance()===base&&purse()===6,[purse(),balance()]);
  atm.beginDeposit(p,e);
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId===coin)inv.transferItem(i,box);
  const item=box.getItem(0);
  const before={type:item.typeId,amount:item.amount,name:item.nameTag,lore:item.getLore(),keep:item.keepOnDeath,lock:item.lockMode,canPlace:item.getCanPlaceOn(),canDestroy:item.getCanDestroy()};
  check('transfer into escrow',before.amount===6&&before.type===coin,before.amount);
  const op=bank.execute(id,6,[],[],'deposit_coins',-6,{player:id,entity:e.id,edits:[{target:'entity',slot:0,before}]});
  check('escrow held with receipt',bank.attached(e.id).id===op.id&&balance()===base+6);
  box.setItem(0,new ItemStack('minecraft:stone',2));let conflict=false;
  try{atm.release(e,undefined)}catch{conflict=true}
  check('retains conflicting stack',conflict&&box.getItem(0)?.typeId==='minecraft:stone');
  box.setItem(0,item);
  atm.release(e,undefined);bank.recover();
  check('offline release consumes only deposited item',!box.getItem(0)&&!bank.attached(e.id)&&!e.getDynamicProperty('warland:cash_session'));
  check('journal and balance agree',bank.operation(op.id).phase==='delivered'&&balance()===base+6&&purse()===0);
  atm.beginDeposit(other,e);
  check('new session, different owner',JSON.parse(e.getDynamicProperty('warland:cash_session')).owner===otherId&&repo.get(otherId).balance===second);
  atm.release(e,other);
  // Reproduce interruption with real stacks, player dynamic properties and journal.
  // Leave no real credits, worlds or player data. The harness uses a throwaway world.
  atm.beginDeposit(p,e);
  box.setItem(0,new ItemStack(coin,64));box.setItem(1,new ItemStack(coin,64));
  // Deliberately interrupt settlement while the public container is still
  // available. A live player must never be able to take credited stacks.
  const finish=bank.finishDeposit,previous=balance();
  let sealed;
  try {
   bank.finishDeposit=function(op){sealed=op;throw Error('pause after guard')};
   atm.deposit(p,e);
  }catch(err){if(!String(err).includes('pause after guard'))throw err}
  finally{bank.finishDeposit=finish}
  check('visible container empty before credit can be reused',!!sealed&&!box.getItem(0)&&!box.getItem(1)&&balance()===previous+128);
  const safe=world.getEntity(sealed.delivery.entity);
  check('private custody is a real separate container',safe?.typeId==='warland:cajero_resguardo'&&safe.id!==e.id&&safe.getDynamicProperty('warland:cash_owner')===id);
  check('private coins unavailable through returns',!atm.collectReturns(p)&&purse()===0&&safe.getComponent('minecraft:inventory').container.getItem(0)?.amount===64);
  box.setItem(3,new ItemStack(coin,5));
  atm.release(e,p);
  check('later five coins returned without releasing original escrow',purse()===5&&balance()===previous+128&&!box.getItem(3)&&bank.hasHold(id));
  atm.beginDeposit(other,e);atm.release(e,other);
  check('shared ATM free during held deposit',!bank.hasHold(otherId,e.id)&&bank.hasHold(id,e.id));
  bank.active=undefined;bank.recover();atm.recoverPlayer(p);atm.recoverPlayer(p);
  check('sealed deposit closed once',!safe.isValid&&bank.operation(sealed.id).phase==='delivered'&&balance()===previous+128&&purse()===5);
  // Remove the five lab coins to restore the original baseline for withdrawal checks.
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId===coin)inv.setItem(i);
  check('fixture restored after two recoveries',purse()===0);
  check('closed vault not listed as return',world.getDynamicProperty('warland:cash_return_'+id)===undefined);
  // Simulate slot changes before the first attempted payout.
  const start=bank.beginHandoff;
  let retry;
  try{
   bank.beginHandoff=function(op){retry=op;throw Error('not started')};
   atm.withdraw(p,11);
  }catch(err){if(!String(err).includes('not started'))throw err}
  finally{bank.beginHandoff=start}
  const original=retry.delivery.edits[0].slot;
  inv.setItem(original,new ItemStack('minecraft:stone',2));
  bank.active=undefined;bank.recover();atm.recoverPlayer(p);atm.recoverPlayer(p);
  check('ready payment re-planned once around unrelated stone',inv.getItem(original)?.typeId==='minecraft:stone'&&balance()===previous+117&&purse()===11);
  inv.setItem(original);
  const stampKey='warland:cash_handoff_v2',stored=p.getDynamicProperty(stampKey);
  p.setDynamicProperty(stampKey,undefined);
  let trapped=false;
  try{atm.recoverPlayer(p)}catch(err){trapped=String(err).includes('revisión')}
  check('player receipt mismatch isolated',trapped&&balance()===previous+117&&purse()===11);
  p.setDynamicProperty(stampKey,stored);atm.recoverPlayer(p);
  atm.beginDeposit(p,e);
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId===coin)inv.transferItem(i,box);
  atm.deposit(p,e);atm.release(e,p);
  check('after evidence matches normal service resumes',balance()===previous+128&&purse()===0);
  const total=balance()+purse(),complete=bank.complete;
  let interrupted;
  try{
   bank.complete=function(o){interrupted=o.id;throw Error('simulated final receipt interruption')};
   atm.withdraw(p,64);
  }catch(err){if(!String(err).includes('simulated final receipt'))throw err}
  finally{bank.complete=complete}
  check('debit and physical stack before closing receipt',purse()===64&&balance()+purse()===total&&bank.operation(interrupted).handoff==='issuing');
  const pick=Array.from({length:inv.size},(_,n)=>n).find(k=>inv.getItem(k)?.typeId===coin);
  const empty=Array.from({length:inv.size},(_,n)=>n).reverse().find(k=>!inv.getItem(k));
  inv.swapItems(pick,empty,inv);
  check('stack moved before recovery',!inv.getItem(pick)&&inv.getItem(empty)?.amount===64);
  bank.active=undefined;
  bank.recover();atm.recoverPlayer(p);atm.recoverPlayer(p);
  check('no extra coins after two recoveries',balance()+purse()===total&&purse()===64&&!inv.getItem(pick)&&bank.operation(interrupted).phase==='delivered',[purse(),total,balance()]);
  check('completed routing guard removed',world.getDynamicProperty('warland:cash_guard_'+interrupted)===undefined);
  // Corrupt a finished receipt only in the disposable test. A routing row
  // may isolate its owner, never initiate a debit, withdrawal or deposit.
  const receiptKey='warland:cash_op_'+interrupted,raw=world.getDynamicProperty(receiptKey);
  try{
   world.setDynamicProperty(receiptKey,'invalid');bank.active=undefined;bank.recover();
   check('damaged closed receipt isolates its owner',bank.hasHold(id)&&!bank.hasHold(otherId)&&balance()+purse()===total);
   check('no recovery replay from routing alone',bank.active.get(interrupted)?.blocked&&world.getDynamicProperty(receiptKey)==='invalid');
  }finally{world.setDynamicProperty(receiptKey,raw);bank.active=undefined;bank.recover();}
  check('original receipt readable without a new payment',!bank.hasHold(id)&&balance()+purse()===total);
  let wrongAccess=false;try{atm.cashReview(other)}catch{wrongAccess=true}
  check('no operator report for another visitor',wrongAccess);
  const begin=bank.beginHandoff;
  let ambiguous;
  try{
   bank.beginHandoff=function(o){begin.call(this,o);ambiguous=o.id;throw Error('power cut before stack write')};
   atm.withdraw(p,64);
  }catch(err){if(!String(err).includes('power cut before stack write'))throw err}
  finally{bank.beginHandoff=begin}
  check('second attempt failed before delivery',purse()===64&&bank.pending(id).length===1);
  const target=bank.operation(ambiguous).delivery.edits[0].slot;
  inv.swapItems(empty,target,inv);
  let held=0;
  for(let i=0;i<2;i++)try{atm.recoverPlayer(p)}catch(err){if(String(err).includes(ambiguous))held++}
  check('matching personal coins are not a receipt',held===2&&bank.operation(ambiguous).phase==='committed'&&purse()===64&&balance()+purse()+64===total);
  inv.setItem(target,new ItemStack('minecraft:stone',1));
  let caught=false;try{atm.recoverPlayer(p)}catch(err){caught=String(err).includes(ambiguous)}
  check('conflicting stack retained with review reference',caught&&inv.getItem(target)?.typeId==='minecraft:stone');
  check('hold isolated to owner',!bank.hasHold(otherId,e.id)&&bank.hasHold(id,e.id)&&repo.get(otherId).balance===second);
  atm.beginDeposit(other,e);atm.release(e,other);
  check('second account still uses the terminal',!e.getDynamicProperty('warland:cash_session'));
  const tag='wl_cash_hold_'+JSON.stringify([e.id,otherId,'fallback',Date.now()]);
  check('native recovery tag accepted',e.addTag(tag)&&e.getTags().includes(tag));
  box.setItem(0,new ItemStack(coin,5));
  let blocked=false;try{atm.beginDeposit(p,e)}catch{blocked=true}
  check('emergency lease prevents a foreign withdrawal',blocked&&box.getItem(0)?.amount===5);
  atm.release(e,other);
  check('lease cleared on successful return',!box.getItem(0)&&!e.getTags().includes(tag));
  // Hold the first account's cashout separately. Recreate a stale public
  // inventory for the second owner only, after its receipt was completed.
  const oldReturn='warland:cash_return_'+otherId;
  world.setDynamicProperty(oldReturn,JSON.stringify(['-8675309']));
  check('unloaded return stays available without inventing objects',atm.collectReturns(other)&&JSON.parse(world.getDynamicProperty(oldReturn)).length===1);
  world.setDynamicProperty(oldReturn,undefined);
  atm.beginDeposit(other,e);
  const session=e.getDynamicProperty('warland:cash_session'),beforeCredit=repo.get(otherId).balance;
  box.setItem(0,new ItemStack(coin,9));atm.deposit(other,e);
  e.setDynamicProperty('warland:cash_session',session);box.setItem(0,new ItemStack(coin,9));
  const bag=other.getComponent('minecraft:inventory').container;
  const countMoney=()=>{let n=0;for(let i=0;i<bag.size;i++){const stack=bag.getItem(i);if(stack?.typeId===coin)n+=stack.amount}return n};
  const oldMoney=countMoney();
  bank.active=undefined;bank.recover();atm.release(e,other);
  check('world ahead of terminal cannot refund posted coins',countMoney()===oldMoney&&repo.get(otherId).balance===beforeCredit+9&&!box.getItem(0));
  const frozen=world.getEntity(JSON.parse(world.getDynamicProperty(oldReturn))[0]);
  check('stale contents retained under correct account',frozen?.getDynamicProperty('warland:cash_frozen')===true&&frozen.getDynamicProperty('warland:cash_owner')===otherId&&frozen.getComponent('minecraft:inventory').container.getItem(0).amount===9);
  let heldBack=false;try{atm.collectReturns(other)}catch(err){heldBack=String(err).includes('revisión')}
  check('no redemption of conflicting escrow',heldBack&&countMoney()===oldMoney&&!e.getDynamicProperty('warland:cash_session'));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(err){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,checks,error:String(err),stack:err.stack}));}
 finally{for(const s of [p,other])try{s?.disconnect()}catch{}try{e?.remove()}catch{}try{d.runCommand('tickingarea remove cash120')}catch{}}
},120);
