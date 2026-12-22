import {awardForge} from './forge-drops.js';
import {caveHit} from './cave-impact.js';
// One record per den, in the Dark dimension only. The entity's home and
// respawn deadline survive chunk unloading. No global searches per tick.
import {world,system,EntitySwingSource,EntityDamageCause} from '@minecraft/server';
import {localToWorld,roost} from './umbral-caverns.js';
import {planes} from './regente-paths.js';
const actors=new Map(),hurt=new Map(),deaths=new Map(),dark='minecraft:the_end';
const kind=e=>e.typeId.split(':')[1],prop='warland:maniobra',home='warland:cave_home';
const legacy=['candil','pescador','mordebrote','regente','cascajo','sierpe','voltaica'];
// Claude 17/12: fauna propia de las Pozas de Fulgor (solo aparece en cavernas 'pool').
const pozas=['sapo_voltio','zancuda','trepabasalto'];
// El Colmillo falso tiene su propio ciclo (techo → tajo → descenso → suelo → pared → techo).
const propios=['colmillo'];
const names=[...legacy,...pozas,...propios];
const add=(p,x=0,y=0,z=0)=>({x:p.x+x,y:p.y+y,z:p.z+z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), range=(a,b)=>Math.hypot(dist(a,b),a.y-b.y);
const active=p=>p?.isValid&&typeof p.getGameMode==='function'&&p.dimension.id===dark&&!p.hasTag('warland_past_film')&&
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
 if(!caveHit(e,p,power))return false;
 p.applyKnockback({x:(b.x-a.x)/l*push,z:(b.z-a.z)/l*push},up);
 return true;
}
// A province has independent family groups. Only nearby dens wake; a single
// Regente owns all the veins in one vault. The original cave ids stay valid.
const dens={
 garden:{candil:[[-3,0],[0,8],[13,-1],[-13,1],[0,-14]],pescador:[[0,0],[18,0],[-18,0]],mordebrote:[[2,1],[0,-8],[0,16],[10,0],[-10,0]]},
 opal:{cascajo:[[3,1],[-12,0],[0,-16],[0,14]],sierpe:[[1,-4],[15,0],[-15,0],[0,18],[0,-19]],regente:[[0,0]]},
 pool:{voltaica:[[4,4],[-10,-9],[15,-10],[-9,-10],[4,5],[14,-9],[6,6],[-12,-7],[17,-9],[-8,-7],[13,-12],[6,3]],sapo_voltio:[[0,10],[12,0]],zancuda:[[-14,0]],trepabasalto:[[0,-13]],colmillo:[[-6,8],[8,-6],[-4,-15]]}
};
export function den(site,key,index=0){
 const [u,v]=key==='voltaica'?site.last:['regente','cascajo','sierpe'].includes(key)?site.vault:site.first;
 let [dx,dz,h]=({colmillo:[-6,8,1],sapo_voltio:[0,10,1],zancuda:[-14,0,1],trepabasalto:[0,-13,1],candil:[-3,0,1],mordebrote:[2,1,1],pescador:[0,0,1.5],regente:[0,0,0],cascajo:[3,1,1],sierpe:[1,-4,1],voltaica:[3,1,1.03]})[key];
 if(site.version===3)[dx,dz]=dens[site.kind][key][index];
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
 if(name==='pescador'){
  if(range(mob.location,s.a)>.1||mob.getProperty(prop)>=7){
   mob.triggerEvent('warland:head');retreat(s);return s;
  }
  mob.triggerEvent('warland:hang');
 }
 if(name==='colmillo'){colBind(s);return s;}
 if(name==='regente'){
  mob.teleport(resting(rec.a,rec.up),{rotation:{x:0,y:0}});pose(mob,+rec.up);
   mob.triggerEvent('warland:rest');
 }else pose(mob,name==='pescador'?4:name==='mordebrote'?3:0);
 return s;
}
// A bad home must not stop the rest of a scan or turn an existing animal into a summon.
const warnedHomes=new WeakSet();
const maxDens=Math.max(...Object.values(dens).flatMap(group=>Object.values(group).map(list=>list.length)));
function warnHome(m){
 if(warnedHomes.has(m))return;
 warnedHomes.add(m);console.warn('[GRUTAS] Registro de nido no disponible. Se conserva la entidad.');
}
function readHome(m){
 try{
  const raw=m.getDynamicProperty(home);
  if(raw===undefined)return null;
  const rec=JSON.parse(raw),a=rec?.a;
  if(a&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z)&&
     (rec.manual===true||typeof rec.id==='string'&&rec.id.length))return rec;
 }catch{}
 warnHome(m);return undefined;
}
function canRetire(m,rec){
 if(rec.manual||!rec.id||m.nameTag||m.dimension.id!==dark)return false;
 try{return !m.getComponent('minecraft:tameable')?.isTamed}catch{return false}
}
function revive(e,prior){
 if(actors.has(e.id))return;
 const saved=prior===undefined?readHome(e):prior;
 if(saved===undefined)return;
 if(saved){bind(e,saved);return}
 // /summon in the Umbral also gets a controller, but never owns a natural nest.
 if(!e.typeId.startsWith('warland:')||!names.includes(kind(e))||e.dimension.id!==dark)return;
 const a=kind(e)==='regente'?add(e.location,0,-1):e.location;
 const rec={a,up:false,manual:true};
 e.setDynamicProperty(home,JSON.stringify(rec));e.addTag('wl_cavern');bind(e,rec);
}
function issue(d,site,key,a,up,id){
 const pos=key==='regente'?resting(a,up):a;
 const here=d.getBlock(pos);
 if(!here||(!here.isAir&&!here.isLiquid)||key==='voltaica'&&!water(d,add(a,0,-.5)))return;
 if(key==='pescador'&&!d.getBlock(add(a,0,3.6))?.isSolid)return;
 let ceil,thread=false;
 if(key==='colmillo'){
  ceil=ceilingAbove(d,a);if(ceil===undefined||ceil-a.y<5)return;
  // Bóvedas altas (las Pozas llegan a 25–40 bloques): cuelga de su hilo de seda a la altura de la cabeza.
  if(ceil-a.y>9){thread=true;a={x:a.x,y:a.y+2,z:a.z};ceil=a.y+3.4;}
  else a={x:a.x,y:ceil-3.4,z:a.z};
 }
 const rec={a,up,id,ceil,thread},mob=d.spawnEntity('warland:'+key,key==='colmillo'?a:pos);
 mob.setDynamicProperty(home,JSON.stringify(rec));mob.addTag('wl_cavern');
 if(key==='pescador')turn(mob,90*site.r);
 return bind(mob,rec);
}
function provoke(e,p){
 if(!active(p))return;
 const expires=system.currentTick+240;
 const self=actors.get(e.id);
 const defender=self?.name==='candil'||self?.name==='cascajo';
 // Direct damage takes precedence over flight, a previous miner and patrol.
 // Only proximity to a wounded Regente can recruit other defenders.
 hurt.set(e.id,{p,expires,guard:defender});
 if(self){
  self.hide=0;self.flee=0;self.chase=null;
  if(self.mode==='strike'&&self.target?.id!==p.id){
   self.mode=null;self.wait=0;
  }
  if(self.name==='mordebrote'){self.miner=p;self.alertUntil=expires;}
  if(!self.mode&&(defender||self.name==='mordebrote'))pose(e,0);
 }
 if(e.typeId!=='warland:regente')return;
 if(self&&!self.manual)(self.contributors??=new Set()).add(p.id);
 for(const [id,s] of actors){
  if(!['candil','cascajo'].includes(s.name)||!s.mob.isValid||range(e.location,s.mob.location)>24)continue;
  // Remember the actual attacker, not whoever happens to be closest.
  if(!guarding(s)||hurt.get(id).p.id!==p.id){
   if(s.mode==='strike'&&s.target?.id!==p.id){s.mode=null;pose(s.mob,0)}
   if(!s.mode)s.wait=0;
  }
  hurt.set(id,{p,expires,guard:true});
  s.hide=0;s.flee=0;s.chase=null;
 }
}
world.afterEvents.entityHurt.subscribe(({hurtEntity:e,damageSource:source})=>{
 if(!e.isValid||e.dimension.id!==dark||!e.typeId.startsWith('warland:')||!names.includes(kind(e)))return;
 const p=source.damagingEntity?.typeId==='minecraft:player'?source.damagingEntity:
  source.damagingProjectile?.getComponent('minecraft:projectile')?.owner;
 if(!active(p))return;
 revive(e);provoke(e,p);
});
world.afterEvents.entityDie.subscribe(({deadEntity:e,damageSource})=>{
 const s=actors.get(e.id);if(!s)return;
 clearGrip(s);actors.delete(e.id);hurt.delete(e.id);
 if(s.manual)return;
 const until=world.getAbsoluteTime()+(s.name==='regente'?6000:1800);
 world.setDynamicProperty(s.id,until);deaths.set(s.id,until);
 if(s.name==='regente'){
  const team=s.contributors??new Set(),killer=damageSource?.damagingEntity;
  if(active(killer))team.add(killer.id);
  for(const p of s.dim.getPlayers({location:s.a,maxDistance:32}))
   if(team.has(p.id)&&active(p))awardForge(p,'regente');
 }
});
// A cap or a stalk cannot hang in air after the support is mined.
const caps=new Set(['glowcap','ivory_fungus','sombrilla','fern'].map(k=>'warland:umbral_'+k));
function unsupported(d,b){
 if(!b||!b.isAir)return;
 let n=1;while(n<5&&b.above(n)?.typeId==='warland:umbral_rootwood')n++;
 if(!caps.has(b.above(n)?.typeId))return;
 for(let j=n;j>0;j--)d.runCommand('setblock '+b.x+' '+(b.y+j)+' '+b.z+' air destroy');
}
world.afterEvents.playerBreakBlock.subscribe(({block,dimension:d})=>{
 if(d.id===dark&&block.y<110)try{unsupported(d,block)}catch{}
});
function wake(s,p,ore){
 if(s.mode||!active(p))return;
 s.start=system.currentTick;s.mode='regente';s.target=p;s.ore=ore;s.bolts=[];s.hit=false;
 s.focus={...s.a};s.frame=0;s.shock=null;
 s.heading=Math.atan2(p.location.x-s.a.x,p.location.z-s.a.z);s.mob.triggerEvent('warland:wake');
 queen(s,0);
}
const ores=new Set(['veta_corona','veta_eco','veta_brasa','umbral_resina','umbral_fulgurita','umbral_lagrima',
 'nacar_cuarzo','nacar_aguja','nacar_drusa','nacar_pendulo','nacar_manto','ambar_en_raiz','ambar_colgante'].map(k=>'warland:'+k));
