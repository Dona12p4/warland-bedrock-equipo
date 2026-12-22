// Disposable BDS only. This script is never included in WARLAND.mcaddon.
import {system, world, BlockVolume, BlockTypes} from '@minecraft/server';
const sleep = n => new Promise(resolve=>system.runTimeout(resolve,n));
const checks = [];
function note(name,ok,detail){
  checks.push({name,passed:!!ok,detail});
  console.warn('[MENU_STEP] '+name+' '+!!ok+' '+JSON.stringify(detail));
}
system.runTimeout(async()=>{
  const d=world.getDimension('overworld'), sm=world.structureManager;
  try{
    const registered=sm.getPackStructureIds();
    // Pack paths in nested directories use the whole directory as namespace.
    for(const [prefix,count] of [['vr:',992],['skytown:',23],['mst:',55],['wl_rpg:',347]]){
      const rows=registered.filter(n=>n.startsWith(prefix)||n.startsWith(prefix.slice(0,-1)+'/'));
      note(prefix+'templates',rows.length===count,[rows.length,rows[0]]);
    }
    const cases=['warland:exp_med_plains_ground','warland:exp_rpg_plains_not_frozen_site_ground_m2','skytown:skytown','voxen:town_plains'];
    // Coordinates returned by /locate on a fresh lab using the WARLAND seed.
    // Check unmodified terrain first. No /place, fill, cloning or player at these sites.
    const sites=[[0, 3637, -3621], [1, 4628, -8004], [1, 16637, 12142], [1, -21880, -18760], [2, 458, 438], [3, -2968, -1960]];
    const materials=['stone_bricks','cobblestone','spruce_planks','oak_planks','cobblestone_wall','hay_block',
      'oak_fence','lantern','mossy_cobblestone','mossy_stone_bricks','polished_andesite','stone_brick_stairs',
      'barrel','chest','campfire','chiseled_stone_bricks','spruce_stairs','oak_stairs','smooth_stone','glass_pane',
      'spruce_fence','spruce_slab','oak_slab','chain','bookshelf','brick_block','cherry_planks','ladder'].map(x=>'minecraft:'+x).filter(x=>BlockTypes.get(x));
    for(const [i,x,z] of sites){
      let loaded=false;
      try{
        d.runCommand('tickingarea add circle '+x+' 80 '+z+' 3 natural96 true');loaded=true;
        await sleep(60);
        for(let n=0;n<20 && !d.getBlock({x,y:80,z});n++) await sleep(5);
        // RPG plains includes three giant oaks with 197 to 255 logs and over 1,200 leaves.
        let keys={},low=320,high=-64,logLo=320,logHi=-64;
        const match=i===1 ? [...materials,'minecraft:oak_log','minecraft:oak_leaves'] : materials;
        for(let y=i===2?110:42;y<(i===2?305:145);y+=24){
          const box=new BlockVolume({x:x-17,y,z:z-17},{x:x+17,y:Math.min(319,y+23),z:z+17});
          for(const pos of d.getBlocks(box,{includeTypes:match},true).getBlockLocationIterator()){
            const id=d.getBlock(pos).typeId.slice(10); keys[id]=(keys[id]||0)+1;
            if(id==='oak_log'){logLo=Math.min(logLo,pos.y);logHi=Math.max(logHi,pos.y)}
            low=Math.min(low,pos.y);high=Math.max(high,pos.y);
          }
          await sleep(1);
        }
        const giantOak=keys.oak_log>=150 && keys.oak_leaves>=1000 && logHi-logLo>=14;
        const built=Object.keys(keys).some(k=>k!=='oak_leaves'&&k!=='oak_log');
        note('natural '+cases[i],built||giantOak,{x,z,low,high,keys,giantOak:!!giantOak,biome:d.getBiome({x,y:68,z}).id});
      }catch(e){note('natural '+cases[i],false,String(e)+' '+e.stack)}
      finally{if(loaded)d.runCommand('tickingarea remove natural96')}
      await sleep(5);
    }
    for(const [i,id] of cases.entries()){
      const x=5248+i*512,z=-5008;
      let loaded=false;
      try{
        d.runCommand('tickingarea add circle '+x+' 80 '+z+' 4 wl_exp true');loaded=true;
        await sleep(55);
        const box=sm.placeJigsawStructure(id,d,{x,y:165,z},{ignoreStartHeight:true});
        await sleep(12);
        note(id,!!box,box);
      }catch(e){note(id,false,String(e)+' '+e.stack)}
      finally{if(loaded)d.runCommand('tickingarea remove wl_exp')}
      await sleep(6);
    }
    for(const id of ['warland:exp_med_nether_nether','voxen:town_crimson']){
      try{
        const r=d.runCommand('execute in nether positioned 0 42 0 run locate structure '+id);
        note('nether '+id,r.successCount>0,r.successCount);
      }catch(e){note('nether '+id,false,String(e))}
      await sleep(6);
    }
    for(const id of cases){
      try{
        const r=d.runCommand('execute positioned 0 80 0 run locate structure '+id);
        note('locate '+id,r.successCount>0,r.successCount);
      }catch(e){note('locate '+id,false,String(e))}
      await sleep(6);
    }
  }catch(e){note('unexpected',false,String(e)+' '+e.stack)}
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:checks.length>0&&checks.every(c=>c.passed),checks,visualVerified:false}));
},90);
