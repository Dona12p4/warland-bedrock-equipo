// Test only on a closed copy of the reference world. Never alter the live dimensions.
import {world,system,BlockVolume} from '@minecraft/server';
import {requestAround,ensureChunk,isGenerated} from './components/warland_dark_bp/terrain.js';
import {rememberCityEdit} from './components/warland_dark_bp/umbral-end-city.js';
const wait=n=>new Promise(r=>system.runTimeout(r,n));
const checks=[];
function check(name,ok,detail){
 checks.push({name,passed:!!ok,detail});
 if(!ok)throw Error(name+' '+JSON.stringify(detail));
}
async function sample(d,x,z,r,min,max,types){
 const name='fixture_'+checks.length;
 d.runCommand('tickingarea add '+[x,0,z,x+16*r-1,100,z+16*r-1,name,'true'].join(' '));
 try{
  for(let i=0;i<120&&(!d.isChunkLoaded({x,y:70,z})||!d.isChunkLoaded({x:x+16*r-1,y:70,z:z+16*r-1}));i++)await wait(5);
  await wait(35);
  let count=0;
  for(let i=0;i<r;i++)for(let j=0;j<r;j++){
   const a=x+i*16,b=z+j*16;
   count+=d.getBlocks(new BlockVolume({x:a,y:min,z:b},{x:a+15,y:max,z:b+15}),{includeTypes:types}).getCapacity();
   if(!j)await wait(1);
  }
  console.warn('[MENU_STEP] '+d.id+' '+count);
  return count;
 }finally{d.runCommand('tickingarea remove '+name);}
}
system.runTimeout(async()=>{
 try{
  const n=await sample(world.getDimension('nether'),23456,-31712,2,0,127,['minecraft:netherrack','minecraft:basalt','minecraft:bedrock']);
  const o=await sample(world.getDimension('overworld'),-34320,25824,2,-64,150,['minecraft:stone','minecraft:deepslate','minecraft:bedrock']);

  check('Nether terrain',n>1000,n);check('Overworld terrain',o>1000,o);
  await exercise();
  console.warn('[MENU_RESULT] '+JSON.stringify({passed:true,checks}));
 }catch(e){console.warn('[MENU_RESULT] '+JSON.stringify({passed:false,error:String(e),checks}));}
},160);

async function exercise(){
 const d=world.getDimension('the_end'),snapshot=[],chests=[],chunks=new Set();
 const p={id:'guard-visitor',location:{x:129,y:70,z:-1919},dimension:d};
 const material=['purpur_block','purpur_pillar','purpur_stairs','purpur_slab','end_bricks',
  'end_rod','magenta_stained_glass','ladder','chest'].map(n=>'minecraft:'+n);
 d.runCommand('tickingarea add 64 0 -1984 207 255 -1841 repeat_city true');
 try{
  for(let t=0;t<120&&!d.isChunkLoaded(p.location);t++)await wait(5);
  await wait(60);
  for(let x=4;x<13;x++)for(let z=-124;z<-115;z++){
   const a={x:x*16,y:0,z:z*16};
   const rows=d.getBlocks(new BlockVolume(a,{x:a.x+15,y:255,z:a.z+15}),{includeTypes:material});
   for(const at of rows.getBlockLocationIterator()){
    const b=d.getBlock(at);
    if(!d.getGeneratedStructures(at).includes('minecraft:end_city'))continue;
    if(b.typeId==='minecraft:chest')chests.push({...at});
    else snapshot.push({p:{...at},id:b.typeId,state:b.permutation});
    chunks.add(x+','+z);
   }
   if(z===-124)await wait(1);
  }
  check('Reference city and eight chunks',snapshot.length===3518&&chunks.size===8&&chests.length===2,
   {structures:snapshot.length,chests:chests.length,chunks:chunks.size});
  const visit=()=>requestAround(p);
  const left=rows=>rows.reduce((n,r)=>n+Number(d.getBlock(r.p).typeId===r.id),0);
  const restore=rows=>{for(const r of rows)d.getBlock(r.p).setPermutation(r.state);};
  const waitClear=async (name,rows,maxTicks,keep=0)=>{
   const start=system.currentTick;
   for(let t=0;t<maxTicks;t+=10){
    visit();await wait(10);
    if((t<40||t%40===0)&&left(rows)===keep)break;
   }
   const remaining=left(rows),ticks=system.currentTick-start;
   console.warn('[MENU_STEP] '+name+' ticks='+ticks+' remaining='+remaining);
   check(name,remaining===keep,{ticks,remaining});
  };
  // Exercise the normal player entrypoint without a previous ensureChunk,
  // including the outer columns which are queued behind new terrain.
  await waitClear('first approach',snapshot,260);
  for(const c of chunks)await ensureChunk(...c.split(',').map(Number));
  check('converted terrain ready',[...chunks].every(k=>isGenerated(...k.split(',').map(Number))));
  restore(snapshot);
  const edit=snapshot.find(r=>r.id==='minecraft:purpur_block'&&r.p.x===119&&r.p.z<-1936);
  rememberCityEdit(world,d.getBlock(edit.p));
  check('simulated delayed placement',left(snapshot)>3000);
  await waitClear('late generation after completion',snapshot,100,1);
  const bridge=snapshot.filter(r=>r.p.z>=-1936&&r.p.z<-1920&&r.p.x>=112);
  check('bridge segment',bridge.length>200&&bridge.every(r=>r!==edit));
  // Let the post-repair confirmation finish, then add pieces while the
  // visitor stands still and the identical terrain flags remain set.
  for(let i=0;i<8;i++){visit();await wait(10);}
  restore(bridge);
  await waitClear('repeated delayed bridge with stationary visitor',bridge,50);
  for(let i=0;i<6;i++){visit();await wait(10);}
  await wait(60);
  restore(bridge);
  await waitClear('return before expiry',bridge,80);
  check('protected edit persists',left(snapshot)===1&&d.getBlock(edit.p).typeId===edit.id);
  check('both chests persist',chests.every(at=>d.getBlock(at).typeId==='minecraft:chest'));
  const bases=chests.map(p=>d.getBlock({...p,y:p.y-1}).typeId);
  check('both chests supported',bases.length===2&&bases.every(id=>id==='warland:umbral_tile'),bases);
  check('lower seal intact',[...chunks].every(k=>{
   const [x,z]=k.split(',').map(Number);
   return d.getBlock({x:x*16,y:0,z:z*16}).typeId==='minecraft:bedrock';
  }));
 }finally{d.runCommand('tickingarea remove repeat_city');}
}
