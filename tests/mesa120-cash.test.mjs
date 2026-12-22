import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=(f,root=process.env.MESA_CASH_REFERENCE || 'packs/behavior_packs/WARLAND_BP/scripts')=>
 fs.readFileSync(root+'/'+f+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function fixture(){
 const ctx=vm.createContext({world:{afterEvents:{playerLeave:{subscribe(){}}}},console:{warn(){}},isBeta:()=>false,freeBetaShop:()=>false,inMarket:()=>true});
 for(const f of ['warland3/domain','warland3/repository','warland3/cash-core','market-sales'])vm.runInContext(read(f),ctx,{filename:f});
 const api=vm.runInContext('({SeasonRepository,CashLedger,createAccount,offers,marketLots:typeof marketLots==="undefined"?null:marketLots,marketPurchase,configureMarket,buy})',ctx);
 const data=new Map();
 const store={get:k=>data.get(k),set:(k,v)=>v===undefined?data.delete(k):data.set(k,v),keys:()=>[...data.keys()]};
 const repo=new api.SeasonRepository(store);
 for(const id of ['a','b'])repo.saveInitial(api.createAccount(id,id,false,100));
 const restart=()=>new api.CashLedger(store,repo), bank=restart();
 const plan=(id='a',entity='atm')=>({player:id,entity,edits:[0,1].map(slot=>({slot,target:'entity',before:{type:'warland:warcoin',amount:3}}))});
 const deposit=(id='a',entity='atm')=>bank.execute(id,6,[],[],'deposit_coins',-6,plan(id,entity));
 return {api,store,repo,bank,restart,deposit,plan};
}
test('A failed deposit cannot issue credit later after returning the six coins',()=>{
 const {repo,bank,restart,deposit}=fixture();
 const save=repo.save;
 repo.save=()=>{throw Error('simulated storage failure')};
 assert.throws(()=>deposit(),/storage failure/);
 repo.save=save;
 const returned=bank.pending('a').length===0?6:0;
 const again=restart();
 again.recover();again.recover();
 assert.equal(repo.get('a').balance+returned,106);
 assert.equal(again.operation('c1').phase,'aborted');
 assert.equal(again.pending('a').length,0);
});
test('A failure writing the receipt preserves credit once and leaves the box recoverable',()=>{
 const {store,repo,restart,deposit}=fixture();
 const set=store.set;
 store.set=(k,v)=>{if(k.startsWith('warland3:transaction_'))throw Error('journal full');set(k,v)};
 const op=deposit();
 assert.equal(op.phase,'committed');
 assert.equal(repo.get('a').balance,106);
 store.set=set;
 const again=restart();
 repo.recover();again.recover();again.recover();
 assert.equal(again.pending('a').length,1);
 assert.equal(repo.ledger().length,1);
 assert.equal(repo.get('a').balance,106);
});
test('A restart resolves a lost confirmation from the ledger without another mutation',()=>{
 const {store,repo,restart,deposit}=fixture(),set=store.set;
 store.set=(k,v)=>{if(k.startsWith('warland:cash_op_')&&JSON.parse(v).phase==='committed')throw Error('interrupted');set(k,v)};
 assert.throws(()=>deposit(),/interrupted/);
 store.set=set;
 const again=restart();again.recover();
 assert.equal(again.pending('a').length,1);
 assert.equal(repo.get('a').balance,106);
 assert.equal(repo.ledger().length,1);
});
test('A held operation isolates its terminal and account and avoids rescanning history',()=>{
 const {store,repo,restart,deposit}=fixture();
 const op=deposit();
 store.set('warland:cash_op_c1',JSON.stringify({...op,phase:'prepared'}));
 const raw=store.get('warland3:account_a');store.set('warland3:account_a',undefined);
 const again=restart();
 again.recover();
 assert.throws(()=>again.attached('atm'));
 assert.throws(()=>again.pending('a'));
 assert.equal(again.pending('b').length,0);
 store.set('warland3:account_a',raw);
 assert.equal(again.attached('atm').id,'c1');
 again.complete(again.attached('atm'));
 assert.equal(repo.get('a').balance,106);
 store.keys=()=>{throw Error('rescanned')};
 assert.equal(again.pending('a').length,0);
 assert.equal(again.attached('atm'),undefined);
});
test('Deposits without a connected owner validate every slot first and never touch another box',()=>{
 const {repo,bank,deposit}=fixture(),op=deposit();
 const items=new Map(op.delivery.edits.map(e=>[e.slot,e.before]));
 const box={getItem:i=>items.get(i),setItem:(i,v)=>{assert.equal(v,undefined);items.delete(i)}};
 const empty=(owner='a',id='atm',operation=op)=>bank.finishDeposit(operation,owner,id,box,x=>x,(a,b)=>JSON.stringify(a)===JSON.stringify(b));
 assert.throws(()=>empty('b'));
 assert.throws(()=>empty('a','another'));
 items.set(1,{type:'minecraft:stone',amount:2});assert.throws(()=>empty());assert.equal(items.size,2);
 items.delete(1);items.set(8,{type:'minecraft:diamond',amount:1});
 assert.throws(()=>empty(),/revisión/);assert.ok(items.has(0));assert.ok(items.has(8));
 items.set(1,op.delivery.edits[1].before);
 empty();assert.equal(items.size,1);assert.ok(items.has(8));
 assert.equal(bank.pending('a').length,0);assert.equal(repo.get('a').balance,106);
 items.set(0,op.delivery.edits[0].before);assert.throws(()=>empty());assert.ok(items.has(0));
});
test('Legacy notes remain valid on abort and redeem only once on success',()=>{
 const {bank,repo}=fixture();
 const issued=bank.execute('a',-5,[],[{value:5}],'withdraw');bank.complete(issued);
 const spend=()=>bank.execute('a',5,['c1_0'],[],'deposit');
 const save=repo.save;
 repo.save=()=>{throw Error('oversize')};assert.throws(spend,/oversize/);repo.save=save;
 assert.equal(bank.note('c1_0').value,5);
 bank.complete(spend());assert.throws(spend,/válidos/);
 assert.equal(repo.get('a').balance,100);
});
test('Market prices and lot counts match the ledger, stale offers and a non-beta heart are rejected',()=>{
 const {api,repo}=fixture();
 const row=repo.get('a');
 for(const [id,title,price,,,qty] of api.offers.slice(2)){
  const [charge,count]=api.marketLots[id];
  assert.equal(price,charge);assert.equal(qty??1,count);
  if(count>1)assert.ok(title.endsWith('×'+count));
  assert.throws(()=>api.marketPurchase(row,id,charge+1,Date.now(),'wrong',false),/oferta/);
 }
 api.configureMarket({ready:()=>true,w3:{ensure:()=>row,repo}});
 assert.throws(()=>api.buy({isValid:true},1,api.offers[1][2],false),/validación/);
 assert.throws(()=>api.buy({isValid:true},2,1,false),/precio/);
 assert.equal(repo.get('a').balance,100);
});

function client(){
 const f=fixture(),events={},queue=[],messages=[],values=new Map(),stacks=new Map();
 class ItemStack{
  properties=new Map();
  constructor(typeId,amount=1){Object.assign(this,{typeId,amount})}
  setDynamicProperty(k,v){this.properties.set(k,v)}
  getDynamicProperty(k){return this.properties.get(k)}
  getCanPlaceOn(){return []}getCanDestroy(){return []}getLore(){return this.lore||[]}
  setLore(v){this.lore=v}setCanPlaceOn(){}setCanDestroy(){}
  clone(){return Object.assign(new ItemStack(this.typeId,this.amount),this)}
  isStackableWith(i){return i?.typeId===this.typeId && i.nameTag===this.nameTag && i.lockMode===this.lockMode &&
    !!i.keepOnDeath===!!this.keepOnDeath && JSON.stringify(i.getLore())===JSON.stringify(this.getLore()) &&
    JSON.stringify([...i.properties])===JSON.stringify([...this.properties])}
 }
 class Player{
  constructor(id){Object.assign(this,{id:'p'+id,name:id,user:id,isValid:true})}
  state=new Map();
  getDynamicProperty(k){if(k==='warland:player_id')return this.user;return this.state.get(k)}
  setDynamicProperty(k,v){if(v===undefined)this.state.delete(k);else this.state.set(k,v)}
  getGameMode(){return 'survival'}
  getComponent(k){if(k==='minecraft:health')return {currentValue:20}}
 }
 const box={size:27,getItem:i=>stacks.get(i),setItem:(i,item)=>item?stacks.set(i,item):stacks.delete(i)};
 const atm={id:'atm',typeId:'warland:cajero',isValid:true,getComponent:()=>({container:box}),
  getDynamicProperty:k=>values.get(k),setDynamicProperty:(k,v)=>values.set(k,v)};
 const hooks=new Proxy({},{get:(_,k)=>({subscribe:fn=>events[k]=fn})});
 const system={beforeEvents:hooks,run:fn=>queue.push(fn),runTimeout:fn=>queue.push(fn),runInterval:fn=>events.tick=fn};
 const backup=new Map(),users=[],stocks=new Map(),time={now:1700000000000};
 const dim={id:'minecraft:overworld',getEntities:({type})=>type==='warland:cajero_resguardo'?[...vaults.values()]:[atm]};
 Object.assign(atm,{dimension:dim,location:{x:11,y:100,z:11}});
 box.transferItem=(i,inv)=>{
  if(inv.stacks)inv.stacks.push(stacks.get(i));else {
   const free=Array.from({length:inv.size},(_,k)=>k).find(k=>!inv.getItem(k));
   if(free===undefined)return stacks.get(i);
   inv.setItem(free,stacks.get(i));
  }
  stacks.delete(i);
 };
 const world={beforeEvents:hooks,afterEvents:hooks,getDynamicProperty:k=>backup.get(k),
  setDynamicProperty:(k,v)=>v===undefined?backup.delete(k):backup.set(k,v),getAllPlayers:()=>users,getDimension:key=>key==='overworld'?dim:{getEntities:()=>[]}};
 const vaults=new Map();let vaultId=0;
 world.getEntity=id=>id===atm.id?atm:vaults.get(id);
 box.swapItems=(i,j,dest)=>{const orig=box.getItem(i),other=dest.getItem(j);dest.setItem(j,orig);box.setItem(i,other)};
 dim.spawnEntity=(typeId,location)=>{
  const vs=new Map(),attrs=new Map(),id='v'+(++vaultId);
  const privateBox={size:27,getItem:i=>vs.get(i),setItem:(i,v)=>v?vs.set(i,v):vs.delete(i),
   transferItem:(i,inv)=>{inv.stacks.push(vs.get(i));vs.delete(i)}};
  const v={typeId,id,location,dimension:dim,isValid:true,getComponent:()=>({container:privateBox}),
   getDynamicProperty:k=>attrs.get(k),setDynamicProperty:(k,a)=>attrs.set(k,a),remove(){v.isValid=false;vaults.delete(id)}};
  vaults.set(id,v);return v;
 };
 const ctx=vm.createContext({Date:class Clock extends Date{static now(){return time.now}},console:{warn(){}},Player,world,system,bedrockSeasonStore:f.store,ItemStack,GameMode:{Spectator:'spectator'},
  operator:p=>p.user==="b",insuredItem:()=>undefined,updateWarcoinSidebar:()=>{},config:{persistPlayer(){},ready:()=>true,message:(_,msg)=>messages.push(msg),recordFor:p=>({id:p.user}),w3:{ensure:p=>({id:p.user}),repo:f.repo}}});
 for(const name of ['warland3/domain','warland3/cash-core','cajero-bank'])vm.runInContext(read(name),ctx,{filename:name});
 const terminal=vm.runInContext('createCajeroBank(config)',ctx);
 events.tick();
 const interact=(p,cancel=false)=>{const e={player:p,target:atm,cancel};events.playerInteractWithEntity(e);return e.cancel};
 const opened=player=>events.entityContainerOpened({entity:atm,openSource:{entity:player}});
 const drain=()=>{while(queue.length)queue.shift()()};
 const a=new Player('a'),b=new Player('b');
 for(const p of [a,b]){
  users.push(p);stocks.set(p.user,[]);
  const original=p.getComponent;
  const stacks=stocks.get(p.user),bag={stacks,size:36,getItem:i=>stacks[i],setItem:(i,item)=>{stacks[i]=item}};
  Object.assign(p,{dimension:dim,location:atm.location,getComponent:k=>k==='minecraft:inventory'?{container:bag}:original.call(p,k)});
 }
 const close=p=>events.entityContainerClosed({entity:atm,closeSource:{entity:p}});
 const reload=()=>{const t=vm.runInContext('createCajeroBank(config)',ctx);events.tick();return t};
 return {...f,discardScheduled:()=>{queue.length=0},vaults,reload,box,atm,interact,opened,drain,events,terminal,values,ItemStack,a,b,close,world,backup,stocks,messages,time,config:ctx.config};
}
test('Container preflight blocks unknown funds, read errors, and prior cancellations; no writes in restricted events',()=>{
 const {box,interact,drain,terminal,values,a,b,store,ItemStack}=client();
 assert.equal(interact(a,true),true);
 box.setItem(0,new ItemStack('warland:warcoin',2));
 assert.equal(interact(a),true);assert.equal(interact(b),true);drain();
 assert.equal(box.getItem(0).amount,2);box.setItem(0);
 values.set('warland:cash_session','broken');assert.equal(interact(a),true);drain();values.clear();
 const read=store.get;store.get=()=>{throw Error('unavailable')};
 assert.equal(interact(a),true);drain();store.get=read;
 const orig=store.set;
 let writes=0;
 store.set=()=>{writes++;throw Error('readonly')};
 terminal.bank.pending=()=>{throw Error('restricted')};
 terminal.bank.attached=()=>{throw Error('restricted')};
 assert.equal(interact(a),false);assert.equal(interact(b),true);
 assert.equal(writes,0);assert.equal(values.size,0);
 store.set=orig;
});
test('Opening keeps a single owner even when the account read fails after the before-event, either callback order',()=>{
 for(const first of ['scheduled','opened']){
  const {a,b,interact,opened,drain,box,values,ItemStack,repo}=client();
  assert.equal(interact(a),false);
  const old=repo.get;repo.get=()=>{throw Error('failure after open')};
  if(first==='scheduled')drain();
  opened(a);box.setItem(0,new ItemStack('warland:warcoin',4));
  drain();repo.get=old;
  assert.equal(JSON.parse(values.get('warland:cash_session')).owner,'a');
  assert.equal(interact(b),true);
  assert.equal(box.getItem(0).amount,4);
 }
});
test('Offline release validates every real inventory slot before completing and freeing the reserved ATM',()=>{
 const {a,b,interact,opened,drain,box,values,ItemStack,terminal,plan,repo,atm}=client();
 assert.equal(interact(a),false);opened(a);drain();
 const transfer=plan();
 for(const e of transfer.edits){
  Object.assign(e.before,{lore:[],canPlace:[],canDestroy:[]});
  box.setItem(e.slot,new ItemStack(e.before.type,3));
 }
 terminal.bank.execute('a',6,[],[],'deposit_coins',-6,transfer);
 assert.equal(interact(a),true);assert.equal(interact(b),true);
 box.setItem(1,new ItemStack('minecraft:stone',1));
 assert.throws(()=>terminal.release(atm,undefined));

 assert.equal(box.getItem(0).amount,3);box.setItem(1,new ItemStack('warland:warcoin',3));
 terminal.release(atm,undefined);
 assert.equal(box.getItem(0),undefined);assert.equal(values.get('warland:cash_session'),undefined);
 assert.equal(repo.get('a').balance,106);assert.equal(interact(b),false);
});

test('Session creation failure in both event orders cannot orphan an unconfirmed deposit',()=>{
 for(const order of ['first-run','first-open']){
  const {atm,interact,drain,opened,close,a,b,box,ItemStack,stocks,repo,backup}=client();
  const write=atm.setDynamicProperty;
  atm.setDynamicProperty=()=>{throw Error('unavailable entity writer')};
  assert.equal(interact(a),false);
  if(order==='first-run')drain();
  opened(a);drain();
  box.setItem(0,new ItemStack('warland:warcoin',6));
  assert.equal(interact(b),true);
  close(a);drain();atm.setDynamicProperty=write;
  assert.deepEqual(stocks.get('a').map(i=>i.amount),[6]);
  assert.equal(box.getItem(0),undefined);assert.equal(stocks.get('b').length,0);
  assert.equal(repo.get('a').balance,100);assert.equal(backup.size,0);
  assert.equal(interact(b),false);
 }
});
test('When both session stores fail, ownership survives in memory until the next successful retry',()=>{
 const {world,atm,interact,drain,opened,close,events,a,b,box,ItemStack,stocks,values}=client();
 const w=world.setDynamicProperty,write=atm.setDynamicProperty;
 world.setDynamicProperty=atm.setDynamicProperty=()=>{throw Error('both down')};
 assert.equal(interact(a),false);drain();opened(a);box.setItem(0,new ItemStack('warland:warcoin',7));
 close(a);drain();assert.equal(interact(b),true);
 world.setDynamicProperty=w;atm.setDynamicProperty=write;events.tick();events.tick();
 assert.equal(values.get('warland:cash_session'),undefined);
 assert.deepEqual(stocks.get('a').map(i=>i.amount),[7]);assert.equal(stocks.get('b').length,0);
 assert.equal(interact(b),false);
});
test('Only unopened reservations expire after two minutes',()=>{
 for(const open of [false,true]){
  const {a,b,interact,opened,drain,events,time,values}=client();
  assert.equal(interact(a),false);drain();if(open)opened(a);
  time.now+=119999;events.tick();assert.equal(interact(b),true);
  time.now+=2;events.tick();assert.equal(interact(b),open);
  if(open)assert.equal(JSON.parse(values.get('warland:cash_session')).owner,'a');
 }
});
test('The owner is informed while the bank is starting, without overriding prior cancellation',()=>{
 const {a,interact,drain,config,messages}=client();
 config.ready=()=>false;assert.equal(interact(a,true),true);drain();assert.equal(messages.length,0);
 assert.equal(interact(a),true);drain();assert.match(messages[0],/cajero/i);
});

test('Pending bank reservation distinguishes repeat touches by the owner from a second visitor',()=>{
 const {a,b,interact,drain,messages}=client();
 assert.equal(interact(a),false);
 assert.equal(interact(a),true);
 assert.equal(interact(b),true);
 drain();
 assert.match(messages[0],/tu sesión/);
 assert.match(messages[1],/Otra persona/);
});

const balanceAndCoins=(ctx,user='a')=>ctx.repo.get(user).balance+ctx.stocks.get(user).reduce((n,x)=>n+(x?.typeId==='warland:warcoin'?x.amount:0),0);
test('Interrupted withdrawal cannot pay again when coins move before recovery',()=>{
 const c=client(),{terminal,a,stocks,reload}=c;
 terminal.bank.complete=()=>{throw Error('cut after delivery')};
 assert.throws(()=>terminal.withdraw(a,64),/cut after delivery/);
 const inventory=stocks.get('a');
 assert.equal(balanceAndCoins(c),100);
 inventory[9]=inventory[0];inventory[0]=undefined;
 const after=reload();
 after.recoverPlayer(a);after.recoverPlayer(a);
 assert.equal(balanceAndCoins(c),100,'moved stack must not be paid twice');
 assert.equal(after.bank.operation('c1').phase,'delivered');
});
test('Coin-shaped contents are not proof of an interrupted payout',()=>{
 const c=client(),{terminal,a,stocks,reload,ItemStack}=c;
 const inv=a.getComponent('minecraft:inventory').container,set=inv.setItem;
 inv.setItem=()=>{throw Error('cut before delivery')};
 assert.throws(()=>terminal.withdraw(a,64),/cut before delivery/);
 inv.setItem=set;
 const bag=stocks.get('a');
 bag[0]=new ItemStack('warland:warcoin',64);
 const after=reload();
 assert.throws(()=>after.recoverPlayer(a),/revisión.*c1|c1.*revisión/i);
 assert.equal(after.bank.operation('c1').phase,'committed');
 assert.equal(bag[0].amount,64);
 assert.equal(after.bank.pending('a').length,1);
 assert.equal(after.bank.pending('b').length,0);
});

test('Lost confirmation, several partial stacks and repeated reconnects conserve every WC',()=>{
 const c=client(),{terminal,a,stocks,reload,ItemStack}=c,bag=stocks.get('a');
 bag[0]=new ItemStack('warland:warcoin',60);bag[1]=new ItemStack('warland:warcoin',61);
 terminal.bank.complete=()=>{throw Error('cut after delivery')};
 assert.throws(()=>terminal.withdraw(a,90),/cut after delivery/);
 assert.equal(balanceAndCoins(c),221);assert.deepEqual(bag.map(x=>x.amount),[64,64,64,19]);
 bag.reverse();
 const after=reload();
 after.recoverPlayer(a);reload().recoverPlayer(a);
 assert.equal(balanceAndCoins(c),221);assert.equal(c.repo.ledger().length,1);
 assert.equal(c.store.get('warland:cash_guard_c1'),undefined);
 assert.equal(c.repo.get('b').balance,100);
});
test('Conflict with a non-coin on reconnect stays visible and cannot mutate any inventory',()=>{
 const c=client(),{terminal,a,b,stocks,events,drain,ItemStack,messages}=c;
 const inv=a.getComponent('minecraft:inventory').container,set=inv.setItem;
 inv.setItem=()=>{throw Error('power loss')};
 assert.throws(()=>terminal.withdraw(a,20),/power loss/);inv.setItem=set;
 const stone=new ItemStack('minecraft:stone',2);
 stocks.get('a')[0]=stone;
 events.playerSpawn({player:a,initialSpawn:true});drain();
 assert.equal(stocks.get('a')[0],stone);assert.ok(messages.some(s=>s.includes('c1')));
 assert.throws(()=>terminal.cashReview(a),/administradores/);
 assert.match(terminal.cashReview(b),/c1 · Retiro · 20 WC/);
 assert.equal(c.repo.get('a').balance,80);assert.equal(terminal.bank.pending('a').length,1);
 assert.equal(terminal.bank.pending('b').length,0);
});
test('Interrupted receipt itself cannot reissue a moved stack or close it by resemblance',()=>{
 const c=client(),{terminal,a,stocks,reload}=c;
 const write=a.setDynamicProperty.bind(a);
 a.setDynamicProperty=(k,v)=>{if(!v.startsWith('pending:'))throw Error('missing receipt');write(k,v)};
 assert.throws(()=>terminal.withdraw(a,64),/missing receipt/);
 const bag=stocks.get('a');bag[9]=bag[0];bag[0]=undefined;
 const next=reload();
 assert.throws(()=>next.recoverPlayer(a),/revisión/);
 assert.equal(balanceAndCoins(c),100);assert.equal(next.bank.pending('a').length,1);
});
test('An old operation without handoff proof stays visible, even if its slot looks right',()=>{
 const c=client(),{terminal,a,stocks,store,reload}=c;
 terminal.bank.complete=()=>{throw Error('old')};assert.throws(()=>terminal.withdraw(a,64),/old/);
 const op=terminal.bank.operation('c1');delete op.handoff;a.state.clear();store.set('warland:cash_op_c1',JSON.stringify(op));
 const next=reload();assert.throws(()=>next.recoverPlayer(a),/revisión/);
 assert.equal(stocks.get('a')[0].amount,64);assert.equal(balanceAndCoins(c),100);
});
test('A reserved sequence and later unrelated postings do not block a clean abort',()=>{
 const {bank,store,repo,restart,deposit}=fixture();
 const save=repo.save,write=store.set;
 repo.save=()=>{throw Error('write failed')};
 store.set=(k,v)=>{if(k==='warland:cash_op_c1'&&JSON.parse(v).phase==='aborted')throw Error('no close');write(k,v)};
 assert.throws(deposit,/no close/);repo.save=save;store.set=write;
 for(let i=0;i<4;i++)repo.mutate('a',a=>bankTestCredit(a,1));
 function bankTestCredit(a,delta){
  const tx={id:'a_'+(++a.sequence),accountId:'a',operation:'other:'+a.sequence,delta};
  a.pending.push(tx);a.recentOperations.push(tx.operation);a.balance+=delta;
 }
 const journal=store.get('warland3:transaction_a_3');
 store.set('warland3:transaction_a_3',undefined);
 const next=restart();next.recover();
 assert.throws(()=>next.pending('a'),/comprobar/);
 store.set('warland3:transaction_a_3',journal);
 next.recover();assert.equal(next.operation('c1').phase,'aborted');assert.equal(repo.get('a').balance,104);
 assert.equal(next.pending('a').length,0);
});
test('A damaged active record only blocks its proven owner and terminal',()=>{
 const {deposit,store,restart,repo}=fixture();deposit();
 store.set('warland:cash_op_c1','invalid');
 const bank=restart();bank.recover();
 assert.equal(bank.hasHold('a','else'),true);assert.equal(bank.hasHold('b','atm'),true);
 assert.equal(bank.hasHold('b','else'),false);assert.throws(()=>bank.pending('a'),/revisión/);
 assert.throws(()=>bank.attached('atm'),/revisión/);
 const other=bank.execute('b',-3,[],[{value:3}],'withdraw');bank.complete(other);
 assert.equal(repo.get('b').balance,97);assert.equal(repo.get('a').balance,106);
 store.set('warland:cash_guard_c1',undefined);assert.throws(()=>restart().recover());
});
test('Emergency lease survives a restart when both session properties failed',()=>{
 const {a,b,atm,box,interact,drain,opened,world,reload,stocks,ItemStack}=client();
 const tags=new Set(),sw=world.setDynamicProperty,sa=atm.setDynamicProperty;
 Object.assign(atm,{getTags:()=>[...tags],addTag:t=>!!tags.add(t),removeTag:t=>tags.delete(t)});
 world.setDynamicProperty=atm.setDynamicProperty=()=>{throw Error('failed')};
 assert.equal(interact(a),false);drain();opened(a);
 box.setItem(0,new ItemStack('warland:warcoin',12));assert.equal(tags.size,1);
 world.setDynamicProperty=sw;atm.setDynamicProperty=sa;
 const next=reload();
 assert.equal(interact(b),true);
 next.release(atm,a);
 assert.equal(box.getItem(0),undefined);assert.equal(tags.size,0);
 assert.equal(stocks.get('a')[0].amount,12);assert.equal(stocks.get('b').length,0);
 assert.equal(interact(b),false);
});

test('A missing confirmation cannot leave already credited coins inside a public container',()=>{
 const c=client(),{terminal,world,a,b,atm,box,repo,ItemStack,stocks,reload,vaults}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',6));
 terminal.bank.finishDeposit=()=>{throw Error('cut before empty')};
 assert.throws(()=>terminal.deposit(a,atm),/cut before empty/);
 // At the next UI frame the user can legitimately take anything left in the box.
 if(box.getItem(0))box.transferItem(0,a.getComponent('minecraft:inventory').container);
 assert.equal(balanceAndCoins(c),106);
 assert.equal(repo.get('a').balance,106);
 terminal.release(atm,a);assert.equal(vaults.size,1);
 assert.doesNotThrow(()=>terminal.beginDeposit(b,atm));terminal.release(atm,b);
 assert.equal(stocks.get('b').length,0);
 const after=reload();after.recoverPlayer(a);after.recoverPlayer(a);
 assert.equal(balanceAndCoins(c),106);assert.equal(vaults.size,0);
 assert.equal(repo.ledger().length,1);
});
test('Deposit interruption between swaps restores the original items only to their owner',()=>{
 const c=client(),{a,b,terminal,atm,box,ItemStack,vaults,reload}=c;
 terminal.beginDeposit(a,atm);for(const i of [0,15])box.setItem(i,new ItemStack('warland:warcoin',3));
 const swap=box.swapItems;box.swapItems=(i,j,dest)=>{if(i===15)throw Error('cut moving coins');swap(i,j,dest)};
 assert.throws(()=>terminal.deposit(a,atm),/cut moving coins/);
 terminal.release(atm,a);
 const next=reload();next.recoverPlayer(a);
 assert.equal(balanceAndCoins(c),106);assert.equal(c.repo.get('a').balance,100);
 assert.equal(vaults.size,0);assert.equal(balanceAndCoins(c,'b'),100);next.beginDeposit(b,atm);
});
test('A published deposit awaiting review cannot be collected from returns or block the public terminal',()=>{
 const c=client(),{a,b,terminal,atm,box,ItemStack,vaults,repo}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',9));
 terminal.bank.finishDeposit=()=>{throw Error('cut during settlement')};
 assert.throws(()=>terminal.deposit(a,atm),/cut during settlement/);
 assert.equal(terminal.collectReturns(a),false);
 assert.equal(vaults.size,1);assert.equal(balanceAndCoins(c),109);
 terminal.release(atm,a);terminal.beginDeposit(b,atm);
 assert.equal(repo.get('a').balance,109);assert.equal(repo.get('b').balance,100);
});
test('An unstarted withdrawal replans around new items, preserving the original amount',()=>{
 const c=client(),{a,stocks,terminal,reload,ItemStack}=c;
 terminal.bank.beginHandoff=()=>{throw Error('before write')};
 assert.throws(()=>terminal.withdraw(a,50),/before write/);
 const bag=stocks.get('a');const own=new ItemStack('minecraft:stone',21);bag[0]=own;
 bag[1]=new ItemStack('warland:warcoin',50);
 const next=reload();
 next.recoverPlayer(a);next.recoverPlayer(a);
 assert.equal(bag[0],own);assert.equal(bag[1].amount,64);assert.equal(bag[2].amount,36);
 assert.equal(balanceAndCoins(c),150);assert.equal(c.repo.ledger().length,1);
});
test('Legacy ready migration follows its exact serial and waits if the claim is absent',()=>{
 const c=client(),{terminal,a,stocks,reload,ItemStack}=c;
 const issue=terminal.bank.execute('a',-8,[],[{value:8}],'withdraw');terminal.bank.complete(issue);
 const n=new ItemStack('warland:warcoins_fisicos');n.setDynamicProperty('warland:cash_serial','c1_0');
 const bag=stocks.get('a');bag[0]=n;
 terminal.bank.beginHandoff=()=>{throw Error('before write')};
 assert.throws(()=>terminal.migrateLegacy(a),/before write/);
 bag[0]=new ItemStack('minecraft:stone',3);
 const next=reload();assert.throws(()=>next.recoverPlayer(a));
 assert.equal(balanceAndCoins(c),92);
 bag[7]=n;next.recoverPlayer(a);next.recoverPlayer(a);
 assert.equal(bag[0].typeId,'minecraft:stone');assert.equal(balanceAndCoins(c),100);
 assert.equal(next.bank.note('c1_0'),undefined);
});
test('A player-only or world-only receipt rollback holds only that account, even after another cashout',()=>{
 for(const revert of ['world','player'])for(const first of [false,true]){
  const c=client(),{a,b,terminal,reload,store}=c;
  if(first)terminal.withdraw(a,7);
  const oldWorld=new Map(store.keys().map(k=>[k,store.get(k)])),oldPlayer=new Map(a.state);
  terminal.withdraw(a,11);
  if(revert==='world'){
   for(const k of store.keys())store.set(k,undefined);for(const [k,v] of oldWorld)store.set(k,v);
  }else a.state=oldPlayer;
  const total=balanceAndCoins(c),next=reload();
  assert.throws(()=>next.recoverPlayer(a),/revisión/);
  assert.throws(()=>next.withdraw(a,1),/revisión/);
  assert.equal(balanceAndCoins(c),total);
  assert.match(next.cashReview(b),/recibo/i);
  next.withdraw(b,2);assert.equal(balanceAndCoins(c,'b'),100);
 }
});
test('Emergency tag during a real opening survives timeout and late deposits after storage is restored',()=>{
 const {world,atm,interact,opened,drain,events,a,b,box,ItemStack,stocks,time,close}=client();
 const tags=new Set(),sw=world.setDynamicProperty,sa=atm.setDynamicProperty;
 Object.assign(atm,{getTags:()=>[...tags],addTag:t=>!!tags.add(t),removeTag:t=>tags.delete(t)});
 world.setDynamicProperty=atm.setDynamicProperty=()=>{throw Error('offline')};
 assert.equal(interact(a),false);drain();opened(a);drain();
 time.now+=120001;world.setDynamicProperty=sw;atm.setDynamicProperty=sa;
 events.tick();events.tick();
 assert.equal(interact(b),true);
 box.setItem(0,new ItemStack('warland:warcoin',9));close(a);drain();
 assert.equal(stocks.get('a')[0].amount,9);assert.equal(interact(b),false);
});
test('An interrupted payout cannot consume a newly acquired bearer note before review',()=>{
 const c=client(),{a,terminal,ItemStack,stocks,reload}=c;
 const op=terminal.bank.execute('b',-7,[],[{value:7}],'withdraw');terminal.bank.complete(op);
 const n=new ItemStack('warland:warcoins_fisicos');n.setDynamicProperty('warland:cash_serial','c1_0');
 const start=terminal.bank.beginHandoff.bind(terminal.bank);
 terminal.bank.beginHandoff=o=>{start(o);throw Error('during write')};
 assert.throws(()=>terminal.withdraw(a,11),/during write/);
 stocks.get('a')[4]=n;const next=reload();assert.throws(()=>next.recoverPlayer(a),/revisión/);
 assert.equal(stocks.get('a')[4],n);assert.equal(next.bank.note('c1_0').value,7);
});
test('Named, insured and unmarked money is never merged by force',()=>{
 const c=client(),{terminal,stocks,ItemStack,a}=c;
 const bag=stocks.get('a');
 bag[0]=new ItemStack('warland:warcoin',17);bag[0].nameTag='private';
 bag[1]=new ItemStack('warland:warcoin',13);bag[1].keepOnDeath=true;bag[1].setLore(['§r§8Seguro WARLAND§r']);
 terminal.withdraw(a,21);assert.deepEqual(bag.map(s=>s.amount),[17,13,21]);
 assert.equal(bag[1].keepOnDeath,true);assert.equal(balanceAndCoins(c),130);
});

test('A failed initial journal write leaves neither a phantom reservation nor a transferable credit',()=>{
 for(const mode of ['before','after']){
  const {bank,repo,store,restart,deposit}=fixture(),send=store.set;
  store.set=(key,value)=>{
   if(key==='warland:cash_op_c1'){
    if(mode==='after')send(key,value);
    throw Error('io');
   }
   send(key,value);
  };
  assert.throws(deposit,/io/);store.set=send;
  assert.equal(bank.pending('a').length,0);assert.equal(bank.attached('atm'),undefined);
  const next=restart();next.recover();assert.equal(next.hasHold('a','atm'),false);
  assert.equal(repo.get('a').balance,100);assert.equal(store.get('warland:cash_guard_c1'),undefined);
 }
});
test('A verified private deposit recovers from an interruption between two removals',()=>{
 const c=client(),{a,b,terminal,atm,box,ItemStack,vaults,reload,repo}=c;
 terminal.beginDeposit(a,atm);for(const i of [0,1])box.setItem(i,new ItemStack('warland:warcoin',31));
 const finish=terminal.bank.finishDeposit;
 terminal.bank.finishDeposit=function(...args){
  const safe=args[3],set=safe.setItem;
  safe.setItem=(slot,item)=>{if(slot===1 && !item)throw Error('cut on second removal');set(slot,item)};
  try{return finish.apply(this,args)}finally{safe.setItem=set}
 };
 assert.throws(()=>terminal.deposit(a,atm),/second removal/);
 assert.equal(vaults.size,1);assert.equal(repo.get('a').balance,162);
 terminal.release(atm,a);terminal.beginDeposit(b,atm);terminal.release(atm,b);
 const next=reload();next.recoverPlayer(a);next.recoverPlayer(a);
 assert.equal(vaults.size,0);assert.equal(balanceAndCoins(c),162);assert.equal(repo.ledger().length,1);
});
test('A restored return list cannot collect another player’s sealed vault',()=>{
 const c=client(),{a,b,terminal,atm,box,world,ItemStack}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',16));
 terminal.bank.finishDeposit=()=>{throw Error('cut before cleanup')};
 assert.throws(()=>terminal.deposit(a,atm),/before cleanup/);
 world.setDynamicProperty('warland:cash_return_b',world.getDynamicProperty('warland:cash_return_a'));
 assert.throws(()=>terminal.collectReturns(b),/no pertenece/);
 assert.equal(balanceAndCoins(c,'b'),100);
});
test('Replanning waits for capacity without charging twice or replacing protected items',()=>{
 const c=client(),{a,terminal,stocks,reload,ItemStack,repo}=c;
 terminal.bank.beginHandoff=()=>{throw Error('stop here')};assert.throws(()=>terminal.withdraw(a,12),/stop here/);
 const inv=stocks.get('a');for(let i=0;i<36;i++)inv[i]=new ItemStack('minecraft:stone',64);
 const next=reload();assert.throws(()=>next.recoverPlayer(a),/Libera espacio/);
 assert.ok(inv.every(item=>item.typeId==='minecraft:stone'));
 assert.equal(repo.get('a').balance,88);
 inv[35]=undefined;next.recoverPlayer(a);next.recoverPlayer(a);
 assert.equal(balanceAndCoins(c),100);assert.equal(repo.ledger().length,1);
});
test('Counter recovery skips persisted accounts, loaded profiles and other connected players',()=>{
 const source=read('main'),block=source.slice(source.indexOf('function recordFor(p)'),source.indexOf('function account(p,'));
 const records=new Map([['1',{id:'1'}]]),saves=new Map([['warland3:account_2','{}']]);
 const players=[3,undefined,17,undefined].map(n=>({name:'test',code:n&&String(n),getDynamicProperty(){return this.code},setDynamicProperty(k,v){this.code=v}}));
 const world={getAllPlayers:()=>players,getDynamicProperty:k=>saves.get(k),setDynamicProperty:(k,v)=>saves.set(k,v)};
 const get=vm.runInNewContext('let nextId=0;\n'+block+'\nrecordFor',{world,records,newPlayer:id=>({id})});
 assert.equal(get(players[1]).id,'4');assert.equal(get(players[2]).id,'17');
 assert.equal(get(players[3]).id,'18');assert.equal(saves.get('warland:next_id'),18);
});

test('A vault orphaned by a world rollback cannot disappear silently or pay automatically',()=>{
 const c=client(),{terminal,store,backup,vaults,atm,a,b,ItemStack,box,reload,stocks}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',9));
 const initial=new Map(store.keys().map(k=>[k,store.get(k)]));
 terminal.bank.finishDeposit=()=>{throw Error('pause')};
 assert.throws(()=>terminal.deposit(a,atm),/pause/);
 for(const k of store.keys())store.set(k,undefined);for(const [k,v] of initial)store.set(k,v);backup.clear();
 const after=reload();
 assert.throws(()=>after.recoverPlayer(a),/resguardo.*revisión/i);
 assert.match(after.cashReview(b),/resguardo/i);
 assert.equal(stocks.get('a').length,0);assert.equal(balanceAndCoins(c),100);
 assert.equal(vaults.values().next().value.getComponent().container.getItem(0).amount,9);
 after.withdraw(b,4);assert.equal(balanceAndCoins(c,'b'),100);
});
test('A public container rolled back independently cannot refund a posted or settled deposit',()=>{
 for (const pending of [true,false]) {
  const c=client(),{terminal,atm,values,a,b,ItemStack,box,events,reload,vaults,stocks}=c;
  terminal.beginDeposit(a,atm);const session=values.get('warland:cash_session');
  box.setItem(0,new ItemStack('warland:warcoin',9));
  if(pending){
   terminal.bank.finishDeposit=()=>{throw Error('pause')};
   assert.throws(()=>terminal.deposit(a,atm),/pause/);
  }else terminal.deposit(a,atm);
  vaults.clear();box.setItem(0,new ItemStack('warland:warcoin',9));values.set('warland:cash_session',session);
  a.location={x:-14,y:12,z:23};const after=reload();events.tick();
  assert.equal(balanceAndCoins(c),109);assert.equal(stocks.get('a').length,0);
  assert.equal(box.getItem(0),undefined);assert.equal(vaults.size,1);
  assert.equal(vaults.values().next().value.getComponent().container.getItem(0).amount,9);
  assert.match(after.cashReview(b),/resguardo/i);assert.throws(()=>after.recoverPlayer(a));
  assert.doesNotThrow(()=>after.beginDeposit(b,atm));
 }
});
test('Unloaded returns retain their reference without locking unrelated cash operations, then return exactly once',()=>{
 const c=client(),{a,b,terminal,atm,world,events,box,ItemStack,vaults,reload,stocks,interact,drain}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('minecraft:stone',5));
 terminal.release(atm,undefined);
 const [id,v]=vaults.entries().next().value;
 vaults.delete(id);const after=reload();drain();
 assert.ok(JSON.parse(world.getDynamicProperty('warland:cash_return_a')).includes(id));
 assert.match(after.cashReview(b),/sin cargar/i);
 assert.doesNotThrow(()=>after.withdraw(a,4));
 assert.equal(balanceAndCoins(c),100);
 assert.equal(interact(a),false);drain();after.release(atm,a);
 vaults.set(id,v);events.entityLoad({entity:v});drain();
 after.recoverPlayer(a);after.recoverPlayer(a);
 assert.equal(stocks.get('a').filter(x=>x?.typeId==='minecraft:stone').length,1);
 assert.equal(vaults.size,0);assert.equal(world.getDynamicProperty('warland:cash_return_a'),undefined);
 assert.doesNotMatch(after.cashReview(b),/sin cargar/i);
});
test('Unopened emergency reservation expires when its writers return, while open one stays protected',()=>{
 for(const open of [true,false]){
  const {world,atm,interact,opened,drain,events,a,b,time,reload}=client();
  const tags=new Set(),sw=world.setDynamicProperty,sa=atm.setDynamicProperty;
  Object.assign(atm,{getTags:()=>[...tags],addTag:t=>!!tags.add(t),removeTag:t=>tags.delete(t)});
  world.setDynamicProperty=atm.setDynamicProperty=()=>{throw Error('offline')};
  assert.equal(interact(a),false);drain();if(open)opened(a);drain();
  time.now+=120001;world.setDynamicProperty=sw;atm.setDynamicProperty=sa;
  reload();events.tick();assert.equal(interact(b),open);
 }
});
test('An empty legacy public deposit is frozen for its owner without permanently reserving the lobby ATM',()=>{
 const c=client(),{terminal,plan,atm,a,b,reload,repo}=c;
 terminal.beginDeposit(a,atm);terminal.bank.execute('a',6,[],[],'deposit_coins',-6,plan());
 terminal.release(atm,undefined);const after=reload();
 assert.equal(after.bank.hasHold('a'),true);assert.equal(after.bank.hasHold('b',atm.id),false);
 assert.throws(()=>after.recoverPlayer(a),/revisión/);assert.match(after.cashReview(b),/c1/);
 after.beginDeposit(b,atm);assert.equal(repo.get('a').balance,106);assert.equal(repo.get('b').balance,100);
});

