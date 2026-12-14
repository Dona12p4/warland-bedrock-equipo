import {world,system,BlockPermutation} from '@minecraft/server';
import {zoneAt,CONFIG} from './core.js';
import {claimTouchesSanctuary,sanctuaryConfig} from './sanctuary.js';
import {createAwakening,ROCK,START} from './root-veins.js';
import {LOG} from './root-grotto.js';
const dimension='minecraft:overworld';
const rings=[];
for(let d=0;d<=3;d++)for(let x=-d;x<=d;x++)for(let z=-d;z<=d;z++)if(Math.max(Math.abs(x),Math.abs(z))===d)rings.push([x,z]);
export function rootAdapter(d,store,teams,day,enqueue,onError,salt){
 const types=new Map();
 return createAwakening({store,salt,day,enqueue,onError,
  loaded:(x,z)=>d.isChunkLoaded({x:x*16+8,y:-24,z:z*16+8}),
  blocked:(x,z)=>claimTouchesSanctuary({dimension,x,z},16)||!!zoneAt(teams,dimension,x*16+8,z*16+8,CONFIG.bufferBlocks),
  read:p=>{const b=d.getBlock(p);if(!b)throw Error('Chunk no disponible');return b.typeId;},
  occupied:cells=>{
   const near=d.getEntities({location:cells[0].p,maxDistance:14}).map(e=>e.location);
   return cells.some(({p,id})=>id===LOG&&near.some(v=>
    Math.abs(v.x-p.x-.5)<1.6&&Math.abs(v.z-p.z-.5)<1.6&&v.y>=p.y-3&&v.y<p.y+1.5
   ));
  },
  write:({p,id,axis})=>{
   const k=id+(axis??'');
   if(!types.has(k))types.set(k,BlockPermutation.resolve(id,id===LOG?{pillar_axis:axis}:{}));
   d.getBlock(p).setPermutation(types.get(k));
  }
 });
}
export function registerRoots(teams,getDay){
 let root,turn=0,job=false,lastWarning=-200,lastTick=-1,day=0;
 function cachedDay(){if(lastTick!==system.currentTick){lastTick=system.currentTick;day=getDay();}return day;}
 const jobs=[];
 function warn(e){if(system.currentTick-lastWarning>=200){console.warn('[RAIZ] '+e);lastWarning=system.currentTick;}}
 function enqueue(it){
  jobs.push(it);
  if(job)return;
  job=true;
  system.runJob((function*(){try{while(jobs.length)yield* jobs.shift();}finally{job=false;}})());
 }
 function engine(){
  if(root)return root;
  let salt=world.getDynamicProperty('warland:raiz_salt_v1');
  if(salt===undefined){salt=Math.floor(Math.random()*2147483647);world.setDynamicProperty('warland:raiz_salt_v1',salt);}
  root=rootAdapter(world.getDimension(dimension),world,teams,cachedDay,enqueue,warn,salt);
  return root;
 }
 world.afterEvents.playerPlaceBlock.subscribe(({block})=>{
  if(block.dimension.id===dimension&&block.location.y<=-8&&block.location.y>=-52&&block.typeId===ROCK)engine().place(block.location);
 });
 system.runInterval(()=>{
  if(!sanctuaryConfig()||cachedDay()<START)return;
  const players=world.getAllPlayers().filter(p=>p.dimension.id===dimension);
  if(!players.length)return;
  const a=engine();
  // No more than four active jobs, one admission per visitor, rotating first mover.
  for(let i=0;i<players.length&&a.pending.size<4;i++){
   const p=players[(turn+i)%players.length].location,x=Math.floor(p.x/16),z=Math.floor(p.z/16);
   for(const [dx,dz] of rings)if(a.request(x+dx,z+dz))break;
  }
  turn=(turn+1)%players.length;
 },10);
}
