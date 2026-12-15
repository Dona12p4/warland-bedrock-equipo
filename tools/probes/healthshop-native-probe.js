// Disposable BDS. Only the modal response is simulated. Actual player,
// gates, structure placement, inventory, lights, travel and ledger are native.
import {world,system,GameMode,ItemStack,BlockPermutation} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData} from '@minecraft/server-ui';
import {atGate} from './components/warland_lobby_bp/lobby-gates.js';
import {PAST,inMarket,MARKET as c} from './components/warland_bp/past-policy.js';
import {showStall} from './components/warland_bp/market-sales.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n)),checks=[];
function check(name,passed,detail){checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+' '+JSON.stringify(detail))}
const at=(x,y,z)=>({x:c.x+.5+x,y:c.y+y,z:c.z+.5+z});
const show=ActionFormData.prototype.show;
system.runTimeout(async()=>{
 let p;
 const home=world.getDimension('overworld'),market=world.getDimension(PAST.dimension);
 try{
  home.runCommand('tickingarea add circle 10000 180 10000 1 shop118h true');
  market.runCommand('tickingarea add circle 4104 160 4104 1 shop118m true');
  await wait(45);
  home.runCommand('fill 9998 179 9998 10002 179 10002 stone');
  market.runCommand('fill 4090 160 4098 4118 160 4110 stone');
  p=spawnSimulatedPlayer({dimension:home,x:10000.5,y:180,z:10000.5},'Shop118',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(40);p.teleport(at(0,1,-3),{dimension:market});await wait(20);
  check('at shop',inMarket(p));
  const inv=p.getComponent('minecraft:inventory').container;
  const aid=()=>p.getDynamicProperty('warland:player_id'),account=()=>JSON.parse(world.getDynamicProperty('warland3:account_'+aid()));
  const total=id=>Array.from({length:inv.size},(_,i)=>inv.getItem(i)).reduce((v,i)=>v+(i?.typeId==='minecraft:'+id?i.amount:0),0);
  const responses=[];let requests=0,atConfirmation;
  const patchHealth=hp=>world.setDynamicProperty('warland3:account_'+aid(),JSON.stringify({...account(),maximumHealth:hp}));
  ActionFormData.prototype.show=async function(){requests++;
   if(responses.length===1&&atConfirmation){const cb=atConfirmation;atConfirmation=null;cb()}
   return responses.length?{canceled:false,selection:responses.shift()}:{canceled:true}};
  const choose=async(n,...args)=>{responses.push(...args);await showStall(p,n,()=>inMarket(p));responses.length=0};
  p.teleport(at(0,1.5,-2.8));await wait(4);
  world.setDynamicProperty('warland:beta',true);world.setDynamicProperty('warland:beta_free_shop',false);
  world.scoreboard.getObjective('warcoins').setScore(p,180);await wait(22);
  const original=total('bread');
  await choose(1,0,1);const before=account().balance;
  check('cancel retains inventory and coins',total('bread')===original&&before>=60,before);
  await choose(1,0,0);check('eight bread for four',total('bread')===original+8&&account().balance===before-4,account().balance);
  const light=total('torch');
  await choose(1,1,0);check('16 torches for three',total('torch')===light+16&&account().balance===before-7);
  for(let i=0;i<inv.size;i++)if(!inv.getItem(i))inv.setItem(i,new ItemStack('minecraft:stone',64));
  let prev=inv.getItem(1);for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId==='minecraft:bread')inv.setItem(i,new ItemStack('minecraft:bread',64));
  await choose(1,0,0);check('no charge with full inventory',account().balance===before-7);
  inv.setItem(1,prev);
  p.teleport(at(10.6,1.5,-2.8));await wait(4);
  await choose(2,0,0);await choose(2,1,0);await choose(2,1,0);
  check('unique style items',account().market?.trail&&account().market?.badge&&account().balance===before-47,account().balance);
  await choose(2,0,0);check('owned trail can switch off for free',p.getDynamicProperty('warland:trail_hidden')&&account().balance===before-47);
  await choose(2,0,0);check('owned trail can switch on for free',!p.getDynamicProperty('warland:trail_hidden')&&account().balance===before-47);
  world.setDynamicProperty('warland:beta_free_shop',true);
  p.teleport(at(-10.6,1.5,-2.8));await wait(4);
  const keeper=world.gameRules.keepInventory;
  const preview=world.getDynamicProperty('warland:insurance_preview'),validation=world.getDynamicProperty('warland:insurance_validated_v1');
  try{
   for(const [free,keep,practice,why] of [[false,false,false,'unavailable'],[false,false,true,'preview'],[true,true,true,'already kept']]){
    world.gameRules.keepInventory=keep;world.setDynamicProperty('warland:beta_free_shop',free);
    world.setDynamicProperty('warland:insurance_preview',practice);world.setDynamicProperty('warland:insurance_validated_v1',false);
    const count=requests;
    await choose(0,0,0);
    check('insurance rejected before payment prompt '+why,requests-count===1&&!account().insurance&&account().balance===before-47,{requests:requests-count});
   }
  }finally{
   world.gameRules.keepInventory=keeper;world.setDynamicProperty('warland:beta_free_shop',true);
   world.setDynamicProperty('warland:insurance_preview',preview);world.setDynamicProperty('warland:insurance_validated_v1',validation);
  }
  await choose(0,0,0);check('beta insurance without debit',account().insurance&&account().balance===before-47);
  const current=account();current.maximumHealth=18;world.setDynamicProperty('warland3:account_'+aid(),JSON.stringify(current));
  await choose(0,1,0);check('beta health capped',account().maximumHealth===20&&account().balance===before-47);
  await choose(0,1,0);check('full health refuses another heart',account().maximumHealth===20&&account().balance===before-47);
  for(let i=0;i<inv.size;i++)if(inv.getItem(i)?.typeId==='minecraft:stone')inv.setItem(i,undefined);
  const gold=total('golden_apple'),totems=total('totem_of_undying');
  await choose(0,3,0);
  check('ordinary apple free in beta',total('golden_apple')===gold+1&&account().balance===before-47);
  world.setDynamicProperty('warland:beta_free_shop',false);
  await choose(0,4,0);await choose(0,2,1);
  check('exit and cancel do not buy',total('totem_of_undying')===totems&&account().balance===before-47);
  await choose(0,2,0);
  check('totem paid once',total('totem_of_undying')===totems+1&&account().balance===before-107,account().balance);
  await choose(0,3,0);
  check('golden apple paid once',total('golden_apple')===gold+2&&account().balance===before-115,account().balance);
  const paidBalance=account().balance;
  patchHealth(19);atConfirmation=()=>patchHealth(18);
  await choose(0,1,0);
  check('stale paid half quote rejected',account().maximumHealth===18&&account().balance===paidBalance);
  patchHealth(19);await choose(0,1,0);
  check('only missing half debited',account().maximumHealth===20&&account().balance===paidBalance-50,{balance:account().balance});
  world.setDynamicProperty('warland:beta_free_shop',true);
  patchHealth(19);atConfirmation=()=>patchHealth(18);
  await choose(0,1,0);
  check('stale free half quote rejected',account().maximumHealth===18&&account().balance===paidBalance-50);
  patchHealth(19);
  p.runCommand('warland:corazon');await wait(12);
  check('native command restores last half free',account().maximumHealth===20&&account().balance===paidBalance-50);
  world.scoreboard.getObjective('warcoins').setScore(p,180);await wait(22);
  const commandBalance=account().balance;
  world.setDynamicProperty('warland:beta_free_shop',false);
  patchHealth(19);p.runCommand('warland:corazon');await wait(12);
  check('native command charges half',account().maximumHealth===20&&account().balance===commandBalance-50,{commandBalance,balance:account().balance});
  patchHealth(18);p.runCommand('warland:corazon');await wait(12);
  check('native command charges full',account().maximumHealth===20&&account().balance===commandBalance-150,{commandBalance,balance:account().balance});
  world.setDynamicProperty('warland:beta_free_shop',true);
  const rates=JSON.parse(world.getDynamicProperty('warland3:shop_prices_v1')??'{}');
  check('offline rates match the game',rates.heart===100&&rates.insurance===40&&rates.halfHeart===50,rates);
  const heartRows=world.getDynamicPropertyIds().filter(k=>k.startsWith('warland3:transaction_'+aid()+'_')).map(k=>JSON.parse(world.getDynamicProperty(k))).filter(t=>t.kind==='heart_purchase');
  check('both sizes have ledger receipts',[[1,0],[1,50],[2,100]].every(([pts,cost])=>heartRows.some(t=>t.healthPoints===pts&&t.quantity===1&&t.delta===-cost)),heartRows.map(t=>[t.healthPoints,t.delta,t.quantity]));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}))}
 finally{ActionFormData.prototype.show=show;try{p?.disconnect();home.runCommand('tickingarea remove shop118h');market.runCommand('tickingarea remove shop118m')}catch{}}
},120);