test('Fresh items after a committed deposit are recoverable without crediting again',()=>{
 for(const kind of ['warland:warcoin','minecraft:stone'])for(const offline of [false,true]){
  const c=client(),{a,b,terminal,atm,box,ItemStack,vaults,repo,stocks,reload,drain,close}=c;
  terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',9));
  terminal.bank.finishDeposit=()=>{throw Error('cut after sealing')};
  assert.throws(()=>terminal.deposit(a,atm),/cut after sealing/);
  box.setItem(3,new ItemStack(kind,5));
  if(offline)terminal.release(atm,undefined);else{close(a);drain()}
  assert.equal(box.getItem(3),undefined);
  const next=reload();next.beginDeposit(b,atm);next.release(atm,b);
  next.recoverPlayer(a);next.recoverPlayer(a);
  assert.equal(vaults.size,0);assert.equal(repo.get('a').balance,109);
  assert.equal(repo.ledger().length,1);assert.equal(stocks.get('a').filter(Boolean).length,1);
  assert.equal(stocks.get('a').find(Boolean).typeId,kind);
  assert.equal(stocks.get('a').find(Boolean).amount,5);assert.equal(balanceAndCoins(c,'b'),100);
 }
});
test('A damaged escrow cannot authorize a refund from a still open public container',()=>{
 const c=client(),{a,terminal,atm,box,ItemStack,vaults,reload,stocks}=c;
 terminal.beginDeposit(a,atm);box.setItem(0,new ItemStack('warland:warcoin',9));
 terminal.bank.finishDeposit=()=>{throw Error('pause')};
 assert.throws(()=>terminal.deposit(a,atm),/pause/);
 vaults.values().next().value.getComponent().container.setItem(0,new ItemStack('warland:warcoin',8));
 box.setItem(3,new ItemStack('warland:warcoin',5));terminal.release(atm,a);
 assert.throws(()=>reload().recoverPlayer(a));assert.equal(stocks.get('a').length,0);
 assert.equal(vaults.size,2);assert.equal(balanceAndCoins(c),109);
});
test('A failure writing the session witness cannot credit an unacknowledged deposit',()=>{
 const c=client(),{terminal,atm,a,box,repo,reload,ItemStack}=c;
 terminal.beginDeposit(a,atm);
 box.setItem(0,new ItemStack('warland:warcoin',4));terminal.deposit(a,atm);
 const saved=atm.setDynamicProperty;
 atm.setDynamicProperty=(key,value)=>{if(key==='warland:cash_session')throw Error('unavailable');saved(key,value)};
 box.setItem(3,new ItemStack('warland:warcoin',9));
 assert.throws(()=>terminal.deposit(a,atm),/unavailable/);
 atm.setDynamicProperty=saved;terminal.release(atm,a);
 const next=reload();next.recoverPlayer(a);next.recoverPlayer(a);
 assert.equal(repo.get('a').balance,104);assert.equal(balanceAndCoins(c),113);
 assert.equal(repo.ledger().length,1);
});
test('A partially empty legacy deposit isolates remaining items and releases the public terminal',()=>{
 const c=client(),{terminal,plan,atm,a,b,reload,repo,box,ItemStack,stocks,vaults}=c;
 terminal.beginDeposit(a,atm);terminal.bank.execute('a',6,[],[],'deposit_coins',-6,plan());
 box.setItem(1,new ItemStack('warland:warcoin',3));terminal.release(atm,a);
 const after=reload();assert.equal(after.bank.hasHold('b',atm.id),false);
 assert.throws(()=>after.recoverPlayer(a),/revisión/);assert.match(after.cashReview(b),/c1/);
 assert.equal(stocks.get('a').length,0);assert.equal(vaults.size,1);
 const held=vaults.values().next().value;
 assert.equal(held.getDynamicProperty('warland:cash_frozen'),true);
 assert.equal(held.getComponent().container.getItem(0).amount,3);
 assert.equal(box.getItem(1),undefined);
 after.beginDeposit(b,atm);assert.equal(repo.get('a').balance,106);assert.equal(repo.get('b').balance,100);
});

