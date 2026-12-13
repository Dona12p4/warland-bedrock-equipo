// Native melee event and projectile checks in a disposable chamber. No client is attached.
import {world,system,BlockVolume} from '@minecraft/server';
const wait=n=>new Promise(r=>system.runTimeout(r,n));

async function measure(){
  const dim=world.getDimension('overworld'), origin={x:360,y:215,z:360};
  await world.tickingAreaManager.createTickingArea('wave_motion',{
    dimension:dim,from:{x:340,y:209,z:340},to:{x:380,y:221,z:380}
  });
  dim.fillBlocks(new BlockVolume({x:340,y:214,z:340},{x:380,y:214,z:380}),'stone');
  const token='probe_motion';
  function spawn(role,at){
    const mob=dim.spawnEntity('warland_venue:'+role,at);
    mob.setDynamicProperty('warland_venue:rift_owner',token);
    return mob;
  }
  const core=spawn('ancient_crystal',origin),hurt=new Map();
  world.afterEvents.entityHurt.subscribe(e=>{
    const mob=e.damageSource.damagingEntity;
    if(mob&&e.hurtEntity.id===core.id)hurt.set(mob.id,system.currentTick);
  });
  for(const role of ['stalker','brute','ravager','invoker']){
    const mob=spawn('rift_'+role,{...origin,z:357.5});
    let start,end;
    for(let i=0;i<140;i++){
      await wait(1);
      const striking=mob.getProperty('warland_venue:showing_strike');
      if(striking && start===undefined)start=system.currentTick;
      if(!striking && start!==undefined){end=system.currentTick;break;}
    }
    const contact=hurt.get(mob.id);
    if(start===undefined||end===undefined||contact===undefined||Math.abs(contact-start)>3)
      throw Error(role+' '+JSON.stringify({start,end,contact}));
    console.warn('[WaveMotion] '+role+' contacto '+contact+' señal '+start+' fin '+end);
    if(role==='invoker'){
      mob.triggerEvent('warland_venue:show_cast');await wait(2);
      if(!mob.getProperty('warland_venue:showing_cast'))throw Error('sin gesto de conjuro');
      mob.triggerEvent('warland_venue:show_strike');await wait(20);
      if(mob.getProperty('warland_venue:showing_cast'))throw Error('conjuro atascado');
    }
    mob.remove();await wait(20);
  }
  const shots=new Map();
  world.afterEvents.entitySpawn.subscribe(({entity})=>{
    if(entity.typeId!=='minecraft:arrow')return;
    const owner=entity.getComponent('minecraft:projectile')?.owner;
    if(owner?.typeId==='warland_venue:rift_archer')shots.set(owner.id,(shots.get(owner.id)??0)+1);
  });
  for(const perch of [false,true]){
    if(perch)dim.fillBlocks(new BlockVolume({x:359,y:215,z:349},{x:361,y:219,z:351}),'stone');
    const archer=spawn('rift_archer',{x:360.5,y:perch?220:215,z:perch?350.5:351});
    if(perch)archer.triggerEvent('warland_venue:hold_perch');
    for(let n=0;n<140 && !shots.has(archer.id);n++)await wait(1);
    if(!shots.has(archer.id))throw Error('sin flecha real del tirador '+Number(perch));
    console.warn('[WaveMotion] tiro real del arquero con variante '+archer.getComponent('minecraft:variant').value);
    archer.remove();
  }
  console.warn('[WaveMotion] PASS');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>measure().catch(e=>console.error('[WaveMotion] FAIL '+e)),20));
