// One live encounter per forge site. No terrain edits or dimension-wide scans.
import {world,system} from '@minecraft/server';
import {caveHit} from './cave-impact.js';
import {awardForge} from './forge-drops.js';

const ID='warland:fundidor',raw='warland:brasa_en_bruto',nether='minecraft:nether';
const marker='warland:fragua_origen',mode='warland:martillo',fights=new Map();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const canFight=p=>p?.isValid&&p.typeId==='minecraft:player'&&p.dimension.id===nether&&
 /survival|adventure/i.test(String(p.getGameMode()))&&p.getComponent('health')?.currentValue>0;
function visible(d,a,b){
 const n=Math.ceil(distance(a,b)*2);
 for(let i=1;i<n;i++){
  const v=d.getBlock({x:a.x+(b.x-a.x)*i/n,y:a.y+1+(b.y-a.y)*i/n,z:a.z+(b.z-a.z)*i/n});
  if(!v||v.isSolid)return false;
 }
 return true;
}
function attach(m){
 if(fights.has(m.id))return fights.get(m.id);
 const data=m.getDynamicProperty(marker);if(!data)return;
 const s={m,home:JSON.parse(data),members:new Set(),next:system.currentTick+24,hit:0,swings:0,last:system.currentTick};
 fights.set(m.id,s);m.triggerEvent('warland:andar');m.setProperty(mode,0);return s;
}
export function summonSmith(p,at){
 if(!canFight(p)||!p.isSneaking||distance(p.location,at)>6||
    p.getComponent('inventory').container.getItem(p.selectedSlotIndex)?.typeId!==raw)return false;
 const d=p.dimension,a={x:at.x+.5,y:at.y+1,z:at.z+.5};
 if(d.getBlock(at)?.typeId!=='minecraft:magma')return false;
 const hint=text=>{p.onScreenDisplay.setActionBar('§6'+text);return false;};
 if(d.getEntities({type:ID,location:a,maxDistance:48}).length||
   [...fights.values()].some(s=>s.m.isValid&&distance(a,s.home)<48))return hint('Ya hay un Fundidor cerca.');
 if(d.getPlayers({location:a,maxDistance:1.8}).length)return hint('Aléjate dos bloques del magma.');
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let h=0;h<3;h++)
  if(!d.getBlock({x:a.x+x,y:a.y+h,z:a.z+z})?.isAir)return hint('Despeja 3 × 3 × 3 bloques sobre el magma.');
 const m=d.spawnEntity(ID,a);m.setDynamicProperty(marker,JSON.stringify(a));attach(m);
 d.playSound('random.anvil_land',a,{pitch:.65,volume:.8});
 return true;
}
world.beforeEvents.playerInteractWithBlock.subscribe(ev=>{
 if(ev.cancel||!ev.isFirstEvent||ev.itemStack?.typeId!==raw||ev.block.typeId!=='minecraft:magma'||
   ev.player.dimension.id!==nether||!ev.player.isSneaking)return;
 const p=ev.player,at=ev.block.location;
 ev.cancel=true;system.run(()=>{
  if(!p.isValid)return;
  if(p.dimension.id===nether&&/creative/i.test(String(p.getGameMode()))){
   p.onScreenDisplay.setActionBar('§6Invoca al Fundidor en supervivencia o aventura.');return;
  }
  summonSmith(p,at);
 });
});
world.afterEvents.entityLoad.subscribe(({entity:e})=>{if(e.typeId===ID&&e.dimension.id===nether)attach(e)});
world.afterEvents.entityHurt.subscribe(({hurtEntity:m,damageSource:src})=>{
 if(m.typeId!==ID)return;
 const p=src.damagingEntity?.typeId==='minecraft:player'?src.damagingEntity:src.damagingProjectile?.getComponent('minecraft:projectile')?.owner;
 if(canFight(p))fights.get(m.id)?.members.add(p.id);
});
world.afterEvents.entityDie.subscribe(({deadEntity:m,damageSource})=>{
 const s=fights.get(m.id);if(!s)return;
 fights.delete(m.id);
 if(canFight(damageSource?.damagingEntity))s.members.add(damageSource.damagingEntity.id);
 for(const p of world.getDimension(nether).getPlayers({location:m.location,maxDistance:32}))
  if(s.members.has(p.id)&&canFight(p))awardForge(p,'fundidor');
});
function fireRing(d,a,r){
 for(let i=0;i<24;i++){
  const t=i*Math.PI/12;
  d.spawnParticle('minecraft:basic_flame_particle',{x:a.x+Math.sin(t)*r,y:a.y+.15,z:a.z+Math.cos(t)*r});
 }
}
// On a flat site the native move_towards_target goal can stop outside
// hammer reach. Physical steering closes that gap; never phase through walls.
function pursue(m,p,d,len){
 const a=m.location,b=p.location,x=b.x-a.x,z=b.z-a.z,r=Math.hypot(x,z);
 if(r<.05)return;
 m.setRotation({x:0,y:Math.atan2(-x,z)*180/Math.PI});
 if(len<=2.6||!m.isOnGround)return;
 const point={x:a.x+1.08*x/r,y:a.y+.12,z:a.z+1.08*z/r};
 const blocked=d.getBlock(point)?.isSolid;
 if(blocked&&!d.getBlock({...point,y:a.y+3.1})?.isAir)return;
 if(!blocked&&![1,2].some(k=>d.getBlock({...point,y:point.y-k})?.isSolid))return;
 const v=m.getVelocity(),speed=Math.min(.25,(len-2.25)*.17);
 m.applyImpulse({x:x/r*speed-v.x,y:blocked?.44:0,z:z/r*speed-v.z});
}
function tick(s,n){
 const {m,home}=s,d=m.dimension,a=m.location;
 const team=d.getPlayers({location:a,maxDistance:27}).filter(canFight);
 if(!team.length){if(n-s.last>600)m.remove();return;}
 s.last=n;
 if(distance(a,home)>26){m.tryTeleport(home,{checkForBlocks:true});s.hit=0;s.next=n+30;m.triggerEvent('warland:andar');m.setProperty(mode,0);return;}
 if(s.hit){
  if(n<s.hit){
   if(s.wave&&(s.hit-n)%8===0)fireRing(d,s.center,5);
   return;
  }
  const c=s.center;
  if(s.wave)fireRing(d,c,5);
  d.playSound(s.wave?'random.anvil_land':'mob.irongolem.throw',c,{volume:.8,pitch:s.wave?.65:.86});
  for(const p of team){
   if(distance(c,p.location)>(s.wave?5:3.3)||!visible(d,c,p.location))continue;
   if(!s.wave&&p.id!==s.target)continue;
   if(caveHit(m,p,s.wave?7:5)&&s.wave)p.setOnFire(2,true);
  }
  s.hit=0;m.triggerEvent('warland:andar');m.setProperty(mode,3);s.next=n+(m.getComponent('health').currentValue<90?20:32);return;
 }
 if(m.getProperty(mode)===3&&s.next-n<=12)m.setProperty(mode,0);
 const p=team.sort((u,v)=>distance(a,u.location)-distance(a,v.location)).find(p=>visible(d,a,p.location));
 if(!p)return;
 const len=distance(a,p.location),wave=(s.swings+1)%3===0;
 if(m.getProperty(mode)===0)pursue(m,p,d,len);
 if(n<s.next||len>(wave?5:2.9))return;
 s.swings++;s.center=a;s.target=p.id;s.wave=wave;s.hit=n+(wave?24:12);
 m.triggerEvent('warland:fijar');m.setProperty(mode,wave?2:1);
 d.playSound('fire.ignite',a,{volume:.7,pitch:wave?.6:1});
 if(wave)fireRing(d,a,5);
}
system.runInterval(()=>{
 for(const [id,s] of fights){
  if(!s.m.isValid){fights.delete(id);continue;}
  try{tick(s,system.currentTick)}catch(e){if(s.m.isValid&&!s.warned){s.warned=true;console.warn('[FUNDIDOR] '+e)}}
 }
},4);

