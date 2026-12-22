import {caveHit} from './cave-impact.js';
// Un encuentro por sala registrada. Sin excavar, crear áreas activas ni tocar la Regente.
import {world,system,EntityDamageCause} from '@minecraft/server';
import {localToWorld} from './umbral-caverns.js';
import {poseMarea,aguaConectada,clave,contactoMarea,alcanza,agua,aire,bloque,contactoRaiz,contactoPolen} from './guardian-math.js';
import {awardForge} from './forge-drops.js';
import {installRelics,award} from './guardian-relics.js';

const dark='minecraft:the_end',fx='warland:oleaje_guardian',byActor=new Map(),rooms=new Map();
const form='warland:gesto',altar='warland:altar',home='warland:guardian_site';
const ids=['warland:astado','warland:quebramareas'],cost=['warland:resina_lucida','warland:fulgor_crudo'];
const start=[0,0,3.4,7,11.7,16.4,19,7,11.7,0,0,0,0];
const ticks=[0,68,72,94,94,52,60,30,105,56,52,46,38];
const alive=p=>p?.isValid&&p.dimension.id===dark&&!/spectator/i.test(String(p.getGameMode()))&&
 !p.hasTag('warland_heart_spectator')&&!p.hasTag('warland_past_film')&&p.getComponent('health')?.currentValue>0;