for(const ore of ['warland_meteor:core','minecraft:ancient_debris','minecraft:amethyst_cluster','minecraft:amethyst_block',
 'minecraft:budding_amethyst','minecraft:small_amethyst_bud','minecraft:medium_amethyst_bud','minecraft:large_amethyst_bud',
 'minecraft:raw_gold_block','minecraft:raw_iron_block','minecraft:raw_copper_block','minecraft:calcite'])ores.add(ore);
export function caveMineral(ore){
 return ores.has(ore)||/^minecraft:[a-z_]+_ore$/.test(ore);
}
let districts;
function disturbFlowers(player,ore,point){
 if(!active(player)||!caveMineral(ore))return;
 // Only loaded neighbors; never generate or scan a cave from a pick swing.
 const site=districts?.saved(Math.floor(point.x/16),Math.floor(point.z/16));
 const room=site&&idOf(site,'mordebrote');
 for(const s of actors.values()){
  if(s.name!=='mordebrote'||!s.mob.isValid)continue;
  const loc=s.mob.location,same=room&&s.id?.startsWith(room);
  if(Math.abs(loc.y-point.y)>11||range(loc,point)>(same?32:24)||(room&&s.id&&!same))continue;
  const direct=hurt.get(s.mob.id);
  if(direct&&direct.expires>=system.currentTick&&active(direct.p))continue;
  s.miner=player;s.alertUntil=system.currentTick+260;
  if(!s.mode&&s.mob.getProperty(prop)===3)pose(s.mob,0);
 }
}
world.afterEvents.playerBreakBlock.subscribe(ev=>{
 if(ev.dimension.id!==dark)return;
 const loc=ev.block.center();
 const ore=ev.brokenBlockPermutation.type.id;
 disturbFlowers(ev.player,ore,loc);
 if(ore!=='warland:veta_corona')return;
 for(const s of actors.values())if(s.name==='regente'&&s.mob.isValid&&range(s.a,loc)<8){
  wake(s,ev.player,loc);break;
 }
});
world.afterEvents.entityHitBlock.subscribe(ev=>{
 // A queued hit can outlive the miner, the chunk or the dimension visit.
 const actor=ev.damagingEntity;
 if(!actor?.isValid||actor.dimension.id!==dark)return;
 const block=ev.hitBlock;
 if(!block?.isValid||block.dimension.id!==dark)return;
 const ore=ev.hitBlockPermutation?.type?.id;
 if(actor.typeId==='minecraft:player')disturbFlowers(actor,ore??block.typeId,block.center());
 if(ore==='warland:veta_corona')actor.dimension.playSound('warland.regente.pico',block.center(),{volume:.5});
});
// The sampled rig, flight arc, launch bones and cue sheet are from the viewer.
// A gradual yaw over takeoff aims the same arc at the miner without a jump.
// Sweep each segment of the rendered dive once, including the arc back up.
// The nearest point on the segment is also the origin of the occlusion check.
export function sweepPoint(a,b,p){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
 const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y+(p.z-a.z)*z)/(x*x+y*y+z*z||1)));
 return add(a,x*t,y*t,z*t);
}
function dive(s,t,at){
 if(t===41||!s.diveHits){s.diveHits=new Set();s.previousDive=at}
 const from=s.previousDive,mid=add(from,(at.x-from.x)/2,(at.y-from.y)/2,(at.z-from.z)/2);
 s.previousDive=at;
 for(const victim of s.dim.getPlayers({location:mid,maxDistance:5+range(from,at)/2})){
  if(!active(victim)||s.diveHits.has(victim.id))continue;
  const chest=add(victim.location,0,1),contact=sweepPoint(from,at,chest);
  if(dist(contact,chest)>2.36||Math.abs(contact.y-chest.y)>1.98||!clear(s.dim,contact,chest))continue;
  if(strike(s.mob,victim,7,.26)){
   s.hit=true;s.diveHits.add(victim.id);dust(s.dim,'regente_choque',chest);
  }
 }
}
// Slide the combat origin without changing the saved roost. Commit to the
// dive and the slam before contact, so a last-second sidestep still works.
function followFlight(s,t){
 const a=s.focus,b=s.target.location,h=dist(a,b);
 if(t<19||t>=62&&t<94||t>=190&&t<233||h<3)return;
 const u=Math.min(h-3,t<62?.33:.25)/h;
 const next=add(a,(b.x-a.x)*u,0,(b.z-a.z)*u);
 if(range(next,s.a)>38)return;
 const floor=foothold(s.dim,next.x,next.z,a.y+1,1);
 if(!floor||Math.abs(floor.y-a.y-1)>1.1)return;
 next.y+=Math.max(-.16,Math.min(.16,floor.y-1-a.y));
 if(clear(s.dim,add(a,0,1.7),add(next,0,1.7))&&!s.dim.getBlock(add(next,0,2.5))?.isSolid)s.focus=next;
}
function shockwave(s,at,t){
 if(t===203){
  const floor=foothold(s.dim,at.x,at.z,at.y,2);
  s.shock={origin:floor??add(at,0,-.42),hit:new Set()};
 }
 const {origin,hit}=s.shock;
 if([203,205,206].includes(t))dust(s.dim,'regente_onda',add(origin,0,.22+.115*(t-203)));
 // Check the growing ring, including the final tick. Count each player once.
 const radius=Math.min(10,2+(t-203)*1.6);
 for(const v of s.dim.getPlayers({location:origin,maxDistance:radius+1})){
  if(hit.has(v.id)||!active(v)||dist(origin,v.location)>radius||Math.abs(origin.y-v.location.y)>2.4)continue;
  if(!clear(s.dim,add(origin,0,.75),add(v.location,0,1))||!strike(s.mob,v,7,.24,.21))continue;
  if(!hit.size)s.dim.playSound('warland.regente.golpe',origin,{volume:.76,pitch:.81});
  hit.add(v.id);dust(s.dim,'regente_choque',add(v.location,0,1));
 }
}
function queen(s,t){
 const {mob:m,target:p,dim:d,up}=s;
 if(!active(p)||range(s.a,p.location)>43){
  const other=d.getPlayers({location:s.a,maxDistance:41}).filter(active).sort((x,y)=>dist(x.location,s.a)-dist(y.location,s.a))[0];
  if(other){s.target=other;return queen(s,t)}
  m.triggerEvent('warland:rest');
  s.mode='return';s.start=system.currentTick;s.from=m.location;pose(m,7);s.wait=system.currentTick+75;return;
 }
 // Continue airborne while the intruder is here. Start a new dive, never
 // replay the cut from the sleeping pose while combat is active.
 if(t===41){s.bolts=[];s.hit=false;s.shock=null}
 followFlight(s,t);
 const a=s.focus;
 if(t>40&&(t<62||t>93&&t<161||t>230)){
  const a2=Math.atan2(p.location.x-a.x,p.location.z-a.z)-s.heading;
  s.heading+=Math.max(-.12,Math.min(.12,Math.atan2(Math.sin(a2),Math.cos(a2))));
 }
 const [key,i,k]=t<41?[up?'sale_techo':'sale_pared',t,up?3:2]:t<100?['picado',t-41,4]:t<171?['escamas',t-100,5]:t<243?['onda',t-171,6]:['reposo',t-243,7];
 const q=Math.min(1,Math.max(0,(t-12)/29)),theta=s.heading*q*q*(3-2*q);
 const co=Math.cos(theta),si=Math.sin(theta),offset=([x,y,z])=>add(a,co*x+si*z,y,co*z-si*x);
 const pos=offset(planes.paths[key][i]),w=Math.max(0,1-t/21),correct=w*w*(3-2*w);
 if(up)pos.y+=.52*correct;else pos.z-=.78*correct;
 pose(m,k);
 const block=d.getBlock(pos);
 if(block&&!block.isSolid&&clear(d,m.location,pos))m.teleport(pos,{rotation:{x:0,y:-theta*180/Math.PI}});
 else Object.assign(pos,m.location);
 const at=add(pos,0,.45),goal=p.location;
 function hit(origin,h,v,damage,force){
  s.hit=dist(origin,goal)<=h&&Math.abs(origin.y-goal.y)<v&&clear(d,at,add(goal,0,1))&&strike(m,p,damage,force);
  if(s.hit)dust(d,'regente_choque',add(goal,0,1.16));
 }
 if(t===9)dust(d,'regente_choque',at);
 if(key==='picado')dive(s,t,at);else s.diveHits=undefined;
 const j=[118,130,142].indexOf(t);
 if(j>=0){
  const g=add(goal,0,1.28);
  if(dist(a,g)<=32)for(const [n,w] of planes.emit[j].entries())s.bolts.push({src:offset(w),g,time:t,side:n?1:-1});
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
 if(t>=203&&t<=210)shockwave(s,pos,t);
 if(t===182&&m.getComponent('health').currentValue<m.getComponent('health').effectiveMax/2){
  const g=add(goal,0,1);
  for(const side of [-1,1])s.bolts.push({src:add(pos,side*.9,.6,0),g,time:t,side});
  d.playSound('warland.regente.pico',at,{volume:.65,pitch:.7});
 }
 for(const [frame,name,volume,pitch] of planes.events){
  if(frame!==t||frame===223)continue;
  const contact=['golpe','esquirla'].includes(name);
  if(contact&&!s.hit)continue;
  d.playSound('warland.regente.'+name,t===0?s.ore:contact?goal:at,{volume,pitch});
 }
}
// Match the RP clock at 23/20. Do not skip short cues or hit samples.
function queenTick(s,t){
 const steps=Math.floor(t*23/20)-Math.floor((t-1)*23/20);
 for(let i=0;i<steps&&s.mode==='regente';i++){
  s.frame=s.frame>=247?41:s.frame+1;
  queen(s,s.frame);
 }
}
// One fisher per player. References live only while both actors are together.
const clinging=new Map();
const lockPos=p=>add(p.getHeadLocation(),0,.135);
const mixPos=(a,b,u,arc=0)=>add(a,(b.x-a.x)*u,(b.y-a.y)*u+arc*4*u*(1-u),(b.z-a.z)*u);
function clearGrip(s){
 if(s.target&&clinging.get(s.target.id)===s)clinging.delete(s.target.id);
}
function retreat(s){
 clearGrip(s);
 s.target=null;s.land=null;s.runTo=null;s.wait=system.currentTick+115;s.mode='retreat';s.start=system.currentTick;
 if(!s.mob.isValid)return;
 s.origin=s.mob.location;pose(s.mob,9);
}
function homeAgain(s){
 const m=s.mob;if(!m.isValid)return;
 s.mode=null;s.wait=system.currentTick+95;hurt.delete(m.id);
 if(!s.dim.isChunkLoaded(s.a)){if(canRetire(m,s))m.remove();actors.delete(m.id);return}
 m.teleport(s.a);m.triggerEvent('warland:hang');pose(m,4);
}
function struggle(s,player){
 if(s.mode!=='grip'||!s.mob.isValid||!active(player)||!active(s.target)||range(player.location,s.target.location)>5)return;
 const now=system.currentTick;
 // A hit and its swing can be reported separately. Never apply weapon damage twice.
 if(s.last!==undefined&&now-s.last<3)return;
 s.last=now;
 const hp=s.mob.getComponent('health');
 hp.setCurrentValue(Math.max(1,hp.currentValue-.5));
 const left=20-++s.hits;
 sfx(s.dim,'pescador_hit',s.mob.location,.45,1+s.hits*.01);
 s.target.onScreenDisplay.setActionBar('§f'+s.hits+' §7/ §f20');
 if(!left)retreat(s);
}
// In first person the crown is above the reticle. A deliberate attack in the
// air is accepted as a struggle. Another player must strike the actual mob.
world.afterEvents.playerSwingStart.subscribe(({player,swingSource})=>{
 if(swingSource===EntitySwingSource.Mine){
  if(actors.size&&active(player)){
   const b=player.getBlockFromViewDirection({maxDistance:6})?.block;
   if(b)disturbFlowers(player,b.typeId,b.center());
  }
  return;
 }
 if(swingSource!==EntitySwingSource.Attack&&swingSource!==EntitySwingSource.None)return;
 const s=clinging.get(player.id);if(s)struggle(s,player);
});
world.beforeEvents.entityHurt.subscribe(e=>{
 const m=e.hurtEntity,attacker=e.damageSource.damagingEntity;
 if(attacker?.typeId==='minecraft:player'&&clinging.has(attacker.id)&&e.damageSource.cause===EntityDamageCause.entityAttack){
  const s=clinging.get(attacker.id);
  e.cancel=true;system.run(()=>struggle(s,attacker));return;
 }
 if(m.typeId!=='warland:pescador')return;
 const s=actors.get(m.id);
 if(s?.mode!=='grip')return;
 if(e.cancel)return;
 e.cancel=true;
 if(attacker?.typeId==='minecraft:player'&&e.damageSource.cause===EntityDamageCause.entityAttack)system.run(()=>struggle(s,attacker));
});
world.afterEvents.playerLeave.subscribe(({playerId})=>{const s=clinging.get(playerId);if(s)retreat(s)});
// A release is a short kick away, a run on supported cells and a climb up
// the line at the den. Never interpolate directly through the cave to home.
function foothold(d,x,z,y,drop=1){
 const top=Math.floor(y+.06);
 try{
  for(let h=top;h>=top-1-drop;h--){
   const b=d.getBlock({x,y:h,z});if(!b)return;
   if(!b.isSolid)continue;
   if(d.getBlock({x,y:h+1,z})?.isAir&&d.getBlock({x,y:h+2,z})?.isAir)return {x,y:h+1,z};
   return;
  }
 }catch{} // Pause at unloaded cells.
}
function landing(s){
 const a=s.origin,h=s.a,dir=Math.atan2(a.z-h.z,a.x-h.x);
 for(const offset of [0,1,-1,2,-2,Math.PI]){
  const q=foothold(s.dim,a.x+1.65*Math.cos(dir+offset),a.z+1.65*Math.sin(dir+offset),a.y,5);
  if(q&&q.y<=a.y&&clear(s.dim,a,add(q,0,.5)))return q;
 }
 return foothold(s.dim,a.x,a.z,a.y,8);
}
// Bounded local search only when choosing the next leg. Stops at walls,
// unloaded chunks and drops larger than one. No chunk tickets.
function trail(s,l,h=s.a){
 const front=[{pos:l,prev:null,cost:0}],visited=new Set(),score=q=>q.cost+dist(q.pos,h);
 let best=front[0];
 for(let i=0;i<48&&front.length;i++){
  front.sort((a,b)=>score(b)-score(a));
  const q=front.pop(),a=q.pos,key=Math.floor(a.x)+','+Math.floor(a.z);
  if(visited.has(key))continue;
  visited.add(key);
  if(dist(a,h)<dist(best.pos,h))best=q;
  if(dist(a,h)<.6)break;
  for(const [x,z]of [[0,1],[1,0],[0,-1],[-1,0]]){
   const nx=Math.floor(a.x)+x,nz=Math.floor(a.z)+z;
   if(visited.has(nx+','+nz))continue;
   const pos=foothold(s.dim,nx+.5,nz+.5,a.y);
   if(pos)front.push({pos,prev:q,cost:q.cost+1});
  }
 }
 const path=[];
 while(best.prev){path.push(best.pos);best=best.prev}
 return path;
}
// If it fell right under its line, first scuttle across a supported stretch
// of floor. The head otherwise climbed again before completing a single step.
function runway(s,l){
 if(dist(l,s.a)>=5)return;
 const away=Math.atan2(l.z-s.a.z,l.x-s.a.x);
 let best;
 for(const offset of [0,1.2,-1.2,2.4,-2.4]){
  let point=l;
  for(let i=1;i<=5;i++){
   const q=foothold(s.dim,l.x+i*Math.cos(away+offset),l.z+i*Math.sin(away+offset),point.y);
   if(!q||Math.abs(q.y-point.y)>.6||!clear(s.dim,add(point,0,.5),add(q,0,.5)))break;
   point=q;
  }
  if(dist(point,l)>=2&&(!best||dist(point,s.a)>dist(best,s.a)))best=point;
  if(best&&dist(best,s.a)>=5)break;
 }
 return best;
}
// Claude 17/12: vuelve trepando por la pared más cercana y después camina boca abajo por el techo.
function wallRoute(s,top=s.a.y+3.5,from=s.a.y,drop=4,eye=2.5){
 const d=s.dim,h=s.a,bx=Math.floor(h.x),bz=Math.floor(h.z);let best;
 try{
  for(const [cx,cz] of [[1,0],[-1,0],[0,1],[0,-1]])for(let i=1;i<=7;i++){
   const wx=bx+cx*i,wz=bz+cz*i,roof=d.getBlock({x:wx,y:top-.5,z:wz});
   if(!roof)break;
   if(!roof.isSolid)continue;
   if(i===1)break;
   const fx=bx+cx*(i-1)+.5,fz=bz+cz*(i-1)+.5,foot=foothold(d,fx,fz,from,drop);
   if(!foot||top-foot.y<3)break;
   let ok=true;
   for(let y=Math.floor(foot.y);y<Math.floor(top);y++){
    if(!d.getBlock({x:wx,y,z:wz})?.isSolid||!d.getBlock({x:fx,y,z:fz})?.isAir){ok=false;break}
   }
   if(ok&&clear(d,{...foot,y:top-eye},{...h,y:top-eye})&&(!best||i<best.i))
    best={i,foot,topY:top-2.25,dx:-cx,dz:-cz,face:yaw(foot,{x:wx+.5,y:foot.y,z:wz+.5})};
   break;
  }
 }catch{}
 return best;
}
function returnToBranch(s,t){
 const {mob:m,dim:d,a:h}=s,l=m.location;
 if(s.mode==='retreat'){
  if(!s.land)s.land=landing(s);
  if(!s.land){
   // Follow gravity down deep shafts until the floor is in reach.
   const down=add(l,0,-.33);
   if(d.getBlock(down)?.isAir){m.teleport(down);s.origin=down;s.start=system.currentTick}
   return;
  }
  const u=Math.min(1,t/12),to=mixPos(s.origin,s.land,u,.46);
  if(!clear(d,l,to)||d.getBlock(to)?.isSolid){s.land=null;s.origin=l;s.start=system.currentTick;return}
  m.teleport(to);
  if(u>=1){
   s.mode='floor';s.path=null;s.replan=0;s.start=system.currentTick;
   s.runTo=runway(s,to);s.route=wallRoute(s);
   turn(m,yaw(to,s.runTo??h));pose(m,10);sfx(d,'pescador_suelo',to,.61);
  }
  return;
 }
 if(s.mode==='wall'){
  const R=s.route,hgt=R.topY-R.foot.y,T=Math.max(8,Math.round(hgt/.11)),u=Math.min(1,t/T);
  m.teleport({x:R.foot.x,y:R.foot.y+hgt*u,z:R.foot.z},{rotation:{x:0,y:R.face}});
  if(t%8===2)sfx(d,'pescador_suelo',l,.26,1.12);
  if(u===1){
   const o={x:R.foot.x+R.dx*.6,y:h.y,z:R.foot.z+R.dz*.6};
   s.mode='ceiling';s.start=system.currentTick;s.origin=d.getBlock(add(o,0,2.5))?.isAir?o:{x:R.foot.x,y:h.y,z:R.foot.z};
   m.teleport(s.origin,{rotation:{x:0,y:yaw(s.origin,h)}});pose(m,11);
  }
  return;
 }
 if(s.mode==='ceiling'){
  const T=Math.max(6,Math.round(dist(s.origin,h)/.12)),u=Math.min(1,t/T);
  m.teleport(mixPos(s.origin,h,u),{rotation:{x:0,y:yaw(s.origin,h)}});
  if(t%10===4)sfx(d,'pescador_suelo',l,.22,1.2);
  if(u===1)homeAgain(s);
  return;
 }
 if(s.mode==='climb'){
  const u=Math.min(1,t/24);
  m.teleport(mixPos(s.origin,h,u*u*(3-2*u)));
  if(u===1)homeAgain(s);
  return;
 }
 if(!d.isChunkLoaded(h))return;
 if(s.runTo&&(dist(l,s.runTo)<.74||t>42)){s.runTo=null;s.path=null;s.replan=0}
 if(!s.runTo&&s.route&&dist(l,s.route.foot)<.3){
  s.mode='wall';s.start=system.currentTick;m.teleport(s.route.foot,{rotation:{x:0,y:s.route.face}});pose(m,5);return;
 }
 if(!s.runTo&&dist(l,h)<.23&&Math.abs(l.y-h.y)<=1&&clear(d,add(l,0,.1),add(h,0,3.25))){
  s.origin=l;s.mode='climb';s.start=system.currentTick;
  pose(m,1);sfx(d,'sedal',l,.48,.78);return;
 }
 if(t<s.replan)return;
 if(!s.path?.length){
  s.path=trail(s,l,s.runTo??s.route?.foot??h);
  if(!s.path.length){
   if(s.runTo){s.runTo=null;return}
   if(s.route){if(dist(l,s.route.foot)<1.05)s.path.push({...s.route.foot});else{s.route=null;s.replan=t+5;return}}
   else
   // A summoned creature can have a home on the corner of four cells.
   // From any adjacent centre the last diagonal is sqrt(0.5), not 0.7.
   if(dist(l,h)<1.05&&Math.abs(l.y-h.y)<=1&&clear(d,add(l,0,.5),add(h,0,.5)))s.path.push({...h,y:l.y});
   else{s.replan=t+20;return}
  }
 }
 const b=s.path.at(-1),u=Math.min(1,.17/Math.max(.001,dist(l,b)));
 const to=mixPos(l,b,u),step=b.y-l.y;
 // Rise before crossing a ledge and descend after leaving it.
 if(step>0)to.y=Math.min(b.y,l.y+.25);
 if(step<0)to.y=Math.max(b.y,l.y-.25);
 if(d.getBlock(to)?.isSolid){
  if(step>0){to.x=l.x;to.z=l.z}
  else if(step<0)to.y=l.y;
 }
 if(!d.getBlock(to)?.isAir||!d.getBlock(add(to,0,.86))?.isAir||range(l,to)<.001&&range(l,b)>.01){
  s.path=null;s.replan=t+5;return;
 }
 m.teleport(to,{rotation:{x:0,y:yaw(l,b)}});
 if(t%9===3)sfx(d,'pescador_suelo',to,.3,.96+Math.random()*.14);
 if(range(to,b)<.01)s.path.pop();
}
function attackHead(s,p,n){
 const m=s.mob;
 s.mode='roar';s.start=n;s.target=p;
 s.yaw=yaw(m.location,p.location);turn(m,s.yaw);pose(m,6);
 sfx(s.dim,'pescador_rugido',m.location,1,.98);
}
function hunt(s,t){
 const {mob:m,target:p,dim:d}=s;
 if(s.mode==='retreat'||s.mode==='floor'||s.mode==='climb'||s.mode==='wall'||s.mode==='ceiling'){
  if(t>80&&t%20===1&&(!s.dim.isChunkLoaded(s.a)||!d.getPlayers({location:s.a,maxDistance:52}).length)){
   if(canRetire(m,s))m.remove();
   actors.delete(m.id);hurt.delete(m.id);return;
  }
  returnToBranch(s,t);return;
 }
 if(!active(p)||p.dimension.id!==d.id||clinging.has(p.id)&&clinging.get(p.id)!==s){
  if(s.mode==='roar')homeAgain(s);else retreat(s);
  return;
 }
 const head=lockPos(p);
 if(s.mode==='roar'){
  turn(m,yaw(m.location,p.location));
  if(t<20)return;
  const from=add(m.location,0,2.46);
  if(range(from,head)>7.5||!clear(d,from,head)){homeAgain(s);return}
  s.mode='leap';s.start=system.currentTick;s.origin=from;s.aim=head;
  m.triggerEvent('warland:head');pose(m,7);m.teleport(from);
  sfx(d,'sedal',from,.7,1.21);return;
 }
 if(s.mode==='leap'){
  const u=Math.min(1,t/9),to=mixPos(s.origin,s.aim,u,.42);
  if(!clear(d,m.location,to)){retreat(s);return}
  m.teleport(to);if(u<1)return;
  if(range(head,to)>1.46||!clear(d,to,head)){retreat(s);return}
  s.mode='grip';s.start=system.currentTick;s.hits=0;s.last=undefined;
  clinging.set(p.id,s);pose(m,8);
  p.onScreenDisplay.setActionBar('§fAtaca  §70 / 20');t=0;
 }
 if(s.mode==='grip'){
  if(range(m.location,head)>8){retreat(s);return}
  m.teleport(head,{rotation:{x:0,y:p.getRotation().y}});
  if(t%18===0){
   caveHit(m,p,3);
   sfx(d,'pescador_mordida',head,.52,.92+Math.random()*.11);
  }
  if(t%18===9&&s.hits<20)p.onScreenDisplay.setActionBar('§f'+s.hits+' §7/ §f20');
 }
}


const attacks={
 candil:[3,13,44,2.6,'polen'],pescador:[6,20,29,4.6,'sedal'],cascajo:[3,14,33,2.75,'pinza'],
 mordebrote:[1,10,26,2.99,'boca'],sierpe:[1,18,44,4.7,'fauces'],voltaica:[1,19,50,6,'arco'],
 // Pozas: lengua del sapo (engancha y acerca), su descarga (carga visible 2,2 s; saltar la esquiva),
 // arponazo de la zancuda y escupitajo del trepabasalto (solo si lo atacan).
 sapo_voltio:[1,10,30,3.4,'sedal'],sapo_descarga:[3,51,70,2.3,'arco'],zancuda:[1,9,26,3.1,'pinza'],trepabasalto:[2,10,22,8,'boca']
};
function warning(s,p,n){
 const {name:k,mob:m,dim:d}=s;
 s.atk=k==='sapo_voltio'&&range(m.location,p.location)<2.3?attacks.sapo_descarga:attacks[k];
 const [poseId,,,reach,sound]=s.atk;
 s.target=p;s.mode='strike';s.start=n;s.chase=null;s.wait=n+s.atk[2]+4;
 s.yaw=yaw(m.location,p.location);s.origin=m.location;
 turn(m,s.yaw);
 s.lunged=0;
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
// ===== Colmillo falso (Claude 17/12) =====
// Colgado: origen 3,4 bloques bajo el techo. Animaciones: 0 colgado, 1 tajo, 2 descenso, 3 correr,
// 4 colmillazo, 5 trepar (pared), 6 techo (boca abajo), 7 colgarse.
function ceilingAbove(d,p){
 try{for(let y=Math.floor(p.y)+1;y<=Math.floor(p.y)+48;y++){const b=d.getBlock({x:p.x,y,z:p.z});if(!b)return;if(b.isSolid)return y;}}catch{}
}
function floorBelow(d,p){
 try{for(let y=Math.floor(p.y);y>=Math.floor(p.y)-24;y--){const b=d.getBlock({x:p.x,y,z:p.z});if(!b)return;if(b.isSolid)return y+1;}}catch{}
}
function colBind(s){
 const m=s.mob;
 if(s.ceil===undefined){const c=ceilingAbove(s.dim,m.location);if(c!==undefined&&c-m.location.y>=5){s.ceil=c;s.a={...s.a,y:c-3.4};}}
 if(s.ceil!==undefined&&range(m.location,s.a)<.2){s.mode=null;m.triggerEvent('warland:hang');pose(m,0);}
 else{s.mode='c_floor';s.start=system.currentTick;m.triggerEvent('warland:floor');pose(m,3);}
}
function colPrey(s,max){
 const l=s.mob.location;let best,bd=max;
 for(const p of s.dim.getPlayers({location:l,maxDistance:max+4})){
  if(!active(p))continue;const h=range(l,p.location);
  if(h<bd&&clear(s.dim,add(l,0,.5),add(p.location,0,1))){best=p;bd=h}
 }
 return best;
}
function colThink(s,players,n){
 const {mob:m,dim:d}=s,l=m.location;
 if(s.mode||s.wait>n)return;
 const anger=hurt.get(m.id);
 if(anger&&active(anger.p)){s.target=anger.p;colStart(s,'c_drop');return}
 // pasa por debajo: tajo; muy cerca o lo golpean: se descuelga
 if(s.fl===undefined)s.fl=floorBelow(d,l)??l.y-2;
 const under=players.filter(p=>active(p)&&dist(p.location,l)<2.6&&p.location.y<=l.y+1.5&&p.location.y>=s.fl-1);
 if(under.length){const p=under.sort((a,b)=>dist(a.location,l)-dist(b.location,l))[0];s.target=p;colStart(s,'c_tajo');}
}
function colStart(s,mode){
 const m=s.mob;s.mode=mode;s.start=system.currentTick;s.lunged=0;
 if(s.target)s.yaw=yaw(m.location,s.target.location);
 if(mode==='c_tajo'){turn(m,s.yaw);pose(m,1);sfx(s.dim,'fauces',m.location,.6,1.25)}
 if(mode==='c_drop'){
  turn(m,s.yaw);pose(m,2);sfx(s.dim,'sedal',m.location,.7,.7);
  s.origin=m.location;s.floorY=floorBelow(s.dim,add(m.location,0,0))??m.location.y-1.6;
 }
 if(mode==='c_bite'){turn(m,s.yaw);pose(m,4);sfx(s.dim,'fauces',m.location,.75,1.05)}
}
function colStrike(s,dmg,reach){
 const {mob:m,target:p,dim:d}=s;if(!active(p))return;
 const l=m.location,v=p.location,ang=s.yaw*Math.PI/180,head=add(l,-Math.sin(ang)*1.8,.4,Math.cos(ang)*1.8);
 if(range(head,add(v,0,.9))>reach||!clear(d,add(l,0,.5),add(v,0,1)))return;
 if(strike(m,p,dmg,.3,.15)){p.addEffect('poison',70,{amplifier:0,showParticles:true});sfx(d,'sierpe_hit',add(v,0,1),.8,.8)}
}
function colTick(s,t){
 const {mob:m,dim:d}=s,l=m.location,p=s.target;
 if(s.mode==='c_tajo'){
  if(t<10&&active(p))s.yaw=yaw(l,p.location),turn(m,s.yaw);
  if(t===12&&active(p)){
   // muerde 2 bloques delante y por debajo del cuerpo colgante
   const ang=s.yaw*Math.PI/180,bite=add(l,-Math.sin(ang)*1.6,.9,Math.cos(ang)*1.6);
   if(range(bite,add(p.location,0,1))<2.3&&strike(m,p,5,.25,.1)){p.addEffect('poison',60,{amplifier:0,showParticles:true});sfx(d,'sierpe_hit',bite,.8,.9)}
  }
  if(t>=30){
   const q=colPrey(s,7);
   if(q){s.target=q;colStart(s,'c_drop')}else{s.mode=null;s.wait=system.currentTick+30;pose(m,0)}
  }
  return;
 }
 if(s.mode==='c_drop'){
  // la animación baja el cuerpo 5 bloques; si el techo está más alto, la entidad baja lo que falta
  const extra=Math.max(0,s.origin.y-1.6-s.floorY),u=Math.min(1,t/26);
  if(extra>.01)m.teleport({x:s.origin.x,y:s.origin.y-extra*u*u,z:s.origin.z},{rotation:{x:0,y:s.yaw}});
  if(t===26){
   dust(d,'vaho',add(m.location,-Math.sin(s.yaw*Math.PI/180)*2.3,-1.4,Math.cos(s.yaw*Math.PI/180)*2.3));
   colStrike(s,7,2.4);
  }
  if(t>=52){
   const ang=s.yaw*Math.PI/180,o=m.location;
   const to=foothold(d,o.x-Math.sin(ang)*2,o.z+Math.cos(ang)*2,o.y-1.2,3)??foothold(d,o.x,o.z,o.y-1.2,3)??{x:o.x,y:s.floorY,z:o.z};
   m.teleport(to,{rotation:{x:0,y:s.yaw}});m.triggerEvent('warland:floor');
   s.mode='c_floor';s.start=system.currentTick;s.path=null;s.lost=0;pose(m,3);
  }
  return;
 }
 if(s.mode==='c_bite'){
  if(t<10&&active(p))s.yaw=yaw(l,p.location);
  turn(m,s.yaw);
  if(active(p)&&t>=4&&t<11){
   const h=dist(l,p.location),want=Math.min(2.4-s.lunged,Math.max(0,h-1.3));
   if(want>.02){const st=Math.min(want,Math.max(.15,want/(11-t))),ang=s.yaw*Math.PI/180;
    const f=foothold(d,l.x-Math.sin(ang)*st,l.z+Math.cos(ang)*st,l.y+.4);
    if(f&&Math.abs(f.y-l.y)<.6){m.teleport(f,{rotation:{x:0,y:s.yaw}});s.lunged+=st}}
  }
  if(t===11)colStrike(s,6,2.2);
  if(t>=26){s.mode='c_floor';s.start=system.currentTick;s.wait=system.currentTick+16;pose(m,3)}
  return;
 }
 if(s.mode==='c_floor'){
  const q=active(p)&&range(l,p.location)<18&&clear(d,add(l,0,.5),add(p.location,0,1))?p:colPrey(s,14);
  if(q){s.target=q;s.lost=0}else s.lost=(s.lost||0)+1;
  if(!q&&s.lost>80||range(l,s.a)>26){
   if(s.ceil===undefined){pose(m,3);return}
   s.mode='c_home';s.start=system.currentTick;s.route=colRoute(s);s.path=null;s.replan=0;return;
  }
  if(!q){pose(m,3);return}
  const v=q.location,h=dist(l,v);
  if(h<2.7&&Math.abs(v.y-l.y)<1.6&&system.currentTick>=(s.wait||0)){colStart(s,'c_bite');return}
  colStep(s,v,.24);pose(m,3);
  return;
 }
 if(s.mode==='c_home'){
  const R=s.route,goal=R?R.foot:{x:s.a.x,y:floorBelow(d,s.a)??l.y,z:s.a.z};
  if(dist(l,goal)<.3){
   if(R){s.mode='c_wall';s.start=system.currentTick;m.teleport(R.foot,{rotation:{x:0,y:R.face}});pose(m,5);}
   else{s.mode='c_rise';s.start=system.currentTick;s.origin=l;pose(m,7);}
   return;
  }
  // si aparece alguien mientras vuelve, lo persigue de nuevo
  const q=colPrey(s,9);if(q){s.target=q;s.mode='c_floor';s.lost=0;return}
  colStep(s,goal,.2);pose(m,3);
  return;
 }
 if(s.mode==='c_wall'){
  const R=s.route,top=s.ceil-4.25,hgt=Math.max(0,top-R.foot.y),T=Math.max(6,Math.round(hgt/.13)),u=Math.min(1,t/T);
  m.teleport({x:R.foot.x,y:R.foot.y+hgt*u,z:R.foot.z},{rotation:{x:0,y:R.face}});
  if(u===1){
   const o={x:R.foot.x+R.dx*.7,y:s.ceil-3.4,z:R.foot.z+R.dz*.7};
   s.mode='c_ceil';s.start=system.currentTick;s.origin=o;m.teleport(o,{rotation:{x:0,y:yaw(o,s.a)}});m.triggerEvent('warland:hang');pose(m,6);
  }
  return;
 }
 if(s.mode==='c_ceil'){
  const T=Math.max(6,Math.round(dist(s.origin,s.a)/.15)),u=Math.min(1,t/T);
  m.teleport(mixPos(s.origin,s.a,u),{rotation:{x:0,y:yaw(s.origin,s.a)}});
  if(u===1){s.mode='c_peel';s.start=system.currentTick;pose(m,7)}
  return;
 }
 if(s.mode==='c_rise'){
  // sin pared cerca: sube por su propio hilo de seda
  const u=Math.min(1,t/30);m.teleport(mixPos(s.origin,s.a,u*u*(3-2*u)));
  if(u===1){m.triggerEvent('warland:hang');s.mode='c_peel';s.start=system.currentTick;pose(m,7)}
  return;
 }
 if(s.mode==='c_peel'){
  if(t>=24){s.mode=null;s.wait=system.currentTick+40;hurt.delete(m.id);m.teleport(s.a);pose(m,0)}
 }
}
function colStep(s,goal,speed){
 const {mob:m,dim:d}=s,l=m.location;
 if(!s.path?.length||system.currentTick>=(s.replan||0)){s.path=trail(s,l,goal);s.replan=system.currentTick+10;}
 const b=s.path?.at(-1);
 if(!b){const f=foothold(d,l.x+(goal.x-l.x)/Math.max(.1,dist(l,goal))*speed,l.z+(goal.z-l.z)/Math.max(.1,dist(l,goal))*speed,l.y+.4);
  if(f&&Math.abs(f.y-l.y)<.6)m.teleport(f,{rotation:{x:0,y:yaw(l,goal)}});return}
 const u=Math.min(1,speed/Math.max(.001,range(l,b))),to=mixPos(l,b,u);
 m.teleport(to,{rotation:{x:0,y:yaw(l,b)}});
 if(range(to,b)<.02)s.path.pop();
}
function colRoute(s){
 if(s.thread)return null;
 // la misma búsqueda de pared que el Pescador, con el techo real del nido
 return wallRoute(s,s.ceil,s.ceil-1.5,20,1);
}
// Embestida de ataque: [distancia máxima, distancia a la que se detiene, ticks antes del golpe].
const lunges={sierpe:[3.4,1.5,8],cascajo:[1.8,1.2,6],mordebrote:[2.6,1.3,6],zancuda:[2,2,6],sapo_voltio:[1.6,2.4,5]};
function lunge(s,t,hit){
 const L=lunges[s.name];if(!L||s.atk===attacks.sapo_descarga||t<hit-L[2]||t>=hit)return;
 const {mob:m,dim:d,target:p}=s,l=m.location,v=p.location,h=dist(l,v),want=Math.min(L[0]-(s.lunged||0),Math.max(0,h-L[1]));
 if(want<.02)return;
 const step=Math.min(want,Math.max(.12,want/(hit-t))),ang=s.yaw*Math.PI/180;
 const goal=add(l,-Math.sin(ang)*step,0,Math.cos(ang)*step),foot=foothold(d,goal.x,goal.z,l.y+.4);
 if(!foot||Math.abs(foot.y-l.y)>.6||!d.getBlock(add(foot,0,.9))?.isAir)return;
 if(m.tryTeleport(foot,{checkForBlocks:true,rotation:{x:0,y:s.yaw}}))s.lunged=(s.lunged||0)+step;
}
function animate(s,t){
 const {mob:m,name:k,dim:d,target:p}=s,[,hit,end,reach]=s.atk??attacks[k];
 if(t>=end||!active(p)){
  s.mode=null;
  if((k==='candil'||k==='cascajo')&&!guarding(s)){
   s.hide=system.currentTick+(k==='candil'?68:55);hurt.delete(m.id);pose(m,2);
  }else pose(m,k==='pescador'?4:k==='mordebrote'&&system.currentTick>=s.alertUntil?3:0);
  return;
 }
 const v=p.location,l=m.location,head=add(l,0,k==='pescador'?2.2:.8),chest=add(v,0,1);
 // Native stroll used to turn the body away just before impact.
 // Claude 17/12: sigue apuntando hasta justo antes del golpe y se lanza hacia la posición actual del jugador.
 if(t<hit-1)s.yaw=yaw(l,v);
 lunge(s,t,hit);
 turn(m,s.yaw);
 // A defender may start closing its pincers just as the pollen pushes the
 // miner away. Plant a short step while aiming, then commit for four ticks.
 if(k==='cascajo'&&guarding(s)&&(t===3||t===8)){
  const h=dist(l,v);
  if(h>2.1&&h<3.6){
   const x=(v.x-l.x)/h,z=(v.z-l.z)/h,step=Math.min(.15,(h-2.1)*.27);
   const foot=foothold(d,l.x+x*.85,l.z+z*.85,l.y);
   if(foot&&Math.abs(foot.y-l.y)<.15&&clear(d,head,chest))m.applyImpulse({x:step*x,y:0,z:step*z});
  }
 }

 // The second pulse is weaker. The first one is still limited to connected water.
 if(k==='voltaica'&&t===hit+7){dust(d,'regente_onda',head);sfx(d,'arco',l,.53,1.25)}
 if(k==='voltaica'&&t===hit+16){
  for(const victim of d.getPlayers({location:l,maxDistance:4.5})){
   if(active(victim)&&clear(d,head,add(victim.location,0,1)))strike(m,victim,3,.16);
  }
  return;
 }
 // A short follow-up lash after a visible warning, only in the forward arc.
 if((k==='sierpe'||k==='mordebrote')&&t===hit+6)dust(d,k==='sierpe'?'vaho':'petalo',head);
 if((k==='sierpe'||k==='mordebrote')&&t===hit+13&&dist(l,v)<3.15&&Math.abs(l.y-v.y)<2&&
    Math.abs(((yaw(l,v)-s.yaw+540)%360)-180)<65&&clear(d,head,chest))strike(m,p,3,.15);
 if(pozas.includes(k)){pozasHit(s,t,hit,reach);return}
 if(t!==hit)return;
 const near=dist(l,v),diff=Math.abs(((yaw(l,v)-s.yaw+540)%360)-180);
 if(k==='candil')dust(d,'polen',head);
 else if(k==='mordebrote')dust(d,'petalo',head);
 else if(k==='sierpe')dust(d,'vaho',head);
 if(k==='voltaica'){
  for(const victim of d.getPlayers({location:l,maxDistance:7})){
   if(active(victim)&&contactWater(d,l,victim.location)&&strike(m,victim,6,.11))victim.addEffect('slowness',28,{amplifier:0,showParticles:false});
  }
  return;
 }
 if(near>(k==='sierpe'?2.95:k==='cascajo'?reach:reach+.5)||Math.abs(v.y-l.y)>2.9||!clear(d,head,chest))return;
 if(k!=='candil'&&diff>75)return;
 if(k==='candil'){
  p.addEffect('slowness',30,{amplifier:0,showParticles:false});
  if(guarding(s)&&hurt.get(m.id).p.id===p.id)strike(m,p,3,.1);
  return;
 }
 if(strike(m,p,{cascajo:5,mordebrote:7,sierpe:7}[k])){
  sfx(d,k+'_hit',chest,.8);
  if(k==='mordebrote')p.addEffect('poison',36,{amplifier:0,showParticles:false});
 }
}
function pozasHit(s,t,hit,reach){
 const {mob:m,name:k,dim:d,target:p}=s,v=p.location,l=m.location,head=add(l,0,k==='zancuda'?1.9:.6),chest=add(v,0,1);
 const near=dist(l,v),diff=Math.abs(((yaw(l,v)-s.yaw+540)%360)-180);
 if(s.atk===attacks.sapo_descarga){
  if(t>=26&&t<hit&&t%6===0)dust(d,'chispa',add(l,0,.9));
  if(t!==hit)return;
  sfx(d,'arco',l,.8,1.3);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;dust(d,'chispa',add(l,Math.cos(a)*2.2,.2,Math.sin(a)*2.2));}
  // Saltar en el momento justo la esquiva.
  for(const victim of d.getPlayers({location:l,maxDistance:3}))
   if(active(victim)&&victim.isOnGround&&clear(d,head,add(victim.location,0,.6)))strike(m,victim,6,.5,.2);
  return;
 }
 if(k==='trepabasalto'&&t>hit-4&&t<hit&&near>1){const u=(hit-t)/4;dust(d,'chispa',add(head,(v.x-l.x)*(1-u),(chest.y-head.y)*(1-u),(v.z-l.z)*(1-u)));}
 if(t!==hit)return;
 if(near>reach+.5||Math.abs(v.y-l.y)>2.9||diff>75||!clear(d,head,chest))return;
 if(k==='sapo_voltio'){
  // La lengua engancha y acerca 1,5 bloques.
  if(strike(m,p,3,-.9,.18))sfx(d,'sierpe_hit',chest,.6,1.4);
 }else if(k==='zancuda'){
  if(strike(m,p,5,.25))sfx(d,'cascajo_hit',chest,.7,1.2);
 }else if(k==='trepabasalto'){
  dust(d,'chispa',chest);
  if(strike(m,p,2,.05))p.addEffect('slowness',30,{amplifier:0,showParticles:false});
 }
}
// Schedule the defenders' visible attacks separately, not two hits inside
// the same hurt-immunity window. The normal player invulnerability still applies.
const guardImpacts=new WeakMap();
function guardReady(s,p,n){
 if(!guarding(s))return true;
 const impact=n+attacks[s.name][1];
 if(impact<(guardImpacts.get(p)??-100)+12)return false;
 guardImpacts.set(p,impact);return true;
}
function guarding(s){
 const a=hurt.get(s.mob.id);
 return a?.guard&&a.expires>=system.currentTick&&active(a.p);
}
// Keep sight of a retreating player. When sight is lost the mob can
// investigate the last seen position, but cannot track through stone.
function track(s,players,n){
 const a=s.mob.location,d=s.dim;
 let p,best=Infinity;
 for(const q of players){
  const h=range(a,q.location);
  if(h>36||range(s.a,q.location)>43||h>=best)continue;
  if(!clear(d,add(a,0,.8),add(q.location,0,1)))continue;
  if(q===s.prey){p=q;break}
  p=q;best=h;
 }
 if(p){
  s.prey=p;s.lastSeen={...p.location};s.until=n+60;
 }else if(n>=s.until||!active(s.prey)||!players.includes(s.prey)||dist(a,s.lastSeen)<.65){
  s.prey=null;s.lastSeen=null;
 }
 return p;
}
// Short strides instead of one large shove every half second.
function advance(s){
 const {mob:m,name:k,chase:p,dim:d}=s;
 if(!active(p)||s.mode||system.currentTick>s.chaseUntil)return false;
 const a=m.location,b=s.lastSeen,h=dist(a,b);
 s.stride=system.currentTick+2;
 if(h<(s.searching ? .65 : attacks[k][3]-.3)||h>38||range(s.a,a)>42)return false;
 const dir=Math.atan2(b.z-a.z,b.x-a.x);
 let x,z,step;
 for(const angle of [dir,dir+.78,dir-.78,dir+1.3,dir-1.3]){
  x=Math.cos(angle);z=Math.sin(angle);
  const next=foothold(d,a.x+x*.94,a.z+z*.94,a.y);
  if(next&&Math.abs(next.y-a.y)<1.05){step=next.y-a.y;break}
 }
 if(step===undefined)return false;
 const pace=k==='mordebrote'?.32:k==='sierpe'?.30:.24,v=m.getVelocity();
 const impulse=Math.max(0,Math.min(pace,pace-x*v.x-z*v.z));
 turn(m,yaw(a,add(a,x,0,z)));
 const lift=step>.65&&m.isOnGround ? .43 : 0;
 if(impulse>.01||lift)m.applyImpulse({x:x*impulse,y:lift,z:z*impulse});
 return true;
}
function think(s,players,n,witnesses=players){
 const {mob:m,dim:d,name:k}=s,l=m.location;
 let p,near=Infinity;
 if(k==='colmillo'){colThink(s,players,n);return}
 if(k==='pescador'&&s.wait>n)return;
 if(s.hide>n&&!hurt.has(m.id)){pose(m,2);return}
 const anger=hurt.get(m.id);
 if(anger&&(!active(anger.p)||anger.expires<n))hurt.delete(m.id);
 if(hurt.has(m.id))players=[anger.p];
 if(k==='mordebrote'){
  if(!(s.alertUntil>n)||!active(s.miner)){
   s.prey=null;s.chase=null;s.lastSeen=null;s.miner=null;
   pose(m,3);return;
  }
  players=[s.miner];
 }else if(k==='candil'||k==='cascajo'){
  if(hurt.has(m.id)){players=[anger.p];s.hide=0;s.flee=0}
  else{
   const alarm=witnesses.find(q=>range(l,q.location)<7&&clear(d,add(l,0,.6),add(q.location,0,1)));
   if(alarm){
    if(!s.flee)s.flee=n+16;
    if(n>=s.flee||dist(l,s.a)>7){
     s.flee=0;s.hide=n+(k==='candil'?68:55);s.chase=null;pose(m,2);return;
    }
    const angle=yaw(alarm.location,l),dx=-Math.sin(angle*Math.PI/180),dz=Math.cos(angle*Math.PI/180);
    const dest=add(l,dx,0,dz);
    if(d.getBlock(add(dest,0,-.2))?.isSolid&&d.getBlock(dest)?.isAir&&d.getBlock(add(dest,0,.8))?.isAir){
     turn(m,angle);m.applyImpulse({x:dx*.19,y:0,z:dz*.19});s.movingUntil=n+10;pose(m,1);return;
    }
    s.hide=n+48;s.flee=0;pose(m,2);return;
   }
   s.flee=0;players=[];
  }
 }
 if(k==='trepabasalto'&&!hurt.has(m.id)){s.prey=null;pose(m,Math.floor((n+(m.id.length*37))/140)%3===1?1:0);return}
 const mobile=['candil','cascajo','sierpe','mordebrote','sapo_voltio','zancuda'].includes(k);
 if(mobile){
  p=track(s,players,n);if(p)near=range(l,p.location);
 }else for(const item of players){
  const delta=range(l,item.location);
  if(delta<near){near=delta;p=item}
 }
 if(k==='regente'){
  if(hurt.has(m.id)&&s.wait<=n)wake(s,anger.p,l);
  return;
 }
 if(k==='pescador'){
  // A blow also breaks camouflage within the actual leap range.
  pose(m,hurt.has(m.id)||players.some(q=>range(l,q.location)<11)?4:2);
  const prey=players.filter(q=>!clinging.has(q.id)&&dist(q.location,l)<=(hurt.has(m.id)?5:3)&&Math.abs(q.location.y-l.y)<2.15)
   .sort((a,b)=>dist(a.location,l)-dist(b.location,l)).find(q=>clear(d,add(l,0,2.46),lockPos(q)));
  if(prey)attackHead(s,prey,n);
  return;
 }
 if(k==='voltaica'&&p&&near>4.5&&!water(d,add(p.location,0,.15))){
  p=players.find(it=>range(l,it.location)<6&&water(d,add(it.location,0,.15)));
  near=p?range(l,p.location):16;
 }
 if(near<attacks[k][3]&&s.wait<=n&&clear(d,add(l,0,.84),add(p.location,0,1))&&
   (k!=='voltaica'||near<=4.5||water(d,add(p.location,0,.15)))&&guardReady(s,p,n)){
  warning(s,p,n);return;
 }
 if(mobile){
  if(!s.prey&&(k==='candil'||k==='cascajo'||k==='sierpe'||k==='sapo_voltio'||k==='zancuda')&&n>=(s.patrol??0)){
   const angle=dist(s.a,l)>5?yaw(l,s.a):Math.random()*360-180;
   s.patrol=n+13+Math.floor(19*Math.random());turn(m,angle);
   const x=-Math.sin(angle*Math.PI/180),z=Math.cos(angle*Math.PI/180),dest=add(l,x,0,z);
   if(d.getBlock(add(dest,0,-.22))?.isSolid&&d.getBlock(dest)?.isAir&&d.getBlock(add(dest,0,.9))?.isAir){
    m.applyImpulse({x:x*.235,y:0,z:z*.235});s.movingUntil=n+9;
   }
  }
  const v=m.getVelocity();let move=Math.hypot(v.x,v.z)>.008||n<s.movingUntil;
  s.chase=null;
  if(s.prey&&range(s.a,l)<42){
   turn(m,yaw(l,s.lastSeen));
   if(near>attacks[k][3]-.3){
    s.chase=s.prey;s.searching=!p;s.chaseUntil=n+12;move=advance(s)||move;
   }
  }
  if(move&&Math.hypot(v.x,v.z)>.008)s.movingUntil=n+6;
  if(k==='mordebrote')pose(m,move?2:0);
  else pose(m,move?(k==='sierpe'||k==='sapo_voltio'||k==='zancuda'?2:1):k==='cascajo'&&p&&!guarding(s)?2:0);
 }
}
export function installUnderground({caverns,isGenerated}){
 // Only retire a confirmed natural nest from this exact province and species.
 const scanHome=m=>{
  const rec=readHome(m);
  if(rec===undefined)return false;
  if(rec&&!rec.manual){
   const site=caverns.saved(Math.floor(rec.a.x/16),Math.floor(rec.a.z/16));
   if(site?.version===3){
    const key=kind(m),prefix=idOf(site,key);
    const suffix=rec.id.slice(prefix.length+1);
    if(rec.id!==prefix&&!(rec.id.startsWith(prefix+'_')&&/^[1-9][0-9]*$/.test(suffix)&&Number(suffix)<maxDens)){
     warnHome(m);return false;
    }
    if(Object.prototype.hasOwnProperty.call(dens,site.kind)&&!dens[site.kind][key]&&canRetire(m,rec)){
     m.remove();return false;
    }
   }
  }
  revive(m,rec);return true;
 };
 districts=caverns;
 let nextScan=0;
 function scan(players,entities,n){
  if(n<nextScan)return;nextScan=n+20;
  const occupied=new Set(),sites=new Map();
  for(const m of entities)if(m.isValid&&m.typeId.startsWith('warland:')&&names.includes(kind(m))){
   try{
    if(m.dimension.id!==dark||!scanHome(m))continue;
    const s=actors.get(m.id);if(s?.id)occupied.add(s.id);
   }catch{warnHome(m)}
  }
  for(const p of players){
   const l=p.location,site=caverns.saved(Math.floor(l.x/16),Math.floor(l.z/16));
   if(!site||site.version<2||Math.abs(l.y-site.y)>11)continue;
   sites.set(site.x+','+site.z,site);
  }
  for(const site of sites.values()){
   const groups=site.version===3?dens[site.kind]:null;
   for(const k of (groups?Object.keys(groups):legacy))for(let index=0;index<(groups?groups[k].length:1);index++){
    const id=idOf(site,k)+(index?'_'+index:'');if(occupied.has(id))continue;
    const a=den(site,k,index),cx=Math.floor(a.x/16),cz=Math.floor(a.z/16);
    if(!players.some(p=>range(p.location,a)<24)||!isGenerated(cx,cz))continue;
    const until=deaths.get(id)??world.getDynamicProperty(id);
    if(until>world.getAbsoluteTime())continue;
    if(until){world.setDynamicProperty(id,undefined);deaths.delete(id)}
    const up=roost(site);
    if(issue(world.getDimension(dark),site,k,a,up,id))occupied.add(id);
   }
  }
 }
 system.runInterval(()=>{
  if(!actors.size)return;
  const n=system.currentTick;
  for(const [id,s]of actors){
   if(!s.mob.isValid){clearGrip(s);actors.delete(id);hurt.delete(id);continue}
   try{
    if(s.chase&&!s.mode&&n>=s.stride&&!advance(s))s.chase=null;
    if(!s.mode&&['candil','cascajo','sierpe','mordebrote','sapo_voltio','zancuda'].includes(s.name)&&
       (s.name!=='mordebrote'||s.alertUntil>n&&active(s.miner))){
     const at=s.mob.location;
     if(s.lastFoot&&dist(s.lastFoot,at)>.012&&!(s.hide>n)){
      s.movingUntil=n+6;pose(s.mob,['candil','cascajo'].includes(s.name)?1:2);
     }
     s.lastFoot=at;
    }
    const t=n-s.start;
    if(s.name==='colmillo'){if(s.mode)colTick(s,t)}
    else if(s.name==='pescador'&&s.mode)hunt(s,t);
    else if(s.mode==='regente')queenTick(s,t);
    else if(s.mode==='return'){
     const b=resting(s.a,s.up),u=Math.min(1,t/34),w=u*u*(3-2*u);
     s.mob.teleport(add(s.from,(b.x-s.from.x)*w,(b.y-s.from.y)*w,(b.z-s.from.z)*w),{rotation:{x:0,y:(1-w)*-s.heading*180/Math.PI}});
     if(u===1){s.mode=null;pose(s.mob,+s.up);hurt.delete(id)}
    }else if(s.mode==='strike')animate(s,t);
   }catch(err){clearGrip(s);s.mode=null;if(s.name==='pescador'&&s.mob.isValid){try{retreat(s)}catch{}}console.warn('[GRUTAS] '+err)}
  }
 },1);
 return (players,entities,tick)=>{
  const people=players.filter(p=>p.dimension.id===dark);
  if(!people.length&&!actors.size)return;
  try{
   if(people.length)scan(people,entities,tick);
   const targets=people.filter(active);
  const witnesses=people.filter(p=>p.isValid&&!/spectator/i.test(String(p.getGameMode()))&&!p.hasTag('warland_past_film'));
   for(const [id,s]of actors){
    if(!s.mob.isValid)continue;
    if((s.name==='pescador'||s.name==='colmillo')&&s.mode)continue;
    if(!people.some(p=>range(s.a,p.location)<45)){
     if(canRetire(s.mob,s))s.mob.remove();actors.delete(id);hurt.delete(id);continue;
    }
    if(s.name==='voltaica'&&range(s.a,s.mob.location)>.05)s.mob.teleport(s.a);if(!s.mode)think(s,targets,tick,witnesses);
    if(tick>=s.next&&people.some(p=>range(s.mob.location,p.location)<10)){
     s.next=tick+115+Math.floor(160*Math.random());
     if(legacy.includes(s.name)&&s.name!=='regente')sfx(s.dim,s.name+'_idle',s.mob.location,.31,.93+.14*Math.random());
     if(s.name==='regente'||s.name==='candil')dust(s.dim,s.name==='candil'?'polen':'nacar_polvo',add(s.mob.location,0,.5));
    }
   }
  }catch(e){console.warn('[GRUTAS] '+e+' '+e.stack)}
 };
}

