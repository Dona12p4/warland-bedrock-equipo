// Run on the disposable local BDS only, with WARLAND_FIREWORKS_PROBE=1 and --menu-probe.
import {world,system,GameMode,ItemStack,CommandPermissionLevel} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
const wait=t=>new Promise(done=>system.runTimeout(done,t));
const checks=[];
const check=(name,ok,info)=>{checks.push({name,passed:!!ok,info});if(!ok)throw Error(name+' '+JSON.stringify(info))};
const rocket='hog:new_years_firework', item='hog:confetti_gun';
let launches=0,first,peak=0;
world.afterEvents.entitySpawn.subscribe(({entity})=>{
    if(entity.typeId===rocket){launches++;if(!first)first={entity,y:entity.location.y};}
});
system.runTimeout(async()=>{
    const dim=world.getDimension('overworld'),home={x:11000.5,y:100,z:11000.5};
    let p;
    try{
        dim.runCommand('tickingarea add circle 11000 100 11000 3 fireworks_probe true');
        await wait(55);
        dim.runCommand('fill 10995 99 10995 11005 99 11005 stone');
        p=spawnSimulatedPlayer({dimension:dim,...home},'Festival probe',GameMode.Survival);
        p.setDynamicProperty('warland:first_journey_v1','complete');p.setDynamicProperty('warland:lobby_arrived_v1',true);
        await wait(45);
        p.teleport(home);p.setGameMode(GameMode.Survival);
        const inv=p.getComponent('minecraft:inventory').container;
        inv.setItem(8,new ItemStack('minecraft:diamond',3));
        for(const mode of [GameMode.Survival,GameMode.Creative]){
            p.setGameMode(mode);await wait(3);
            p.selectedSlotIndex=7;p.stopUsingItem();p.lookAtLocation({...home,y:120});await wait(22);
            const pile=new ItemStack(item,64);pile.nameTag='Fiesta';
            inv.setItem(0,pile);p.selectedSlotIndex=0;await wait(3);
            const fired=p.useItemInSlot(0);await wait(6);p.stopUsingItem();
            const rest=inv.getItem(0);
            check('confetti stack '+mode,fired&&rest?.amount===(mode===GameMode.Creative?64:63)&&rest.nameTag==='Fiesta',rest?.amount);
            p.selectedSlotIndex=7;await wait(22);
            inv.setItem(0,new ItemStack(item));p.selectedSlotIndex=0;await wait(3);
            const used=p.useItemInSlot(0);await wait(6);p.stopUsingItem();
            const left=inv.getItem(0)?.typeId;
            check('confetti '+mode,used && (mode===GameMode.Creative?left===item:!left),{left,used});
        }
        check('other slot safe',inv.getItem(8)?.amount===3);
        const tag='warland:operator_'+p.id;
        world.setDynamicProperty(tag,p.name);
        p.commandPermissionLevel=CommandPermissionLevel.GameDirectors;
        await wait(6);
        const start=p.runCommand('warland:fiesta');
        await wait(16);
        check('festival command',start.successCount>0 && launches>0,{launches});
        check('rocket rises',first.entity.isValid&&first.entity.location.y>first.y+2,{from:first.y,to:first.entity.location.y});
        p.runCommand('warland:fiesta');
        const count=()=>dim.getEntities({type:rocket,location:home,maxDistance:200}).length;
        for(let i=0;i<22;i++){await wait(20);peak=Math.max(peak,count());}
        check('automatic cleanup',!first.entity.isValid&&count()===0,{remaining:count()});
        check('one shared show with limit',launches===100 && peak<=11 && peak>=1,{launches,peak});
        check('no damage',p.getComponent('minecraft:health').currentValue>0);
        console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks,visualVerified:false}));
    }catch(error){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(error),stack:error.stack,checks}));}
    finally{try{p?.disconnect();dim.runCommand('tickingarea remove fireworks_probe');}catch{}}
},180);