const survival=p=>alive(p)&&!/creative/i.test(String(p.getGameMode()));
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);
const delta=(o,x=0,y=0,z=0)=>({x:o.x+x,y:o.y+y,z:o.z+z});
const cell=(d,o)=>bloque(d,Math.floor(o.x),Math.floor(o.y),Math.floor(o.z));
const fit=(d,o)=>{const b=cell(d,o);return agua(b)||aire(b)||!!b&&!b.isSolid&&!b.isLiquid};
const people=(s,r=14)=>s.d.getPlayers({location:s.o,maxDistance:r}).filter(alive);
function location(site,u,v){
 const b=localToWorld(site,u,v);return {x:b.x+.5,y:site.y+1,z:b.z+.5};
}
export function shrine(site,water){
 const [u,v]=water?site.last:site.first;
 const center=location(site,u,v),wide=site.version===3;
 const o=water?location(site,u+3,v+(wide?4:1)):location(site,u+(wide?7:0),v+(wide?6:3));
 // El frente de la versión de estudio apunta a -Z (giro 180). Los hongos se
 // asientan en los mismos dos bloques incluso al girar la provincia.
 const altars=water?[center]:[-2,2].map(x=>delta(o,x,0,-2));
 return {o,altars,key:'warland:guardian_'+site.x+'_'+site.z+'_'+Number(water)};
}
function viable(s){
 const {o,d,water}=s;
 if(water&&!agua(cell(d,delta(o,0,-1))))return false;
 for(const a of [o,...s.altars]){
  if(water&&a!==o){
   if(!fit(d,a)||!fit(d,delta(a,0,1)))return false;
   if(![[0,0],[0,1],[0,-1],[1,0],[-1,0]].some(([x,z])=>{
    const block=cell(d,delta(a,x,-1,z));return block&&(block.isSolid||block.typeId==='warland:umbral_fulgurita');
   }))return false;
   continue;
  }
  for(let h=0;h<3;h++)if(!fit(d,delta(a,0,h)))return false;
  const b=cell(d,delta(a,0,-1));if(!b||aire(b)||b.typeId==='minecraft:lava')return false;
 }
 // Una vía a pie con dos bloques de altura y una plataforma seca para esquivar.
 let routes=0,dry=0;
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  for(let n=1;n<=5;n++){
   const a=delta(o,n*dx,0,n*dz);
   if(!fit(d,a)||!fit(d,delta(a,0,1)))break;
   const floor=cell(d,delta(a,0,-1));
   if(!floor||aire(floor)||floor.typeId==='minecraft:lava')break;
   if(!agua(floor))dry++;
   if(n===4)routes++;
  }
 }
 return routes>=2&&(!water||dry>0);
}
function remove(m){if(m?.isValid)m.remove()}
function discard(s){
 rooms.delete(s.key);byActor.delete(s.id);remove(s.wave);remove(s.mob);
}
function place(s,point){
 const p=delta(s.water?at(s):s.o,s.c*point.x+s.sn*point.z,point.y-.6,s.sn*point.x-s.c*point.z);
 s.mob.teleport(p,{rotation:{x:0,y:s.angle}});
}
// El altar se queda en s.o. El blanco físico y el origen de las raíces viajan juntos.
const at=s=>s.at??s.o;
function clearStep(s,p){
 if(Math.hypot(p.x-s.o.x,p.z-s.o.z)>6)return false;
 for(const [x,z] of [[0,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const a=delta(p,x,0,z),floor=cell(s.d,delta(a,0,-1));
  if(!floor?.isSolid||floor.isLiquid)return false;
  for(let i=0;i<3;i++){const b=cell(s.d,delta(a,0,i));if(!b||b.isSolid||b.isLiquid)return false}
 }
 return true;
}
function face(s,yaw){
 s.angle=yaw;s.c=-Math.cos(yaw*Math.PI/180);s.sn=-Math.sin(yaw*Math.PI/180);
}
function track(s){
 const a=at(s);
 const chosen=people(s,24).filter(survival).sort((p,q)=>
  Number(q.id===s.aggressor)-Number(p.id===s.aggressor)||dist(p.location,a)-dist(q.location,a))[0];
 const goal=chosen?.location??s.o;
 const dx=goal.x-a.x,dz=goal.z-a.z,r=Math.hypot(dx,dz);
 const yaw=r>.1?Math.atan2(-dx,dz)*180/Math.PI:s.angle;
 s.turn={from:s.angle,by:((yaw-s.angle+540)%360)-180,origin:a,end:a};
 if(s.k===7||r<.1||s.k===2&&r<4.3)return;
 // Reservar suelo libre para las cuatro patas. Si el frente está ocupado, flanquear.
 const side=s.flank?-1:1;s.flank=!s.flank;
 for(const angle of [0,side*1.18,-side*1.18,Math.PI]){
  const length=angle===0?Math.min(3,r-3.7):1.65;
  if(length<.6)continue;
  const x=(dx*Math.cos(angle)-dz*Math.sin(angle))/r,z=(dz*Math.cos(angle)+dx*Math.sin(angle))/r;
  let step=0;
  for(let j=.25;j<=length;j+=.25){
   if(!clearStep(s,delta(a,j*x,0,j*z)))break;
   step=j;
  }
  if(step<.5)continue;
  s.turn.end=delta(a,step*x,0,step*z);break;
 }
}
function stride(s,u){
 const {from,by,origin:a,end:b}=s.turn;
 const f=x=>x*x*(3-2*x);
 const t=f(Math.min(1,u*1.8)),w=f(u);
 face(s,from+by*t);
 const p=delta(a,(b.x-a.x)*w,0,(b.z-a.z)*w);
 if(s.k!==7&&!s.turn.stopped){
  if(clearStep(s,p))s.at=p;else s.turn.stopped=true;
 }
 s.mob.teleport(at(s),{rotation:{x:0,y:s.angle}});
}
// Vuelo entre ataques (Claude, 17/12): rodea la poza mirando hacia donde vuela y,
// en el último segundo, gira hacia el ángulo con el que el rasante o el cruce
// pasan por el jugador. Empieza donde estaba y termina en la pose del ataque siguiente.
const lerpAngle=(a,b,u)=>a+((((b-a)%360)+540)%360-180)*u;
const mixPoint=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u});
function frameAt(s,yaw,point,base=at(s)){
 const c=-Math.cos(yaw*Math.PI/180),sn=-Math.sin(yaw*Math.PI/180);
 return delta(base,c*point.x+sn*point.z,point.y-.6,sn*point.x-c*point.z);
}
function prey(s){
 return people(s,24).filter(survival).sort((a,b)=>Number(b.id===s.aggressor)-Number(a.id===s.aggressor)||
  dist(a.location,s.o)-dist(b.location,s.o))[0];
}
// Claude 17/12 (2): el ataque sale desde encima del agua más cercana al jugador, no siempre desde el centro.
// Se acerca hasta 7 bloques del altar, solo sobre agua conectada, y se queda a 1,5 bloques del jugador.
function anchorFor(s){
 const p=prey(s);if(!p)return s.o;
 const dx=p.location.x-s.o.x,dz=p.location.z-s.o.z,r=Math.hypot(dx,dz);
 for(let d=Math.min(7,r-1.5);d>.4;d-=.5){
  const q={x:s.o.x+dx/r*d,y:s.o.y,z:s.o.z+dz/r*d};
  if((agua(cell(s.d,q))||agua(cell(s.d,delta(q,0,-1))))&&fit(s.d,delta(q,0,1.5))&&fit(s.d,delta(q,0,2.5)))return q;
 }
 return s.o;
}
function aimYaw(s,base=at(s)){
 const p=prey(s);
 if(!p)return s.angle;
 const dx=p.location.x-base.x,dz=p.location.z-base.z;let best=s.angle,score=Infinity;
 for(let a=0;a<360;a+=5){
  const c=-Math.cos(a*Math.PI/180),sn=-Math.sin(a*Math.PI/180),x=c*dx+sn*dz,z=sn*dx-c*dz;
  const turn=Math.abs((((a-s.angle)%360)+540)%360-180);
  const v=Math.abs(z-1)*4+Math.max(0,Math.abs(x)-4)*4+turn/90;
  if(v<score){score=v;best=a}
 }
 return best;
}
function startFlight(s){
 let r=0;
 for(const rr of [4.5,3.5,2.5]){
  let ok=true;
  for(let i=0;i<12&&ok;i++){const a=i*Math.PI/6,q=delta(s.o,rr*Math.cos(a),2.3,rr*Math.sin(a));if(!fit(s.d,q)||!fit(s.d,delta(q,0,1)))ok=false}
  if(ok){r=rr;break}
 }
 const p0=frameAt(s,s.angle,poseMarea(s.last));
 s.flyDir=-(s.flyDir||-1);
 s.fly={p0,from:s.angle,r,a0:Math.atan2(p0.z-s.o.z,p0.x-s.o.x),dir:s.flyDir,to:null,next:s.after||3};
}
function fly(s,L){
 const F=s.fly;if(!F){place(s,poseMarea(start[2]+L));return}
 const R=(a,b)=>{let u=(L-a)/(b-a);u=u<0?0:u>1?1:u;return u*u*(3-2*u)};
 const e1=R(0,.9),e2=R(2.5,3.5);
 if(e2>0&&F.to===null){F.base=anchorFor(s);F.to=aimYaw(s,F.base);}
 const ang=F.a0+F.dir*.9*L;
 const orbit=delta(s.o,F.r*Math.cos(ang),2.3+.25*Math.sin(2.4*L),F.r*Math.sin(ang));
 const vx=-Math.sin(ang)*F.dir,vz=Math.cos(ang)*F.dir,heading=Math.atan2(-vx,vz)*180/Math.PI;
 let p=mixPoint(F.p0,orbit,e1),yaw=lerpAngle(F.from,heading,e1);
 if(F.to!==null){p=mixPoint(p,frameAt(s,F.to,poseMarea(start[F.next]),F.base),e2);yaw=lerpAngle(yaw,F.to,e2)}
 s.mob.teleport(p,{rotation:{x:0,y:yaw}});
 if(L>=3.5&&F.to!==null){face(s,F.to);s.at=F.base;}
}
function phase(s,k){
 const along=k===8;
 if(s.water){if(k<2){face(s,180);s.at=s.o;}}
 else if(k===0){s.at=s.o;face(s,180)}
 s.k=k;s.begin=system.currentTick;s.last=start[k];s.hit=new Set();s.shocked=false;
 s.mob.setProperty(form,k);
 if(!s.water&&(k===2||k===7||k===8))track(s);
 s.duration=!s.water&&k===8?48:!s.water&&k===6?80:ticks[k];
 if(!s.water&&k>=9){s.charge=null;s.bitten=false;}
 if(s.water){
  if(!s.wave?.isValid){
   s.wave=s.d.spawnEntity(fx,s.o);s.wave.setDynamicProperty(home,s.key);
  }
  if(dist(s.wave.location,at(s))>.05)s.wave.teleport(at(s));
  s.wave.setRotation({x:0,y:s.angle});s.wave.setProperty(form,k);
  place(s,k===0?{x:0,y:-.12,z:0}:poseMarea(s.last));
  if(k===2)startFlight(s);
 }
}
function appear(s){
 const mob=s.d.spawnEntity(ids[+s.water],s.o);
 try{
  mob.setDynamicProperty(home,s.key);mob.setRotation({x:0,y:180});
  s.mob=mob;s.id=mob.id;s.members=new Set();s.shown=new Set();s.lastHint=new Map();s.absent=0;
  phase(s,0);rooms.set(s.key,s);byActor.set(s.id,s);
 }catch(e){remove(mob);remove(s.wave);throw e}
}
function hint(p,msg){p.onScreenDisplay.setActionBar('§e'+msg)}
function resetOffering(s){s.selected=undefined;s.mob.setProperty(altar,0)}
function offer(s,p,index){
 if(s.k||rooms.get(s.key)!==s||!s.mob.isValid||!alive(p)||!s.altars[index])return;
 if(dist(p.location,s.altars[index])>6&&(!s.water||dist(p.location,s.mob.location)>5))return;
 const bag=p.getComponent('inventory').container,slot=p.selectedSlotIndex,item=bag.getItem(slot);
 if(item?.typeId!==cost[+s.water])return;
 if(!viable(s))return hint(p,'Despeja la zona del guardián y el paso de salida.');
 const count=s.water?1:2;
 if(item.amount<count)return hint(p,'Lleva dos resinas lúcidas juntas en la mano.');
 if(!s.water){
  const first=s.selected;
  if(!first||first.until<=system.currentTick){
   s.selected={index,id:p.id,until:system.currentTick+400};
   s.mob.setProperty(altar,index+1);
   p.playSound('random.orb',{pitch:.69});return hint(p,'Ofrece la segunda resina en el otro hongo.');
  }
  if(first.id!==p.id)return hint(p,'Otro visitante está haciendo la ofrenda.');
  if(first.index===index)return hint(p,'Falta el hongo del otro lado.');
 }
 const team=people(s).filter(survival);s.scale=1+.35*Math.max(0,team.length-1);
 if(!s.water)resetOffering(s);
 // Las dos resinas salen en una sola operación al confirmar el segundo hongo.
 // Las peticiones concurrentes vuelven a validar fase, distancia e inventario.
 const paid=survival(p),left=item.clone();
 if(left.amount>count)left.amount-=count;
 if(paid)bag.setItem(slot,item.amount===count?undefined:left);
 try{
  s.mob.triggerEvent('warland:wake');phase(s,1);
  if(paid)s.members.add(p.id);
 }catch(e){if(paid)bag.setItem(slot,item);discard(s);throw e}
}
function waterUse(e){
 const p=e.source??e.player;
 if(p.dimension.id!==dark||e.itemStack?.typeId!==cost[1])return;
 for(const s of rooms.values()){
  if(!s.water||s.k||!s.mob.isValid||e.target&&e.target.id!==s.id)continue;
  if(dist(p.location,s.altars[0])>6&&dist(p.location,s.mob.location)>5)continue;
  e.cancel=true;if(e.isFirstEvent!==false)system.run(()=>offer(s,p,0));return;
 }
}
function interaction(e){
 const p=e.player;if(p.dimension.id!==dark||!cost.includes(e.itemStack?.typeId))return;
 const b=e.block.location,a=delta(b,.5,1,.5);
 for(const s of rooms.values()){
  if(s.k||e.itemStack.typeId!==cost[+s.water])continue;
  const i=s.altars.findIndex(q=>Math.abs(a.y-q.y)<1.1&&Math.hypot(a.x-q.x,a.z-q.z)<=1.05);
  if(i<0){if(s.water&&dist(a,s.altars[0])<=3.25)return waterUse(e);continue}
  e.cancel=true;if(e.isFirstEvent!==false)system.run(()=>offer(s,p,i));return;
 }
}
// ===== Astado: ataques nuevos (Claude 17/12) =====
// 9 embestida · 10 pisotón (raíces en abanico) · 11 mordisco · 12 coz hacia atrás.
// Encara al jugador hasta poco antes del golpe; la embestida avanza con la misma curva que el modelo.
const CHARGE=[0,-.04,-.12,-.22,-.28,-.29,-.29,-.29,-.29,-.29,-.03,.61,1.41,2.16,2.84,3.14,3.31,3.34,3.24,3.09,3];
function chosen(s){
 const a=at(s);
 return people(s,24).filter(survival).sort((p,q)=>Number(q.id===s.aggressor)-Number(p.id===s.aggressor)||dist(p.location,a)-dist(q.location,a))[0];
}
const local=(s,pos)=>{const o=at(s),dx=pos.x-o.x,dz=pos.z-o.z;return{x:s.c*dx+s.sn*dz,z:s.sn*dx-s.c*dz};};
function choose(s){
 const p=chosen(s);if(!p)return 3;
 const {x,z}=local(s,p.location),d=Math.hypot(x,z);let k;
 if(z<-.6&&d<4.2)k=12;
 else if(d<3.4)k=s.lastAttack===11?10:11;
 else if(d<9){const pool=[9,10,3].filter(v=>v!==s.lastAttack);k=pool[Math.floor(Math.random()*pool.length)];}
 else k=9;
 s.lastAttack=k;return k;
}
function push(s,p,power,up){
 const o=at(s),dx=p.location.x-o.x,dz=p.location.z-o.z,l=Math.hypot(dx,dz)||1;
 try{p.applyKnockback({x:dx/l*power,z:dz/l*power},up)}catch{}
}
function beast(s,k,dt){
 const p=chosen(s);
 const aimUntil=k===9?.85:k===10?1.05:k===11?.75:0;
 if(p&&dt<aimUntil){
  const o=at(s),dx=p.location.x-o.x,dz=p.location.z-o.z,want=Math.atan2(-dx,dz)*180/Math.PI;
  const by=((want-s.angle+540)%360)-180;face(s,s.angle+Math.max(-14,Math.min(14,by)));
 }
 if(k===9){
  const i=Math.min(CHARGE.length-1,dt*10),f=CHARGE[Math.floor(i)]+(CHARGE[Math.ceil(i)]-CHARGE[Math.floor(i)])*(i%1);
  if(dt>=.85&&!s.charge)s.charge={from:at(s),done:0,stop:false};
  if(s.charge&&!s.charge.stop&&f>s.charge.done){
   const fwd=delta(s.charge.from,-Math.sin(s.angle*Math.PI/180)*f,0,Math.cos(s.angle*Math.PI/180)*f);
   if(clearStep(s,fwd)){s.at=fwd;s.charge.done=f}else s.charge.stop=true;
  }
 }
 s.mob.teleport(at(s),{rotation:{x:0,y:s.angle}});
 for(const q of people(s,9)){
  if(s.hit.has(q.id))continue;
  const pos=q.location,{x,z}=local(s,pos),dy=pos.y-at(s).y;if(dy>2.6||dy<-1.5)continue;
  if(k===9&&dt>=.9&&dt<=1.75&&Math.abs(x)<1.7&&z>-.6&&z<3.1){if(harm(s,q,8))push(s,q,1.6,.45)}
  if(k===10&&dt>=1.25&&dt<=1.6){const d=Math.hypot(x,z),ang=Math.abs(Math.atan2(x,z));
   if(d>1.2&&d<6.2&&ang<.95&&d<1.2+5*(dt-1.2)/.4&&harm(s,q,6))q.addEffect('slowness',40,{amplifier:4,showParticles:true});}
  if(k===11&&dt>=.8&&dt<=1.05&&Math.abs(x)<1.3&&z>.3&&z<3.4){if(harm(s,q,4)){s.bitten=q;q.addEffect('slowness',20,{amplifier:5,showParticles:false})}}
  if(k===12&&dt>=.75&&dt<=1&&Math.abs(x)<1.6&&z<-.5&&z>-4){if(harm(s,q,7))push(s,q,1.4,.4)}
 }
 // mordisco: sacudida (2 más) y lo lanza a un lado
 if(k===11&&s.bitten){const q=s.bitten.isValid?s.bitten:null;
  if(q&&dt>=1.25&&!s.shocked){s.shocked=true;caveHit(s.mob,q,2,EntityDamageCause.entityAttack)}
  if(q&&dt>=1.65){s.bitten=false;try{q.applyKnockback({x:s.c*1.2,z:s.sn*1.2},.35)}catch{}}
 }
}
function harm(s,p,value,cause=EntityDamageCause.entityAttack){
 if(!survival(p)||s.hit.has(p.id))return;
 s.hit.add(p.id);return caveHit(s.mob,p,value,cause);
}
function attacks(s,t){
 const {k,last,d,c,sn}=s,o=at(s);
 if(k===3&&s.water){
  if(t<9.48||s.shocked)return;
  s.shocked=true;const wet=aguaConectada(d,o);
  for(const p of people(s,9)){
   const {x,y,z}=p.location,X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
   if(p.isInWater&&(wet.has(clave(X,Y,Z))||wet.has(clave(X,Y+1,Z))))harm(s,p,7,EntityDamageCause.lightning);
   else{const m=s.mob.location;if(Math.hypot(x-m.x,z-m.z)<4.2&&y-m.y<3&&y-m.y>-3&&harm(s,p,5,EntityDamageCause.lightning))
    s.d.spawnParticle?.('warland:guardian_crystal',{x,y:y+1,z});}
  }
  return;
 }
 if((k===3&&t<9.25)||(k!==3&&t<13.3))return;
 for(const p of people(s,s.water?9:15)){
  if(s.hit.has(p.id))continue;
  const pos=p.location,dx=pos.x-o.x,dz=pos.z-o.z,x=c*dx+sn*dz,z=sn*dx-c*dz;
  if(s.water){
   if(contactoMarea(x,z,last,t)&&alcanza(d,p,pos,o,c,sn,x,z))harm(s,p,5);
  }else if(pos.y-o.y<2.45&&pos.y-o.y>-2){
   if(k===3){if(contactoRaiz(x,z,last,t))harm(s,p,6)}
   else if(contactoPolen(x,z,last,t)&&harm(s,p,3))p.addEffect('slowness',30,{amplifier:0,showParticles:false});
  }
 }
}


