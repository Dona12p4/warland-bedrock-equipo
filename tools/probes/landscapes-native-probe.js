// Sampling points are for the WARLAND 3 BETA seed, found with the native locate command.
import {spawnSimulatedPlayer} from '@minecraft/server-gametest';
import {world,system,BiomeTypes,BlockVolume,GameMode} from '@minecraft/server';
const spots=[
 ['bosque_amatista',2702,65,511,'birch_log'],
 ['oasis_desierto',-616,66,423,'water'],
 ['costa_tropical',1316,69,-985,'jungle_log'],
 ['bosque_zafiro',1503,63,-1223,'spruce_log'],
 ['selva_manglares',1105,77,-1497,'mangrove_log'],
 ['playa_palmeras',1688,61,-409,'jungle_log'],
 ['caverna_palida',1542,0,-854,'calcite'],
 ['oceano_musgo',1816,63,-664,'moss_block'],
 ['bosque_otono',1041,72,-263,'dark_oak_log'],
 ['ribera_cerezos',913,63,-1584,'cherry_log']
];
const wait=n=>new Promise(done=>system.runTimeout(done,n));
system.runTimeout(async()=>{
 const checks=[],d=world.getDimension('overworld');
 const check=(name,ok,detail)=>{checks.push({name,passed:!!ok,detail});console.warn('[MENU_STEP] '+name+' '+!!ok+' '+JSON.stringify(detail))};
 try{
 for(const [key,x,y,z,signature] of spots){
   const id='warland:'+key;
   const areaName='paisajes_'+key;
   check(key+' registry',BiomeTypes.get(id)?.id===id);
   let requested=false,player;
   try{
    d.runCommand(`tickingarea add circle ${x} ${y} ${z} 3 ${areaName} true`);
    requested=true;
    await wait(42);
    player=spawnSimulatedPlayer({dimension:d,x:x+.5,y:130,z:z+.5},'BiomaQA',GameMode.Creative);
    player.setDynamicProperty('warland:first_journey_v1','complete');
    player.setDynamicProperty('warland:lobby_arrived_v1',true);
    for(let trial=0;trial<25;trial++){
       await wait(5);
       if(d.getBlock({x:x-32,y,z:z-32})&&d.getBlock({x:x+32,y,z:z+32}))break;
    }
    const blocks={},range=34;
    let samples=0,where=null;
    // The column under a crown and its surface may belong to different biomes.
    for(let dy of [0,4,-4,8,-8])for(let dx=-32;dx<=32;dx+=4)for(let dz=-32;dz<=32;dz+=4){
       const p={x:x+dx,y:y+dy,z:z+dz},distance=dx*dx+dy*dy+dz*dz;
       if(d.getBlock(p)&&d.getBiome(p)?.id===id){samples++;if(!where||distance<where.d)where={...p,d:distance}}
    }
    check(key+' natural',samples>0,{samples,where});
    const lo=key==='caverna_palida'?-36:34,hi=key==='caverna_palida'?28:114;
    const volume=new BlockVolume({x:x-range,y:lo,z:z-range},{x:x+range,y:hi,z:z+range});
    const names=[...new Set([signature,'jungle_log','oak_leaves','cherry_leaves','sandstone','water','moss_block','mud','calcite','allium','cornflower','orange_tulip','pink_tulip'])];
    for(const name of names){
       const points=d.getBlocks(volume,{includeTypes:['minecraft:'+name]},true);
       let hits=0;
       for(const pos of points.getBlockLocationIterator()){
         if(d.getBiome(pos)?.id===id && ++hits>=256)break;
       }
       if(hits)blocks[name]=hits;
    }
    check(key+' blocks',blocks[signature]>0,blocks);
   }finally{
    try{player?.disconnect()}catch{}
    if(requested)d.runCommand(`tickingarea remove ${areaName}`);
   }
   await wait(4);
 }
 console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.every(c=>c.passed),checks,visualVerified:false}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}));}
},80);
