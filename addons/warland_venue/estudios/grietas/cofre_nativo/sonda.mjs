// Disposable BDS probe. The production add-on never imports this module.
import {world,system,ItemStack} from '@minecraft/server';
system.runTimeout(()=>{
  try {
    const manager=world.virtualContainerManager;
    if(!manager){console.warn('[CofreNativo] API ausente');return;}
    const make=()=>manager.create({size:27,title:'Cofre Astral Sellado'});
    const a=make(),b=make();
    a.setItem(0,new ItemStack('minecraft:golden_apple',1));
    b.setItem(0,new ItemStack('minecraft:arrow',12));
    if(a.size!==27 || b.size!==27 || a.getItem(0)?.typeId!=='minecraft:golden_apple')throw Error('Contenido compartido');
    b.setItem(0);
    if(!a.getItem(0) || b.getItem(0))throw Error('Retirada cruzada');
    if(typeof a.open!=='function' || typeof a.close!=='function' ||
       !world.afterEvents.virtualContainerItemChange || !world.afterEvents.virtualContainerClose)throw Error('Interfaz incompleta');
    console.warn('[CofreNativo] 27 casillas x 2 instancias; contenidos y retirada independientes; apertura, cierre y eventos disponibles');
  } catch(e){console.warn('[CofreNativo] ERROR '+e);}
},25);
