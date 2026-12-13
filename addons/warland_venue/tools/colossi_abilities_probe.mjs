// Disposable BDS world. Players trigger the normal scheduler; sampleCast only reads its telegraph.
import {world,system,GameMode,EntityDamageCause,BlockVolume} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {startColossus,clearColossus,sampleCast} from './bedrock/Colossi.js';
import {abilityTiming,offset} from './core/ColossusAbilities.js';
const wait=n=>new Promise(resolve=>system.runTimeout(resolve,n));
const check=(ok,label)=>{if(!ok)throw Error(label);};
const at={x:512.5,y:201,z:512.5};
async function run(kind){
 const d=world.getDimension('overworld'),team=[],cent=kind==='astral_centipede',results={};
 await world.tickingAreaManager.createTickingArea('movimientos',{dimension:d,from:{x:484,y:196,z:482},to:{x:654,y:206,z:542}});
 try{
  d.fillBlocks(new BlockVolume({x:484,y:200,z:482},{x:654,y:200,z:542}),'stone');
  d.runCommand('gamerule naturalregeneration false');d.runCommand('difficulty peaceful');
  await startColossus({dimension:d,location:at,getViewDirection:()=>({x:1,y:0,z:0})},kind,true);
  const mob=d.getEntities({type:'warland_meteor:'+kind})[0],h={dx:1,dz:0};
  for(const name of ['Contacto','Esquiva'])team.push(spawnSimulatedPlayer({...at,dimension:d},name,GameMode.Survival));
  const [p,q]=team,hp=who=>who.getComponent('health').currentValue;
  for(const kind of cent?['latigazo','emboscada']:['desplome','mortero']){
   let seen,damageTick=-1,triggered=false,released=false;
   const timing=abilityTiming[kind];
   const pose=kind==='latigazo'?6:kind==='desplome'?5:7;
   for(const who of team)who.getComponent('health').setCurrentValue(20);
   for(let elapsed=0;elapsed<690;elapsed+=2){
    const a=sampleCast();
    if(seen&&a!==seen)break;
    if(a?.kind===kind){
     if(!seen){
      seen=a;

      console.warn('[Colosos] CAST '+kind+' tick '+a.started);
      q.teleport(offset(a.origin,a.heading,0,-12));
      p.teleport(kind==='emboscada'?a.target:kind==='mortero'?a.marks[0].center:offset(a.origin,a.heading,0,2));
     }
     if(system.currentTick-a.started>=4)check(mob.getProperty('warland_venue:pose')===(kind==='desplome'&&a.side<0?6:pose),'wrong pose '+kind+' observed '+mob.getProperty('warland_venue:pose'));
     if(hp(p)<20&&damageTick===-1)damageTick=system.currentTick-a.started;
     // Native knockback remains enabled; the second player stays outside.
     if(kind==='emboscada'&&system.currentTick-a.started>=30&&system.currentTick-a.started<=32){
      const r=mob.getViewDirection(),head=offset(mob.location,{dx:r.x,dz:r.z},86.45/16,0);
      check(Math.hypot(head.x-a.target.x,head.z-a.target.z)<.45,'head missed warning');
     }
    }else if(!seen){
     const origin=mob.location;
     const long=kind==='mortero'?-10:kind==='emboscada'?11:0;
     p.teleport(offset(origin,h,long,long?0:2));
     q.teleport(offset(origin,h,0,kind==='latigazo'?-2:-12));
     if(kind==='emboscada'&&!triggered){
      mob.applyDamage(105,{cause:EntityDamageCause.entityAttack,damagingEntity:p});
      triggered=true;
     }
    }
    if(mob.getProperty('warland_venue:pose')===2)released=true;
    await wait(2);
   }
   const damage=20-hp(p);
   check(seen&&damage===timing.damage&&hp(q)===20&&damageTick>=timing.impact&&damageTick<=timing.impact+5,
    kind+' hp='+hp(p)+','+hp(q)+' tick='+damageTick+' pose='+mob.getProperty('warland_venue:pose')+' bossHP='+mob.getComponent('health').currentValue);
   if(kind==='emboscada')check(released,'missing mineral shake during threshold');
   results[kind]={damage,damageTick,dodged:20-hp(q)};
  }

 }finally{
  for(const p of team)if(p.isValid)p.disconnect();
  await clearColossus();await wait(8);
  world.tickingAreaManager.removeTickingArea('movimientos');
 }
 console.warn('[Colosos] ABILITIES_PASS '+kind+' '+JSON.stringify(results));
}
system.afterEvents.scriptEventReceive.subscribe(e=>{
 if(e.id==='probe:abilities')run(e.message).catch(err=>console.warn('[Colosos] FAIL '+err+' '+err.stack));
});
