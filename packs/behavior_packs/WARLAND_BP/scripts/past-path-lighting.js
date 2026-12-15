import {world,BlockPermutation} from '@minecraft/server';
import {guideMotion} from './past-guide-motion.js';
export const PATH_LIGHT={key:'warland:past_path_lights_v1',type:'minecraft:light_block_8',max:96,cycle:100};
const positionKey=p=>`${p.x},${p.y},${p.z}`;
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isInteger)&&p.x>=208&&p.x<432&&p.z>=-896&&p.z<-656&&p.y>=54&&p.y<=140;
const lightType=n=>'minecraft:light_block_'+n;
export function pathLightLevel(tick,index){return 8+Math.max(0,Math.min(7,Math.floor(((tick%100+100)%100-index*10)/6)));}
// Local fill at the feet, head and back of the rising actor. These use
// the same ownership, air checks and cleanup as the approach lamps.
export const BRIDGE_LIGHTS=[
 {x:275,y:63,z:-782,level:15},{x:274,y:68,z:-782,level:15},
 {x:277,y:67,z:-780,level:15},{x:277,y:68,z:-785,level:15},{x:279,y:65,z:-782,level:13}
];
// Block light sweeps forward every five seconds; no moving particle sprites.
export function createPathLighting(dimension,store=world){
 let loaded=false,last='';const owned=new Map();
 function save(){const text=JSON.stringify([...owned.values()]);if(text!==last){store.setDynamicProperty(PATH_LIGHT.key,owned.size?text:undefined);last=text;}}
 function load(){if(loaded)return;loaded=true;try{for(const p of JSON.parse(store.getDynamicProperty(PATH_LIGHT.key)??'[]'))if(valid(p))owned.set(positionKey(p),{...p,type:p.type??PATH_LIGHT.type});}catch{}}
 function update(entries,tick=0,actorVisible=false){
  load();const wanted=new Map();
  const add=(at,level)=>{const key=positionKey(at);if(valid(at)&&wanted.size<PATH_LIGHT.max&&level>(wanted.get(key)?.level??0))wanted.set(key,{...at,level});};
  if(actorVisible)for(const p of BRIDGE_LIGHTS)add({x:p.x,y:p.y,z:p.z},p.level);
  for(const {player,route}of entries){
   const motion=guideMotion(route,player.location);if(!motion)continue;
   for(let i=0;i<=motion.steps;i+=3)add(Object.fromEntries(['x','y','z'].map(k=>[k,Math.floor(motion.points[i][k])])),pathLightLevel(tick,i/3));
  }
  if(!wanted.size&&!owned.size){save();return;}
  let d;try{d=dimension();}catch{return;}
  for(const [key,at]of owned)if(!wanted.has(key))try{
   const b=d.getBlock(at);if(!b)continue;
   if(b.typeId===at.type)b.setPermutation(BlockPermutation.resolve('minecraft:air'));
   owned.delete(key);
  }catch{}
  const changes=[];
  for(const [key,at]of wanted)try{
   const b=d.getBlock(at);if(!b)continue;
   const prior=owned.get(key);
   if(prior&&b.typeId!==prior.type)owned.delete(key);
   if(!b.isAir&&!owned.has(key))continue;
   const type=lightType(at.level);if(b.typeId===type)continue;
   owned.set(key,{x:at.x,y:at.y,z:at.z,type});changes.push({b,type});
  }catch{}
  save();
  for(const {b,type}of changes)try{b.setPermutation(BlockPermutation.resolve(type));}catch{}
 }
 return {update};
}
