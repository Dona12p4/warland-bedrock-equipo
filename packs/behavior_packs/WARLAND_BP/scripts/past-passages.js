import {system} from '@minecraft/server';
import {LAND,contact,sector} from './past-passages-policy.js';
import {inPast,inPastBounds} from './past-policy.js';

const origin='warland:ice_origin_v1';
const wait=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const active=new Map(),loads=new Map(),safe=new Map(),locks=new Map();
const name=to=>'wl_ice_'+to.toLowerCase();
function remove(d,to){try{d.runCommand('tickingarea remove '+name(to))}catch{}}
export function cleanupRoutes(d){
 for(const to of Object.keys(LAND))remove(d,to);
}
export function forgetRoute(id){
 active.delete(id);safe.delete(id);locks.delete(id);
}
export function away(p){return inPast(p)&&(safe.has(p.id)||!!sector(p.location,4))}
function open(d,where){
 try{
  const {x,y,z}=where,feet=d.getBlock({x,y,z}),head=d.getBlock({x,y:y+1,z}),ground=d.getBlock({x,y:y-1,z});
  return feet?.isAir&&head?.isAir&&ground&&!ground.isAir&&!ground.isLiquid;
 }catch{return false}
}
function live(d,g){
 try{return d.getBlock({x:g.x,y:g.y,z:g.z})?.typeId==='warland:paso_recuerdo_'+g.axis}catch{return false}
}
// One temporary region per destination, shared by concurrent visitors.
async function prepare(d,to){
 if(open(d,LAND[to]))return true;
 if(loads.has(to))return loads.get(to);
 const task=(async()=>{
  const {x,y,z}=LAND[to];
  await wait(1);
  let pinned=false;
  try{
   for(let i=0;i<100;i++){
    if(open(d,LAND[to]))return true;
    if(!pinned&&i%10===0)try{
     pinned=d.runCommand('tickingarea add circle '+Math.floor(x)+' '+y+' '+Math.floor(z)+' 1 '+name(to)+' true').successCount===1;
    }catch{}
    await wait(1);
   }
   return false;
  }finally{
   if(pinned)system.runTimeout(()=>{remove(d,to);loads.delete(to)},12);
   else loads.delete(to);
  }
 })();
 loads.set(to,task);
 return task;
}
function move(p,at){
 p.teleport({x:at.x,y:at.y,z:at.z},at.yaw===undefined?{}:{rotation:{x:0,y:at.yaw}});
 p.clearVelocity();
}
// All historical gates are scenery on a first walk. The separate light
// trigger stays live. Check again after loading to avoid a stale crossing.
function introLocked(p){
 const stage=p.getDynamicProperty('warland:first_journey_v1');
 return stage==='guide'||stage==='film';
}
async function cross(p,g,eligible){
 const id=p.id,d=p.dimension,token={};
 const to=g.to==='origin'?(p.getDynamicProperty(origin)===true?'intact':'ruins'):g.to;
 active.set(id,token);
 try{
  const ready=await prepare(d,to);
  if(!p.isValid||active.get(id)!==token||!eligible(p)||introLocked(p)||!live(d,g))return;
  const current=contact(p.location);
  if(!current||current.x!==g.x||current.z!==g.z)return;
  if(!ready||!open(d,LAND[to]))throw Error('destino sin cargar');
  if(to==='ice')p.setDynamicProperty(origin,g.x>900);
  move(p,LAND[to]);
  locks.set(id,system.currentTick+9);
  if(g.to==='origin'){safe.delete(id);p.setDynamicProperty(origin,undefined)}
  else safe.set(id,LAND[to]);
  try{p.playSound('portal.travel',{volume:.38})}catch{}
 }catch(e){
  if(p.isValid&&active.get(id)===token){
   p.onScreenDisplay.setActionBar('El paso no está disponible. Vuelve a intentarlo.');
   locks.set(id,system.currentTick+60);
  }
 }finally{if(active.get(id)===token)active.delete(id)}
}
export function passageTick(p,eligible){
 const id=p.id;
 if(!inPast(p)){if(safe.has(id)||active.has(id)||locks.has(id))forgetRoute(id);return false}
 const at=p.location;
 if(inPastBounds(at)&&safe.has(id))forgetRoute(id);
 if(!eligible(p)){active.delete(id);return false}
 const area=sector(at),last=safe.get(id);
 if(!area&&(last||sector(at,4))){
  active.delete(id);
  const next=last??LAND[sector(at,4)];
  move(p,next);
  return true;
 }
 if(area){
  if(!last||sector(last)!==area||sector(at,-.55))safe.set(id,at);
 }
 const g=contact(at);
 if(!g){active.delete(id);return !!area}
 if(introLocked(p)){active.delete(id);return true}
 if(!active.has(id)&&(locks.get(id)??0)<=system.currentTick&&live(p.dimension,g))cross(p,g,eligible);
 return true;
}
