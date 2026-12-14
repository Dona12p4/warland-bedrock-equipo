// One record per den, in the Dark dimension only. The entity's home and
// respawn deadline survive chunk unloading. No global searches per tick.
import {world,system,EntityDamageCause} from '@minecraft/server';
import {localToWorld} from './umbral-caverns.js';
import {planes} from './regente-paths.js';
const actors=new Map(),hurt=new Map(),deaths=new Map(),dark='minecraft:the_end';
const kind=e=>e.typeId.split(':')[1],prop='warland:maniobra',home='warland:cave_home';
const names=['candil','pescador','mordebrote','regente','cascajo','sierpe','voltaica'];
const add=(p,x=0,y=0,z=0)=>({x:p.x+x,y:p.y+y,z:p.z+z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), range=(a,b)=>Math.hypot(dist(a,b),a.y-b.y);
const active=p=>p?.isValid&&p.dimension.id===dark&&!p.hasTag('warland_past_film')&&
 !/creative|spectator/i.test(String(p.getGameMode()))&&p.getComponent('health')?.currentValue>0;
const yaw=(a,b)=>Math.atan2(a.x-b.x,b.z-a.z)*180/Math.PI;
function turn(e,angle){e.setRotation({x:0,y:angle})}
function pose(e,k){if(e.getProperty(prop)!==k)e.setProperty(prop,k)}
function sfx(d,k,p,v=.68,r=1){d.playSound('warland.gruta.'+k,p,{volume:v,pitch:r})}
function dust(d,k,p){d.spawnParticle('warland:'+k,p)}
function idOf(site,key){return 'warland:nest'+site.x+'_'+site.z+'_'+key}
function clear(d,a,b){
 const n=Math.ceil(range(a,b)*2.2);
 for(let i=1;i<n;i++){
  const t=i/n,block=d.getBlock(add(a,(b.x-a.x)*t,(b.y-a.y)*t,(b.z-a.z)*t));
  if(!block||block.isSolid)return false;
 }
 return true;
}
function strike(e,p,power,push=.18,up=.11){
 if(!active(p))return false;
 const a=e.location,b=p.location,l=Math.max(.1,dist(a,b));
 if(!p.applyDamage(power,{cause:EntityDamageCause.entityAttack,damagingEntity:e}))return false;
 p.applyKnockback({x:(b.x-a.x)/l*push,z:(b.z-a.z)/l*push},up);
 return true;
}
export function den(site,key){
 const [u,v]=key==='voltaica'?site.last:['regente','cascajo','sierpe'].includes(key)?site.vault:site.first;
 const [dx,dz,h]=({candil:[-3,0,1],mordebrote:[2,1,1],pescador:[0,0,1.5],regente:[0,0,0],cascajo:[3,1,1],sierpe:[1,-4,1],voltaica:[3,1,1.03]})[key];
 const b=localToWorld(site,u+dx,v+dz);
 return {x:b.x+.5,y:site.y+h,z:b.z+.5};
}
function resting(a,ceiling){
 const type=ceiling?'techo':'pared';
 return add(a,...planes.paths[type][0].map((v,i)=>v+(ceiling&&i===1?.52:!ceiling&&i===2?-.78:0)));
}
function bind(mob,rec){
 const name=kind(mob),s={...rec,name,mob,dim:mob.dimension,wait:0,mode:null,bolts:[],next:0};
 actors.set(mob.id,s);
 if(name==='regente'){
  mob.teleport(resting(rec.a,rec.up),{rotation:{x:0,y:0}});pose(mob,+rec.up);
 }else pose(mob,name==='pescador'?4:0);
 return s;
}
function revive(e){
 if(actors.has(e.id))return;
 const raw=e.getDynamicProperty(home);if(raw)bind(e,JSON.parse(raw));
}
function issue(d,site,key,a,up){
 const pos=key==='regente'?resting(a,up):a;
 const here=d.getBlock(pos);
 if(!here||(!here.isAir&&!here.isLiquid)||key==='voltaica'&&!water(d,add(a,0,-.5)))return;
 if(key==='pescador'&&!d.getBlock(add(a,0,3.6))?.isSolid)return;
 const rec={a,up,id:idOf(site,key)},mob=d.spawnEntity('warland:'+key,pos);
 mob.setDynamicProperty(home,JSON.stringify(rec));mob.addTag('wl_cavern');
 if(key==='pescador')turn(mob,90*site.r);
 return bind(mob,rec);
}
world.afterEvents.entityHurt.subscribe(({hurtEntity:e,damageSource:source})=>{
 if(e.typeId==='minecraft:player'||!e.hasTag('wl_cavern'))return;
 const p=source.damagingEntity;
 if(active(p))hurt.set(e.id,{p,expires:system.currentTick+240});
});
world.afterEvents.entityDie.subscribe(({deadEntity:e})=>{
 const s=actors.get(e.id);if(!s)return;
 actors.delete(e.id);hurt.delete(e.id);
 const until=world.getAbsoluteTime()+(s.name==='regente'?6000:1800);
 world.setDynamicProperty(s.id,until);deaths.set(s.id,until);
});
function wake(s,p,ore){
 if(s.mode||!active(p))return;
 s.start=system.currentTick;s.mode='regente';s.target=p;s.ore=ore;s.bolts=[];s.hit=false;
 s.heading=Math.atan2(p.location.x-s.a.x,p.location.z-s.a.z);
 queen(s,0);
}
world.afterEvents.playerBreakBlock.subscribe(ev=>{
 if(ev.dimension.id!==dark||ev.brokenBlockPermutation.type.id!=='warland:veta_corona')return;
 const loc=ev.block.center();
 for(const s of actors.values())if(s.name==='regente'&&s.mob.isValid&&range(s.a,loc)<8){
  wake(s,ev.player,loc);break;
 }
});
world.afterEvents.entityHitBlock.subscribe(ev=>{
 if(ev.hitBlockPermutation?.type.id==='warland:veta_corona'&&ev.damagingEntity.dimension.id===dark)
  ev.damagingEntity.dimension.playSound('warland.regente.pico',ev.hitBlock.center(),{volume:.5});
});
// The sampled rig, flight arc, launch bones and cue sheet are from the viewer.
// A gradual yaw over takeoff aims the same arc at the miner without a jump.
function queen(s,t){
 const {a,mob:m,target:p,dim:d,up}=s;
 if(t>=260||!active(p)||range(a,p.location)>25){
  s.mode='return';s.start=system.currentTick;s.from=m.location;pose(m,7);s.wait=system.currentTick+75;return;
 }
 const [key,i,k]=t<41?[up?'sale_techo':'sale_pared',t,up?3:2]:t<100?['picado',t-41,4]:t<171?['escamas',t-100,5]:t<243?['onda',t-171,6]:['reposo',t-243,7];
 const q=Math.min(1,Math.max(0,(t-12)/29)),theta=s.heading*q*q*(3-2*q);
 const co=Math.cos(theta),si=Math.sin(theta),offset=([x,y,z])=>add(a,co*x+si*z,y,co*z-si*x);
 const pos=offset(planes.paths[key][i]),w=Math.max(0,1-t/21),correct=w*w*(3-2*w);
 if(up)pos.y+=.52*correct;else pos.z-=.78*correct;
 pose(m,k);m.teleport(pos,{rotation:{x:0,y:-theta*180/Math.PI}});
 const at=add(pos,0,.45),goal=p.location;
 function hit(origin,h,v,damage,force){
  s.hit=dist(origin,goal)<=h&&Math.abs(origin.y-goal.y)<v&&clear(d,at,add(goal,0,1))&&strike(m,p,damage,force);
  if(s.hit)dust(d,'regente_choque',add(goal,0,1.16));
 }
 if(t===9)dust(d,'regente_choque',at);
 if(t===67)hit(offset(planes.face),1.55,2.4,4,.185);
 const j=[118,130,142].indexOf(t);
 if(j>=0){
  const g=add(goal,0,1.28);
  if(dist(a,g)<=9)for(const [n,w] of planes.emit[j].entries())s.bolts.push({src:offset(w),g,time:t,side:n?1:-1});
 }
 let reached=false;
 for(const b of s.bolts){
  const f=(t-b.time)/16;if(f>1||b.blocked)continue;
  const start=b.src,end=b.g,r=b.side*.97*Math.sin(Math.PI*f);
  const pt=add(start,(end.x-start.x)*f+r*co,(end.y-start.y)*f+.8*Math.sin(Math.PI*f),(end.z-start.z)*f-r*si);
  if(d.getBlock(pt)?.isSolid){b.blocked=true;continue}
  dust(d,'regente_escama',pt);if(f===1&&!reached){hit(end,1.05,2.1,2,.068);reached=true}
 }
 if([134,146,158].includes(t)&&!reached)s.hit=false;
 if([203,205,206].includes(t))dust(d,'regente_onda',add(a,0,.22+.115*(t-203),.12));
 if(t===223)hit(a,8.7,1.75,6,.21);
 for(const [frame,name,volume,pitch] of planes.events){
  if(frame!==t)continue;
  const contact=['golpe','esquirla'].includes(name);
  if(contact&&!s.hit)continue;
  d.playSound('warland.regente.'+name,t===0?s.ore:contact?goal:at,{volume,pitch});
 }
}
const attacks={
 candil:[3,13,44,2.6,'polen'],pescador:[3,22,53,2.35,'sedal'],cascajo:[3,19,42,2.75,'pinza'],
 mordebrote:[1,18,52,2.5,'boca'],sierpe:[1,28,69,4.7,'fauces'],voltaica:[1,26,68,6,'arco']
};
function warning(s,p,n){
 const {name:k,mob:m,dim:d}=s,[poseId,,,reach,sound]=attacks[k];
 s.target=p;s.mode='strike';s.start=n;s.wait=n+attacks[k][2]+32;
 s.yaw=yaw(m.location,p.location);s.origin=m.location;
 if(!['pescador','candil'].includes(k))turn(m,s.yaw);
 if(k==='sierpe')s.step=Math.max(0,Math.min(2.65,dist(m.location,p.location)-1.65));
 pose(m,poseId);sfx(d,sound,m.location,.77,.95+Math.random()*.10);
}
function water(d,p){
 const b=d.getBlock(p);return b?.typeId==='minecraft:water'||b?.typeId==='minecraft:flowing_water';
}
function contactWater(d,origin,end){
 // Flood only the connected shallow pool. A dry island and the opposite shore are safe.
 const x=Math.floor(origin.x),y=Math.floor(origin.y-.5),z=Math.floor(origin.z);
 if(!water(d,{x:Math.floor(end.x),y,z:Math.floor(end.z)})||end.y>y+1)return false;
 const q=[[x,z]],seen=new Set([x+','+z]);
 for(let i=0;i<q.length&&i<90;i++){
  const [u,v]=q[i];
  if(i%3===0)dust(d,'chispa',{x:u+.5,y:y+.91,z:v+.5});
  if(u===Math.floor(end.x)&&v===Math.floor(end.z))return true;
  for(const [a,b]of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
   const key=a+','+b;if(seen.has(key)||Math.hypot(x-a,z-b)>6)continue;
   seen.add(key);if(water(d,{x:a,y,z:b}))q.push([a,b]);
  }
 }
 return false;
}
function animate(s,t){
 const {mob:m,name:k,dim:d,target:p}=s,[,hit,end,reach]=attacks[k];
 if(t>=end||!active(p)){
  s.mode=null;pose(m,k==='pescador'?4:0);return;
 }
 const v=p.location,l=m.location,head=add(l,0,k==='pescador'?2.2:.8),chest=add(v,0,1);
 if(k==='sierpe'&&t>=21&&t<=28){
  const ang=s.yaw*Math.PI/180,f=s.step/8;
  const goal=add(l,-Math.sin(ang)*f,0,Math.cos(ang)*f);
  if(d.getBlock(add(goal,0,-.2))?.isSolid&&d.getBlock(goal)?.isAir&&d.getBlock(add(goal,0,.9))?.isAir)m.tryTeleport(goal,{checkForBlocks:true});
 }
 if(k==='pescador'&&t===14&&range(l,v)<2.6&&clear(d,head,chest)){
  const u=Math.max(.25,dist(v,l));p.applyKnockback({x:(l.x-v.x)*.34/u,z:(l.z-v.z)*.34/u},.21);
 }
 if(t!==hit)return;
 const near=dist(l,v),diff=Math.abs(((yaw(l,v)-s.yaw+540)%360)-180);
 if(k==='candil')dust(d,'polen',head);
 else if(k==='mordebrote')dust(d,'petalo',head);
 else if(k==='sierpe')dust(d,'vaho',head);
 if(k==='voltaica'){
  for(const victim of d.getPlayers({location:l,maxDistance:7})){
   if(active(victim)&&contactWater(d,l,victim.location)&&strike(m,victim,4,.11))victim.addEffect('slowness',28,{amplifier:0,showParticles:false});
  }
  return;
 }
 if(near>(k==='sierpe'?2.45:reach)||Math.abs(v.y-l.y)>2.9||!clear(d,head,chest))return;
 if(!['candil','pescador'].includes(k)&&diff>65)return;
 if(k==='candil'){
  p.addEffect('slowness',30,{amplifier:0,showParticles:false});hurt.delete(m.id);return;
 }
 if(strike(m,p,{pescador:5,cascajo:4,mordebrote:4,sierpe:5}[k])){
  sfx(d,k+'_hit',chest,.8);
  if(k==='mordebrote')p.addEffect('poison',36,{amplifier:0,showParticles:false});
 }
}
function think(s,players,n){
 const {mob:m,dim:d,name:k}=s,l=m.location;
 let p,near=13;
 const anger=hurt.get(m.id);
 if(anger&&(!active(anger.p)||anger.expires<n))hurt.delete(m.id);
 if(k==='candil'||k==='cascajo')players=hurt.has(m.id)?[anger.p]:[];
 for(const item of players){
  const delta=range(l,item.location);
  if(delta<near){near=delta;p=item}
 }
 if(k==='regente'){
  if(hurt.has(m.id)&&s.wait<=n)wake(s,anger.p,l);
  return;
 }
 const mobile=['candil','cascajo','sierpe'].includes(k);
 if(near<attacks[k][3]&&s.wait<=n&&clear(d,add(l,0,.84),add(p.location,0,1))&&
   (k!=='voltaica'||water(d,add(p.location,0,.15)))){
  warning(s,p,n);return;
 }
 if(mobile){
  const v=m.getVelocity();let move=Math.hypot(v.x,v.z)>.008;
  if(p&&near<10&&k!=='candil'){
   const rot=yaw(l,p.location);turn(m,rot);
   if(near>attacks[k][3]-.25&&clear(d,add(l,0,.55),add(p.location,0,.55))){
    const x=(p.location.x-l.x)/near,z=(p.location.z-l.z)/near;
    if(d.getBlock(add(l,x,-.2,z))?.isSolid){m.applyImpulse({x:x*.105,y:0,z:z*.105});move=true}
   }
  }
  pose(m,move?(k==='sierpe'?2:1):k==='cascajo'&&p?2:0);
 }
}
export function installUnderground({caverns,isGenerated}){
 let nextScan=0;
 function scan(players,entities,n){
  if(n<nextScan)return;nextScan=n+20;
  const occupied=new Set(),sites=new Map();
  for(const m of entities)if(m.isValid&&names.includes(kind(m))&&m.hasTag('wl_cavern')){
   revive(m);const s=actors.get(m.id);if(s)occupied.add(s.id);
  }
  for(const p of players){
   const l=p.location,site=caverns.saved(Math.floor(l.x/16),Math.floor(l.z/16));
   if(!site||site.version!==2||Math.abs(l.y-site.y)>11)continue;
   sites.set(site.x+','+site.z,site);
  }
  for(const site of sites.values()){
   for(const k of names){
    const id=idOf(site,k);if(occupied.has(id))continue;
    const a=den(site,k),cx=Math.floor(a.x/16),cz=Math.floor(a.z/16);
    if(!players.some(p=>range(p.location,a)<24)||!isGenerated(cx,cz))continue;
    const until=deaths.get(id)??world.getDynamicProperty(id);
    if(until>world.getAbsoluteTime())continue;
    if(until){world.setDynamicProperty(id,undefined);deaths.delete(id)}
    const up=(Math.abs(site.x/48+site.z/48)%2)===1;
    if(issue(world.getDimension(dark),site,k,a,up))occupied.add(id);
   }
  }
 }
 system.runInterval(()=>{
  if(!actors.size)return;
  const n=system.currentTick;
  for(const [id,s]of actors){
   if(!s.mob.isValid){actors.delete(id);hurt.delete(id);continue}
   try{
    const t=n-s.start;
    if(s.mode==='regente')queen(s,t);
    else if(s.mode==='return'){
     const b=resting(s.a,s.up),u=Math.min(1,t/34),w=u*u*(3-2*u);
     s.mob.teleport(add(s.from,(b.x-s.from.x)*w,(b.y-s.from.y)*w,(b.z-s.from.z)*w),{rotation:{x:0,y:(1-w)*-s.heading*180/Math.PI}});
     if(u===1){s.mode=null;pose(s.mob,+s.up);hurt.delete(id)}
    }else if(s.mode==='strike')animate(s,t);
   }catch(err){s.mode=null;console.warn('[GRUTAS] '+err)}
  }
 },1);
 return (players,entities,tick)=>{
  const people=players.filter(p=>p.dimension.id===dark);
  if(!people.length&&!actors.size)return;
  try{
   if(people.length)scan(people,entities,tick);
   const targets=people.filter(active);
   for(const [id,s]of actors){
    if(!s.mob.isValid)continue;
    if(!people.some(p=>range(s.a,p.location)<45)){
     if(!s.mob.nameTag)s.mob.remove();actors.delete(id);hurt.delete(id);continue;
    }
    if(['pescador','voltaica','mordebrote'].includes(s.name)&&range(s.a,s.mob.location)>.05)s.mob.teleport(s.a);if(!s.mode)think(s,targets,tick);
    if(tick>=s.next&&people.some(p=>range(s.mob.location,p.location)<10)){
     s.next=tick+115+Math.floor(160*Math.random());
     if(s.name!=='regente')sfx(s.dim,s.name+'_idle',s.mob.location,.31,.93+.14*Math.random());
     if(s.name==='regente'||s.name==='candil')dust(s.dim,s.name==='candil'?'polen':'nacar_polvo',add(s.mob.location,0,.5));
    }
   }
  }catch(e){console.warn('[GRUTAS] '+e+' '+e.stack)}
 };
}

