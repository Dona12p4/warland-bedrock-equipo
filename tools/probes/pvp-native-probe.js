// Only used by the disposable lab with WARLAND_PVP_PROBE=1 and --menu-probe.
import {playThermalBlast} from './components/warland_thermal_bp/main.js';
import {world,system,GameMode,ItemStack,EquipmentSlot,Player} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {combatVisualDebug} from './components/warland_bp/java-combat-visuals.js';
import {personalHudDebug} from './components/warland_bp/personal-hud.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const players=[],events=[],samples=[],checks=[],trials=[];
const at=(x,z)=>({x:x+.5,z:z+.5,y:151});
const debug=p=>combatVisualDebug().find(v=>v.id===p.id);
const hp=p=>p.getComponent('minecraft:health');
const life=p=>hp(p).currentValue;
const tick=()=>system.currentTick;
const check=(name,v)=>checks.push({name,passed:!!v});
world.afterEvents.entityHurt.subscribe(e=>{if(players.includes(e.hurtEntity)||e.hurtEntity.typeId==='minecraft:player')
 events.push({t:tick(),event:'hurt',by:e.damageSource.damagingEntity?.name,to:e.hurtEntity.name,damage:e.damage,cause:e.damageSource.cause});});
world.afterEvents.entityHitEntity.subscribe(e=>{if(e.damagingEntity.typeId==='minecraft:player')events.push({t:tick(),event:'hit',by:e.damagingEntity.name,to:e.hitEntity.name})});
world.afterEvents.playerSwingStart.subscribe(e=>events.push({t:tick(),event:'swing',by:e.player.name,source:e.swingSource}));
system.runTimeout(async()=>{
 const d=world.getDimension('overworld');
 let timer;
 try{
  d.runCommand('tickingarea add circle 10000 151 10000 2 wl_pvp true');await wait(30);
  d.runCommand('fill 9992 150 9992 10012 150 10012 stone');
  d.runCommand('fill 9992 151 9992 10012 155 10012 air');
  for(const [i,name] of ['Duel Alpha','Duel Bravo','Duel Charlie'].entries()){
   const p=spawnSimulatedPlayer({dimension:d,...at(9996+i*4,9995)},name,GameMode.Survival);
   players.push(p);p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  }
  await wait(28);
  const [a,b,c]=players, inv=a.getComponent('minecraft:inventory').container;
  for(const p of players){
   p.setGameMode(GameMode.Survival);
   for(const k of [EquipmentSlot.Head,EquipmentSlot.Chest,EquipmentSlot.Legs,EquipmentSlot.Feet,EquipmentSlot.Offhand])p.getComponent('minecraft:equippable').setEquipment(k);
  }
  inv.setItem(1,new ItemStack('minecraft:diamond_sword'));inv.setItem(2,new ItemStack('minecraft:diamond_axe'));a.selectedSlotIndex=1;
  const spot=at(10000,10000),north=at(10000,10002),east=at(10002,10000),far=at(10006,10006);
  const place=(e,q,y=0)=>{e.teleport(q,{rotation:{x:0,y}});e.clearVelocity()};
  function prepare(sweep=false){place(a,spot);place(b,north,180);place(c,sweep?at(10001,10002):east,90);for(const p of players)hp(p).resetToMaxValue()}
  prepare();
  let count=-1;
  timer=system.runInterval(()=>{const v=debug(a);if(v&&v.count!==count){samples.push({t:tick(),packet:v.packet,reset:v.last,visible:v.visible,cycles:v.cycles});count=v.count;}},1);
  await wait(25);
  const fire=(target,label)=>{const before=players.map(life);const t=tick(),icon=debug(a)?.packet,ok=a.attackEntity(target);const after=players.map(life);let r={t,label,ok,icon,before,after,damage:before[players.indexOf(target)]-after[players.indexOf(target)]};trials.push(r);return r};
  check('survival mode',players.every(p=>p.getGameMode()===GameMode.Survival));
  check('idle swap keeps icon hidden',!debug(a)?.visible);
  const first=fire(b,'charged');
  await wait(4);first.followup=players.map(life);place(a,spot,-90);fire(c,'fast-other');
  for(const gap of [6,8,10]){
   await wait(24);prepare();await wait(4);fire(b,'open-'+gap);
   await wait(gap);place(a,spot,-90);fire(c,'early-'+gap);
  }
  await wait(24);prepare();await wait(4);fire(b,'open-synthetic');
  await wait(4);place(a,spot,-90);const pre=life(c);const applied=c.applyDamage(8,{cause:'entityAttack',damagingEntity:a});const delta=pre-life(c);check('4t synthetic base 8 = 2.12576',applied&&Math.abs(delta-2.12576)<.08);
  await wait(22);prepare();await wait(3);fire(b,'full-same');
  await wait(4);place(a,spot);place(b,north);fire(b,'fast-same');
  await wait(24);prepare();await wait(3);fire(b,'before-ready');
  await wait(12);place(a,spot,-90);fire(c,'ready-12');
  await wait(24);prepare(true);await wait(3);const sweep=fire(b,'sweep');await wait(2);sweep.followup=players.map(life);
  await wait(24);a.selectedSlotIndex=2;prepare();await wait(24);fire(b,'axe');
  await wait(6);a.selectedSlotIndex=1;
  await wait(8);place(a,spot,-90);fire(c,'switch-8');
  await wait(27);
  const cooled=debug(a)?.packet==='WL_ATK|OFF';
  a.selectedSlotIndex=2;await wait(4);a.selectedSlotIndex=1;await wait(4);
  check('no stray full-charge after switching at rest',cooled&&debug(a)?.packet==='WL_ATK|OFF');
  prepare();await wait(20);const eq=b.getComponent('minecraft:equippable');
  eq.setEquipment(EquipmentSlot.Chest,new ItemStack('minecraft:diamond_chestplate'));
  await wait(4);const armored=fire(b,'armor');check('armor reduces damage',armored.ok&&armored.damage>0&&armored.damage<7);
  await wait(24);prepare();eq.setEquipment(EquipmentSlot.Chest);await wait(5);
  place(a,{...spot,y:152.45});
  for(let n=0;n<6&&!a.isFalling;n++)await wait(1);
  const falling=a.isFalling;
  const crit=fire(b,'critical');check('falling critical = 10.5',falling&&crit.ok&&Math.abs(crit.damage-10.5)<.08);
  await wait(24);prepare();a.selectedSlotIndex=2;await wait(25);fire(b,'switch-start');
  await wait(6);a.selectedSlotIndex=1;await wait(15);
  place(a,spot,-90);const restored=fire(c,'restored');check('reloaded after changing weapons',restored.ok&&restored.damage===7);
  await wait(28);
  const peek=(name)=>trials.find(r=>r.label===name),near=(x,y)=>Math.abs(x-y)<.08;
  check('charged diamond sword = 7',near(peek('charged').damage,7));
  const early=[4,6,8,10].map(gap=>[gap,peek(gap===4?'fast-other':'early-'+gap)]).filter(([gap,r])=>r.ok);
  check('reduced real attack before full',early.length&&early.every(([gap,r])=>near(r.damage,7*(.2+.8*((gap+.5)/12.5)**2))));
  check('full after 12t',near(peek('ready-12').damage,7));
  check('full axe = 9',near(peek('axe').damage,9));
  check('sweep adds 1 on adjacent player',near(peek('sweep').before[2]-sweep.followup[2],1));
  check('reflection on first confirmed hit',near(peek('charged').before[0]-first.followup[0],7));
  check('no private charge on target',!debug(b)?.cycles&&!debug(c)?.cycles);
  check('indicator fills and clears',samples.some(s=>s.packet==='WL_ATK|100')&&samples.at(-1)?.packet==='WL_ATK|OFF');
  check('HUD full means sword damage is full after switch',peek('switch-8').icon!=='WL_ATK|100'||near(peek('switch-8').damage,7));

  const records=world.getDynamicPropertyIds().filter(k=>/^warland:report_v1_combat_\d+$/.test(k))
    .flatMap(k=>JSON.parse(world.getDynamicProperty(k))).filter(x=>x.tick>=first.t&&x.src==='minecraft:player'&&x.dst==='minecraft:player');
  const row=label=>records.filter(x=>x.tick===peek(label).t);
  const sw=peek('switch-8'),logged=row('switch-8');
  check('real switch landed with partial indicator',sw.ok&&sw.damage>0&&sw.damage<7&&/^WL_ATK\|\d+$/.test(sw.icon)&&sw.icon!=='WL_ATK|100');
  check('report once per switch hit',logged.length===1&&logged[0].weapon==='minecraft:diamond_sword'&&near(logged[0].damage,sw.damage));
  check('HUD matches the actual logged charge',Math.abs(Number(sw.icon.split('|')[1])/100-logged[0]?.charge)<.09);
  check('full charge logged at next loaded hit',row('restored').length===1&&row('restored')[0]?.charge===1);
  check('critical registered',row('critical').some(x=>x.critical===true));
  check('both targets of sweep logged',row('sweep').length===2&&row('sweep').some(x=>x.damage===1)&&row('sweep').some(x=>x.damage===7));
  check('valid build in records',records.length>0&&records.every(x=>/^\d+\.\d+\.\d+$/.test(x.version)));
  const calls=[],play=Player.prototype.playSound;
  try{
   Player.prototype.playSound=function(id,opt){
    if(id==='warland.thermal.explosion')calls.push({id:this.id,volume:opt?.volume});
    return play.call(this,id,opt);
   };
   const soundAt={...a.location};
   b.teleport({...soundAt,x:soundAt.x+16});
   c.teleport({...soundAt,x:soundAt.x+52});
   playThermalBlast(d,soundAt);
   check('thermal full gain at impact',calls.filter(v=>v.id===a.id&&v.volume===1).length===1);
   check('thermal distinct gain within range only',calls.some(v=>v.id===b.id&&v.volume>0&&v.volume<1)&&!calls.some(v=>v.id===c.id));
  }finally{Player.prototype.playSound=play;}
  for(const [name,values] of Object.entries({events,samples,trials}))console.warn('[PVP_'+name+'] '+JSON.stringify(values));
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks,cycles:debug(a)?.cycles,hud:personalHudDebug().length}));
 }catch(err){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,checks,error:String(err),stack:err.stack}));}
 finally{if(timer)system.clearRun(timer);for(const p of players)try{p.disconnect()}catch{}try{d.runCommand('tickingarea remove wl_pvp')}catch{}}
},90);
