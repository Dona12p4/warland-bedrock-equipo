// Controlled shore in an isolated world. The encounter, journal and recipe items are production assets.
import {BlockVolume,ItemStack,system,world} from '@minecraft/server';
import {startColossus,clearColossus,requestCoastTest,loadCoastFixture} from './bedrock/Colossi.js';
import {CoastalEncounter} from './bedrock/CoastalCrab.js';
import {checkHookRoute} from './bedrock/MoltHook.js';
import {Journal} from './core/Persistence.js';
import {validateColossi} from './core/Colossi.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const assert=(v,msg)=>{if(!v)throw Error(msg);};
async function run(){
 const d=world.getDimension('overworld');
 const j=new Journal(world,validateColossi,'warland_venue:colossi'),place={x:40,y:64,z:40};
 await loadCoastFixture(place);
 try{

  const fill=(low,high,block)=>d.fillBlocks(new BlockVolume(low,high),block);
  for(let x=16;x<=63;x+=8)fill({x,y:64,z:16},{x:x+7,y:121,z:63},'air');
  fill({x:16,y:59,z:16},{x:63,y:60,z:63},'sand');
  fill({x:16,y:61,z:16},{x:63,y:63,z:42},'water');
  fill({x:16,y:61,z:43},{x:63,y:63,z:63},'sand');
  // Same vertical shot as the feedback: support a single floating solid block.
  const cell={x:36,y:78,z:36},block=d.getBlock(cell);block.setType('minecraft:white_wool');
  const anchor={x:36.5,y:78,z:36.5},head={x:36.5,y:70.5,z:36.5};
  const cast={player:{dimension:d,getHeadLocation:()=>head},range:25,landing:{end:anchor},cell,anchor,type:block.typeId,states:block.permutation.getAllStates()};
  const ray=n=>d.getBlockFromRay(head,{x:0,y:1,z:0},{maxDistance:n,includeLiquidBlocks:false,includePassableBlocks:false});
  assert(ray(16)?.block.y===78,'initial aim on floating wool');
  let missed=0;
  for(const distance of [7.2,7.5,7.8]){
    head.y=78-distance;
    if(!ray(distance+.04))missed++;
    assert(!checkHookRoute(cast),'valid overhead anchor at '+distance);
  }
  const obstacle=d.getBlock({x:36,y:75,z:36});obstacle.setType('minecraft:stone');
  assert(checkHookRoute(cast)?.includes('camino bloqueado'),'wall blocks the shot');
  obstacle.setType('minecraft:air');block.setType('minecraft:air');
  assert(checkHookRoute(cast)?.includes('anclaje perdido'),'removed wool releases the shot');
  console.warn('[Colosos] HOOK_RAYS previous misses '+missed+'/3; fixed 3/3; obstruction and removed anchor distinguished');
  await wait(5);
  const source={location:place,dimension:d,getViewDirection:()=>({x:0,y:0,z:1})};
  await startColossus(source,'coastal_crab',true);
  const trip=j.read().trip,mob=world.getEntity(trip.entityId);
  assert(trip.coastAnchor&&trip.coastStones.length===4&&trip.coastStones.every(p=>d.getBlock(p).typeId==='minecraft:andesite'),'four-block coastal outcrop');
  world.setDynamicProperty('warland_venue:coast_test_stone',JSON.stringify(trip.coastStones));
  await wait(3);
  assert(mob.typeId==='warland_venue:coastal_crab','actor');
  assert(mob.getComponent('minecraft:health').currentValue===500,'short health '+mob.getComponent('minecraft:health').currentValue);
  assert(new ItemStack('warland_venue:molt_hook').amount===1,'item');
  const tip=d.spawnEntity('warland_venue:molt_hook_tip',place);
  await wait(2);tip.setProperty('warland_venue:fiber_length',8.25);tip.setProperty('warland_venue:fiber_pitch',-32.75);
  for(let tick=0;tick<40;tick+=2){
    await wait(2);
    if(tip.getProperty('warland_venue:fiber_length')===8.25)break;
  }
  assert(tip.getProperty('warland_venue:fiber_length')===8.25&&tip.getProperty('warland_venue:fiber_pitch')===-32.75,'tether properties '+JSON.stringify([tip.getProperty('warland_venue:fiber_length'),tip.getProperty('warland_venue:fiber_pitch')]));
  tip.remove();await wait(5);
  assert(mob.getProperty('warland_venue:coast_pose')===6,'entrance');
  await wait(28);
  const frame=mob.getProperty('warland_venue:coast_entrance_tick'),axis=mob.getProperty('warland_venue:coast_anchor_z');
  assert(frame>=25&&frame<90&&axis<-140,'server anchor during pull '+JSON.stringify([frame,axis]));
  await wait(78);
  const land=mob.location;
  assert(!j.read().trip.coastLanding&&land.y>=63.5&&Math.hypot(land.x-trip.origin.x,land.z-trip.origin.z)>4.8,'shore arrival '+JSON.stringify([land,j.read().trip]));
  for(const [name,pose,ticks] of [['sweep',5,56],['charge',8,87],['brine',9,80]]){
    requestCoastTest(name);let seen=false;
    for(let i=0;i<60;i+=2){await wait(2);if(mob.getProperty('warland_venue:coast_pose')===pose){seen=true;break;}}
    assert(seen,'missing '+name);
    const before=mob.location;
    await wait(ticks+3);
    if(name==='charge')assert(Math.hypot(mob.location.x-before.x,mob.location.z-before.z)>4,'short charge');
  }
  assert(j.read().trip.paid===0,'unearned claw');
  mob.getComponent('minecraft:health').setCurrentValue(251);
  await wait(8);
  assert(j.read().trip.paid===0&&!j.read().trip.owed&&mob.getProperty('warland_venue:coast_pose')!==7,'molt above half health');
  mob.getComponent('minecraft:health').setCurrentValue(250);
  for(let tick=0;tick<112&&mob.getProperty('warland_venue:coast_pose')!==7;tick+=2)await wait(2);
  assert(mob.getProperty('warland_venue:coast_pose')===7,'molt');
  await wait(48);
  const drops=d.getEntities({type:'minecraft:item',location:mob.location,maxDistance:12}).filter(e=>e.getComponent('minecraft:item').itemStack.typeId==='warland_venue:molt_claw');
  assert(drops.length===1&&j.read().trip.paid===1,'single drop');
  world.setDynamicProperty('warland_venue:coast_test_id',mob.id);
  console.warn('[Colosos] COAST_RESTART_READY entrance, shore, three attacks, lateral travel, molt at 250/500 only, single claw, tether');
 }catch(error){await clearColossus();throw error;}
}
async function resume(){
  const j=new Journal(world,validateColossi,'warland_venue:colossi');
  await wait(30);
  const trip=j.read().trip,mob=world.getEntity(trip.entityId);
  assert(mob.isValid&&mob.id===world.getDynamicProperty('warland_venue:coast_test_id')&&trip.paid===1,'recovery');
  mob.getComponent('minecraft:health').setCurrentValue(180);
  await wait(58);
  const all=mob.dimension.getEntities({type:'minecraft:item',location:mob.location,maxDistance:25});
  assert(all.filter(e=>e.getComponent('minecraft:item').itemStack.typeId==='warland_venue:molt_claw').length===1,'duplicate on restart');
  await clearColossus();await wait(8);
  assert(!mob.isValid&&!j.read().trip,'cleanup');
  const stone=world.getDynamicProperty('warland_venue:coast_test_stone'),d=world.getDimension('overworld'),place={x:40,y:64,z:40};
  await loadCoastFixture(place);
  assert(JSON.parse(stone).every(p=>d.getBlock(p).isAir),'temporary outcrop cleanup');
  d.fillBlocks(new BlockVolume({x:16,y:63,z:43},{x:63,y:63,z:63}),'sandstone');
  await startColossus({location:place,dimension:d,getViewDirection:()=>({x:0,y:0,z:1})},'coastal_crab',true);
  const next=j.read().trip,anchor=next.coastAnchor;
  assert(anchor&&!next.coastStone&&!next.coastStones,'use existing rock on exposed shore');
  const ground={x:Math.floor(anchor.x),y:anchor.y-1,z:Math.floor(anchor.z)};
  await clearColossus();await wait(10);await loadCoastFixture(place);
  assert(!j.read().trip&&d.getBlock(ground).typeId==='minecraft:sandstone','existing stone preserved on cancel');
  // Drive the normal two-tick encounter adapter across both edges of a sand shelf.
  d.fillBlocks(new BlockVolume({x:16,y:63,z:43},{x:63,y:63,z:63}),'sand');
  d.fillBlocks(new BlockVolume({x:32,y:64,z:48},{x:36,y:64,z:62}),'sand');
  const start={x:28.5,y:64,z:55.5},walker=d.spawnEntity('warland_venue:coastal_crab',start);
  const walk={...next,position:start,origin:{x:56,y:64,z:55.5},dx:0,dz:-1,coastLanding:undefined,coastAnchor:undefined,
    paid:1,owed:1,closing:false,due:Date.now()+60000};
  const encounter=new CoastalEncounter(()=>false,()=>false,()=>{});
  let minRoll=0,maxRoll=0,maxHeight=0,maxStep=0,leg=false,previous=start.y;
  try{
    for(let n=0;n<230;n++){
      encounter.tick(walk,walker,system.currentTick);await wait(2);
      assert(walker.getProperty('warland_venue:coast_pose')!==4,'patrol must not hook bare sand');
      const y=walker.location.y,roll=walker.getProperty('warland_venue:coast_roll');
      minRoll=Math.min(minRoll,roll);maxRoll=Math.max(maxRoll,roll);maxHeight=Math.max(maxHeight,y);maxStep=Math.max(maxStep,Math.abs(y-previous));previous=y;
      leg ||= Array.from({length:8},(_,n)=>walker.getProperty('warland_venue:leg_'+n)).some(px=>Math.abs(px)>=3);
      if(walk.position.x>40.4)break;
    }
    const stats=JSON.stringify({minRoll,maxRoll,maxHeight,maxStep,leg,finish:walk.position});
    assert(minRoll<-60&&maxRoll>60&&maxHeight>64.85&&maxStep<.3&&leg&&walk.position.x>40&&Math.abs(previous-64)<.15,'adaptation '+stats);
    console.warn('[Colosos] COAST_SLOPE '+stats);
  }finally{walker.remove();}
  const block={x:30,y:64,z:51};
  d.getBlock(block).setType('minecraft:stone');
  const caster=d.spawnEntity('warland_venue:coastal_crab',start),patrol=new CoastalEncounter(()=>false,()=>false,()=>{});
  const cast={...walk,position:start,dx:0,dz:-1};let latched=false;
  try{
    for(let n=0;n<50;n++){
      patrol.tick(cast,caster,system.currentTick);await wait(2);
      if(caster.getProperty('warland_venue:coast_pose')!==4||caster.getProperty('warland_venue:coast_entrance_tick')<17)continue;
      const coord=axis=>caster.getProperty('warland_venue:coast_anchor_'+axis)/64;
      // Heading -Z: source +X is world +X, front points towards decreasing Z.
      const x=caster.location.x+24.3/16+coord('x'),y=caster.location.y+15/16+coord('y'),z=caster.location.z-28/16+coord('z');
      assert(x>=block.x-.03&&x<=block.x+1.03&&y>=block.y-.03&&y<=block.y+1.03&&z>=block.z-.03&&z<=block.z+1.03,'patrol hook target '+JSON.stringify({x,y,z}));
      latched=true;break;
    }
    assert(latched,'no patrol hook on real rock');
  }finally{caster.remove();}
  console.warn('[Colosos] COAST_PASS recovered actor, one claw after restart, outcrop cleanup; both shore anchors; walks up and down sand shelf; patrol casts only onto real rock');
}
system.afterEvents.scriptEventReceive.subscribe(e=>{
 const step=e.id==='probe:coast'?run:e.id==='probe:coast_resume'?resume:undefined;
 if(step)step().catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
});