function finish(s){
 if(s.k===6)return;
 world.setDynamicProperty(s.key,world.getAbsoluteTime()+6000);
 s.mob.triggerEvent('warland:rest');phase(s,6);
 for(const p of people(s,32))if(s.members.has(p.id)&&survival(p)){
   awardForge(p,s.water?'quebramareas':'astado');award(p,s.water);
  }
}
function hurt(e){
 const m=e.hurtEntity;if(!ids.includes(m.typeId)||e.cancel)return;
 const s=byActor.get(m.id),attacker=e.damageSource.damagingEntity;
 if(s&&!s.k&&attacker?.typeId==='minecraft:player'&&alive(attacker)){
  e.cancel=true;
  system.run(()=>{
   if(!s.mob.isValid||s.k||!alive(attacker))return;
   if(s.water&&attacker.getComponent('inventory').container.getItem(attacker.selectedSlotIndex)?.typeId===cost[1])offer(s,attacker,0);
   else hint(attacker,s.water?'Usa una esquirla de fulgor junto a Quebramareas.':'Sostén dos resinas lúcidas y toca los dos hongos dorados.');
  });
  return;
 }
 if(!s||!s.k||s.k===6||s.ending||attacker?.typeId!=='minecraft:player'||!alive(attacker)||dist(attacker.location,s.o)>24){
  e.cancel=true;return;
 }
 if(survival(attacker)){s.members.add(attacker.id);s.aggressor=attacker.id}
 // Mantener la barra de vida completa incluso al escalar para equipos.
 const o=at(s),dx=attacker.location.x-o.x,dz=attacker.location.z-o.z;
 const exposed=s.k===5&&(s.water?Math.abs(dx)>=Math.abs(dz)*.48:s.sn*dx-s.c*dz>0);
 e.damage=e.damage*(exposed?2:1)/s.scale;
 if(e.damage>=m.getComponent('health').currentValue){
  e.cancel=true;s.ending=true;
  system.run(()=>{if(s.mob.isValid&&rooms.get(s.key)===s)finish(s)});
 }
}
function advance(s,n){
 const m=s.mob;
 if(!m.isValid){discard(s);return}
 const k=s.k;
 if(!k)return;
 const dt=Math.min(n-s.begin,s.duration)/20;
 if(!s.water&&(k===2||k===7||k===8))stride(s,dt*20/s.duration);
 if(!s.water&&k>=9){beast(s,k,dt);s.last=dt;if(n-s.begin<s.duration)return;}
 const elapsed=n-s.begin,t=start[k]+(k===8&&dt>.2?dt-.55*Math.min(1,(dt-.2)/2.05):dt);
 if(s.water&&k===2)fly(s,dt);
 else if(s.water&&k!==7)place(s,poseMarea(t));
 if(k===3||k===4||k===8&&s.water)attacks(s,t);
 s.last=t;
 if(elapsed<s.duration)return;
 const health=m.getComponent('health'),low=health.currentValue<=health.effectiveMax*.5;
 if(k===6){discard(s);return}
 if(k===5){phase(s,s.water?2:8);return}
 if(k===2&&s.water){const next=s.after||3;s.after=0;s.last=start[next];phase(s,next);return}
 if(k===8&&!s.water){s.combo=0;phase(s,choose(s));return}
 if(k>=9){if((s.combo=(s.combo||0)+1)<2){phase(s,choose(s));return}s.combo=0;s.resume=4;phase(s,7);return}
 if(k===7){phase(s,s.resume||3);s.resume=0;return}
 if(k===3&&!s.water&&!low){s.resume=4;phase(s,7);return}
 if(k===4&&s.water&&low){s.after=8;phase(s,2);return}
 phase(s,k===8?5:k+1);
}
function idle(s,n,visitors){
 if(s.selected&&(s.selected.until<=n||!visitors.some(p=>p.id===s.selected.id)))resetOffering(s);
 for(const p of visitors){
  if(!alive(p)||dist(p.location,s.o)>15)continue;
  if(s.water&&(!s.lastHint.has(p.id)||n-s.lastHint.get(p.id)>=140)){
   hint(p,'Quebramareas · Usa una esquirla de fulgor junto a la isla o la mantarraya.');
   s.lastHint.set(p.id,n);
  }
  if(!s.shown.has(p.id)){
   s.shown.add(p.id);
   p.sendMessage(s.water?'§bQuebramareas §7· Usa una esquirla de fulgor cerca de la isla o toca a la mantarraya con ella.':'§6El Astado §7· Sostén dos resinas lúcidas y toca el suelo de cada hongo dorado.');
  }
  for(const [i,a]of s.altars.entries())if(s.selected?.index!==i){
   p.spawnParticle(s.water?'warland:guardian_crystal':'warland:guardian_amber',s.water?delta(a,0,.35):delta(a,i ? .51 : -.51,.66,-.36));
  }
 }
}
function report(err){console.warn('[GUARDIANES] '+err+' '+err.stack)}
export function installGuardians({caverns,isGenerated}){
 installRelics(caverns);
 world.beforeEvents.playerInteractWithBlock.subscribe(interaction);
 world.beforeEvents.itemUse.subscribe(waterUse);
 world.beforeEvents.playerInteractWithEntity.subscribe(waterUse);
 world.beforeEvents.entityHurt.subscribe(hurt);
 system.runInterval(()=>{
  for(const s of rooms.values()){
   try{if(s.k)advance(s,system.currentTick)}
   catch(err){report(err);discard(s)}
  }
 },1);
 let next=0;
 return (players,entities,n)=>{
  if(n<next)return;next=n+20;
  const darkPlayers=players.filter(p=>p.dimension.id===dark);
  if(!darkPlayers.length&&!rooms.size)return;
  try{
   // Ningún actor duplicado al volver a cargar una gruta. Las señales se
   // retiran junto con su dueño, aunque se descarguen en chunks diferentes.
   for(const m of entities)if(m.isValid&&(m.typeId===fx||ids.includes(m.typeId))){
    const key=m.getDynamicProperty(home);if(!key)continue;
    const s=rooms.get(key);
    if(s?.mob.id!==m.id&&s?.wave?.id!==m.id)remove(m);
   }
   const found=new Map();
   for(const p of darkPlayers){
    const q=p.location,cx=Math.floor(q.x/16),cz=Math.floor(q.z/16);
    if(!isGenerated(cx,cz))continue;
    const site=caverns.saved(cx,cz);
    if(!site||site.version<2||Math.abs(site.y-q.y)>12)continue;
    const choices=site.version===3?(site.kind==='garden'?[false]:site.kind==='pool'?[true]:[]):[false,true];
    for(const water of choices){
     const a=shrine(site,water);
     if(dist(q,a.o)>30)continue;
     if(!found.has(a.key))found.set(a.key,{...a,water,d:p.dimension,visitors:[]});
     found.get(a.key).visitors.push(p);
    }
   }
   for(const s of rooms.values()){
    if(!s.mob.isValid){discard(s);continue}
    if(s.k===6)continue;
    const guests=found.get(s.key)?.visitors||[];
    if(!guests.some(alive)){if(!s.k||++s.absent>=15)discard(s);continue}
    s.absent=0;
    if(!s.k)idle(s,n,guests);
   }
   for(const a of found.values()){
    if(rooms.has(a.key)||!a.visitors.some(p=>alive(p)&&dist(p.location,a.o)<22))continue;
    const {x,z}=a.o;
    if(!isGenerated(Math.floor(x/16),Math.floor(z/16)))continue;
    if((world.getDynamicProperty(a.key)||0)>world.getAbsoluteTime()||!viable(a))continue;
    appear(a);idle(a,n,a.visitors);
   }
  }catch(err){report(err)}
 };
}

