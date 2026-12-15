import {timelinePermutation as journalStair} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {timelinePalette as journalBlocks} from './components/warland_lobby_bp/timeline-data.js';
import {world,system,GameMode,ItemStack,ItemLockMode,EquipmentSlot,BlockPermutation} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {sirenVoice} from './components/warland_lobby_bp/siren.js';
import {enterPast} from './components/warland_bp/past.js';
import {visitLobby} from './components/warland_lobby_bp/player-visit.js';
import {lobbyConfig} from './components/warland_lobby_bp/lobby-config.js';
import {frameAt,frameStages} from './components/warland_lobby_bp/gate-stages.js';
import {beamDay} from './components/warland_lobby_bp/lobby-timeline-runtime.js';
import {atGate,pattern,gates} from './components/warland_lobby_bp/lobby-gates.js';
import {journal,groups,paginate} from './components/warland_bp/bitacora.js';
import {entries} from './components/warland_bp/bitacora-guide.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],shown=[];
const check=(name,passed,detail)=>{if(!passed||checks.length%10===0||name.includes('lobby'))console.warn('[MENU_STEP] '+checks.length+' '+name+' '+!!passed);checks.push({name,passed:!!passed,detail});if(!passed)throw Error(name+': '+JSON.stringify(detail));};
const show=ActionFormData.prototype.show;
// No UI client is attached to this disposable BDS. Observe actual dispatch to
// the native form object, cancel it, and test real inventory-use engine calls.
ActionFormData.prototype.show=async function(p){shown.push({player:p.id,tick:system.currentTick});return {canceled:true,cancelationReason:FormCancelationReason.UserClosed};};
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('overworld');
 try{
  d.runCommand('tickingarea add circle 11000 100 11000 1 menu_probe true');await wait(30);
  // Isolate the directional sirens from the generated terrain in this disposable test.
  for(let i=0;i<90&&!d.getBlock({x:11003,y:100,z:11003});i++)await wait(2);
  d.runCommand('fill 10995 99 10995 11005 99 11005 stone');
  d.runCommand('fill 10995 100 10995 11005 104 11005 air');
  const placeSiren=loc=>d.getBlock(loc).setPermutation(BlockPermutation.resolve('warland:alarma',{'minecraft:cardinal_direction':'north','warland:activa':false}));

  // Use a real powered neighbour, including removal and a second activation.
  const alarmAt={x:11003,y:100,z:11003}, readAlarm=()=>d.getBlock(alarmAt)?.permutation.getState('warland:activa');
  placeSiren(alarmAt);await wait(5);
  check('siren starts off',readAlarm()===false,{state:readAlarm(),block:d.getBlock(alarmAt)?.typeId});
  for(let i=1;i<=2;i++){
    d.runCommand('setblock 11004 100 11003 redstone_block');await wait(22);
    check('siren powered '+i,readAlarm()===true,{state:readAlarm(),power:d.getBlock(alarmAt).getRedstonePower()});
    d.runCommand('setblock 11004 100 11003 air');await wait(6);
    check('siren silent '+i,readAlarm()===false,{state:readAlarm(),power:d.getBlock(alarmAt).getRedstonePower()});
  }
  d.runCommand('setblock 11003 100 11003 air');
  for(const key of ['peto_del_osario','espada_espectral_prueba','vision_umbral','brujula_umbral_prueba','claridad_umbral_i','claridad_umbral','alarma']){
   check('registered output '+key,new ItemStack('warland:'+key,1).typeId==='warland:'+key);
  }
  p=spawnSimulatedPlayer({dimension:d,x:11000.5,y:100,z:11000.5},'Menu probe',GameMode.Survival);
  p.setDynamicProperty('warland:welcome_hud_107',true);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(45);
  // Use the registered game journal with a native simulated player. No real UI client.
  const guide=key=>journal({teams:[],w3:{},records:new Map()},p,{id:p.id},{},key,true,{});
  const sections=guide('library/preview/2').rows.slice(0,-1);
  const items=sections.flatMap(s=>guide(s.page).rows.slice(0,-1));
  check('seven object categories with forge links',sections.length===7&&items.filter(r=>r.page.startsWith('library/preview/5/')).length===31);
  const cards=groups.flatMap((_,i)=>i===2?items.filter(r=>r.page.startsWith('library/preview/2/')):guide('library/preview/'+i).rows.slice(0,-1));
  check('journal sections',groups.length===8&&cards.length===190&&entries.every(([id])=>cards.some(r=>r.page.endsWith('/'+id))));
  check('unique guide destinations',new Set(cards.map(x=>x.page)).size===cards.length);
  check('full journal pages',cards.every(row=>{
   const detail=guide(row.page);
   return detail.detail&&detail.title===row.text&&detail.rows[0].page===row.page.slice(0,row.page.lastIndexOf('/'))&&!!detail.rows[0].icon;
  }));
  check('35 illustrated mobs',cards.filter(r=>r.page.startsWith('library/preview/1/')&&/bitacora\/motion_|ui\/grutas\//.test(guide(r.page).rows[0].icon)).length===35);
  const recipes=cards.filter(r=>guide(r.page).recipe);
  check('39 recipes including forge and intermediate mixes',recipes.length===39,recipes.map(r=>r.text));
  check('player events and sports',['warland_venue:agenda','warland:soccer_boot','warland:frisbee','warland_meteor:light_ingot'].every(id=>{
   const row=cards.find(r=>r.page.endsWith('/'+id));
   return guide(row.page.replace('preview','open')).title===row.text;
  }));
  const shard=guide('library/open/5/warland_meteor:fragment');
  const routes=shard.rows.filter(r=>r.guideJump);
  check('core and both ingots',routes.slice(0,3).map(r=>guide(r.page).title).join('|')==='Núcleo del meteorito|Lingote de Luz Refinado|Lingote de Oscuridad Refinado');
  check('all eight chapters link to actual pages',cards.every(({page})=>{
   const details=guide(page+'/info');
   return details.rows[0].guideBack&&details.rows.slice(1).every(b=>b.guideJump&&guide(b.page).title===b.text);
  }));
  check('native guide text and selection',paginate(shard).rows.some(r=>r.token?.endsWith('§l§rnúcleos del meteorito')&&r.page===routes[0].page)&&guide(routes[1].page).recipe&&guide(routes[2].page).recipe);
  const observation='warland_venue:observed_golden_owl';
  const oldObservation=p.getDynamicProperty(observation);
  try{
   p.setDynamicProperty(observation,true);
   check('native discovery',guide('library/open/1/warland_meteor:golden_owl').title==='Búho Áureo del Páramo');
  } finally {p.setDynamicProperty(observation,oldObservation);}
  // Check real damage and death callbacks. No test code is exported.
  const logRows=()=>world.getDynamicPropertyIds().filter(k=>/^warland:report_v1_combat_\d+$/.test(k)).flatMap(k=>JSON.parse(world.getDynamicProperty(k)));
  const t0=system.currentTick;
  const pos={x:11000.5,y:100,z:11002.5};
  p.teleport({x:11000.5,y:100,z:11000.5});p.setGameMode(GameMode.Survival);
  const kit=p.getComponent('minecraft:equippable');
  const old=kit.getEquipment(EquipmentSlot.Mainhand),oldChest=kit.getEquipment(EquipmentSlot.Chest);
  kit.setEquipment(EquipmentSlot.Mainhand,new ItemStack('minecraft:diamond_sword'));
  kit.setEquipment(EquipmentSlot.Chest,new ItemStack('minecraft:iron_chestplate'));
  d.runCommand('difficulty normal');
  await wait(24);
  const mob=d.spawnEntity('minecraft:zombie',pos);
  const originHp=p.getComponent('minecraft:health').currentValue;
  const applied=p.applyDamage(5,{cause:'entityAttack',damagingEntity:mob});await wait(4);
  const inbound=logRows().find(h=>h.tick>=t0&&h.actor===mob.id&&h.dst==='minecraft:player');
  check('balance received damage and armor',inbound?.damage>0&&inbound.armor.includes('iron_chestplate'),{inbound,applied,originHp,hp:p.getComponent('minecraft:health').currentValue,mode:p.getGameMode(),recent:logRows().slice(-2)});
  check('balance life before armor hit',inbound.before===originHp&&inbound.hp===15.7&&inbound.loss===4.3,inbound);
  mob.getComponent('minecraft:health').setCurrentValue(1);
  await wait(1);
  const key=mob.id;
  mob.applyDamage(12,{cause:'entityAttack',damagingEntity:p});
  await wait(5);
  const sent=logRows().filter(h=>h.tick>=t0&&h.victim===key&&h.src==='minecraft:player');
  check('balance once per damaging hit',sent.length===1&&sent[0].damage>0,sent);
  check('balance sword on death confirmed',sent[0].kill&&sent[0].weapon==='minecraft:diamond_sword',sent[0]);
  check('balance overkill separate',sent[0].before===1&&sent[0].hp===0&&sent[0].loss===1&&sent[0].damage>1,sent[0]);
  check('balance charge tracked',sent[0].charge>0&&sent[0].version!=='__WARLAND_BUILD__',sent[0]);
  d.runCommand('difficulty peaceful');
  kit.setEquipment(EquipmentSlot.Mainhand,old);kit.setEquipment(EquipmentSlot.Chest,oldChest);
  p.getComponent('minecraft:health').resetToMaxValue();
  // The player walks into a siren that was powered before they arrived.
  const home={x:11000.5,y:100,z:11000.5};
  const voice=()=>sirenVoice(d.getBlock(alarmAt),p);
  placeSiren(alarmAt);
  // Test 10, nearly 12 and just over 12 chunks on actual terrain.
  // This temporary platform and ticking area exist only in the disposable probe.
  d.runCommand('tickingarea add circle 11180 100 11003 2 siren_far true');
  await wait(40);
  d.runCommand('fill 11160 99 11002 11198 99 11004 stone');
  const atDistance=r=>({x:11003.5+r,y:100,z:11003.5});
  p.teleport(atDistance(193));
  d.runCommand('setblock 11004 100 11003 redstone_block');await wait(16);
  check('out of range has no private loop',!voice()&&readAlarm(),voice());
  p.teleport(atDistance(191));await wait(15);
  const edge=voice();
  check('loop audible at 191 blocks',!!edge?.id&&edge.gain>0&&edge.gain<.02,{edge,at:p.location});
  p.teleport(atDistance(160));await wait(15);
  const far=voice();
  check('same loop at ten chunks with increasing gain',far?.id===edge.id&&far.gain>.18&&far.gain<.28,{far,at:p.location});
  p.teleport(home);await wait(20);
  const started=voice();
  check('late listener keeps one loop to full volume',started?.id===edge.id&&started.event==='warland.sirena.motor'&&started.gain===1,started);
  p.teleport(atDistance(195));await wait(16);
  check('walking back out silences only this listener',!voice());
  p.teleport(home);await wait(16);
  const reentered=voice();
  check('walking back in resumes the motor',!!reentered?.id&&started.id!==reentered.id,reentered);
  const otherAt={x:10998,y:100,z:11002};
  const second=()=>sirenVoice(d.getBlock(otherAt),p);
  // Let the placed block register its receiving component before the redstone edge.
  d.runCommand('setblock 10997 100 11002 air');
  placeSiren(otherAt);await wait(5);
  check('second siren unpowered before edge',d.getBlock(otherAt)?.permutation.getState('warland:activa')===false);
  d.runCommand('setblock 10997 100 11002 redstone_block');await wait(16);
  check('neighbour is independent',!!second()&&second().id!==reentered.id,{voice:second(),power:d.getBlock(otherAt)?.getRedstonePower(),state:d.getBlock(otherAt)?.permutation.getState('warland:activa'),at:p.location});
  d.runCommand('setblock 10997 100 11002 air');await wait(12);
  check('cutting neighbour leaves first instance intact',!second()&&voice()?.id===reentered.id);
  d.runCommand('setblock 10998 100 11002 air');
  await wait(736);
  check('same native sound instance after more than one 36 s cycle',voice()?.id===reentered.id,voice());
  d.runCommand('setblock 11004 100 11003 air');await wait(10);
  check('power loss stops the active listener',!voice()&&!readAlarm(),voice());
  d.runCommand('setblock 11004 100 11003 redstone_block');await wait(12);
  check('new signal creates a fresh loop',!!voice()&&voice().id!==reentered.id,voice());
  d.runCommand('setblock 11003 100 11003 air');await wait(6);
  check('breaking a powered siren clears its sound',!voice(),voice());
  d.runCommand('setblock 11004 100 11003 air');
  const inv=p.getComponent('minecraft:inventory').container;
  const stickId='warland:administracion';
  const stickSlots=()=>Array.from({length:inv.size},(_,i)=>i).filter(i=>inv.getItem(i)?.typeId===stickId);
  const original=stickSlots();
  const compact=item=>item?.nameTag==='§0§r§6WARLAND'&&item.getLore().length===0&&item.keepOnDeath&&item.lockMode===ItemLockMode.inventory;
  check('join gives one compact, protected journal',original.length===1&&compact(inv.getItem(original[0])),original);
  const slot=original[0],legacy=inv.getItem(slot);
  legacy.nameTag='§6WARLAND';legacy.setLore(['Bitácora · Usar para abrir']);inv.setItem(slot,legacy);
  const commandBefore=shown.length;
  const command=p.runCommand('warland:menu');await wait(12);
  check('registered /warland:menu executes and requests a form',command.successCount===1&&shown.length===commandBefore+1,{command,forms:shown.length-commandBefore});
  check('menu refresh removes the old hint in place and preserves protections',stickSlots().length===1&&compact(inv.getItem(slot)));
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
  const stairs=journalBlocks.flatMap((v,i)=>{
   const name=v.source?.key||v.id||'',m=/stair_(north|south|east|west)/.exec(name);if(!m)return [];
   const perm=journalStair(i);return [{name,type:perm.type.id,facing:perm.getState('weirdo_direction'),want:({north:3,south:2,east:0,west:1})[m[1]],up:perm.getState('upside_down_bit')}]
  });
  check('all staircase variants use native, upright stair blocks',stairs.length>=24&&stairs.every(s=>s.type.endsWith('_stairs')&&s.facing===s.want&&!s.up),stairs);
  const at=lobbyConfig.spawn;
  const arrived=()=>p.dimension.id==='minecraft:overworld'&&Math.hypot(p.location.x-at.x,p.location.y-at.y,p.location.z-at.z)<0.8;
  const originalResponse=ActionFormData.prototype.show;
  async function bookTrip(from){
   const answers=[5,6];
   ActionFormData.prototype.show=async function(who){
    if(who.id!==p.id||!answers.length)return {canceled:true};
    return {canceled:false,selection:answers.shift()};
   };
   try{
    p.selectedSlotIndex=0;p.lookAtLocation({...p.location,y:p.location.y+25});
    p.useItemInSlot(0);await wait(9);p.stopUsingItem();
    await wait(180);check('still charging from '+from,!arrived(),p.location);
    for(let i=0;i<37&&!arrived();i++)await wait(4);
    check('journal to lobby from '+from,arrived()&&!answers.length,{at:p.location,dimension:p.dimension.id,answers,tags:p.getTags(),slot:inv.getItem(0)?.typeId});
   }finally{ActionFormData.prototype.show=originalResponse}
   await wait(16);
  }
  await bookTrip('el_pasado');
  p.setGameMode(GameMode.Adventure);await wait(24);
  check('lobby restores survival for adventure visitor',p.getGameMode()===GameMode.Survival,p.getGameMode());
  p.setGameMode(GameMode.Creative);
  for(const id of ['nether','the_end']){
   const dest=world.getDimension(id);
   if(id==='nether'){
    dest.runCommand('tickingarea add circle 8 53 8 1 wl_menu_nether true');await wait(25);
    dest.runCommand('fill 6 52 6 10 52 10 stone');
    dest.runCommand('fill 6 53 6 10 57 10 air');
   }
   p.teleport({x:8.5,y:53,z:8.5},{dimension:dest});await wait(20);
   check('source dimension '+id,p.dimension.id==='minecraft:'+id,p.dimension.id);
   if(id==='the_end'){
    let blocked=false;
    try{visitLobby(p)}catch(error){blocked=String(error).includes('grieta')}
    await wait(10);check('no lobby shortcut from the End',blocked&&p.dimension.id==='minecraft:the_end',p.dimension.id);
    p.setGameMode(GameMode.Creative);p.addEffect('slow_falling',300,{amplifier:0,showParticles:false});
    dest.runCommand('setblock 8 52 8 stone');p.teleport({x:8.5,y:53,z:8.5});
    await wait(24);visitLobby(p,target=>target.id===p.id);await wait(215);
    check('privileged return from End',arrived(),p.location);
   }else{await bookTrip(id);dest.runCommand('tickingarea remove wl_menu_nether');}
  }
  p.teleport({x:11000.5,y:100,z:11000.5},{dimension:d});p.setGameMode(GameMode.Survival);await wait(12);
  check('far fixture',!arrived(),p.location);
  visitLobby(p);await wait(10);
  p.teleport({...p.location,x:p.location.x+1});await wait(3);
  p.teleport({x:11000.5,y:100,z:11000.5});await wait(190);
  check('walking cancels even after returning to start',!arrived(),p.location);
  const chargeStart=system.currentTick;visitLobby(p);
  await wait(100);p.setRotation({x:10,y:15});await wait(99);
  check('no early teleport at 199 ticks',!arrived(),p.location);
  for(let i=0;i<34&&!arrived();i++)await wait(4);
  check('ten seconds with look changes',arrived()&&system.currentTick-chargeStart<=215,system.currentTick-chargeStart);
  check('far travel to crystal',arrived(),p.location);
  p.setGameMode(GameMode.Creative);await wait(22);check('creative admin kept at lobby',p.getGameMode()===GameMode.Creative,p.getGameMode());p.setGameMode(GameMode.Survival);
  p.teleport({...at,z:at.z+2});await wait(2);
  check('moved within lobby',!arrived(),p.location);
  visitLobby(p);for(let i=0;i<84&&!arrived();i++)await wait(4);
  check('can travel even when inside lobby',arrived(),p.location);
  d.runCommand('tickingarea add circle 1240 72 -1368 4 menu_gates true');
  for(let i=0;i<44&&!gates.every((_,side)=>world.getDynamicProperty('warland:gate_v1_'+side));i++)await wait(5);
  await wait(80); // let the final sliced arch update finish
  for(const [side,key] of gates.entries()){
   let filled=0,miss=[];
   for(let v=36;v<=37;v++)for(let y=79;y<=89;y++)for(let u=-5;u<=5;u++){
    const loc=atGate(side,u,v,y),original=pattern(side,u,v,y),frame=frameStages(original,u,v,y);
    const want=frame?frameAt(frame,beamDay()):original;
    const actual=d.getBlock(loc)?.typeId;
    if(actual==='warland:umbral_lobby_'+key)filled++;
    if(actual!==(want.includes(':')?want:'minecraft:'+want))miss.push({loc,want,actual});
   }
   check('symmetric '+key,filled===47&&!miss.length,{filled,miss:miss.slice(0,3)});
   const center=atGate(side,0,37,80);center.x+=.5;center.z+=.5;
   p.teleport(center);
   if(key==='tienda'){
    for(let i=0;i<64&&p.dimension.id===d.id;i++)await wait(4);
    check('gold gate opens market',p.dimension.id==='warland:el_pasado'&&p.location.z>4000,p.location);
    await wait(22);
    p.teleport({x:4122.25,y:161,z:4102.45});
    for(let i=0;i<64&&p.dimension.id!==d.id;i++)await wait(4);
    check('market portal returns to La Cuna',p.dimension.id===d.id&&Math.hypot(p.location.x-center.x,p.location.z-center.z)<2.5,p.location);
   }else{
    await wait(7);
    check('cross '+key+' without travel',p.hasTag('warland_lobby_gate')&&!!p.getEffect('nausea')&&p.dimension.id===d.id&&Math.hypot(p.location.x-center.x,p.location.z-center.z)<.65,p.location);
   }
   p.teleport(at);await wait(6);check('release '+key+' portal',!p.hasTag('warland_lobby_gate')&&!p.getEffect('nausea'));
  }
  check('visiting does not touch inventory',inv.getItem(9)?.typeId==='minecraft:diamond'&&inv.getItem(9)?.amount===7);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,formRequests:shown.length,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks,formRequests:shown.length,visualVerified:false}));}
 finally{ActionFormData.prototype.show=show;try{p?.disconnect();d.runCommand('tickingarea remove menu_probe');d.runCommand('tickingarea remove siren_far');}catch{}}
},180);
