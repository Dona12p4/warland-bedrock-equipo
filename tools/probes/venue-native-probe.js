import {discoverColossus,beginColossusExit,stopColossusExit,tickColossusExit,colossusCameraView} from './components/warland_venue_bp/bedrock/ColossusExit.js';
import {cameraLease,hasVenueCamera} from './components/warland_venue_bp/bedrock/VenueCamera.js';
import {togglePreference} from './components/warland_venue_bp/bedrock/VenuePreferences.js';
import {eventStar} from './components/warland_venue_bp/core/EventStar.js';
import {createStarTracker} from './components/warland_venue_bp/bedrock/EventStars.js';
import {withImpactInventory} from './components/warland_venue_bp/bedrock/InventoryImpact.js';
import {spawnVisual,tickVisual,stopPresentation} from './components/warland_venue_bp/bedrock/Presentation.js';
import {Dimension} from '@minecraft/server';
import {performAction} from './components/warland_bp/actions.js';
// Disposable BDS lab only. Exercise the integrated modules through public player actions.
import {world,system,GameMode,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],forms=[],used=[],entities=[],titles=new WeakMap();
const check=(name,v)=>checks.push({name,passed:!!v});
const show=ActionFormData.prototype.show,title=ActionFormData.prototype.title;
const pos=(x=0,z=0)=>({x:11000.5+x,y:151,z:11000.5+z});
// Real Bedrock entities, private camera properties and recovery in the empty test arena.
async function verifyStars(d,p){
 const tracker=createStarTracker(), point={x:-240001,y:68,z:720000};
 const markers=()=>d.getEntities({type:'warland_venue:event_star',location:p.location,maxDistance:32});
 const e={phase:'sealed',id:'star_test',expiresAt:Date.now()+60000,center:point};
 const star=eventStar('meteor',e,Date.now()), inv=p.getComponent('minecraft:inventory').container;
 const before=p.location, item=inv.getItem(8)?.typeId;
 let guest,hidden=false;
 try {
  guest=spawnSimulatedPlayer({dimension:d,...pos(6,0)},'Star Guest',GameMode.Survival);
  guest.setDynamicProperty('warland:first_journey_v1','complete');
  guest.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(35);
  guest.teleport(pos(6,0),{dimension:d});guest.setGameMode(GameMode.Survival);
  await wait(5);
  const both=[p,guest];
  check('star location initially unloaded',!d.isChunkLoaded(point));
  tracker.tick(star,both);await wait(3);
  const first=markers();
  check('private nearby anchor per viewer',first.length===2 && both.every(x=>tracker.visible(x)));
  check('private by default',first.length===2 && first.every(a=>a.getProperty('warland_venue:star_view')===0));
  const axis=(a,k)=>a.getProperty('warland_venue:star_h'+k)*4096+a.getProperty('warland_venue:star_'+k);
  check('far target precisely recovered',first.length===2 && first.every(a=>axis(a,'x')===point.x && axis(a,'z')===point.z));
  togglePreference(guest,'beacon');hidden=true;
  tracker.tick(star,both);await wait(3);
  check('opt out independent',markers().length===1 && tracker.visible(p) && !tracker.visible(guest));
  togglePreference(guest,'beacon');hidden=false;
  guest.setGameMode(GameMode.Spectator);await wait(3);
  tracker.tick(star,both);
  check('spectator has no guide',!tracker.visible(guest));
  guest.setGameMode(GameMode.Survival);await wait(3);
  p.addTag('warland_lobby_cinematic');tracker.tick(star,both);await wait(2);
  check('wrong cutscene does not mask other viewer',!tracker.visible(p)&&tracker.visible(guest)&&markers().length===1);
  p.removeTag('warland_lobby_cinematic');
  const moving=eventStar('colossus',{phase:'walk',position:pos(5000,200),token:'moving',due:Date.now()+90000},Date.now());
  tracker.tick(moving,both);await wait(2);
  const ids=markers().map(x=>x.id);
  moving.at=pos(5007,200);tracker.tick(moving,both);await wait(3);
  check('colossus follows without duplicate anchors',ids.length===2 && markers().length===2 &&
   markers().every(x=>ids.includes(x.id) && axis(x,'x')===Math.round(moving.at.x)));
  tracker.tick({...moving,at:pos(48,0)},both);await wait(2);
  check('nearby event remains signposted inside 128',markers().length===2&&tracker.visible(p)&&tracker.visible(guest));
  tracker.tick({...moving,at:pos(4,0)},both);await wait(2);
  check('clear on approach',markers().length===0);
  tracker.tick(star,both);await wait(3);
  tracker.tick(star,[p]);await wait(2);
  check('release disconnected viewer',markers().length===1&&!tracker.visible(guest));
  tracker.tick(eventStar('meteor',e,e.expiresAt),both);await wait(2);
  check('expire without stale markers',markers().length===0);
  check('star left destination unloaded',!d.isChunkLoaded(point));
  check('no travel and no inventory changes',Math.hypot(p.location.x-before.x,p.location.z-before.z)<1 && item===inv.getItem(8)?.typeId);
 } finally {
  p.removeTag('warland_lobby_cinematic');tracker.tick(undefined,[]);
  if(guest?.isValid){if(hidden)togglePreference(guest,'beacon');guest.disconnect()}
 }
}
async function verifyVenueScenes(d,p){
 const kinds=['geode_colossus','astral_centipede','coastal_crab','gorilla','golden_owl'];
 const oldMode=p.getGameMode();
 p.setGameMode(GameMode.Creative);
 p.teleport(pos(0,-6),{dimension:d,rotation:{x:0,y:0}});
 await wait(8);
 try {
  for(const kind of kinds){
   const ns=kind==='coastal_crab'?'warland_venue:':'warland_meteor:';
   const mob=d.spawnEntity(ns+kind,pos(0,5));
   const t={kind,duel:true,phase:'walk',token:kind+system.currentTick,due:Date.now()+120000,
       dx:0,dz:1,dimension:d.id,center:mob.location};
   try{
    check('registered '+kind,mob.isValid && mob.getComponent('minecraft:health').currentValue>0);
    if(kind==='geode_colossus'){
     togglePreference(p,'cinematics');
     try{discoverColossus(t,mob,false);check('cinematics opt-out',!hasVenueCamera(p))}
     finally{togglePreference(p,'cinematics')}
     await wait(9);
    }
    discoverColossus(t,mob,false);
    const first=colossusCameraView(p,mob);
    check('discovery '+kind,first && cameraLease(p)?.source==='colossusEntry');
    await wait(3);tickColossusExit(t,mob);
    const next=colossusCameraView(p,mob);
    check('shot advances '+kind,first&&next&&JSON.stringify(next)!==JSON.stringify(first));
    stopColossusExit(t.token);
    await wait(5);
    check('released '+kind,!hasVenueCamera(p));
    if(kind==='golden_owl'){
     beginColossusExit(t,mob);
     check('owl farewell',cameraLease(p)?.source==='colossusExit'&&colossusCameraView(p,mob));
     for(let i=0;i<42;i++){await wait(2);tickColossusExit(t,mob)}
     check('owl returns camera',!hasVenueCamera(p));
    }
   } finally{
    stopColossusExit(t.token);
    if(mob.isValid)mob.remove();
   }
   await wait(6);
  }
 } finally {p.setGameMode(oldMode)}
}
// Sólo la presentación en la copia desechable, sin iniciar una excavación.
async function verifyShower(d){
 const scene={id:'radiante',phase:'falling',dimension:d.id,center:pos(-8,0),impactV3:true,
  presentationV2:true,contactDestruction:true,fluidHandoff:true,obliqueEntry:true,
  sceneElapsed:0,sceneWarmupTicks:40,fallHeight:100,visualTick:system.currentTick};
 const original=Dimension.prototype.spawnParticle, shots=[], stone=d.getBlock({...scene.center,y:150});
 let actor;
 try{
  Dimension.prototype.spawnParticle=function(id,at,vars){
   const result=original.call(this,id,at,vars);
   if(id.startsWith('warland_meteor:'))shots.push({id:id.split(':')[1],tick:scene.sceneElapsed-40,y:at.y});
   return result;
  };
  actor=spawnVisual(scene,false);scene.visualId=actor.id;
  for(let t=1;t<=103;t++){
   scene.sceneElapsed=t;tickVisual(scene);
   if(t===42||t===64){await wait(1);tickVisual(scene)}
   await wait(1);
  }
  const heads=shots.filter(s=>s.id==='radiante_cabeza'),tails=shots.filter(s=>s.id==='radiante_cola');
  check('radiant pair count with stalled frames',heads.length===15&&tails.length===15);
  check('radiant real timing',heads.map(s=>s.tick).join(',')==='1,2,3,4,6,7,9,21,22,23,24,26,27,29,30');
  check('radiant paired in air',heads.every((s,i)=>s.tick===tails[i]?.tick&&s.y>scene.center.y+12));
  check('meteor original smoke and sparks',shots.filter(s=>s.id==='estela_humo_v2').length===30&&shots.filter(s=>s.id==='estela_chispas_v2').length===30);
  check('meteor only one visual actor',actor.isValid&&d.getEntities({type:actor.typeId,location:scene.center,maxDistance:150}).length===1);
  check('radiant terrain unchanged',stone.typeId==='minecraft:stone'&&d.getBlock(scene.center).isAir);
 }finally{
  Dimension.prototype.spawnParticle=original;
  if(actor?.isValid)actor.remove();
  stopPresentation(scene);
 }
}
async function verifyPreview(d,p){
 const ap=ActionFormData.prototype, display=ap.show, button=ap.button, buttons=new WeakMap();
 const original=Dimension.prototype.spawnParticle, shots=[], screens=[], route=[];
 const key='warland:operator_'+p.id, old=world.getDynamicProperty(key), count=entities.length;
 const hp=()=>p.getComponent('minecraft:health').currentValue, health=hp();
 try{
  world.setDynamicProperty(key,undefined);
  ap.button=function(...args){
   if(!buttons.has(this))buttons.set(this,[]);
   buttons.get(this).push(args);return button.apply(this,args);
  };
  ap.show=async function(q){
   if(q.id!==p.id)return display.call(this,q);
   const rows=buttons.get(this)??[];screens.push(rows);
   const pick=route.shift(),i=rows.findIndex(([s])=>s===pick);
   return i<0?{canceled:true}:{selection:i,canceled:false};
  };
  Dimension.prototype.spawnParticle=function(...args){
   const result=original.apply(this,args);
   if(args[0].startsWith('warland_meteor:radiante_'))shots.push({name:args[0],y:args[1].y,dim:this.id});
   return result;
  };
  let denied=false;
  try{performAction('lluvia_astral',p)}catch(err){denied=String(err).includes('administradores')}
  performAction('menu',p);await wait(6);
  check('ordinary player cannot start shower',denied&&screens.length===1&&!screens[0].some(([s])=>s==='Administración'));
  world.setDynamicProperty(key,p.name);
  route.push('Administración','Eventos','Lluvia de meteoritos');
  performAction('menu',p);await wait(6);
  check('admin shower button with icon and menu closes',screens.length===3&&!route.length&&screens[2].some(([s,icon])=>s==='Lluvia de meteoritos'&&icon==='textures/items/warland_meteor_fragment'));
  let busy=false;
  try{performAction('lluvia_astral',p)}catch(err){busy=String(err).includes('Ya hay')}
  check('one preview per dimension',busy);
  await wait(135); // 20 ticks de preparación, 89 hasta la última estrella y 18 de estela.
  check('preview native particles',shots.length===30&&shots.filter(s=>s.name.endsWith('cabeza')).length===15&&shots.every(s=>s.y>p.location.y+10&&s.dim===d.id));
  check('preview has no meteor actor or damage',!entities.slice(count).includes('warland_meteor:falling_meteor_v2')&&hp()===health);
  performAction('lluvia_astral',p);world.setDynamicProperty(key,undefined);await wait(50);
  check('revoked operator cancels pending shots',shots.length===30);
 }finally{
  world.setDynamicProperty(key,old);
  ap.button=button;ap.show=display;Dimension.prototype.spawnParticle=original;
 }
}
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
  initial=forms.length;
  check('camera options for ordinary player',p.runCommand('warland:venue_vista').successCount>0);
  await wait(8);
  check('personal camera panel',forms.slice(initial).some(x=>x?.includes('Cámara de Venue')));
  check('personal camera exit',p.runCommand('warland:venue_camara').successCount>0);
  await wait(8);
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
  await verifyShower(d);
  await verifyPreview(d,p);
  await verifyVenueScenes(d,p);
  await verifyStars(d,p);
  p.runCommand('warland:venue_estado');
  p.disconnect();p=undefined;await wait(6);
 }catch(e){error=String(e)+' '+e.stack}
 finally{
  ActionFormData.prototype.body=body;ActionFormData.prototype.show=show;ActionFormData.prototype.title=title;
  try{p?.disconnect();d.runCommand('tickingarea remove wl_trial')}catch{}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:!error&&checks.length>5&&checks.every(x=>x.passed),checks,error,forms,used,entities:entities.slice(-14)}));
 }
},100);
