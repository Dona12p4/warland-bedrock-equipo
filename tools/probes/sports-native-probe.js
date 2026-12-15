// Disposable BDS lab only. Exercise the integrated modules through public player actions.
import {world,system,GameMode,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],forms=[],used=[],entities=[],titles=new WeakMap();
const check=(name,v)=>checks.push({name,passed:!!v});
const show=ActionFormData.prototype.show,title=ActionFormData.prototype.title;
const pos=(x=0,z=0)=>({x:11000.5+x,y:151,z:11000.5+z});
let p,reply;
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
  ActionFormData.prototype.show=async function(player){
   if(player.id!==p?.id)return show.call(this,player);
   forms.push(titles.get(this));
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
  reply=0;
  p.runCommand('warland:deportes');await wait(10);
  check('sports shortcut',forms[0]==='Warland Sports');
  check('soccer menu',forms.some(x=>x?.includes('Fútbol')));
  const initial=forms.length;reply=1;
  await use('warland:sports_menu');
  check('sports menu item',forms.slice(initial).includes('Warland Sports'));
  check('ultimate menu',forms.slice(initial).some(x=>x?.includes('Ultimate')));
  reply=undefined;
  block('warland:locker_panel',5);block('warland:locker_bench',6);
  block('warland:goal_line_block',7);
  await use('warland:soccer_ball',7);
  const balls=d.getEntities({type:'warland:soccer_ball_entity',location:pos(),maxDistance:10});
  check('one placed ball',balls.length===1);
  check('ball consumed once',!inv.getItem(1));
  if(balls.length){
   const ball=balls[0],start=ball.location;
   await use('warland:soccer_boot',11);
   check('ball moves on kick',ball.isValid&&Math.hypot(ball.location.z-start.z,ball.location.x-start.x)>1);
   if(ball.isValid)ball.remove();
  }
  p.teleport(pos(),{rotation:{x:-10,y:0}});
  await use('warland:frisbee',12);
  check('one flying disc',entities.filter(x=>x==='warland:frisbee_projectile').length===1);
  check('disc leaves hand',!inv.getItem(1));
  const ground=d.getBlock({x:11003,y:150,z:11001});
  ground.setType('warland:pitch_block');
  inv.setItem(4,new ItemStack('minecraft:apple'));
  p.teleport(pos(3,1));await wait(3);
  check('pitch grants resistance',p.getEffect('resistance')?.amplifier===4);
  check('pitch ejects outside inventory',Math.floor(p.location.x)!==11003||Math.floor(p.location.z)!==11001);
  check('outside inventory preserved',inv.getItem(4)?.typeId==='minecraft:apple');
  inv.setItem(4);
  inv.setItem(5,new ItemStack('warland:administracion'));
  p.teleport(pos(3,1));await wait(4);
  check('player carrying journal may enter',Math.floor(p.location.x)===11003&&Math.floor(p.location.z)===11001);
  ground.setType('minecraft:stone');
  p.teleport(pos());await wait(29);
  check('pitch resistance expires outside',!p.getEffect('resistance'));
  const resting=d.spawnEntity('warland:frisbee_dropped',pos(1,1));
  await wait(7);
  check('ground disc survives tracking',resting.isValid);
  if(resting.isValid)resting.remove();
 }catch(e){error=String(e)+' '+e.stack}
 finally{
  ActionFormData.prototype.show=show;ActionFormData.prototype.title=title;
  try{p?.disconnect();d.runCommand('tickingarea remove wl_trial')}catch{}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:!error&&checks.length>5&&checks.every(x=>x.passed),checks,error,forms,used,entities:entities.slice(-14)}));
 }
},100);
