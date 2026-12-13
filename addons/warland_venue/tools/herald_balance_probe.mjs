// Runs only in the disposable Bedrock server. Defensive equipment uses real item slots.
import {world,system,GameMode,BlockVolume,ItemStack,EquipmentSlot,EnchantmentTypes} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {followHerald,stopHeraldDuel} from './bedrock/HeraldDuel.js';
import {HERALD_ATTACKS} from './core/HeraldDuel.js';
const wait=n=>new Promise(done=>system.runTimeout(done,n));
async function exercise(){
  const dim=world.getDimension('overworld'),center={x:360,y:215,z:360};
  await world.tickingAreaManager.createTickingArea('test_herald_balance',{dimension:dim,from:{x:350,y:210,z:350},to:{x:370,y:225,z:370}});
  dim.fillBlocks(new BlockVolume({x:350,y:214,z:350},{x:370,y:214,z:370}),'minecraft:stone');
  const core=dim.spawnEntity('warland_venue:ancient_crystal',{...center,y:217});
  const boss=dim.spawnEntity('warland_venue:rift_herald',{x:357.8,y:215,z:356.5});
  const bot=spawnSimulatedPlayer({...center,dimension:dim},'Defensor',GameMode.Survival);
  const gear=bot.getComponent('equippable'),health=bot.getComponent('health');
  const slots=[[EquipmentSlot.Head,'helmet'],[EquipmentSlot.Chest,'chestplate'],[EquipmentSlot.Legs,'leggings'],[EquipmentSlot.Feet,'boots']];
  dim.runCommand('gamerule naturalregeneration false');
  const measured=new Map(),phases=['sin_armadura','netherita','proteccion_iv','absorcion_i_con_proteccion_iv','esquiva'];
  if(world.getDifficulty()==='Peaceful')phases.push('escudo_frontal');
  console.warn('[HeraldoBalance] dificultad '+world.getDifficulty());
  let previous=0,phase=0,current;
  for(let tick=0;tick<2200;tick++){
    if(phase===phases.length)break;
    const scenario=phases[phase];
    followHerald(boss,core,[bot],'balance');
    const signal=boss.getProperty('warland_venue:duel_attack');
    if(signal && !previous){
      current={kind:signal,before:health.currentValue,at:system.currentTick};
    }
    if(current && system.currentTick-current.at===HERALD_ATTACKS[current.kind].contact+4){
      const loss=current.before-health.currentValue;
      const expected=scenario==='sin_armadura'?Math.abs(loss-16.8)<.05:
        scenario==='netherita'?Math.abs(loss-12)<.05:
        scenario==='proteccion_iv'?loss>=6:
        scenario==='absorcion_i_con_proteccion_iv'?(measured.size===0?loss>=0:loss>=6):loss===0;
      if(!expected)throw Error(scenario+' '+current.kind+' pérdida='+loss);
      measured.set(current.kind,loss);
      console.warn('[HeraldoBalance] '+phases[phase]+' '+HERALD_ATTACKS[current.kind].name+' '+loss+' PV');
      health.setCurrentValue(20);current=undefined;
      if(measured.size===3){
        phase++;measured.clear();
        if(phase===1||phase===2)for(const [slot,part] of slots){
          const item=new ItemStack('minecraft:netherite_'+part);
          if(phase===2)item.getComponent('enchantable').addEnchantment({type:EnchantmentTypes.get('protection'),level:4});
          gear.setEquipment(slot,item);
        }
        if(phases[phase]==='absorcion_i_con_proteccion_iv')bot.addEffect('absorption',800,{amplifier:0});
        if(phases[phase]==='escudo_frontal'){
          gear.setEquipment(EquipmentSlot.Offhand,new ItemStack('minecraft:shield'));
          bot.isSneaking=true;
        }
      }
    }
    if(!signal || (current && scenario==='esquiva')){
      const b=boss.location;
      // Stand in front before commitment, then step entirely outside the arc for dodge checks.
      bot.teleport({x:b.x+(signal?6:0),y:center.y,z:b.z+2},{facingLocation:b});
    }
    previous=signal;
    await wait(1);
  }
  stopHeraldDuel('balance');
  if(phase!==phases.length)throw Error('mediciones incompletas '+phase+' '+JSON.stringify([...measured]));
  console.warn('[HeraldoBalance] PASS');
}
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>exercise().catch(e=>console.error('[HeraldoBalance] FAIL '+e+' '+e.stack)),20));