test('Only unrelated returns stay frozen when a real private deposit remains verifiable',()=>{
 const c=client(),{a,terminal,atm,box,values,ItemStack,vaults,stocks,reload}=c;
 terminal.beginDeposit(a,atm);const session=values.get('warland:cash_session');
 box.setItem(0,new ItemStack('warland:warcoin',9));
 terminal.bank.finishDeposit=()=>{throw Error('pause')};
 assert.throws(()=>terminal.deposit(a,atm),/pause/);
 values.set('warland:cash_session',session);box.setItem(0,new ItemStack('warland:warcoin',9));
 terminal.release(atm,a);assert.equal(vaults.size,2);
 const next=reload();assert.throws(()=>next.recoverPlayer(a),/resguardo/i);
 assert.equal(next.bank.operation('c1').phase,'delivered');assert.equal(vaults.size,1);
 assert.equal(vaults.values().next().value.getDynamicProperty('warland:cash_frozen'),true);
 assert.equal(stocks.get('a').length,0);assert.equal(balanceAndCoins(c),109);
 assert.throws(()=>next.recoverPlayer(a),/resguardo/i);
});

test('Reopening while a close callback is in flight keeps the new owner session and returns exactly once',()=>{
 for(const ordering of ['open-first','close-callback-first','two-closes','duplicate-open','late-foreign-close']){
  const {a,b,interact,opened,close,drain,box,ItemStack,stocks,events,values,repo}=client();
  assert.equal(interact(a),false);opened(a);drain();
  close(a);
  if(ordering!=='duplicate-open')assert.equal(interact(a),false);
  if(ordering==='close-callback-first')drain();
  opened(a);
  if(ordering==='two-closes'){
   close(a);assert.equal(interact(a),false);opened(a);
  }
  if(ordering==='late-foreign-close')close(b);
  drain();events.tick();
  assert.equal(JSON.parse(values.get('warland:cash_session')).phase,'open',ordering);
  box.setItem(0,new ItemStack('warland:warcoin',6));
  assert.equal(interact(b),true);close(a);close(a);drain();events.tick();
  assert.equal(box.getItem(0),undefined);assert.equal(values.get('warland:cash_session'),undefined);
  assert.deepEqual(stocks.get('a').map(x=>x.amount),[6]);assert.equal(stocks.get('b').length,0);
  assert.equal(interact(b),false);assert.equal(repo.ledger().length,0);
 }
});
test('An accepted reopen without its open event expires safely; a denied touch cannot override a legitimate close',()=>{
 for(const allowed of [true,false]){
  const {a,b,interact,opened,close,drain,box,ItemStack,stocks,events,values,time}=client();
  assert.equal(interact(a),false);opened(a);drain();
  box.setItem(0,new ItemStack('warland:warcoin',4));close(a);
  assert.equal(interact(allowed?a:b),!allowed);drain();
  if(allowed){
   assert.equal(JSON.parse(values.get('warland:cash_session')).phase,'armed');
   time.now+=120001;events.tick();
  }
  assert.equal(interact(b),false);assert.deepEqual(stocks.get('a').map(x=>x.amount),[4]);
 }
});
test('The last legitimate close wins after an interrupted reopen, including a failed final property write',()=>{
 const {a,b,atm,interact,opened,close,drain,box,ItemStack,stocks,events}=client();
 assert.equal(interact(a),false);opened(a);drain();
 close(a);assert.equal(interact(a),false);opened(a);drain();
 box.setItem(0,new ItemStack('warland:warcoin',7));
 const write=atm.setDynamicProperty;
 atm.setDynamicProperty=(key,v)=>{if(v===undefined)throw Error('busy');write(key,v)};
 close(a);drain();assert.equal(interact(b),true);
 atm.setDynamicProperty=write;events.tick();events.tick();
 assert.deepEqual(stocks.get('a').map(x=>x.amount),[7]);assert.equal(interact(b),false);
});
test('Closed operation routing isolates a later unreadable receipt without permitting a replay',()=>{
 const {a,b,terminal,store,repo,stocks,reload}=client();
 terminal.withdraw(a,9);assert.equal(store.get('warland:cash_guard_c1'),undefined);
 store.set('warland:cash_op_c1','broken');
 const next=reload();
 assert.equal(next.ready,true);assert.throws(()=>next.recoverPlayer(a),/revisión/);
 assert.throws(()=>next.withdraw(a,9),/revisión/);
 assert.match(next.cashReview(b),/c1/);next.withdraw(b,3);
 assert.equal(repo.get('a').balance,91);assert.equal(repo.get('b').balance,97);
 assert.equal(stocks.get('a')[0].amount,9);assert.equal(stocks.get('b')[0].amount,3);
 assert.equal(store.get('warland:cash_op_c1'),'broken');
});
test('An old receipt without reliable routing is never skipped, and corrupt closed routing does not replace the original',()=>{
 const {bank,store,restart}=fixture();
 bank.complete(bank.execute('a',-2,[],[{value:2}],'withdraw'));
 const page=store.keys().find(k=>k.startsWith('warland:cash_closed_'));
 assert.ok(page);const archived=store.get(page);
 store.set(page,'broken');assert.doesNotThrow(()=>restart().recover());
 store.set('warland:cash_op_c1','broken');assert.throws(()=>restart().recover());
 store.set(page,undefined);assert.throws(()=>restart().recover());
 store.set(page,archived);const restored=restart();restored.recover();
 assert.equal(restored.hasHold('b'),false);assert.equal(restored.hasHold('a'),true);
});
test('Closing a page of receipts never drops earlier owners or keys when the compact index is unavailable',()=>{
 const {bank,store,restart}=fixture();
 for(let i=0;i<66;i++){
  const op=bank.execute(i===0?'b':'a',-1,[],[{value:1}],'withdraw');bank.complete(op);
 }
 assert.equal(store.keys().filter(k=>k.startsWith('warland:cash_closed_')).length,2);
 const next=bank.execute('a',-1,[],[{value:1}],'withdraw');
 const orig=store.set;store.set=(k,v)=>{if(k.startsWith('warland:cash_closed_'))throw Error('disk');orig(k,v)};
 bank.complete(next);store.set=orig;
 assert.ok(store.get('warland:cash_guard_c67'));
 for(const id of [1,64,65,67])store.set('warland:cash_op_c'+id,'broken');
 const after=restart();after.recover();assert.equal(after.active.size,4);
 assert.equal(after.active.get('c1').owner,'b');
 for(const id of [64,65,67])assert.equal(after.active.get('c'+id).owner,'a');
});

