import {world,system,GameMode,ItemStack} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {enterPast,exitPast} from './components/warland_bp/past.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],shown=[];
const check=(name,passed,detail)=>{checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+': '+JSON.stringify(detail));};
const show=ActionFormData.prototype.show;
// No UI client is attached to this disposable BDS. Observe actual dispatch to
// the native form object, cancel it, and test real inventory-use engine calls.
ActionFormData.prototype.show=async function(p){shown.push({player:p.id,tick:system.currentTick});return {canceled:true,cancelationReason:FormCancelationReason.UserClosed};};
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('overworld');
 try{
  d.runCommand('tickingarea add circle 11000 100 11000 1 menu_probe true');await wait(30);
  d.runCommand('fill 10995 99 10995 11005 99 11005 stone');
  p=spawnSimulatedPlayer({dimension:d,x:11000.5,y:100,z:11000.5},'Menu probe',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(45);
  const inv=p.getComponent('minecraft:inventory').container;
  const commandBefore=shown.length;
  const command=p.runCommand('warland:menu');await wait(12);
  check('registered /warland:menu executes and requests a form',command.successCount===1&&shown.length===commandBefore+1,{command,forms:shown.length-commandBefore});
  const ids=['administracion','menu','misiones','territorios','corazones'];
  for(const name of ids)check(name+' has no native food component',!new ItemStack('warland:'+name).getComponent('minecraft:food'));
  inv.setItem(9,new ItemStack('minecraft:diamond',7));
  for(const mode of [GameMode.Survival,GameMode.Adventure,GameMode.Creative]){
   p.setGameMode(mode);
   for(const name of ids){
    const item=new ItemStack('warland:'+name);item.nameTag='Test menu';item.setLore(['Preserve this stack']);item.setDynamicProperty('warland:probe',123);
    inv.setItem(0,item);p.selectedSlotIndex=0;p.lookAtLocation({x:11000,y:150,z:11001});
    const before=shown.length,used=p.useItemInSlot(0);
    await wait(40);p.stopUsingItem();
    check(mode+' '+name+' use opens menu once',shown.length===before+1,{used,forms:shown.length-before});
    const after=inv.getItem(0);
    check(mode+' '+name+' long hold keeps exact item',after?.typeId===item.typeId&&after.amount===1&&after.nameTag===item.nameTag&&after.getDynamicProperty('warland:probe')===123&&after.getLore()[0]==='Preserve this stack');
    await wait(10);
   }
  }
  p.setGameMode(GameMode.Survival);inv.setItem(0,new ItemStack('warland:administracion'));
  d.setBlockType({x:11001,y:100,z:11000},'minecraft:stone');
  const before=shown.length;p.lookAtBlock({x:11001,y:100,z:11000});const blockUsed=p.useItemInSlotOnBlock(0,{x:11001,y:100,z:11000});await wait(10);p.stopInteracting();
  check('native item use on block opens WARLAND',shown.length===before+1,{forms:shown.length-before,blockUsed});
  check('unrelated inventory unchanged',inv.getItem(9)?.typeId==='minecraft:diamond'&&inv.getItem(9)?.amount===7);
  const apple=new ItemStack('minecraft:apple');check('real food remains edible',!!apple.getComponent('minecraft:food'));
  check('visitor can enter closed Past fixture',await enterPast(p));await wait(12);
  check('visitor is in protected Past adventure',p.dimension.id==='warland:el_pasado'&&p.getGameMode()===GameMode.Adventure);
  let canceledMenuUse=false;
  const observe=e=>{if(e.source.id===p.id&&e.itemStack.typeId==='warland:administracion')canceledMenuUse=e.cancel;};
  world.beforeEvents.itemUse.subscribe(observe);
  inv.setItem(0,new ItemStack('warland:administracion'));p.selectedSlotIndex=0;p.lookAtLocation({...p.location,y:p.location.y+50});
  const pastBefore=shown.length;p.useItemInSlot(0);await wait(12);p.stopUsingItem();
  world.beforeEvents.itemUse.unsubscribe(observe);
  check('protected Past air use opens exactly one menu',shown.length===pastBefore+1,{forms:shown.length-pastBefore});
  check('Past cancellation is preserved',canceledMenuUse);
  check('protected use does not consume item',inv.getItem(0)?.typeId==='warland:administracion'&&inv.getItem(0)?.amount===1);
  await exitPast(p);await wait(12);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,formRequests:shown.length,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,formRequests:shown.length,visualVerified:false}));}
 finally{ActionFormData.prototype.show=show;try{p?.disconnect();d.runCommand('tickingarea remove menu_probe');}catch{}}
},180);
