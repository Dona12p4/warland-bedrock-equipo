// Sólo se inyecta en Venue Smoke: estaciones e inventarios reales, sin cliente.
import {world,system,ItemStack,BlockPermutation} from '@minecraft/server';
const key='warland_venue:astral_probe',area='venue_astral_probe';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const check=(value,message)=>{if(!value)throw Error(message);};
const branches=['light','dark'],stations=['blast_furnace','furnace','smoker'];
world.afterEvents.worldLoad.subscribe(()=>system.runTimeout(()=>void run(),20));
async function run(){
 const dim=world.getDimension('overworld');let saved;
 try{
  if(!world.tickingAreaManager.hasTickingArea(area))await world.tickingAreaManager.createTickingArea(area,{dimension:dim,from:{x:64,y:215,z:64},to:{x:95,y:225,z:95}});
  saved=JSON.parse(world.getDynamicProperty(key)??'null');
  const chestPos={x:80,y:220,z:80};
  if(saved){
   const box=dim.getBlock(chestPos).getComponent('minecraft:inventory').container;
   const expected=branches.flatMap(b=>[`warland_meteor:raw_${b}_ingot`,`warland_meteor:${b}_ingot`]);
   expected.forEach((id,i)=>check(box.getItem(i)?.typeId===id&&box.getItem(i)?.amount===3,'Persistencia '+id));
   // Restaurar sólo las celdas de esta sonda aislada tras verificar la recarga.
   for(const original of saved){const block=dim.getBlock(original.pos);block.getComponent('minecraft:inventory')?.container?.clearAll();block.setPermutation(BlockPermutation.resolve(original.type,original.states));}
   world.setDynamicProperty(key,undefined);world.tickingAreaManager.removeTickingArea(area);
   console.warn('[Venue astral probe] RELOAD_PASS cuatro IDs/cantidades conservados; fixture restaurado');return;
  }
  const positions=[...branches.flatMap((_,b)=>stations.map((_,s)=>({x:66+b*10+s*2,y:220,z:66}))),chestPos];
  saved=positions.map(pos=>{const p=dim.getBlock(pos).permutation;check(p.type.id==='minecraft:air','Fixture ocupado');return{pos,type:p.type.id,states:p.getAllStates()};});
  // Persistir el respaldo antes de la primera escritura, incluso en este ensayo.
  world.setDynamicProperty(key,JSON.stringify(saved));
  const cases=[];
  for(let b=0;b<branches.length;b++)for(let s=0;s<stations.length;s++){
   const block=dim.getBlock(positions[b*3+s]);block.setType('minecraft:'+stations[s]);
   const inventory=block.getComponent('minecraft:inventory').container;
   inventory.setItem(0,new ItemStack(`warland_meteor:raw_${branches[b]}_ingot`,2));
   inventory.setItem(1,new ItemStack('minecraft:coal',8));
   cases.push({branch:branches[b],station:stations[s],inventory});
  }
  const chest=dim.getBlock(chestPos);chest.setType('minecraft:chest');const box=chest.getComponent('minecraft:inventory').container;
  branches.flatMap(b=>[`warland_meteor:raw_${b}_ingot`,`warland_meteor:${b}_ingot`]).forEach((id,i)=>{
   const item=new ItemStack(id,3);check(item.maxAmount===64,'Pila '+id);box.setItem(i,item);
  });
  await wait(280);
  const results=cases.map(({branch,station,inventory:c})=>{
   const input=c.getItem(0),fuel=c.getItem(1),output=c.getItem(2);
   if(station==='blast_furnace'){
    check(!input&&output?.typeId===`warland_meteor:${branch}_ingot`&&output.amount===2,'Cocción '+branch);
    check(fuel?.amount<8,'Combustible '+branch);
   }else check(input?.amount===2&&!output&&fuel?.amount===8,'Estación negativa '+station+'/'+branch);
   return{branch,station,input:input?.amount??0,fuel:fuel?.amount??0,output:output?.amount??0};
  });
  console.warn('[Venue astral probe] SMELT_PASS '+JSON.stringify(results));
 }catch(e){console.error('[Venue astral probe] FAIL '+String(e));}
}
