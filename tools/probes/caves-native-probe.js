import {world,system,GameMode,EntityDamageCause,BlockVolume,ItemStack} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {caverns,prepareCavern} from './components/warland_dark_bp/terrain.js';
import {den} from './components/warland_dark_bp/cave-life.js';
import {localToWorld} from './components/warland_dark_bp/umbral-caverns.js';
world.afterEvents.entityDie.subscribe(e=>{if(e.deadEntity.hasTag("wl_cavern"))console.warn("[DEAD] "+e.deadEntity.typeId+" "+e.damageSource.cause)});const wait=n=>new Promise(done=>system.runTimeout(done,n)),checks=[];
const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});if(!ok)throw Error(name+' '+JSON.stringify(detail))};
system.runTimeout(async()=>{
 let p;
 const d=world.getDimension('the_end'),home=world.getDimension('overworld');
 try{
  const place=await prepareCavern({x:7210,z:-6800});
  const s=caverns.saved(Math.floor(place.location.x/16),Math.floor(place.location.z/16));
  check('site v2',s?.version===2,s);
  d.runCommand('tickingarea add circle '+(s.x+24)+' 64 '+(s.z+24)+' 3 cave_test true');
  await wait(45);
  const volume=new BlockVolume({x:s.x,y:0,z:s.z},{x:s.x+47,y:0,z:s.z+47});
  const all=Array.from(d.getBlocks(volume,{includeTypes:['minecraft:bedrock']}).getBlockLocationIterator()).length;
  check('all y0',all===2304,all);
  let types={},cnt=0;
  for(let i=0;i<48;i++){
   for(let j=0;j<48;j++){
    const pos=localToWorld(s,i,j),a=caverns.column(s,pos.x,pos.z);if(!a)continue;
    for(let y=a.floor-1;y<=a.ceiling;y++){const k=d.getBlock({...pos,y}).typeId;types[k]=(types[k]||0)+1;}
    if(a.core&&![1,2,3].every(h=>d.getBlock({...pos,y:a.floor+h}).isAir))cnt++;
   }
   if(i%4===0)await wait(1);
  }
  check('habitats',types['warland:umbral_fulgurita']&&types['warland:nacar_drusa']&&types['warland:umbral_resina']&&types['minecraft:water'],types);
  check('paths',cnt===0,cnt);
  home.runCommand('tickingarea add circle 200 92 200 1 entrant true');await wait(30);
  p=spawnSimulatedPlayer({dimension:home,x:200,y:92,z:200},'GrutasQA',GameMode.Creative);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(10);
  const center=k=>({...den(s,k),y:s.y+1.1});
  const observed=new Set();
  for(const k of ['candil','regente','voltaica']){
   p.teleport(center(k),{dimension:d});await wait(54);
   check('safe underground entry '+k,Math.hypot(p.location.x-center(k).x,p.location.z-center(k).z)<3,p.location);
   for(const m of d.getEntities({families:['cave_fauna'],location:center(k),maxDistance:36})){
    observed.add(m.typeId);check(m.typeId+' valid',m.isValid&&Number.isInteger(m.getProperty('warland:maniobra')));
   }
  }
  check('all spawned',observed.size===7,[...observed]);
  const tracking={},strikes={},pre={};
  world.beforeEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===p.id){const id=e.damageSource.damagingEntity?.typeId+'_'+e.cancel;pre[id]=(pre[id]||0)+1}});
  world.afterEvents.entityHurt.subscribe(e=>{if(e.hurtEntity.id===p.id){const id=e.damageSource.damagingEntity?.typeId;strikes[id]=(strikes[id]||0)+e.damage}});
  home.runCommand('difficulty normal');home.runCommand('gamerule naturalregeneration false');

  for(const [k,pose] of Object.entries({candil:3,cascajo:3,sierpe:1,mordebrote:1,pescador:3,voltaica:1,regente:2})){
   let m=d.getEntities({type:'warland:'+k,location:center(k),maxDistance:12})[0];if(!m)throw Error('missing '+k+' '+JSON.stringify(d.getEntities({families:['cave_fauna']}).map(e=>[e.typeId,e.location])));
   const b=m.location;
   const loc=k==='regente'?{...center(k),z:center(k).z+3.4}:k==='voltaica'?{...b,y:s.y+.1}:{...b,y:s.y+1.05,z:b.z+1.1};
   p.teleport(loc,{dimension:d});p.setGameMode(GameMode.Survival);p.addEffect('resistance',340,{amplifier:0,showParticles:false});
   p.getComponent('health').resetToMaxValue();
   if(['candil','cascajo','regente'].includes(k))m.applyDamage(1,{damagingEntity:p,cause:EntityDamageCause.entityAttack});
   const poses=new Set();let minimum=20;
   for(let i=0;i<(k==='regente'?280:81);i+=4){minimum=Math.min(minimum,p.getComponent('health').currentValue);if(minimum<11)p.getComponent('health').resetToMaxValue(); poses.add(m.getProperty('warland:maniobra'));await wait(4)}
   p.setGameMode(GameMode.Creative);
   tracking[k]=[...poses];
   check('action '+k,k==='regente'?[4,5,6].every(n=>poses.has(n)):poses.has(pose),{tracking,strikes,pre,minimum,hp:p.getComponent('health').currentValue,pos:p.location,b});
  }
  for(const n of ['regente','sierpe','pescador','mordebrote','voltaica','cascajo'])check('damage '+n,strikes['warland:'+n]>0,strikes);
  check('no lethal pollen',!strikes['warland:candil']);
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
 finally{try{p?.disconnect()}catch{}for(const [dim,name] of [[d,'cave_test'],[home,'entrant']])try{dim.runCommand('tickingarea remove '+name)}catch{}}
},120);
