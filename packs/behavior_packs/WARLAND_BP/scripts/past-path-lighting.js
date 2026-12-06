import {world,BlockPermutation} from '@minecraft/server';
import {guideMotion} from './past-guide-motion.js';

export const PATH_LIGHT={key:'warland:past_path_lights_v1',type:'minecraft:light_block_8',max:96};
const positionKey=p=>`${p.x},${p.y},${p.z}`;
const valid=p=>p&&[p.x,p.y,p.z].every(Number.isInteger)&&p.x>=208&&p.x<432&&p.z>=-896&&p.z<-656&&p.y>=54&&p.y<=140;

// Entries are already filtered for ruined exploration and the encounter gate.
// This supplies actual classic-renderer illumination, not just a bright sprite.
export function createPathLighting(dimension,store=world){
 let loaded=false,last='';const owned=new Map();
 function save(){
  const text=JSON.stringify([...owned.values()]);
  if(text!==last){store.setDynamicProperty(PATH_LIGHT.key,owned.size?text:undefined);last=text;}
 }
 function load(){
  if(loaded)return;loaded=true;
  try{for(const p of JSON.parse(store.getDynamicProperty(PATH_LIGHT.key)??'[]'))if(valid(p))owned.set(positionKey(p),p);}catch{}
 }
 function update(entries){
  load();const wanted=new Map();
  for(const {player,route}of entries){
   const motion=guideMotion(route,player.location);if(!motion)continue;
   for(let i=0;i<=motion.steps;i+=3){
    const at=Object.fromEntries(['x','y','z'].map(k=>[k,Math.floor(motion.points[i][k])]));
    if(valid(at)&&wanted.size<PATH_LIGHT.max)wanted.set(positionKey(at),at);
   }
  }
  if(!wanted.size&&!owned.size){save();return;}
  // A complete pack also loads in worlds that have not imported El Pasado.
  // Do not request its dimension without a visitor or pending owned light.
  let d;try{d=dimension();}catch{return;}
  // A departed player's lights cannot remove another player's shared path.
  // Unloaded chunks stay registered and are cleaned once accessible again.
  for(const [key,at]of owned)if(!wanted.has(key))try{
   const block=d.getBlock(at);if(!block)continue;
   if(block.typeId===PATH_LIGHT.type)block.setPermutation(BlockPermutation.resolve('minecraft:air'));
   owned.delete(key);
  }catch{}
  const add=[];
  for(const [key,at]of wanted)try{
   const block=d.getBlock(at);if(!block)continue;
   if(owned.has(key)&&block.typeId!==PATH_LIGHT.type)owned.delete(key);
   if(!block.isAir)continue;owned.set(key,at);add.push(block);
  }catch{}
  // Register before writing: restart cleanup can recover even a partial pass.
  save();
  for(const block of add)try{block.setPermutation(BlockPermutation.resolve(PATH_LIGHT.type));}catch{}
 }
 return {update};
}
