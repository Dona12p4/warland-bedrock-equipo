// Disposable BDS probe. The console supplies an actual biome found with /locate.
import {world,system,ItemStack,BlockVolume} from '@minecraft/server';
import * as colossusModule from './bedrock/Colossi.js';
import {startColossus,clearColossus} from './bedrock/Colossi.js';
import {contactRig} from './config/ColossusRig.js';
import {COLOSSI as C} from './config/Colossi.js';
import {Journal} from './core/Persistence.js';
import {validateColossi} from './core/Colossi.js';
const j=new Journal(world,validateColossi,'warland_venue:colossi');
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const assertion=(condition,text)=>{if(!condition)throw Error(text);};
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>console.warn('[Colosos] READY'),10));
system.afterEvents.scriptEventReceive.subscribe(e=>{
 if(e.id==='probe:slopes')slopes(e.message).catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
 if(e.id==='probe:guards')guards().catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
 if(e.id==='probe:video')video().catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
 if(e.id==='probe:resume')resume().catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
 if(e.id==='probe:colosos')run(e.message).catch(error=>console.warn('[Colosos] FAIL '+error+' '+error.stack));
});
async function run(payload){
 const [kind,sx,sz,action]=payload.split(' '),x=Number(sx)+(action==='restart'?128:0),z=Number(sz);
 const d=world.getDimension('overworld'),area='venue_probe_colosos';
 await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:x-10,y:0,z:z-25},to:{x:x+53,y:0,z:z+25}});
 try{
  await wait(8);
  const y=Math.max(65,d.getTopmostBlock({x,z}).y);
  // A clear strip in the disposable test world, preserving the real biome.
  for(let wx=x-7;wx<=x+48;wx+=8){
   d.fillBlocks(new BlockVolume({x:wx,y:y+1,z:z-6},{x:wx+7,y:Math.min(y+50,318),z:z+6}),'air');
   d.fillBlocks(new BlockVolume({x:wx,y:y-2,z:z-6},{x:wx+7,y,z:z+6}),kind==='geode_colossus'?'grass_block':'sand');
  }
  await wait(8);
  const fake={dimension:d,location:{x:x-12,y:y+1,z},getViewDirection:()=>({x:1,y:0,z:0})};
  await startColossus(fake,kind,true);
  const t=j.read().trip,m=world.getEntity(t.entityId);assertion(m?.typeId==='warland_meteor:'+kind,'spawn');
  await wait(2);const health=m.getComponent('minecraft:health');assertion(health.currentValue===C.shortHealth,'health '+health.currentValue);const biome=d.getBiome(t.origin).id;
  const raw=kind==='geode_colossus'?'colossus_fragment':'centipede_fragment',cooked=kind==='geode_colossus'?'vitrified_geode':'tempered_chitin';
  for(const id of [raw,cooked])assertion(new ItemStack('warland_meteor:'+id).amount===1,'item');
  console.warn('[Colosos] SITE '+JSON.stringify({kind,x,z,y,origin:t.origin}));
  const oven=d.getBlock({x:x-5,y:y+1,z:z+5});oven.setType('minecraft:blast_furnace');
  const regular=d.getBlock({x:x-5,y:y+1,z:z+4});regular.setType('minecraft:furnace');
  const normal=regular.getComponent('minecraft:inventory').container;
  normal.setItem(0,new ItemStack('warland_meteor:'+raw));normal.setItem(1,new ItemStack('minecraft:coal'));
  const slots=oven.getComponent('minecraft:inventory').container;
  slots.setItem(0,new ItemStack('warland_meteor:'+raw));slots.setItem(1,new ItemStack('minecraft:coal'));
  await wait(100);assertion(m.location.x>t.origin.x+.4,'route');
  const afterHit=C.shortHealth*.9;
  health.setCurrentValue(afterHit);await wait(7);
  const rawDrops=()=>d.getEntities({type:'minecraft:item',location:m.location,maxDistance:14})
    .filter(e=>e.getComponent('minecraft:item').itemStack.typeId==='warland_meteor:'+raw);
  assertion(j.read().trip.paid===0&&m.getProperty('warland_venue:pose')===2&&rawDrops().length===0,'shake before first drop');
  if(action==='restart'){
    world.setDynamicProperty('warland_venue:colossus_probe_token',t.token);
    console.warn('[Colosos] RESTART_READY');return;
  }
  const held={...m.location};
  await wait(16);
  assertion(Math.hypot(m.location.x-held.x,m.location.y-held.y,m.location.z-held.z)<.001,'no displacement while shaking');
  assertion(j.read().trip.paid===1,'first reward');
  assertion(d.getEntities({type:'minecraft:item',location:m.location,maxDistance:10}).some(e=>e.getComponent('minecraft:item').itemStack.typeId==='warland_meteor:'+raw),'drop');
  health.setCurrentValue(1);await wait(10);
  assertion(j.read().trip.paid===1&&j.read().trip.closing,'last hit waits for shakes');
  let lastPaid=1,seenShake=false;
  for(let tick=0;tick<480&&j.read()?.trip?.phase==='walk';tick+=2){
    await wait(2);
    const current=j.read().trip;
    if(m.getProperty('warland_venue:pose')===2)seenShake=true;
    if(current.paid!==lastPaid){
      assertion(current.paid===lastPaid+1&&seenShake,'one visible shake per lot');
      lastPaid=current.paid;seenShake=false;
    }
  }
  await wait(2); // Entity properties become observable on the following simulation tick.
  assertion(lastPaid===10&&m.getProperty('warland_venue:pose')===4,'retreat after last release '+JSON.stringify([lastPaid,m.getProperty('warland_venue:pose'),j.read().trip.phase]));
  console.warn('[Colosos] ENDING '+JSON.stringify(j.read().trip.position));
  let chest,grass;
  if(kind==='geode_colossus'){
    const {x,y,z}=m.location,bx=Math.floor(x),bz=Math.floor(z);
    d.fillBlocks(new BlockVolume({x:bx-3,y,z:bz-3},{x:bx-1,y,z:bz+3}),'grass_block');
    grass=d.getBlock({x:bx-2,y:y+1,z:bz});grass.setType('short_grass');
    console.warn('[Colosos] GRASS '+JSON.stringify({p:grass.location,type:grass.typeId,states:grass.permutation.getAllStates()}));
    chest=d.getBlock({x:bx+2,y,z:bz});chest.setType('chest');
    chest.getComponent('minecraft:inventory').container.setItem(0,new ItemStack('minecraft:emerald',3));
  }
  await wait(170);const end=j.read();
  assertion(!slots.getItem(2)&&slots.getItem(0)?.typeId==='warland_meteor:'+raw,'blast furnace refuses raw fragment');
  assertion(!normal.getItem(2)&&normal.getItem(0)?.typeId==='warland_meteor:'+raw,'ordinary furnace refuses');
  const found=d.getEntities({type:'minecraft:item',location:t.origin,maxDistance:16}).map(a=>a.getComponent('minecraft:item').itemStack).filter(s=>s.typeId==='warland_meteor:'+raw).reduce((n,s)=>n+s.amount,0);
  assertion(found===t.rewards.reduce((a,b)=>a+b,0),'exact reward '+found);
  assertion(!end.trip,'end');
  if(kind==='geode_colossus'){
    assertion(end.formation?.length>10,'petrification');
    assertion(end.formation.every(c=>d.getBlock(c.p).typeId===c.type),'rocks');
    assertion(chest.getComponent('minecraft:inventory').container.getItem(0)?.amount===3,'chest preserved');
    assertion(end.formation.some(c=>c.before&&c.p.x===grass.x&&c.p.y===grass.y&&c.p.z===grass.z),'grass on the slope '+JSON.stringify({sample:end.formation.slice(0,4),p:grass.location,after:grass.typeId}));
    await clearColossus();assertion(end.formation.every(c=>d.getBlock(c.p).typeId===(c.before??'minecraft:air')),'slope cleanup');
  }
  console.warn('[Colosos] PASS '+kind+' '+JSON.stringify({biome,initialHealth:C.shortHealth,shortRoute:t.distance,paidLots:lastPaid,normalFurnace:'sin producto',fragments:t.rewards.reduce((a,b)=>a+b,0),formation:end.formation?.length??0,blastFurnace:'sin producto'}));
 }finally{if(world.tickingAreaManager.hasTickingArea(area))world.tickingAreaManager.removeTickingArea(area);}
}

