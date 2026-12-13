// Copiado exclusivamente al BDS desechable por smoke_rift_lifecycle.py.
import {world,system,BlockVolume,GameMode,ItemStack,EntityDamageCause,Direction} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {openRift,probeSession,probeClose} from './bedrock/VoidRift.js';
const wait=n=>new Promise(ok=>system.runTimeout(ok,n));
const check=(v,message)=>{if(!v)throw Error(message);};
const bag=p=>p.getComponent('minecraft:inventory').container;
function contents(container){
 return JSON.stringify(Array.from({length:container.size},(_,slot)=>{
   const item=container.getItem(slot);
   return item?[item.typeId,item.amount,item.nameTag??'',item.getLore(),
     item.getComponent('minecraft:enchantable')?.getEnchantments().map(e=>[e.type.id,e.level])??[]]:null;
 }));
}
function hasGuaranteedLoot(p){
 const inv=bag(p);
 for(let i=0;i<inv.size;i++){
   const item=inv.getItem(i);
   if(['minecraft:amethyst_shard','minecraft:blaze_powder'].includes(item?.typeId)&&item.amount>=6&&item.amount<=10)return true;
 }
 return false;
}
const taps=new Map();
world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
 if(e.isFirstEvent)taps.set(e.player.id,e.block.location);
});
// The real block event and production UI code run in BDS. Only the response
// normally sent by a graphical client is scripted in this disposable pack.
const intents=new Map();
globalThis.riftTestAnswer=(player,rows)=>{
 const key=intents.get(player.id);intents.delete(player.id);
 if(key===undefined||key==='close')return {canceled:true};
 return {selection:key==='all'?(rows.length>1?rows.length:0):key};
};
async function touchChest(player,pos,intent='all'){
 intents.set(player.id,intent);
 player.stopInteracting();player.stopUsingItem();player.isSneaking=false;
 player.teleport({x:pos.x+.5,y:pos.y+1,z:pos.z+1.7},{facingLocation:pos});await wait(2);
 // A simulated interactWithBlock can open a vanilla chest without the script
 // before-event. Use a consistent non-placeable item and release between taps.
 for(let attempt=0;attempt<3;attempt++){
   player.stopUsingItem();player.stopInteracting();await wait(10);
   taps.delete(player.id);
   player.useItemOnBlock(new ItemStack('minecraft:stick'),pos,Direction.South,{x:.5,y:.5,z:1});
   await wait(4);
   const at=taps.get(player.id);
   if(at?.x===pos.x&&at?.y===pos.y&&at?.z===pos.z){player.stopUsingItem();player.stopInteracting();return;}
 }
 throw Error('gesto sin evento en el cofre para '+player.name);
}
const operatorFor=d=>({isValid:true,commandPermissionLevel:2,location:{x:328,y:201,z:352},dimension:d,
 getViewDirection:()=>({x:1,y:0,z:0}),sendMessage:console.warn});
