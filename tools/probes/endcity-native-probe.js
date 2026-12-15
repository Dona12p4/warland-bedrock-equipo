import {system,world,BlockVolume,BlockTypes,ItemStack} from '@minecraft/server';
import {ensureChunk,surfaceAt,isGenerated} from './components/warland_dark_bp/terrain.js';
import {createCitySurvey,rememberCityEdit} from './components/warland_dark_bp/umbral-end-city.js';
import {createTerrainStreaming} from './components/warland_dark_bp/umbral-streaming.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
system.runTimeout(async()=>{
 const d=world.getDimension('the_end'),checks=[];
 try{
  const ids=BlockTypes.getAll().map(b=>b.id).filter(n=>/^minecraft:(purpur.*|end_rod|end_bricks|end_stone_bricks|magenta_stained_glass.*|magenta_banner|dragon_head|brewing_stand|chest|ender_chest|ladder|obsidian)$/.test(n));
  console.warn('[MENU_STEP] types '+ids);
  d.runCommand('tickingarea add 64 0 -1984 207 255 -1841 end_tower true');
  for(let t=0;t<150&&!d.isChunkLoaded({x:129,y:70,z:-1919});t++)await wait(5);
  await wait(65);
  function check(name,ok,details){
   checks.push({name,passed:!!ok,details});
   if(!ok)throw Error(name+' '+JSON.stringify(details));
  }
  // Observe potential leftovers without broadening the removal palette.
  const extraIds=BlockTypes.getAll().map(b=>b.id).filter(id=>/^minecraft:(purpur_double_slab|frame|glow_frame)$/.test(id));
  const surveyExtras=()=>{
   const count={};
   for(const id of extraIds)count[id]=0;
   if(extraIds.length)for(let x=4;x<13;x++)for(let z=-124;z<-115;z++){
    const a={x:16*x,y:0,z:16*z};if(!d.isChunkLoaded(a))continue;
    const volume=new BlockVolume(a,{x:a.x+15,y:255,z:a.z+15});
    for(const p of d.getBlocks(volume,{includeTypes:extraIds}).getBlockLocationIterator())count[d.getBlock(p).typeId]++;
   }
   count.shulkers=d.getEntities({type:'minecraft:shulker',location:{x:64,y:0,z:-1984},volume:{x:143,y:255,z:143}}).length;
   return count;
  };
  const count={},flags={},chunks={},examples={},snapshot=[],chests=[];
  for(let x=4;x<13;x++)for(let z=-124;z<-115;z++){
   const a={x:x*16,y:0,z:z*16};if(!d.isChunkLoaded(a))continue;
   const cells=d.getBlocks(new BlockVolume(a,{x:a.x+15,y:255,z:a.z+15}),{includeTypes:ids});
   for(const p of cells.getBlockLocationIterator()){
    const id=d.getBlock(p).typeId,tag=d.getGeneratedStructures?.(p)?.join(',')??'unavailable';
    flags[tag]=(flags[tag]||0)+1;count[id]=(count[id]||0)+1;
    chunks[x+','+z]=(chunks[x+','+z]||0)+1;
    examples[id]??={...p,tag};
    const row={p:{...p},id,state:d.getBlock(p).permutation};
    if(id==='minecraft:chest')chests.push(row);else snapshot.push(row);
   }
   if(cells.getCapacity())await wait(1);
  }
  console.warn('[MENU_STEP] totals '+JSON.stringify({count,flags}));
  check('native city at 129 70 -1919',snapshot.length>3000&&chests.length===2&&flags['minecraft:end_city']===snapshot.length+chests.length,{count,chunks,flags});
  const extrasBefore=surveyExtras();
  const regions=Object.keys(chunks).map(k=>k.split(',').map(Number));
  const foreign={x:102,y:151,z:-1917},storage={x:105,y:150,z:-1917};
  d.getBlock(foreign).setType('minecraft:purpur_block');
  d.getBlock(storage).setType('minecraft:chest');
  d.getBlock(storage).getComponent('minecraft:inventory').container.setItem(0,new ItemStack('minecraft:diamond',17));
  const outside={x:154,y:71,z:-1916};
  check('outside city',!d.getGeneratedStructures(outside).includes('minecraft:end_city'));
  d.runCommand('fill 153 71 -1917 155 73 -1915 purpur_block');
  function protectedCells(phase){
   check(phase+' keeps native chests',chests.every(row=>d.getBlock(row.p).typeId===row.id));
   check(phase+' keeps player chest with items',d.getBlock(storage).getComponent('minecraft:inventory')?.container.getItem(0)?.amount===17);
   check(phase+' keeps separate decoration',d.getBlock(foreign).typeId==='minecraft:purpur_block');
   check(phase+' keeps unrelated purpur',d.getBlock(outside).typeId==='minecraft:purpur_block');
  }
  const left=()=>snapshot.filter(({p,id})=>d.getBlock(p).typeId===id);
  for(const [cx,cz] of [...regions,[9,-120]])await ensureChunk(cx,cz);
  await wait(8);
  const missed=left();
  console.warn('[MENU_STEP] unconverted '+missed.length+' '+JSON.stringify(missed.slice(0,4).map(r=>r.p)));
  check('new generation',!missed.length,{remaining:missed.length,examples:missed.slice(0,4).map(r=>r.p)});
  check('generated shells',regions.every(([x,z])=>isGenerated(x,z)&&d.getBlock({x:x*16,y:0,z:z*16}).typeId==='minecraft:bedrock'));
  protectedCells('new');
  const below=()=>chests.map(({p})=>d.getBlock({x:p.x,y:p.y-1,z:p.z})?.typeId);
  check('new loot has a base',below().every(id=>id==='warland:umbral_tile'||id==='warland:umbral_stone'||id==='warland:umbral_pillar'),below());
  // Restore the tower on converted, flagged chunks. Replay normal streaming
  // with an empty per-session cache to simulate a later visit on upgrade.
  for(const row of snapshot)d.getBlock(row.p).setPermutation(row.state);
  const edit=snapshot.find(r=>r.id==='minecraft:purpur_block'&&r.p.x===119);
  rememberCityEdit(world,d.getBlock(edit.p));
  const survey=createCitySurvey({world,system,BlockVolume,dimension:()=>d,surfaceAt});
  const stream=createTerrainStreaming({system,dimension:()=>d,isGenerated,onReady:survey.observe,
   ensureChunk:()=>Promise.resolve(),pendingCount:()=>0,radius:4});
  const visitor={id:'return',location:{x:129,y:70,z:-1919},dimension:d};
  stream.request(visitor);await wait(10);
  for(let k=0;k<40&&left().length>1;k++)await wait(5);
  const again=left();
  check('revisit cleans tower except tracked player edit',again.length===1&&again[0]===edit,
   {remaining:again.length,examples:again.slice(0,4).map(r=>r.p)});
  protectedCells('old');
  stream.request(visitor);await wait(15);
  check('repeat visit',left().length===1&&d.getBlock(edit.p).typeId===edit.id);
  const extrasAfter=surveyExtras();
  const underChests=below();
  check('revisited loot remains supported',underChests.every(id=>id==='warland:umbral_tile'),underChests);
  check('city residual survey collected',underChests.length===chests.length&&underChests.every(Boolean),{extrasBefore,extrasAfter,underChests});
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),stack:e.stack,checks}))}
 finally{try{d.runCommand('tickingarea remove end_tower')}catch{}}
},160);