async function resume(){
 await wait(65);const t=j.read().trip;
 assertion(t&&t.token===world.getDynamicProperty('warland_venue:colossus_probe_token'),'same event');
 const mob=world.getEntity(t.entityId);assertion(mob&&t.paid===1&&mob.getComponent('minecraft:health').currentValue===C.shortHealth*.9,'same entity and paid threshold');
 const items=mob.dimension.getEntities({type:'minecraft:item',location:t.origin,maxDistance:16})
   .map(e=>e.getComponent('minecraft:item').itemStack).filter(i=>i.typeId==='warland_meteor:colossus_fragment');
 assertion(items.reduce((s,i)=>s+i.amount,0)===t.rewards[0],'one lot across restart');
 assertion(mob.location.x>t.origin.x+.5,'walk after restart');
 await clearColossus();await wait(8);assertion(!j.read().trip&&!mob.isValid,'cancel after restart');
 console.warn('[Colosos] RESUME_PASS mismo recorrido y entidad; umbral pendiente al reiniciar pagado una vez; cancelación limpia');
}

async function video(){
 const d=world.getDimension('overworld'),report=[];
 // The copied world may contain the previous player's short-test formation.
 if(j.read()?.formation?.length)await clearColossus();
 for(const [kind,x,z,dx,dz] of [['astral_centipede',-1442.5,-1699.5,0,1],['geode_colossus',-1535.5,-1756.5,-1,0]]){
  const at={x:x-12*dx,y:95,z:z-12*dz};
  await startColossus({location:at,dimension:d,getViewDirection:()=>({x:dx,y:0,z:dz})},kind,true);
  const t=j.read().trip,m=world.getEntity(t.entityId),p=t.origin;
  let lo=p.y,hi=p.y,late=m.location,furthest=0;
  const visited=new Set();
  for(let i=0;i<960;i+=10){
   await wait(10);if(i===650)late=m.location;
   const at=m.location;lo=Math.min(lo,at.y);hi=Math.max(hi,at.y);
   furthest=Math.max(furthest,Math.hypot(at.x-p.x,at.z-p.z));
   visited.add(Math.floor(at.x)+","+Math.floor(at.z));
  }
  const distance=Math.hypot(m.location.x-p.x,m.location.z-p.z);
  console.warn('[Colosos] RECORDED_ROUTE '+JSON.stringify({kind,origin:p,offset:Math.hypot(p.x-x,p.z-z),distance,furthest,columns:visited.size,lo,hi,late:Math.hypot(m.location.x-late.x,m.location.z-late.z),end:m.location}));
  report.push({kind,distance,furthest,columns:visited.size,heightRange:hi-lo,late:Math.hypot(m.location.x-late.x,m.location.z-late.z)});
  await clearColossus();await wait(9);
 }
 // An animal can descend back toward the origin. Measure its excursion and recent progress.
 for(const route of report)assertion(route.furthest>16&&route.columns>=24&&route.heightRange>=4&&route.late>2,'route stalled on the recorded terrain '+JSON.stringify(route));
 // Compare the two new placements from the 3:30 recording, using their announced compass bearings.
 for(const [kind,x,z,dx] of [['astral_centipede',-1436.5,-1704.5,1],['geode_colossus',-1538.5,-1759.5,-1]]){
   await startColossus({dimension:d,location:{x:x-12*dx,y:94,z},getViewDirection:()=>({x:dx,y:0,z:0})},kind,true);
   const trip=j.read().trip,m=world.getEntity(trip.entityId);
   const origin=m.location;
   let maxSeparation=0,applied=0;
   for(let i=0;i<440;i+=6){
     await wait(6);
     const values=contactRig[kind].map((_,i)=>Number(m.getProperty('warland_venue:contact_'+i)));
     maxSeparation=Math.max(maxSeparation,(Math.max(...values)-Math.min(...values))/16);
     if(values.some(v=>Math.abs(v)>=4))applied++;
   }
   assertion(applied>0&&Math.hypot(m.location.x-origin.x,m.location.z-origin.z)>4,'no local adjustment at feedback site '+kind);
   console.warn('[Colosos] CONTACT_SITE '+JSON.stringify({kind,origin,applied,maxSeparation}));
   await clearColossus();await wait(8);
 }
 // Revisit the slope by the observer's final coordinates in Colosos.mp4.
 await startColossus({dimension:d,location:{x:-1549,y:98,z:-1753},getViewDirection:()=>({x:0,y:0,z:-1})},'geode_colossus',true);
 const here={x:-1547.5,y:95,z:-1759.5},area='venue_probe_rock';
 await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:-1560,y:0,z:-1772},to:{x:-1534,y:0,z:-1746}});
 await wait(8);
 colossusModule.placeFeedbackFixture(here);
 for(let i=0;i<580&&j.read()?.trip;i+=5)await wait(5);
 const rocks=j.read().formation??[];
 assertion(rocks.length>=6,'physical rock plan on recorded hillside');
 assertion(rocks.every(c=>d.getBlock(c.p).typeId===c.type),'physical rock on recorded hillside');
 console.warn('[Colosos] HILLSIDE_PASS '+JSON.stringify({blocks:rocks.length,first:rocks[0].p}));
 await clearColossus();world.tickingAreaManager.removeTickingArea(area);
 console.warn('[Colosos] VIDEO_PASS '+JSON.stringify(report));
}

