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
function legacy(row,day,p){
 const original=p[row[9+Math.min(7,day)]];
 if(day<=7)return original;
 const id=original.type.id;
 if(id!=='minecraft:white_stained_glass'&&id!=='minecraft:light_gray_stained_glass')return original;
 const tint=glassWeeks[Math.floor((day-8)/7)][id==='minecraft:white_stained_glass'?0:1];
 if(!tintCache.has(tint))tintCache.set(tint,BlockPermutation.resolve('minecraft:'+tint+'_stained_glass'));
 return tintCache.get(tint);
}
// Also colour the light inside the white shell, independently of the beam.
// Preserve the original lamp housings, traversable air and marked admin edits.
const tones=['sea_lantern','sea_lantern','sea_lantern','pearlescent_froglight','pearlescent_froglight','pearlescent_froglight','pearlescent_froglight','ochre_froglight','pearlescent_froglight','shroomlight','ochre_froglight'];
const hues=['white','light_blue','cyan','blue','purple','purple','purple','orange','magenta','red','yellow'];
function previousMaterial(row,day,p){
 const old=legacy(row,day,p),i=day<=7?day-1:7+Math.floor((day-8)/7);
 const k=old.type.id;
 let id;
 if(k==='minecraft:sea_lantern')id=tones[i];
 // Inner facets and cracks transmit the same tone as the beam.
 if(day>1&&day<=7&&(k==='minecraft:light_gray_stained_glass'||(k==='minecraft:white_stained_glass'&&Math.abs(row[0]*7+row[2]*3+row[1])%4===0)))id=hues[i]+'_stained_glass';
 if(!id)return old;
 if(!tintCache.has(id))tintCache.set(id,BlockPermutation.resolve('minecraft:'+id));
 return tintCache.get(id);
}
export function crystalMaterial(row,day,p){
 const before=previousMaterial(row,day,p);
 if(day<29)return before;
 const k=before.type.id;
 const colour=k==='minecraft:white_stained_glass'?'black_stained_glass':k==='minecraft:yellow_stained_glass'?'purple_stained_glass':k==='minecraft:ochre_froglight'?'pearlescent_froglight':undefined;
 if(!colour)return before;
 if(!tintCache.has(colour))tintCache.set(colour,BlockPermutation.resolve('minecraft:'+colour));
 return tintCache.get(colour);
}
const same=(b,p)=>b.typeId===p.type.id&&Object.entries(p.getAllStates()).every(([k,v])=>k==='minecraft:corner'||k==='update_bit'||b.permutation.getState(k)===v);
const key=p=>[p.x-data.origin[0],p.y-data.origin[1],p.z-data.origin[2]].join(',');
function at(p){index??=new Map(data.rows.map((r,i)=>[r.slice(0,3).join(','),i]));return index.get(key(p));}
// The walking surface lies one block below the original crystal scan.
const foot={x:data.origin[0],y:data.origin[1]+7,z:data.origin[2]};
const isFoot=p=>p.x===foot.x&&p.y===foot.y&&p.z===foot.z;
const floorHues=['white','light_blue','cyan','blue','purple','gray','black','orange','magenta','red','yellow'];
function syncFoot(s,day,wasEdited){
 if(s.footSchema===2&&(s.footEdited||s.footDay===day))return true;
 let b;try{b=world.getDimension('overworld').getBlock(foot)}catch{}
 if(!b)return false;
 const tone=floorHues[day<=7?day-1:7+Math.floor((day-8)/7)];
 const id='minecraft:'+tone+'_stained_glass';
 // In older saves the glass was painted by a different version of the
 // timeline. Its override bit also survives a change of day. Re-adopt only
 // glass from our palette, once, and only directly above the real beacon.
 const known=floorHues.some(h=>b.typeId==='minecraft:'+h+'_stained_glass');
 if(known&&s.footSchema!==2&&b.typeId!=='minecraft:white_stained_glass'){
  let base;try{base=world.getDimension('overworld').getBlock({...foot,y:foot.y-1})}catch{}
  if(!base)return false;
  if(base.typeId!=='minecraft:beacon'){s.footEdited=true;s.footSchema=2;save();return true;}
 }
 s.footSchema=2;s.footEdited=!known;
 if(known&&b.typeId!==id){b.setPermutation(BlockPermutation.resolve(id));s.changed++;}
 s.footDay=day;save();return true;
}
export function crystalOwns(p){return (isFoot(p)||at(p)!==undefined)&&read().day>0;}
export function crystalReady(day){const s=read();return s.day===day&&s.target===0&&!fault&&s.tint===3&&s.footSchema===2&&(s.footEdited||s.footDay===day);}
export function crystalStatus(){return {...read(),error:fault,positions:data.rows.length};}
export function crystalTick(day,timelineBusy=false,wasEdited=()=>false){
 if(fault||timelineBusy||system.currentTick<next)return;
 try{
  const s=read();if(crystalReady(day))return;
  if(!syncFoot(s,s.target||day,wasEdited)){next=system.currentTick+20;return;}
  if(crystalReady(day))return;
  if(!s.target){s.target=day;s.cursor=0;save();}
  // Finish the saved target before processing another calendar sample.
  const d=world.getDimension('overworld'),p=palette(),edited=new Set(s.edits),start=Date.now();let n=0;
  while(s.cursor<data.rows.length&&n<48&&Date.now()-start<3){
   const i=s.cursor,r=data.rows[i],loc={x:r[0]+data.origin[0],y:r[1]+data.origin[1],z:r[2]+data.origin[2]};
   if(edited.has(i)){s.cursor++;n++;continue;}
   let b;try{b=d.getBlock(loc)}catch{}if(!b){next=system.currentTick+20;break;}
   const before=s.day?(s.tint===3?crystalMaterial:s.tint===2?previousMaterial:legacy)(r,s.day,p):p[r[2+Math.min(7,s.target)]],after=crystalMaterial(r,s.target,p);
   if(b.getComponent('minecraft:inventory')||(!s.day&&wasEdited(loc))){edited.add(i);s.edits.push(i);}
   else if(same(b,after)){/* Already committed before a saved cursor. */}
   else if(same(b,before)||(s.tint!==3&&s.target>=29&&same(b,previousMaterial(r,s.target,p)))){b.setPermutation(after);s.changed++;}
   else{edited.add(i);s.edits.push(i);}
   s.cursor++;n++;
  }
  if(s.cursor===data.rows.length){s.day=s.target;s.tint=3;s.target=0;s.cursor=0;}
  save();
 }catch(e){fault=String(e);console.warn('[WARLAND_CRYSTAL_PAUSED] '+fault);}
}
function remember(e){
 if(e.dimension?.id!=='minecraft:overworld')return;
 try{if(isFoot(e.block.location)){read().footEdited=true;read().footSchema=2;save();return;}const i=at(e.block.location);if(i===undefined)return;const s=read();if(!s.edits.includes(i)){s.edits.push(i);save();}}catch(e){fault=String(e);}
}
world.afterEvents.playerPlaceBlock.subscribe(remember);
world.afterEvents.playerBreakBlock.subscribe(remember);
