import {world,system,BlockPermutation} from '@minecraft/server';
import {nativePermutation} from './lobby-block-palette.js';
import {crystalData as data} from './crystal-data.js';
const KEY='warland:lobby_crystal_v1';
let state,perms,next=0,fault='',index;
const read=()=>{
 if(state)return state;
 const raw=world.getDynamicProperty(KEY);
 state=raw===undefined?{version:1,day:0,target:0,cursor:0,edits:[],changed:0}:JSON.parse(String(raw));
 if(state.version!==1||![state.day,state.target].every(n=>Number.isInteger(n)&&n>=0&&n<=30)||!Number.isInteger(state.cursor)||state.cursor<0||state.cursor>data.rows.length||!Array.isArray(state.edits)||state.edits.some(n=>!Number.isInteger(n)||n<0||n>=data.rows.length))throw Error('Estado del corazón de cristal incompatible');
 return state;
};
const save=()=>world.setDynamicProperty(KEY,JSON.stringify(state));
const palette=()=>perms??=(data.palette.map(p=>p.source?nativePermutation(p.source):BlockPermutation.resolve(p.id,p.states)));
// The frame and collision stay unchanged. Tint only the mapped glass panes.
const glassWeeks=[['yellow','orange'],['purple','magenta'],['orange','red'],['white','yellow']];
const tintCache=new Map();
function crystalBlock(row,day,p){
 const original=p[row[9+Math.min(7,day)]];
 if(day<=7)return original;
 const id=original.type.id;
 if(id!=='minecraft:white_stained_glass'&&id!=='minecraft:light_gray_stained_glass')return original;
 const tint=glassWeeks[Math.floor((day-8)/7)][id==='minecraft:white_stained_glass'?0:1];
 if(!tintCache.has(tint))tintCache.set(tint,BlockPermutation.resolve('minecraft:'+tint+'_stained_glass'));
 return tintCache.get(tint);
}
const same=(b,p)=>b.typeId===p.type.id&&Object.entries(p.getAllStates()).every(([k,v])=>k==='minecraft:corner'||k==='update_bit'||b.permutation.getState(k)===v);
const key=p=>[p.x-data.origin[0],p.y-data.origin[1],p.z-data.origin[2]].join(',');
function at(p){index??=new Map(data.rows.map((r,i)=>[r.slice(0,3).join(','),i]));return index.get(key(p));}
export function crystalOwns(p){return at(p)!==undefined&&read().day>0;}
export function crystalReady(day){const s=read();return s.day===day&&s.target===0&&!fault;}
export function crystalStatus(){return {...read(),error:fault,positions:data.rows.length};}
export function crystalTick(day,timelineBusy=false,wasEdited=()=>false){
 if(fault||timelineBusy||system.currentTick<next)return;
 try{
  const s=read();if(crystalReady(day))return;
  if(!s.target){s.target=day;s.cursor=0;save();}
  if(s.target!==day)throw Error('Cambio de fase durante la construcción del cristal');
  const d=world.getDimension('overworld'),p=palette(),edited=new Set(s.edits),start=Date.now();let n=0;
  while(s.cursor<data.rows.length&&n<48&&Date.now()-start<3){
   const i=s.cursor,r=data.rows[i],loc={x:r[0]+data.origin[0],y:r[1]+data.origin[1],z:r[2]+data.origin[2]};
   if(edited.has(i)){s.cursor++;n++;continue;}
   let b;try{b=d.getBlock(loc)}catch{}if(!b){next=system.currentTick+20;break;}
   const before=s.day?crystalBlock(r,s.day,p):p[r[2+Math.min(7,s.target)]],after=crystalBlock(r,s.target,p);
   if(b.getComponent('minecraft:inventory')||(!s.day&&wasEdited(loc))){edited.add(i);s.edits.push(i);}
   else if(same(b,after)){/* Already committed before a saved cursor. */}
   else if(same(b,before)){b.setPermutation(after);s.changed++;}
   else{edited.add(i);s.edits.push(i);}
   s.cursor++;n++;
  }
  if(s.cursor===data.rows.length){s.day=s.target;s.target=0;s.cursor=0;}
  save();
 }catch(e){fault=String(e);console.warn('[WARLAND_CRYSTAL_PAUSED] '+fault);}
}
function remember(e){
 if(e.dimension?.id!=='minecraft:overworld')return;
 try{const i=at(e.block.location);if(i===undefined)return;const s=read();if(!s.edits.includes(i)){s.edits.push(i);save();}}catch(e){fault=String(e);}
}
world.afterEvents.playerPlaceBlock.subscribe(remember);
world.afterEvents.playerBreakBlock.subscribe(remember);
