// A direct landing is not a vibration in Bedrock. Temporarily suppress only
// the summoning bit of the block about to be stepped on, never an area.
// An unprotected foot on the same tile always takes priority.
import {system,world,GameMode} from '@minecraft/server';

const JOURNAL='warland:echo_contacts_v1';
const TYPE='minecraft:sculk_shrieker';
const keyOf=b=>[b.dimension.id,b.x,b.y,b.z].join('|');
function foot(p){
 const l=p.location,v=p.getVelocity();
 return [l,{x:l.x+v.x,y:l.y+v.y,z:l.z+v.z}];
}
function touches(b,positions){
 return positions.some(q=>q.x>=b.x-.3&&q.x<=b.x+1.3&&q.z>=b.z-.3&&q.z<=b.z+1.3&&
   q.y>=b.y+.42&&q.y<=b.y+1.15);
}
export function protectSteps(wearsEco){
 const wearers=new Map(),muted=new Map();
 let loaded=false;
 function save(){world.setDynamicProperty(JOURNAL,muted.size?JSON.stringify([...muted.keys()]):undefined);}
 function monitor(p,enable){
  if(enable)wearers.set(p.id,p);else wearers.delete(p.id);
 }
 world.afterEvents.playerLeave.subscribe(({playerId})=>wearers.delete(playerId));
 system.runInterval(()=>{
  if(!loaded){
   loaded=true;
   for(const k of JSON.parse(world.getDynamicProperty(JOURNAL)??'[]'))muted.set(k,0);
  }
  if(!wearers.size&&!muted.size)return;
  const held=new Set();
  for(const [id,p] of wearers){
   if(!p.isValid){wearers.delete(id);continue;}
   const positions=foot(p),checked=new Set();
   for(const pos of positions){
    const x=Math.floor(pos.x),z=Math.floor(pos.z),y=Math.floor(pos.y-.41);
    const cell=x+'|'+y+'|'+z;
    if(checked.has(cell))continue;
    checked.add(cell);
    let b;
    try{b=p.dimension.getBlock({x,y,z});}catch{continue;}
    if(b?.typeId!==TYPE||!touches(b,positions)||!wearsEco(p))continue;
    const key=keyOf(b);
    if(held.has(key)||(!muted.has(key)&&(!b.permutation.getState('can_summon')||b.permutation.getState('active'))))continue;
    const other=p.dimension.getPlayers({location:b.center(),maxDistance:3}).some(a=>
     a.id!==id&&a.getGameMode()!==GameMode.Spectator&&touches(b,foot(a))&&!wearsEco(a));
    if(other)continue;
    held.add(key);
    if(!muted.has(key)){
     muted.set(key,0);save();
     b.setPermutation(b.permutation.withState('can_summon',false));
    }
   }
  }
  for(const [key,retry] of muted){
   if(held.has(key)||retry>system.currentTick)continue;
   const [dimension,x,y,z]=key.split('|');
   try{
    const b=world.getDimension(dimension).getBlock({x:+x,y:+y,z:+z});
    if(!b){muted.set(key,system.currentTick+40);continue;}
    if(b.typeId===TYPE&&!b.permutation.getState('can_summon'))b.setPermutation(b.permutation.withState('can_summon',true));
    muted.delete(key);save();
   }catch{muted.set(key,system.currentTick+40);}
  }
 },1);
 return monitor;
}