// This fixture runs only in a fresh disposable world and never in the feedback snapshot.
async function guards(){
 const d=world.getDimension('overworld'),area='venue_probe_guard',x=1600,z=1600,y=240;
 const pos=(dx,dy,dz)=>({x:x+dx,y:y+dy,z:z+dz});
 await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:pos(-50,0,-50),to:pos(50,0,50)});
 try{
  await wait(5);d.fillBlocks(new BlockVolume(pos(-47,-1,-47),pos(47,0,47)),'stone');
  const fake={dimension:d,location:pos(0,1,0),getViewDirection:()=>({x:1,y:0,z:0})};
  for(const r of [12,24,40])for(const a of [0,-45,45,-90,90,-135,135,180]){
    const b=d.getBlock(pos(Math.floor(r*Math.cos(a*Math.PI/180)),0,Math.floor(r*Math.sin(a*Math.PI/180))));
    b.setType('minecraft:water');
  }
  const chest=d.getBlock(pos(12,0,0));chest.setType('minecraft:chest');
  const box=chest.getComponent('minecraft:inventory').container;box.setItem(0,new ItemStack('minecraft:emerald',3));
  await wait(4);
  let reason='';try{await startColossus(fake,'geode_colossus',true);}catch(error){reason=String(error);}
  assertion(reason.includes('Sin sitio seguro')&&!j.read()?.trip,'rechaza el agua y el cofre '+reason);
  d.fillBlocks(new BlockVolume(pos(-17,0,-3),pos(-7,0,3)),'stone');
  await wait(4);await startColossus(fake,'geode_colossus',true);
  const t=j.read().trip;
  assertion(t.origin.x<x,'encuentra la salida detrás del operador');
  assertion(box.getItem(0)?.amount===3,'inventario conservado');
  await clearColossus();await wait(8);
  d.fillBlocks(new BlockVolume(pos(-44,0,11),pos(43,0,19)),'stone');
  const runner={...fake,location:pos(-42,1,15)};
  await startColossus(runner,'geode_colossus',true);
  const moving=j.read().trip;
  const geo=world.getEntity(moving.entityId);
  let held,attackTicks=0,resumed=false;
  for(let tick=0;tick<530;tick+=2){
    await wait(2);
    const point=geo.location;
    if(geo.getProperty('warland_venue:pose')===3){
      if(!held)held=point;
      assertion(Math.hypot(point.x-held.x,point.y-held.y,point.z-held.z)<.001,'moves during stomp');
      attackTicks+=2;
    }else if(held&&Math.hypot(point.x-held.x,point.z-held.z)>.5)resumed=true;
  }
  assertion(attackTicks>=48&&resumed,'stationary stomp followed by walk');
  console.warn('[Colosos] ATTACK_PASS '+JSON.stringify({attackTicks,resumed}));
  const walked=j.read().trip.manualTravel;
  assertion(walked>32&&moving.distance===C.shortDistance,'longer route '+walked);
  await clearColossus();await wait(8);
  console.warn('[Colosos] WALK_PASS '+JSON.stringify({walked,planned:moving.distance}));
  // One-block shelf followed by a four-block wall. Test the swept head and tail against actual blocks.
  const arena={...fake,location:pos(-42,1,-20)};
  await startColossus(arena,'astral_centipede',true);
  const worm=world.getEntity(j.read().trip.entityId),base=worm.location;
  const bx=Math.floor(base.x),bz=Math.floor(base.z),by=base.y;
  d.fillBlocks(new BlockVolume({x:bx+10,y:by,z:bz-16},{x:bx+35,y:by,z:bz+16}),'sandstone');
  d.fillBlocks(new BlockVolume({x:bx+21,y:by+1,z:bz-16},{x:bx+21,y:by+4,z:bz+16}),'sandstone');
  let raised=false,approached=false;
  for(let tick=0;tick<440;tick+=2){
    await wait(2);
    const p=worm.location,yaw=worm.getRotation().y*Math.PI/180;
    for(const [n,point] of contactRig.astral_centipede.entries()){
      const x=p.x-point.along*Math.sin(yaw)+point.side*Math.cos(yaw);
      const z=p.z+point.along*Math.cos(yaw)+point.side*Math.sin(yaw);
      const y=p.y+Number(worm.getProperty('warland_venue:contact_'+n))/16;
      if(n>=24&&p.x<bx+10&&y>=by+.95)raised=true;
      if(p.x>bx+7)approached=true;
      assertion(d.getBlock({x:Math.floor(x),y:Math.floor(y+.65),z:Math.floor(z)})?.typeId!=='minecraft:sandstone','body penetrates wall '+JSON.stringify({p,n,x,y,z,by,yaw,bx}));
    }
  }
  assertion(raised&&approached,'approached wall, stepped up before the centre reached the shelf');
  console.warn('[Colosos] TERRAIN_PASS '+JSON.stringify({raised,approached}));
  await clearColossus();await wait(8);
  console.warn('[Colosos] GUARDS_PASS '+JSON.stringify({reason,site:t.origin,emeralds:box.getItem(0).amount}));
 }finally{world.tickingAreaManager.removeTickingArea(area);}
}

