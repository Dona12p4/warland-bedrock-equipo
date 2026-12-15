// Disposable GameTest fixture. The campaign's effective day must be >= 8.
import {world,system,ItemStack,GameMode} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {rootDay} from './components/warland_bp/main.js';
import {protectDeposit} from './components/warland_bp/forge-runtime.js';
const wait=t=>new Promise(r=>system.runTimeout(r,t));
const checks=[],attempts=[];
const check=(name,ok)=>{checks.push({name,passed:!!ok});if(!ok)throw Error(name);};
const cases=[['ambar_colgante','ambar_ancestral'],['ambar_en_raiz','ambar_ancestral'],['veta_brasa','brasa_en_bruto'],['veta_eco','geoda_eco'],['veta_corona','opalo_corona']];
const tiers=['minecraft:netherite_pickaxe',...['raiz','brasa','eco','corona'].map(v=>'warland:pico_'+v)];
const pos={x:2204,y:96,z:-2000},feet={x:2204.5,y:95,z:-2002.5};
world.beforeEvents.playerBreakBlock.subscribe(e=>{
 if(e.player.name==='TestMiner')attempts.push([e.block.typeId,e.itemStack?.typeId,e.cancel]);
});
system.runTimeout(async()=>{
 let p;
 const home=world.getDimension('overworld'),n=world.getDimension('nether');
 try{
  check('week two active',rootDay()>=8);
  for(const d of [home,n]){
   d.runCommand('tickingarea add circle 2204 96 -2000 2 wl_mining_'+(d===home?'a':'b')+' true');
   await wait(40);
   // Let the engine finish loading the disposable fixture before placing any blocks.
   for(let time=0;time<160;time+=2){
    try{if(d.getBlock({x:2200,y:94,z:-2006})&&d.getBlock({x:2209,y:100,z:-1995}))break;}catch{}
    await wait(2);
   }
   d.runCommand('fill 2200 94 -2006 2209 100 -1995 stone');
   d.runCommand('fill 2201 95 -2005 2208 99 -1996 air');
   d.getBlock({...pos,y:97}).setType('minecraft:dark_oak_log');
  }
  p=spawnSimulatedPlayer({dimension:home,...feet},'TestMiner',GameMode.Survival);
  p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
  await wait(20);
  const bag=p.getComponent('minecraft:inventory').container;
  for(const [block,drop] of cases){
   const amber=block.startsWith('ambar'),d=amber?home:n;
   if(p.dimension.id!==d.id){p.teleport(feet,{dimension:d});await wait(28);}
   p.setGameMode(GameMode.Survival);p.teleport(feet,{dimension:d});
   const ore='warland:'+block;
   d.getBlock(pos).setType(ore);await wait(3);
   check('placed '+block,d.getBlock(pos).typeId===ore);
   const event=(tool,day,dim=d)=>{
    const e={player:p,cancel:false,block:{dimension:dim,typeId:ore},itemStack:tool?{typeId:tool.includes(':')?tool:'minecraft:'+tool}:undefined};
    protectDeposit(e,()=>day);return e.cancel;
   };
   check('week 1 locked '+block,event(tiers[4],7));
   check('empty hand '+block,event(null,8));
   check('wrong item '+block,event('netherite_axe',8));
   if(!amber)check('old overworld vein locked '+block,event(tiers[4],8,home));
   const required=Math.max(0,cases.findIndex(c=>c[0]===block)-1);
   for(const tool of [...['wooden','stone','golden','copper','iron','diamond'].map(t=>'minecraft:'+t+'_pickaxe'),...tiers]){
    const rank=tiers.indexOf(tool),good=rank>=required;
    check('guard '+block+' '+tool,event(tool,8)!==good);
    // Isolate the new sample from loose drops created by the real pickaxe test.
    const sample={x:2207,y:96,z:-1997};
    for(const e of d.getEntities({type:'minecraft:item',location:pos,maxDistance:9}))e.remove();
    await wait(1);
    check('clean sample '+block+' '+tool,!d.getEntities({type:'minecraft:item',location:sample,maxDistance:3}).length);
    d.runCommand('loot spawn 2207 96 -1997 mine 2204 96 -2000 '+tool);
    await wait(2);
    let amount=0;
    for(const entity of d.getEntities({type:'minecraft:item',location:{x:2207,y:96,z:-1997},maxDistance:3})){
     const item=entity.getComponent('minecraft:item')?.itemStack;
     if(item?.typeId==='warland:'+drop)amount+=item.amount;
     entity.remove();
    }
    check('native loot '+block+' '+tool+' '+amount,amount===(rank>required?2:good?1:0));
   }
   for(const tool of [tiers[required-1]??'minecraft:diamond_pickaxe',tiers[required],tiers[required+1]]){
    const good=tiers.indexOf(tool)>=required;
    d.getBlock(pos).setType(ore);
    p.stopBreakingBlock();bag.setItem(p.selectedSlotIndex,new ItemStack(tool,1));
    p.lookAtBlock(pos);await wait(6);
    const start=attempts.length;
    p.breakBlock(pos);
    for(let t=0;t<130&&attempts.length===start;t+=2)await wait(2);
    p.stopBreakingBlock();await wait(4);
    check('real break event '+tool+' '+block,attempts.length>start);
    check('retention '+tool+' '+block,d.getBlock(pos).typeId===(good?'minecraft:air':ore));
    if(good){
     const held=bag.getItem(p.selectedSlotIndex);
     const damage=held.getComponent('minecraft:durability').damage;
     check('durability '+held.typeId+' '+block+' '+damage,held.typeId===tool&&damage===1);
    }
   }
  }
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,attempts}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,checks,attempts,error:String(e)+' '+e.stack}));}
 finally{try{p?.disconnect();}catch{}}
},80);
