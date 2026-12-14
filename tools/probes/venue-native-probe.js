import {withImpactInventory} from './components/warland_venue_bp/bedrock/InventoryImpact.js';
// Disposable BDS lab only. Exercise the integrated modules through public player actions.
import {world,system,GameMode,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],forms=[],used=[],entities=[],titles=new WeakMap();
const check=(name,v)=>checks.push({name,passed:!!v});
const show=ActionFormData.prototype.show,title=ActionFormData.prototype.title;
const pos=(x=0,z=0)=>({x:11000.5+x,y:151,z:11000.5+z});
let p,reply;const bodies=new WeakMap(),texts=[],body=ActionFormData.prototype.body;let choices=[];
world.afterEvents.entitySpawn.subscribe(({entity:e})=>{
 if(e.typeId.startsWith('warland'))entities.push(e.typeId);
});
for(const ev of ['itemUse','itemStartUse','itemStopUse','itemReleaseUse'])
 world.afterEvents[ev].subscribe(e=>{if(p && e.source.id===p.id)used.push([ev,e.itemStack?.typeId])});
system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 let error;
 try{
  d.runCommand('tickingarea add circle 11000 151 11000 2 wl_trial true');
  await wait(30);
  d.runCommand('fill 10990 150 10990 11010 150 11020 stone');
  d.runCommand('fill 10990 151 10990 11010 160 11020 air');
  p=spawnSimulatedPlayer({dimension:d,...pos()},'Arena Tester',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');
  p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(40);
  p.setGameMode(GameMode.Survival);
  p.teleport(pos(),{dimension:d,rotation:{x:0,y:0}});
  const inv=p.getComponent('minecraft:inventory').container;
  ActionFormData.prototype.title=function(v){titles.set(this,String(v));return title.call(this,v)};
  ActionFormData.prototype.body=function(b){bodies.set(this,String(b));return body.call(this,b)};
  ActionFormData.prototype.show=async function(player){
   if(player.id!==p?.id)return show.call(this,player);
   forms.push(titles.get(this));texts.push(bodies.get(this));
   if(choices.length)return {canceled:false,selection:choices.shift()};
   if(reply!==undefined){const selection=reply;reply=undefined;return {canceled:false,selection}}
   return {canceled:true,cancelationReason:FormCancelationReason.UserClosed};
  };
  async function use(id,t=5){
   p.selectedSlotIndex=1;inv.setItem(1,new ItemStack(id));await wait(4);
   check('held '+id,inv.getItem(1)?.typeId===id);
   p.useItemInSlot(1);await wait(t);p.stopUsingItem();await wait(9);
  }
  function block(id,n){
   const b=d.getBlock(pos(n,6)); b.setType(id);check('block '+id,b.typeId===id);b.setType('minecraft:air');
  }
  p.commandPermissionLevel=CommandPermissionLevel.Any;
  check('ordinary player',p.commandPermissionLevel===CommandPermissionLevel.Any);
  let refused=false;
  try{refused=!p.runCommand('warland:venue').successCount}catch{refused=true}
  await wait(5);
  check('non operator cannot launch events',refused&&forms.length===0);
  choices=[1,2,2,2,0,2];
  p.runCommand('warland:agenda');await wait(30);
  check('season entrance',forms[0]?.startsWith('Agenda ')&&texts[0]?.includes('Primera cosecha'));
  check('all five weeks',texts[1]?.includes('La forja despierta')&&texts[2]?.includes('Al rojo vivo')&&texts[3]?.includes('Donde nace el rayo')&&texts[4]?.includes('ltimo amanecer'));
  check('thirty days on correct pages',Array.from({length:30},(_,i)=>texts[Math.floor(i/7)]?.includes(' '+(i+1)+'  ')).every(Boolean));
  check('player agenda',forms[5]?.includes('Agenda de Warland'));
  check('change journal page',forms.length>=7&&forms[6]!==forms[5]);
  let initial=forms.length;
  choices=[0];await use('warland_venue:agenda');
  check('agenda item',forms.slice(initial).some(x=>x?.includes('Agenda de Warland')));
  initial=forms.length;
  await use('warland_venue:bestiario');
  check('bestiary item',forms.slice(initial).some(x=>x?.includes('Bestiario de Warland')));
  block('warland_meteor:rock',4);block('warland_meteor:core',5);block('warland_venue:rift_tile',6);
  for(const id of ['geode_boots','centipede_fragment','primordial_totem'])check('item '+id,new ItemStack('warland_meteor:'+id).amount===1);
  p.commandPermissionLevel=CommandPermissionLevel.GameDirectors;
  initial=forms.length;
  p.runCommand('warland:venue');await wait(8);
  check('operator event menu',forms.length>initial && forms.at(-1)==='Venue · Eventos');
  check('operator status',p.runCommand('warland:venue_estado').successCount>0);
  await wait(6);
  inv.setItem(8,new ItemStack('minecraft:diamond',3));
  let marked=false;
  const outcome=withImpactInventory(p,()=>{marked=inv.getSlot(8).keepOnDeath;return true});
  check('impact marks held items',outcome.applied&&marked);
  await wait(3);
  check('impact restores inventory',inv.getItem(8)?.amount===3&&!inv.getSlot(8).keepOnDeath&&!inv.getSlot(8).getLore().length);
  const giant=d.spawnEntity('warland_meteor:geode_colossus',pos(4,9));
  check('geode colossus',giant.isValid && giant.getComponent('minecraft:health').currentValue>0);
  giant.remove();
  p.runCommand('warland:venue_estado');
  p.disconnect();p=undefined;await wait(6);
 }catch(e){error=String(e)+' '+e.stack}
 finally{
  ActionFormData.prototype.body=body;ActionFormData.prototype.show=show;ActionFormData.prototype.title=title;
  try{p?.disconnect();d.runCommand('tickingarea remove wl_trial')}catch{}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:!error&&checks.length>5&&checks.every(x=>x.passed),checks,error,forms,used,entities:entities.slice(-14)}));
 }
},100);
