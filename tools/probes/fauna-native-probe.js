// Isolated lab only. No script-controlled damage or poses on the victims.
import {world,system,GameMode,EntityDamageCause,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok);if(!ok)throw Error(name+' '+JSON.stringify(detail))};
const at=(x,z=0)=>({x:x+.5,y:202,z:z+.5});
const mode=m=>m.getProperty('warland:maniobra');
system.runTimeout(async()=>{
 const d=world.getDimension('the_end'),home=world.getDimension('overworld'),players=[],hits=[];
 const spawn=(k,x=0,z=0)=>d.spawnEntity('warland:'+k,at(x,z));
 const reset=()=>{for(const p of players)p.getComponent('health').resetToMaxValue()};
 try{
  home.runCommand('tickingarea add circle 200 92 200 1 entrant true');
  home.runCommand('difficulty normal');
  d.runCommand('tickingarea add -32 170 -32 48 216 32 cave_test true');await wait(40);
  for(const name of ['DanielGamerSC','VisitanteCueva']){
   const p=spawnSimulatedPlayer({dimension:home,x:200,y:92,z:200},name,GameMode.Creative);
   p.setDynamicProperty('warland:welcome_hud_107',true);
   p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
   players.push(p);
  }
  const [p,q]=players;
  await wait(20);for(const a of players)a.teleport({x:8.5,y:53,z:8.5},{dimension:d});
  await wait(90);
  d.runCommand('fill -24 201 -16 41 201 16 stone');
  d.runCommand('fill -24 202 -16 41 213 16 air');
  const move=(a,x,z=0)=>a.teleport(at(x,z),{dimension:d});
  move(p,24);move(q,-16);await wait(26);
  check('deck loaded',d.getBlock({x:0,y:201,z:0}).isSolid&&Math.abs(p.location.y-202)<1,p.location);
  world.afterEvents.entityHurt.subscribe(({hurtEntity:v,damage,damageSource:src})=>{
   const e=src.damagingEntity;
   if(players.some(a=>a.id===v.id)&&e?.isValid&&e.hasTag('wl_cavern'))hits.push([e.typeId.slice(8),mode(e),v.id===p.id?'attacker':'witness',damage,system.currentTick]);
  });
  const strike=m=>m.applyDamage(1,{damagingEntity:p,cause:EntityDamageCause.entityAttack});
  const lizard=spawn('sierpe');p.setGameMode(GameMode.Survival);
  await wait(35);const x=lizard.location.x;
  move(p,32);await wait(32);
  check('salamander follows beyond 15 and walks',x>1&&lizard.location.x>x+1&&mode(lizard)===2,{x,end:lizard.location,pose:mode(lizard)});
  for(let i=0;i<205&&!hits.some(h=>h[0]==='sierpe');i++)await wait(1);
  check('salamander reaches and hurts',hits.some(h=>h[0]==='sierpe'&&h[3]>0),{hits,at:lizard.location,p:p.location});
  lizard.remove();reset();move(p,1);const flower=spawn('mordebrote',0);
  await wait(42);check('sleeping bud',mode(flower)===3&&!hits.some(h=>h[0]==='mordebrote'),mode(flower));
  const bag=p.getComponent('inventory').container;
  bag.setItem(p.selectedSlotIndex,new ItemStack('minecraft:netherite_pickaxe',1));
  const pos={x:2,y:202,z:1};
  for(const ore of ['minecraft:stone','warland:umbral_resina']){
   d.getBlock(pos).setType(ore);p.lookAtBlock(pos);await wait(5);p.breakBlock(pos);
   for(let i=0;i<75&&!d.getBlock(pos).isAir&&mode(flower)===3;i++)await wait(1);
   p.stopBreakingBlock();await wait(6);
   if(ore==='minecraft:stone')check('plain stone does not wake the flower',d.getBlock(pos).isAir&&mode(flower)===3,{pose:mode(flower),block:d.getBlock(pos).typeId});
  }
  await wait(32);
  check('real mineral wakes flower and bite hurts',hits.some(h=>h[0]==='mordebrote'&&h[3]>0),{pose:mode(flower),hits});
  flower.remove();p.removeEffect('poison');reset();
  // Stop before the ore drops. A first hit must also wake a distant bud.
  move(p,1);const signals=[];
  world.afterEvents.playerSwingStart.subscribe(e=>{if(e.player.id===p.id)signals.push(e.swingSource)});
  world.afterEvents.entityHitBlock.subscribe(e=>signals.push('hit:'+e.hitBlock?.typeId));
  const dormant=spawn('mordebrote',-16);
  const hard=d.getBlock(pos);hard.setType('minecraft:deepslate_diamond_ore');
  bag.setItem(p.selectedSlotIndex,new ItemStack('minecraft:iron_pickaxe',1));
  p.lookAtBlock(pos);await wait(10);
  check('ore in view leaves the flower hidden',mode(dormant)===3,mode(dormant));
  const first=p.breakBlock(pos);await wait(8);p.stopBreakingBlock();await wait(4);
  const early={first,ore:hard.typeId,phase:mode(dormant),signals:signals.slice(),loc:dormant.location,ray:p.getBlockFromViewDirection({maxDistance:6})?.block?.typeId};
  console.warn('[MENU_STEP] ore signals '+JSON.stringify(early));
  check('first tapping of unbroken vanilla ore wakes a bud further than 12',early.first&&early.phase!==3&&!hard.isAir&&signals.length>0,early);
  dormant.remove();hard.setType('minecraft:air');bag.setItem(p.selectedSlotIndex,undefined);
  // Injure each defender without a Regente. A closer witness must stay safe.
  q.setGameMode(GameMode.Survival);
  for(const species of ['candil','cascajo','mordebrote']){
   reset();move(p,2,0);move(q,0,1);const target=spawn(species);
   await wait(37);const start=hits.length;
   const was=mode(target);
   if(species==='mordebrote'){p.lookAtEntity(target);await wait(4);p.attackEntity(target);}
   else strike(target);
   for(let i=0;i<128&&hits.length===start;i++){await wait(1);if(i%15===0)reset();}
   const response=hits.slice(start).filter(h=>h[0]===species);
   check(species+' direct retaliation only at attacker',response.some(h=>h[2]==='attacker'&&h[3]>0)&&response.every(h=>h[2]==='attacker'),{response,was,mode:mode(target),p:p.location,m:target.location,hp:target.getComponent('health').currentValue});
   target.remove();p.removeEffect('poison');p.removeEffect('slowness');await wait(20);
  }
  reset();move(p,7);move(q,3,1);q.setGameMode(GameMode.Survival);
  const boss=spawn('regente'),guards=[spawn('candil',3),spawn('cascajo',3,2)];
  await wait(42);
  check('boss has 300 health',boss.getComponent('health').currentValue===300);
  check('guards hide initially',guards.every(m=>mode(m)===2),guards.map(mode));
  strike(boss);
  // Both defenders must land a hit before the player runs to the far end.
  const trace=[];
  for(let n=0;n<90;n++){
   if(n%5===0){
    reset();
    trace.push([system.currentTick,...guards.map(m=>[mode(m),+Math.hypot(m.location.x-p.location.x,m.location.z-p.location.z).toFixed(2)])]);
   }
   await wait(1);
  }
  const defense=hits.filter(h=>h[0]==='candil'||h[0]==='cascajo');
  const guardResult=defense.every(h=>h[2]==='attacker')&&new Set(defense.map(h=>h[0])).size===2;
  const guardInfo={defense,guards:guards.map(m=>[m.location,mode(m)]),p:p.location,trace};
  for(const m of guards)m.remove();
  move(p,21);move(q,22,2);
  let began,impact;
  for(let n=0;n<135;n++){
   if(n%5===0)reset();
   if(mode(boss)===6){
    began??=system.currentTick;
    if(system.currentTick-began===24)impact=boss.location;
   }
   await wait(1);
  }
  const shock=hits.filter(h=>h[0]==='regente'&&h[1]===6&&h[3]>=5);
  check('moth follows miner away from home',impact?.x>12,impact);
  check('one ground slam per player',shock.length===2&&new Set(shock.map(h=>h[2])).size===2,{began,shock,hits,impact,p:p.location,q:q.location});
  check('impact synchronized',shock.every(h=>h[4]-began>=26&&h[4]-began<=35),{began,shock});
  check('both guards hit the attacker only',guardResult,guardInfo);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{
  for(const p of players)try{p.disconnect()}catch{}
  for(const [dim,name] of [[d,'cave_test'],[home,'entrant']])try{dim.runCommand('tickingarea remove '+name)}catch{}
 }
},120);
