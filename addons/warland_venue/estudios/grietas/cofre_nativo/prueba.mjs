// Only injected into a throwaway BDS. GameTest players have no interactive client.
import {world,system,ItemStack,GameMode,Direction} from '@minecraft/server';
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {loadVault,storage,bag,active,finish,openRiftChest} from './bedrock/RiftChest.js';
const wait=t=>new Promise(done=>system.runTimeout(done,t));
const check=(c,m)=>{if(!c)throw Error(m);};
const log=m=>console.warn('[PruebaCofre] '+m);
const marker='warland_venue:sonda_dos_barriles';
async function test(){
  const d=world.getDimension('overworld');
  await loadVault();
  const saved=world.getDynamicProperty(marker);
  if(saved){
    const [a,b]=JSON.parse(saved).map(i=>bag(i,false));
    check(a.getItem(0)===undefined && b.getItem(0) && a.getItem(25)?.nameTag==='Objeto propio','Reinicio con dos reservas');
    log('REINICIO_OK retiro, objeto propio y reserva del segundo jugador conservados');return;
  }
  const at={x:360,y:215,z:360};
  await world.tickingAreaManager.createTickingArea('sonda_cofre_practica',{dimension:d,from:at,to:at});
  const place={...at,z:at.z+1};
  d.getBlock(place).setType('minecraft:chest');world.setDynamicProperty('warland_venue:nativo_practica',JSON.stringify(place));
  const ids=[];
  const players=['CofreA','CofreB'].map((n,i)=>spawnSimulatedPlayer({...at,x:at.x+i,dimension:d},n,GameMode.Creative));
  for(const p of players){
    p.teleport({...at,x:at.x+.5,y:at.y+1,z:place.z+1.7},{facingLocation:place});
    p.useItemOnBlock(new ItemStack('minecraft:stick'),place,Direction.South,{x:.5,y:.5,z:1});
    await wait(6);
    ids.push(p.getDynamicProperty('warland_venue:nativo_ensayo_nativo_altar'));
  }
  if(ids.some(i=>typeof i!=='number')){
    log('GameTest no produjo ambos gestos; ejercicio directo de la entrada de apertura');
    for(let i=0;i<2;i++)if(ids[i]===undefined){
      await openRiftChest(players[i],'ensayo_nativo','altar',()=>true);
      ids[i]=players[i].getDynamicProperty('warland_venue:nativo_ensayo_nativo_altar');
    }
  }else log('Dos interacciones Bedrock sobre el mismo bloque');
  check(ids.every(i=>typeof i==='number')&&ids[0]!==ids[1],'Identidades de reserva');
  const a=bag(ids[0],false),b=bag(ids[1],false);
  check(a.size===27&&b.size===27&&a.getItem(0)&&b.getItem(0),'Inventarios separados');
  const first=players[0];
  const session=active.get(first.id);
  if(session){
    log('open aceptado por BDS para el jugador simulado; interfaces solicitadas: '+active.size);
    const own=new ItemStack('minecraft:diamond_pickaxe');own.nameTag='Objeto propio';
    session.chest.setItem(0);session.chest.setItem(25,own);
    session.chest.close();
    // Bots cannot acknowledge on-screen input. Use the same final-snapshot writer as the close event.
    if(active.has(first.id))finish(first.id,Array.from({length:27},(_,i)=>session.chest.getItem(i)));
  }else{
    log('BDS no presenta pantallas a este bot; ensayo del almacén usando ItemStacks reales');
    a.setItem(0);const own=new ItemStack('minecraft:diamond_pickaxe');own.nameTag='Objeto propio';a.setItem(25,own);
  }
  const reopened=storage(first,'ensayo_nativo','altar');
  check(!reopened.getItem(0)&&reopened.getItem(25)?.nameTag==='Objeto propio'&&b.getItem(0),'Reapertura y aislamiento');
  world.setDynamicProperty(marker,JSON.stringify(ids));log('GUARDADO');
}
system.runTimeout(()=>void test().catch(e=>log('ERROR '+e+' '+e.stack)),30);