async function slopes(kind){
 const d=world.getDimension('overworld'),y=180,z=512,x=512,area='venue_probe_slopes';
 await world.tickingAreaManager.createTickingArea(area,{dimension:d,from:{x:x-30,y:0,z:z-12},to:{x:x+75,y:0,z:z+12}});
 try{
  const level=i=>Math.max(0,Math.min(8,Math.floor((i-3)/2),Math.floor((49-i)/2)));
  for(let i=-24;i<72;i++){
   const top=y+level(i);
   d.fillBlocks(new BlockVolume({x:x+i,y:y-1,z:z-8},{x:x+i,y:top,z:z+8}),'stone');
  }
  await wait(3);await startColossus({dimension:d,location:{x:x-12+.5,y:y+1,z:z+.5},getViewDirection:()=>({x:1,y:0,z:0})},kind,true);
  const t=j.read().trip,m=world.getEntity(t.entityId);
  let high=m.location.y,up=false,down=false,checks=0,peakGap=0;
  const rig=contactRig[kind];
  for(let tick=0;tick<1140&&m.location.x<x+55;tick+=2){
   await wait(2);const p=m.location;
   high=Math.max(high,p.y);
   const g=m.getProperty('warland_venue:grade_front');
   if(g>15)up=true;if(g< -15)down=true;
   // Check reported foot height against the fixture, away from blended block edges.
   const yaw=m.getRotation().y*Math.PI/180;
   for(const [n,foot] of rig.entries()){
     const fx=p.x-foot.along*Math.sin(yaw)+foot.side*Math.cos(yaw);
     if(Math.abs(fx-Math.floor(fx)-.5)>.15)continue;
     const planted=p.y+Number(m.getProperty('warland_venue:contact_'+n))/16;
     peakGap=Math.max(peakGap,Math.abs(planted-(y+1+level(Math.floor(fx)-x))));checks++;
   }
  }
  const end=m.location;
  assertion(up&&down&&high>=y+8.9&&end.y<y+1.6&&end.x>x+54,'ramp traversal '+JSON.stringify({kind,high,end,up,down}));
  assertion(checks>100&&peakGap<=.55,'support drift '+JSON.stringify({kind,checks,peakGap}));
  await clearColossus();await wait(8);
  console.warn('[Colosos] SLOPE_PASS '+kind+' '+JSON.stringify({rise:high-t.origin.y,dx:end.x-t.origin.x,finalY:end.y,up,down,checks,peakGap}));
 }finally{world.tickingAreaManager.removeTickingArea(area);}
}
