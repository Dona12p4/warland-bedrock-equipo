import {world,system,ItemStack} from '@minecraft/server';
import {claimForge} from './forge-drops.js';
import {localToWorld} from './umbral-caverns.js';

const end='minecraft:the_end',crown='warland:corona_resina',pearl='warland:perla_tormenta';
const paths=new Map(),swam=new Map(),useLock=new Map();
const ok=p=>p.isValid&&!/spectator/i.test(String(p.getGameMode()))&&!p.hasTag('warland_past_film')&&!p.hasTag('warland_heart_spectator');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const notice=(p,msg)=>p.onScreenDisplay.setActionBar('§e'+msg);
const rewardKey=wet=>'warland:guardian_prize_'+(wet?'storm':'amber');
function claim(p,wet){
 const key=rewardKey(wet),date=p.getDynamicProperty(key);
 if(!(date<0))return;
 const bag=p.getComponent('inventory').container;
 if(!bag.emptySlotsCount)return false;
 if(bag.addItem(new ItemStack(wet?pearl:crown)))return false;
 p.setDynamicProperty(key,-date);
 p.sendMessage(wet?'§bPerla de tormenta §7· Úsala justo al salir del agua en el mundo normal.':'§6Corona de resina §7· Úsala en una gruta para iluminar tus pasos de regreso.');
 p.playSound('random.levelup',{volume:.7,pitch:wet?1.2:.85});return true;
}
export function award(p,wet){
 const key=rewardKey(wet),day=Math.floor(world.getAbsoluteTime()/24000)+1;
 const old=p.getDynamicProperty(key)||0;
 if(old<0){p.sendMessage('§eTienes una reliquia pendiente. Libera una casilla del inventario.');return;}
 if(old>=day){p.sendMessage('§7Ya recibiste la '+(wet?'Perla de tormenta':'Corona de resina')+' de hoy. Podrás conseguir otra el próximo día de juego.');return;}
 // Una entrega pendiente sobrevive al cierre, sin soltar el premio de otro en el suelo.
 p.setDynamicProperty(key,-day);
 if(!claim(p,wet))p.sendMessage('§eTu recompensa está guardada. Libera una casilla del inventario.');
}
function remember(p,n,caverns){
 const b=p.location,site=caverns.saved(Math.floor(b.x/16),Math.floor(b.z/16));
 if(!site||b.y>site.top+4){paths.delete(p.id);return}
 const room=caverns.column(site,Math.floor(b.x),Math.floor(b.z));
 if(!room||b.y>room.ceiling+1||b.y<room.floor-2)return;
 const key=site.x+','+site.z;
 let path=paths.get(p.id);
 if(path?.key!==key){path={key,points:[],until:0};paths.set(p.id,path)}
 const a=path.points;
 if(a.length&&dist(a[a.length-1],b)>12)a.length=0;
 if(!a.length||dist(a[a.length-1],b)>1.35){
  const back=a.findIndex(q=>dist(q,b)<1.24);
  if(back>=0)a.splice(back+1);
  else if(!a.length||dist(a[0],b)>1){
   const entrance={...localToWorld(site,5,7),y:site.top+1};
   if(dist(b,entrance)<3)a.length=0;
   a.push({...b});if(a.length>384)a.shift();
  }
 }
 if(n>=path.until||Math.floor(n/5)%2||a.length<2)return;
 for(let j=a.length-2;j>=0&&j>=a.length-16;j--){
  const q=a[j];p.spawnParticle('warland:guardian_trail',{...q,y:q.y+.12});
 }
}
function dash(p){
 if(p.dimension.id!=='minecraft:overworld'||String(p.getGameMode()).toLowerCase()==='adventure')
  return notice(p,'La perla solo permite impulsos en el mundo normal, fuera de Aventura.');
 const now=world.getAbsoluteTime(),due=p.getDynamicProperty('warland:pearl_ready')||0;
 if(now<due)return notice(p,'Perla · '+Math.ceil((due-now)/20)+' s');
 if(p.isInWater||system.currentTick-(swam.get(p.id)??-100)>30)return notice(p,'Actívala justo al salir del agua.');
 const v=p.getViewDirection(),l=Math.hypot(v.x,v.z),b=p.location;
 if(l<.08||p.isGliding||p.getComponent('riding'))return;
 let q;
 // Barrer toda la caja del jugador. No cruzar puertas, techos ni esquinas.
 for(let i=1;i<=12;i++){
  q={x:b.x+.25*i*v.x/l,y:b.y,z:b.z+.25*i*v.z/l};
  for(const x of [-.3,.3])for(const z of [-.3,.3])for(const h of [0,.88,1.8]){
   let block;try{block=p.dimension.getBlock({x:q.x+x,y:b.y+h,z:q.z+z})}catch{}
   if(!block?.isAir)return notice(p,'Necesitas tres bloques de paso libre.');
  }
 }
 if(p.tryTeleport(q,{checkForBlocks:true})){
  p.setDynamicProperty('warland:pearl_ready',now+360);swam.delete(p.id);
  p.playSound('random.splash',{volume:.6,pitch:1.4});
 }
}
function use(p,id){
 if(!ok(p)||!p.getComponent('inventory')?.container||p.getComponent('inventory').container.getItem(p.selectedSlotIndex)?.typeId!==id)return;
 const n=system.currentTick;
 if(n<(useLock.get(p.id)||0))return;
 useLock.set(p.id,n+6);
 if(id===pearl)return dash(p);
 const path=paths.get(p.id);
 if(!path||p.dimension.id!==end||path.points.length<2)return notice(p,'Recorre primero un tramo de la gruta.');
 path.until=n+240;p.playSound('random.orb',{volume:.5,pitch:1.55});notice(p,'Sigue las esporas doradas de regreso.');
}
export function installRelics(caverns){
 world.afterEvents.playerLeave.subscribe(({playerId})=>{paths.delete(playerId);swam.delete(playerId);useLock.delete(playerId)});
 world.beforeEvents.itemUse.subscribe(e=>{
  const p=e.source,id=e.itemStack.typeId;
  if(id!==pearl&&id!==crown)return;
  e.cancel=true;system.run(()=>use(p,id));
 });
 world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
  const p=e.player,id=e.itemStack?.typeId;
  if(id!==pearl&&id!==crown)return;
  e.cancel=true;if(e.isFirstEvent!==false)system.run(()=>use(p,id));
 });
 let pulse=0;
 system.runInterval(()=>{
  const n=system.currentTick;pulse=(pulse+1)%8;
  for(const p of world.getAllPlayers()){
   if(!ok(p))continue;
   if(!pulse){claim(p,false);claim(p,true);claimForge(p)}
   if(p.dimension.id===end){swam.delete(p.id);remember(p,n,caverns)}
   else{paths.delete(p.id);if(p.dimension.id==='minecraft:overworld'&&p.isInWater)swam.set(p.id,n)}
  }
 },5);
}