async function exercise(){
 const d=world.getDimension('overworld'),c={x:352,y:201,z:352};
 await world.tickingAreaManager.createTickingArea('test_rift_fixture',{dimension:d,from:{x:312,y:-46,z:320},to:{x:374,y:201,z:373}});
 const bounds=(min,max)=>new BlockVolume(min,max);
 // Prairie and buried rock with a distinctive stripe for checking both snapshots.
 d.fillBlocks(bounds({x:340,y:197,z:344},{x:368,y:200,z:360}),'minecraft:dirt');
 d.fillBlocks(bounds({x:336,y:-46,z:331},{x:367,y:-22,z:367}),'minecraft:deepslate');
 d.setBlockType({x:352,y:200,z:352},'minecraft:andesite');
 d.setBlockType({x:352,y:-34,z:352},'minecraft:diamond_ore');
 const operator=operatorFor(d);
 await openRift(operator,'second');
 const r=probeSession();check(r.s.x===c.x&&r.s.z===c.z,'parcela distinta');
 check(d.getBlock({x:352,y:200,z:352}).typeId!=='minecraft:andesite','fisura no colocada');
 check(d.getBlock({x:352,y:-34,z:352}).isAir,'sala no colocada');
 const visitor=spawnSimulatedPlayer({x:c.x+.5,y:c.y,z:c.z+.5,dimension:d},'Visitante',GameMode.Survival);
 await wait(3);
 const bottom={x:c.x,y:c.y-2,z:c.z};
 visitor.interactWithBlock(bottom);await wait(28);
 check(visitor.location.y>-31&&visitor.location.y<-28,'llegada a galería '+JSON.stringify(visitor.location));
 check(r.wave.phase==='preparing','sin preparación');
 const value=visitor.getDynamicProperty('warland_venue:rift_return');check(value,'sin retorno persistente');
 console.warn('[RiftRuntime] ENTRY_PASS '+JSON.stringify(visitor.location)+' '+r.wave.phase);
 const at=(x,y,z)=>({x:c.x+x,y:-45+y,z:c.z+z});
 const seal=d.getBlock(at(-6,0,-16)),latch=at(-10,8,-19);
 check(seal.typeId==='minecraft:cracked_deepslate_bricks'&&seal.above().typeId===seal.typeId,'sello inicial');
 check(d.getBlock(at(13,0,4)).typeId==='minecraft:cracked_deepslate_bricks','acceso antiguo bajo escalera');
 for(let y=0;y<=10;y++)check(d.getBlock(at(14,y,0)).typeId==='minecraft:ladder','escalera de salida '+y);
 check(d.getBlock(at(13,11,0)).isAir&&d.getBlock(at(13,0,0)).isAir,'accesos del pozo');
 for(const pos of [at(-7,0,-20),at(12,0,0)])check(d.getBlock(pos).getComponent('minecraft:inventory')?.container,'cofre');
 visitor.stopInteracting();visitor.teleport(at(-9.5,7,-17.5),{facingLocation:latch});await wait(3);
 visitor.interactWithBlock(latch);await wait(8);
 check(seal.isAir&&seal.above().isAir,'el pulsador no reveló la cámara');
 console.warn('[RiftRuntime] SECRETS_PASS sello abierto por visitante y segundo acceso por 11 escaleras');
 for(const [pos,types] of [[at(-7,0,-20),['cooked_beef','arrow','golden_apple']],[at(12,0,0),['amethyst_shard','blaze_powder']]]){
   const before=contents(bag(visitor));
   await touchChest(visitor,pos,'close');
   check(contents(bag(visitor))===before,'abrir y cerrar cobró un premio');
   await touchChest(visitor,pos,0);
   const partial=contents(bag(visitor));
   check(partial!==before,'al elegir una pila no llegó nada');
   await touchChest(visitor,pos);
   const after=contents(bag(visitor));
   check(partial!==after,'perdió el sobrante al retirar la primera pila');
   check(after!==before&&types.some(id=>after.includes('minecraft:'+id)),'premio de exploración incorrecto '+after);
   await touchChest(visitor,pos);
   check(contents(bag(visitor))===after,'premio duplicado al tocar de nuevo');
   const shared=d.getBlock(pos).getComponent('minecraft:inventory').container;
   check(shared.emptySlotsCount===shared.size,'botín de exploración en inventario público');
 }
 console.warn('[RiftRuntime] EXPLORATION_PASS dos cofres de la estructura con tiradas privadas de su tabla y sin repetición.');
 // Fast-forward only this disposable visit to the first darkness pulse.
 r.wave.phase='defending';r.wave.elapsedMs=0;r.wave.lastUpdate=Date.now();
 await wait(12);
 const invoker=d.getEntities({type:'warland_venue:rift_invoker',tags:['warland_venue.rift.'+r.id]})[0];
 check(invoker,'ensayo directo sin invocador');
 const perches=d.getEntities({type:'warland_venue:rift_archer',tags:['warland_venue.rift.'+r.id]});
 check(perches.length===2&&perches.every(e=>e.getComponent('minecraft:variant')?.value===1),'variante visual de los dos balcones');
 console.warn('[RiftRuntime] PERCH_PASS ambos tiradores elevados emiten la variante 1');
 visitor.teleport({x:invoker.location.x+1,y:invoker.location.y,z:invoker.location.z});
 r.wave.elapsedMs=11999;
 await wait(12);
 const effect=visitor.getEffect('darkness');
 check(effect?.amplifier===0&&effect.duration>0&&effect.duration<=40,'Oscuridad I durante el ensayo');
 console.warn('[RiftRuntime] DARKNESS_PASS jugador simulado, '+effect.duration+' ticks restantes');
 // A second defender enters between waves, then returns to the surface.
 const second=spawnSimulatedPlayer({x:c.x-7.5,y:-30,z:c.z+13.5,dimension:d},'Refuerzo',GameMode.Survival);
 const core=world.getEntity(r.wave.coreId), hp=core.getComponent('minecraft:health');
 hp.setCurrentValue(210);r.wave.repairSpent=100;
 r.wave.lastRound=4;r.wave.elapsedMs=90000;await wait(13);
 const attackers=()=>d.getEntities({tags:['warland_venue.rift.'+r.id]}).filter(e=>e.typeId!=='warland_venue:ancient_crystal');
 check(r.wave.round===3&&attackers().length===3,'primera tanda pesada con dos participantes: '+attackers().length);
 check(hp.currentValue===240 && !r.wave.repairSpent,'bonificación de la segunda oleada y cupo nuevo');
 console.warn('[RiftRuntime] BONUS_PASS oleada 2 completada: 210 → 240; 100 PV manuales disponibles');
 for(const e of attackers())e.remove();
 second.teleport({x:c.x+13.5,y:c.y,z:c.z+.5});
 r.wave.elapsedMs=23000;await wait(12);
 check(!attackers().length,'no contar al refuerzo en superficie');
 r.wave.elapsedMs=26000;await wait(12);
 check(attackers().length===2,'tanda pesada en solitario');
 console.warn('[RiftRuntime] SCALE_PASS oleada 3 con dos participantes: 3 enemigos; uno en superficie: 2 enemigos a los 26 s');
 // Exercise the real repair gesture with a damaged core during an actual encounter.
 for(const e of attackers())e.remove();
 const beside={x:core.location.x+1.5,y:core.location.y,z:core.location.z};
 const near=(dx,dz)=>({x:core.location.x+dx,y:core.location.y,z:core.location.z+dz});
 const third=spawnSimulatedPlayer({...near(0,1.5),dimension:d},'Sanador3',GameMode.Survival);
 const fourth=spawnSimulatedPlayer({...near(0,-1.5),dimension:d},'Sanador4',GameMode.Survival);
 second.teleport(near(-1.5,0));visitor.teleport(beside);
 hp.setCurrentValue(250);
 for(const healer of [visitor,second,third,fourth])healer.isSneaking=true;
 await wait(40);
 check(Object.keys(r.wave.channel?.starts??{}).length===4,'no canaliza al agacharse junto al núcleo '+JSON.stringify(visitor.location));
 const beforeHit=r.wave.channel.starts[visitor.id];
 hp.setCurrentValue(240);await wait(16);
 check(r.wave.channel.starts[visitor.id]>beforeHit&&hp.currentValue===240,'interrupción por pérdida de vida');
 await wait(85);
 check(hp.currentValue===320&&r.wave.repairSpent===80,'cuatro pulsos simultáneos '+hp.currentValue);
 await wait(85);
 check(hp.currentValue===340&&r.wave.repairSpent===100,'tope compartido '+hp.currentValue);
 console.warn('[RiftRuntime] REPAIR_PASS cuatro jugadores simulados: 240 → 320 (+80), después 340 (+20); cupo 100');
 for(const helper of [second,third,fourth])helper.disconnect();
 visitor.isSneaking=false;
 const gateBlocks=()=>Array.from({length:12},(_,i)=>d.getBlock(at(i%3-1,Math.floor(i/3),-15)));
 check(gateBlocks().every(b=>b.typeId==='minecraft:cracked_deepslate_bricks'),'falta el paño antes de la cuarta oleada');
 r.wave.elapsedMs=90000;
 for(let i=0;i<14&&!r.wave.heraldId;i++)await wait(1);
 const heralds=attackers().filter(e=>e.typeId==='warland_venue:rift_herald');
 check(r.wave.round===4&&hp.currentValue===500&&!r.wave.repairSpent,'integridad y reparación al llegar al Heraldo');
 check(heralds.length===1,'Heraldo único en cámara');
 console.warn('[RiftRuntime] HERALD_PASS tercera completada: 340 → 500; cupo manual nuevo; un Heraldo en cámara');
 const cameraKey='warland_venue:herald_camera';
 check(visitor.getDynamicProperty(cameraKey)===r.id,'propiedad de presentación del defensor al empezar la entrada');
 const boss=heralds[0],clock='warland_venue:entrance_tick',birth=system.currentTick;
 const closed=()=>gateBlocks().every(b=>b.typeId==='minecraft:cracked_deepslate_bricks');
 check(closed(),'paño ya roto en el primer encuadre');
 await wait(21);check(closed()&&boss.getProperty(clock)>=16&&visitor.getDynamicProperty(cameraKey)===r.id,'muro cerrado durante la penetración');
 await wait(12);check(closed()&&boss.getProperty(clock)>=28,'muro cerrado durante el surco');
 let holeTick;
 for(let i=0;i<10;i++){if(gateBlocks().every(b=>b.isAir)){holeTick=system.currentTick-birth;break;}await wait(1);}
 check(holeTick>=36&&holeTick<=40,'brecha fuera del contacto '+holeTick);
 check(visitor.getDynamicProperty(cameraKey)===r.id,'cámara liberada antes de la ruptura');
 console.warn('[RiftRuntime] BREACH_PASS 12 bloques cerrados en contacto y surco; 12 abiertos en tick '+holeTick);
 visitor.stopInteracting();visitor.teleport({x:c.x-8.5,y:-30,z:c.z+13.5});await wait(34);
 check(visitor.getDynamicProperty(cameraKey)===undefined,'la cámara de la entrada no se liberó');
 console.warn('[RiftRuntime] CAMERA_PASS marca de cámara asignada al defensor y liberada al terminar la entrada');
 visitor.isSneaking=true;await wait(22);
 check(visitor.location.y>198&&!visitor.getDynamicProperty('warland_venue:rift_return'),'salida por la galería');
 // Re-enter and dispatch the actual boss. The production death listener must
 // distinguish this from remove(), which is also used when closing a visit.
 visitor.isSneaking=false;visitor.teleport({x:c.x+.5,y:c.y,z:c.z+.5});await wait(3);
 visitor.interactWithBlock(bottom);await wait(24);
 check(visitor.location.y<-20,'reingreso para derrotar al Heraldo');
 // Use real player-attributed damage on an owned target; merely healing or
 // touching the chest does not substitute for damage in this participation rule.
 const partner=spawnSimulatedPlayer({x:c.x+.5,y:c.y,z:c.z+.5,dimension:d},'BotinB',GameMode.Survival);
 const guest=spawnSimulatedPlayer({x:c.x+.5,y:c.y,z:c.z+.5,dimension:d},'BotinC',GameMode.Survival);
 await wait(3);
 for(const player of [partner,guest])player.interactWithBlock(bottom);
 await wait(24);
 for(const p of [visitor,partner,guest]){
   check(p.location.y<-20&&p.getDynamicProperty('warland_venue:rift_return'),'entrada del defensor '+p.name);
   p.stopInteracting();
   p.teleport(at(7,0,7));bag(p).clearAll();
 }
 const deal=async(target,p,points)=>{
   const health=target.getComponent('minecraft:health'),before=health.currentValue;
   check(target.applyDamage(points,{cause:EntityDamageCause.entityAttack,damagingEntity:p}),'daño rechazado de '+p.name);
   await wait(12);
   check(Math.abs(before-health.currentValue-points)<.01,'daño efectivo distinto de '+points+' para '+p.name);
 };
 const target=d.spawnEntity('warland_venue:rift_ravager',at(9,0,7));
 target.setDynamicProperty('warland_venue:rift_owner',r.id);
 target.addTag('warland_venue.rift.'+r.id);
 await deal(target,visitor,25);target.getComponent('health').resetToMaxValue();
 await deal(target,partner,12);await deal(target,partner,13);target.getComponent('health').resetToMaxValue();
 await deal(target,guest,23);target.remove();
 const oneHp=attackers().find(e=>e.typeId==='warland_venue:rift_stalker');
 check(oneHp,'falta refuerzo de la cuarta oleada para probar exceso de daño');
 oneHp.getComponent('minecraft:health').setCurrentValue(1);
 check(oneHp.applyDamage(30,{cause:EntityDamageCause.entityAttack,damagingEntity:guest}),'remate de 1 PV rechazado');
 await wait(3);
 console.warn('[RiftRuntime] OVERKILL_SCORE 23 propios + remate nominal 30 sobre 1 PV: '+(r.damage?.[guest.id]??0));
 check((r.damage?.[guest.id]??0)===24,'el remate debe contar exactamente el único PV restante');
 const foreign=d.spawnEntity('warland_venue:rift_herald',at(9,0,7));
 foreign.setDynamicProperty('warland_venue:rift_owner','otra-visita');
 foreign.triggerEvent('warland_venue:engage');await wait(2);
 await deal(foreign,guest,25);foreign.remove();
 check(r.damage?.[guest.id]===24&&r.damage?.[partner.id]===25&&r.damage?.[visitor.id]===25,
   'puntuaciones de los tres defensores '+JSON.stringify(r.damage));
 check(boss.applyDamage(2000,{cause:EntityDamageCause.entityAttack,damagingEntity:visitor}),'golpe mortal al Heraldo');
 for(let i=0;i<16&&r.phase!=='reward';i++)await wait(1);
 const victory=Date.now(),remaining=r.ends-victory;
 check(r.wave.phase==='victory'&&r.phase==='reward'&&remaining>=29000&&remaining<=30100,
   'ventana de recogida inicial '+r.phase+' / '+remaining);
 const chest=at(0,1,1);
 const shared=d.getBlock(chest).getComponent('minecraft:inventory')?.container;
 check(shared&&shared.emptySlotsCount===shared.size,'cofre físico del altar sin botín compartido');
 check(visitor.location.y<-20,'expulsión prematura');
 console.warn('[RiftRuntime] HERALD_DEATH_PASS victoria temprana, cofre en la grada y ventana de '+remaining+' ms');
 const guestBefore=contents(bag(guest));await touchChest(guest,chest);
 check(guestBefore===contents(bag(guest)),'premio para 24 PV + daño de otra grieta');
 const full=bag(partner);
 for(let i=0;i<full.size;i++)full.setItem(i,new ItemStack('minecraft:dirt',64));
 const packed=contents(full);
 await touchChest(partner,chest);check(contents(full)===packed,'bolsa llena alterada');
 const pendingKey='warland_venue:rift_loot_pending',paidKey='warland_venue:rift_loot_paid_'+r.id;
 const heldRoll=JSON.parse(partner.getDynamicProperty(pendingKey)??'null');
 check(heldRoll?.id===r.id&&heldRoll.phase==='rolled'&&!partner.getDynamicProperty(paidKey),'reserva ausente o cobrada con inventario lleno');
 check(bag(visitor).emptySlotsCount===bag(visitor).size,'premio entregado a tercero');
 await touchChest(visitor,chest);check(hasGuaranteedLoot(visitor),'jugador con 25 PV sin catalizador de forja: '+contents(bag(visitor)));
 const first=contents(bag(visitor));
 await touchChest(visitor,chest);check(first===contents(bag(visitor)),'premio duplicado al insistir');
 check(contents(full)===packed&&shared.emptySlotsCount===shared.size,'el premio se filtró a otro jugador o al cofre');
 full.clearAll();await touchChest(partner,chest);
 check(hasGuaranteedLoot(partner),'el rechazo por bolsa llena perdió el derecho del segundo defensor: '+contents(full));
 const awards=Array.from({length:full.size},(_,slot)=>full.getItem(slot)).filter(Boolean);
 check(awards.length===heldRoll.drops.length&&heldRoll.drops.every(drop=>awards.some(item=>
   item.typeId===drop.type&&item.amount===drop.quantity&&(!drop.book||item.getDynamicProperty('warland_venue:book_enchantment')===drop.book)&&
   (!drop.vanilla||item.getComponent('minecraft:enchantable')?.getEnchantment(drop.vanilla.id)?.level===drop.vanilla.level))),
   'tirada diferente tras liberar espacio');
 check(partner.getDynamicProperty(paidKey)==='1'&&!partner.getDynamicProperty(pendingKey)&&
   visitor.getDynamicProperty(paidKey)==='1'&&!guest.getDynamicProperty(paidKey),'recibos privados incoherentes');
 const secondLoot=contents(full);
 await touchChest(partner,chest);check(contents(full)===secondLoot&&contents(bag(visitor))===first,'premios repetidos o mezclados');
 check(contents(bag(guest))===guestBefore&&shared.emptySlotsCount===shared.size,'botín extra de los defensores');
 console.warn('[RiftRuntime] PRIVATE_LOOT_PASS 25 y 12+13 PV propios: dos entregas privadas, sin duplicados; 24 propios + 25 ajenos sin premio; bolsa llena y reintento');
 world.setDynamicProperty('test:rift_resume','reward');
 world.setDynamicProperty('test:rift_deadline',r.ends);
 world.setDynamicProperty('test:rift_id',r.id);
 console.warn('[RiftRuntime] REWARD_READY reinicio real durante la ventana de recogida');
}
async function rewardResumed(){
 const d=world.getDimension('overworld');
 const r=probeSession(),until=world.getDynamicProperty('test:rift_deadline');
 check(r?.id===world.getDynamicProperty('test:rift_id')&&r.phase==='reward'&&r.ends===until&&Date.now()<until,
   'se perdió o reinició la ventana al arrancar '+JSON.stringify(r?.phase)+' / '+(until-Date.now()));
 const chest={x:r.s.x,y:-44,z:r.s.z+1};
 check(d.getBlock(chest).getComponent('minecraft:inventory')?.container,'cofre ausente después del reinicio');
 const witness=spawnSimulatedPlayer({x:r.s.x+7.5,y:-45,z:r.s.z+7.5,dimension:d},'TestigoRetorno',GameMode.Survival);
 await wait(3);check(witness.location.y<-20,'testigo fuera antes de terminar');
 const before=contents(bag(witness));await touchChest(witness,chest);
 check(contents(bag(witness))===before,'nuevo jugador recibió el botín de otro tras reiniciar');
 while(Date.now()<until-600){await wait(5);check(probeSession()?.phase==='reward'&&witness.location.y<-20,'cierre adelantado');}
 for(let i=0;i<30&&probeSession();i++)await wait(3);
 check(Date.now()>=until&&!probeSession()&&witness.location.y>198,'fin de los 30 s sin retorno/restauración');
 check(!d.getEntities({tags:['warland_venue.rift.'+r.id]}).length,'entidades del evento huérfanas');
 check(!world.tickingAreaManager.hasTickingArea('warland_venue_void_rift'),'carga no liberada');
 check(d.getBlock({x:352,y:200,z:352}).typeId==='minecraft:andesite'&&d.getBlock({x:352,y:-34,z:352}).typeId==='minecraft:diamond_ore',
   'sin restaurar los dos respaldos');
 console.warn('[RiftRuntime] REWARD_RESUME_PASS mismo plazo tras reinicio; retorno, sala y superficie restauradas a los '+Math.round((Date.now()-until+30000)/1000)+' s');
 const exitLocation=witness.location;witness.disconnect();await wait(8);
 const operator=operatorFor(d);
 await openRift(operator,'fourth');
 const timed=probeSession();
 const defender=spawnSimulatedPlayer({...timed.s,x:timed.s.x+.5,z:timed.s.z+.5,dimension:d},'Purificador',GameMode.Survival);
 await wait(25);
 check(defender.location.y<-20,'sin defensor para purificación');
 timed.wave.phase='defending';timed.wave.lastUpdate=Date.now();timed.wave.elapsedMs=0;
 await wait(14);
 const liveHerald=world.getEntity(timed.wave.heraldId);
 check(liveHerald?.isValid&&!timed.wave.heraldKilled,'Heraldo ausente antes de la purificación');
 timed.wave.elapsedMs=105000;
 for(let i=0;i<16&&timed.phase!=='reward';i++)await wait(1);
 check(timed.phase==='reward'&&timed.wave.phase==='victory'&&!timed.wave.heraldKilled&&
   d.getBlock({x:timed.s.x,y:-44,z:timed.s.z+1}).typeId==='minecraft:chest','sin cofre al resistir el reloj');
 await probeClose(operator);
 check(!probeSession()&&defender.location.y>198,'cierre de operador durante recogida');
 console.warn('[RiftRuntime] PURIFY_PASS 105 s simulados con Heraldo vivo activan el cofre; cierre de operador y retorno');
 defender.disconnect();await wait(8);
 await openRift(operator,'fourth');check(probeSession()?.wave.round===4,'ensayo directo para reinicio');
 world.setDynamicProperty('test:rift_resume','restore');
 console.warn('[RiftRuntime] EXIT_PASS '+JSON.stringify(exitLocation));
}
async function restored(){
 const d=world.getDimension('overworld');
 for(let i=0;i<80&&probeSession();i++)await wait(5);
 check(!probeSession(),'limpieza pendiente');
 if(!world.tickingAreaManager.hasTickingArea('rift_readback'))await world.tickingAreaManager.createTickingArea('rift_readback',{dimension:d,from:{x:350,y:-46,z:350},to:{x:354,y:203,z:354}});
 await wait(5);
 check(d.getBlock({x:352,y:200,z:352}).typeId==='minecraft:andesite','no restauró superficie');
 check(d.getBlock({x:352,y:-34,z:352}).typeId==='minecraft:diamond_ore','no restauró sala');
 check(!world.tickingAreaManager.hasTickingArea('warland_venue_void_rift'),'carga huérfana');
 check(!world.structureManager.getWorldStructureIds().some(id=>id.startsWith('warland_venue:backup_')),'respaldo huérfano');
 console.warn('[RiftRuntime] RESTORE_PASS dos respaldos recuperados después del reinicio');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>{
 const phase=world.getDynamicProperty('test:rift_resume');
 const test=phase==='reward'?rewardResumed:phase==='restore'?restored:exercise;
 test().catch(e=>console.error('[RiftRuntime] FAIL '+String(e)+' '+e.stack));
},18));