test('Script reload just after closing recovers a nearby owner but does not release an open panel',()=>{
 for(const reopen of [false,true]){
  const c=client(),{a,b,box,ItemStack,interact,opened,drain,close,stocks,reload,events}=c;
  assert.equal(interact(a),false);opened(a);drain();box.setItem(0,new ItemStack('warland:warcoin',6));
  close(a);
  if(reopen){assert.equal(interact(a),false);opened(a)}
  c.discardScheduled();reload();events.tick();drain();
  if(reopen){
   assert.equal(box.getItem(0).amount,6);assert.equal(interact(b),true);close(a);drain();
  }
  events.tick();drain();
  assert.equal(box.getItem(0),undefined);assert.equal(stocks.get('a').filter(i=>i?.typeId==='warland:warcoin').reduce((s,i)=>s+i.amount,0),6);
  assert.equal(interact(b),false);
 }
});
test('A failed closure page is retried only with matching evidence, without replaying any transfer',()=>{
 const {bank,store,restart}=fixture();
 const op=bank.execute('a',-2,[],[{value:2}],'withdraw'),set=store.set;
 store.set=(k,v)=>{if(k.startsWith('warland:cash_closed_'))throw Error('disk');set(k,v)};
 bank.complete(op);store.set=set;
 const archive=store.get('warland:cash_op_c1');
 assert.ok(store.get('warland:cash_guard_c1'));
 store.set('warland:cash_closed_0','[]');restart().recover();
 assert.ok(store.get('warland:cash_guard_c1'));assert.equal(store.get('warland:cash_closed_0'),'[]');
 store.set('warland:cash_closed_0',undefined);restart().recover();
 assert.equal(store.get('warland:cash_guard_c1'),undefined);
 assert.equal(JSON.parse(store.get('warland:cash_closed_0')).c1,'a');
 assert.equal(store.get('warland:cash_op_c1'),archive);
});

test('An ATM unloaded during the close delay recovers from the stored close even if the owner stays nearby',()=>{
 const c=client(),{interact,opened,drain,close,a,b,box,atm,ItemStack,stocks,events}=c;
 assert.equal(interact(a),false);opened(a);drain();
 box.setItem(0,new ItemStack('warland:warcoin',6));
 close(a);atm.isValid=false;drain();atm.isValid=true;
 events.tick();drain();events.tick();drain();
 assert.equal(stocks.get('a').filter(i=>i?.typeId==='warland:warcoin').reduce((t,i)=>t+i.amount,0),6);
 assert.equal(box.getItem(0),undefined);
 assert.equal(interact(b),false);
});
