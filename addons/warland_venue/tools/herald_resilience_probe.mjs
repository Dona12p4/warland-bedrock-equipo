// Disposable BDS. Read actual HP after each hit; the second boot reuses the same boss.
import {world,system,GameMode,BlockVolume,ItemStack,EnchantmentTypes,EntityDamageCause} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {followHerald,stopHeraldDuel} from './bedrock/HeraldDuel.js';
import {setProbeFight} from './bedrock/RiftParticipation.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n));
const log=message=>console.warn('[HeraldLife] '+message);
const equal=(actual,expected,label)=>{if(Math.abs(actual-expected)>.02)throw Error(label+' '+actual+' !== '+expected);};
const journal='warland_venue:herald_resilience_probe';
let inspectId;
function trace(stage,e){
  if(e.hurtEntity.id===inspectId)log(stage+' '+JSON.stringify({damage:e.damage,cause:e.damageSource.cause,source:e.damageSource.damagingEntity?.typeId,hp:e.hurtEntity.getComponent('health')?.currentValue}));
}
world.beforeEvents.entityHurt.subscribe(e=>trace('antes',e));
async function run(){
  const d=world.getDimension('overworld'),at={x:360.5,y:215,z:360.5};
  const old=world.getDynamicProperty(journal);
  if(old){
    const {id,hp}=JSON.parse(old);
    const p=spawnSimulatedPlayer({...at,x:at.x-2,dimension:d},'Retorno',GameMode.Survival);
    await world.tickingAreaManager.createTickingArea('herald_readback',{dimension:d,from:{x:350,y:210,z:350},to:{x:370,y:225,z:370}});
    for(let i=0;i<20&&!world.getEntity(id);i++)await wait(5);
    const boss=world.getEntity(id),health=boss?.getComponent('health');
    if(!health)throw Error('No se recuperó el jefe '+id+'; existentes: '+d.getEntities({type:'warland_venue:rift_herald'}).map(e=>e.id));
    equal(health.currentValue,hp,'PV guardados');equal(health.effectiveMax,400,'máximo guardado');
    followHerald(boss,boss,[p],'resilience');stopHeraldDuel('resilience');
    boss.applyDamage(11,{cause:EntityDamageCause.magic,damagingEntity:p});
    await wait(2);
    equal(hp-health.currentValue,5,'mitigación guardada tras reiniciar');log('Reinicio BDS: '+hp+' PV conservados; magia 11 → 5');log('PASS');
    return;
  }
  await world.tickingAreaManager.createTickingArea('test_herald_resilience',{dimension:d,from:{x:350,y:210,z:350},to:{x:370,y:225,z:370}});
  d.fillBlocks(new BlockVolume({x:350,y:214,z:350},{x:370,y:214,z:370}),'minecraft:stone');
  const mob=d.spawnEntity('warland_venue:rift_herald',at),hp=mob.getComponent('health');
  const players=Array.from({length:4},(_,i)=>spawnSimulatedPlayer({...at,z:at.z-2,x:at.x+2*i,dimension:d},'Lucha'+i,i===3?GameMode.Adventure:GameMode.Survival));
  const observer=spawnSimulatedPlayer({...at,x:at.x+7,dimension:d},'Mira',GameMode.Creative),p=players[0];
  const bag=p.getComponent('inventory').container;
  await wait(75);equal(hp.currentValue,400,'PV iniciales');equal(hp.effectiveMax,400,'máximo');
  const equip=(sharp=false)=>{
    const sword=new ItemStack('minecraft:netherite_sword');
    if(sharp)sword.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('sharpness'),level:5});
    bag.setItem(0,sword);p.selectedSlotIndex=0;
  };
  async function hit(perform){
    await wait(16);const before=hp.currentValue;
    await perform();await wait(2);return before-hp.currentValue;
  }
  async function melee(critical){
    p.teleport({...at,z:at.z-1.8},{facingLocation:at});mob.teleport(at);p.clearVelocity();mob.clearVelocity();
    if(critical){
      p.teleport({...at,y:at.y+2.2,z:at.z-1.8},{facingLocation:at});
      await wait(5);
      if(p.getVelocity().y>=0 || p.isOnGround)throw Error('El defensor no está cayendo');
    }
    p.attackEntity(mob);
  }
  const group=n=>{
    const before=hp.currentValue;
    followHerald(mob,mob,[...players.slice(0,n),observer],'resilience');
    stopHeraldDuel('resilience');
    equal(hp.currentValue,before,'alta/baja de participantes');
  };
  let plain,enchanted,crit;
  for(const [n,factor] of [[1,1],[2,1.4],[3,1.8],[4,2.2],[1,2.2]]){
    group(n);equip();
    const sword=await hit(()=>melee(false));
    equip(true);
    const sharp=await hit(()=>melee(false)),critical=await hit(()=>melee(true));
    const magic=await hit(()=>mob.applyDamage(11,{cause:EntityDamageCause.magic,damagingEntity:p}));
    if(plain===undefined){plain=sword;enchanted=sharp;crit=critical;}
    log(JSON.stringify({defensores:n,factor,netherita:sword,filoV:sharp,critico:critical,magia:magic,hp:hp.currentValue}));
    if(!(sword>0&&sharp>sword&&critical>sharp))throw Error('Progresión netherita/Filo/crítico');
    equal(sword,plain/factor,'espada');equal(sharp,enchanted/factor,'Filo');equal(critical,crit/factor,'crítico');equal(magic,11/factor,'magia');
  }
  world.beforeEvents.entityHurt.subscribe(e=>trace('tras resistencia',e));
  world.afterEvents.entityHurt.subscribe(e=>trace('after',e));
  const fight={id:'probe',s:at,damage:{}},below={...at,y:-44};
  setProbeFight(fight);
  d.fillBlocks(new BlockVolume({x:357,y:-45,z:357},{x:364,y:-39,z:364}),'air');
  d.fillBlocks(new BlockVolume({x:357,y:-45,z:357},{x:364,y:-45,z:364}),'stone');
  p.teleport({...below,z:below.z-2});
  for(const test of ['overkill','kill']){
    const target=d.spawnEntity('warland_venue:rift_herald',below);
    target.setDynamicProperty('warland_venue:rift_owner','probe');
    followHerald(target,target,players,'probe');stopHeraldDuel('probe');
    target.triggerEvent('warland_venue:engage');await wait(5);
    inspectId=target.id;
    if(test==='overkill'){
      target.getComponent('health').setCurrentValue(1);
      target.applyDamage(22,{cause:EntityDamageCause.magic,damagingEntity:p});
      await wait(2);log('Crédito overkill en jefe con 1 PV: '+JSON.stringify(fight.damage));
      if(fight.damage[p.id]!==1)throw Error('El mínimo de participación contó PV nominales o perdió el último PV');
    }else{
      target.kill();await wait(3);const hp=target.isValid?target.getComponent('health')?.currentValue:0;
      log('kill() dejó '+hp+' PV');
      if(hp>0)throw Error('kill() mitigado');
    }
  }
  setProbeFight(undefined);p.teleport({...at,z:at.z-2});await wait(60);
  world.setDynamicProperty(journal,JSON.stringify({id:mob.id,hp:hp.currentValue}));log('SAVED');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>run().catch(e=>console.error('[HeraldLife] FAIL '+e+' '+e.stack)),20));
