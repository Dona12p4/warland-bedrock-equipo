// Installed exclusively in the experimental copy, in place of bedrock/RiftChest.js.
import {world,system,Player} from '@minecraft/server';
import {inspectRiftLoot,materializeRiftLoot} from './RiftLoot.js';
const titles={provisions:'Cofre de provisiones',materials:'Cofre de materiales',altar:'Cofre Astral Sellado'};
const active=new Map(),opening=new Set();
const area='warland_venue_native_lab';
const base={x:1550016,y:288,z:1550016};
const dim=()=>world.getDimension('overworld');
const pause=()=>new Promise(done=>system.runTimeout(done,1));
let loading;
async function loadVault(){
  const manager=world.tickingAreaManager;
  if(!manager.hasTickingArea(area)){
    if(!loading)loading=manager.createTickingArea(area,{dimension:dim(),from:base,to:{x:base.x+15,y:319,z:base.z+15}}).finally(()=>{loading=undefined;});
    await loading;
  }
  for(let tries=0;tries<30 && !dim().isChunkLoaded(base);tries++)await pause();
}
function address(i){
  if(!Number.isInteger(i)||i<0||i>=8192)throw Error('Capacidad del almacén de prueba agotada.');
  return {x:base.x+i%16,y:base.y+Math.floor(i/256),z:base.z+Math.floor(i/16)%16};
}
function bag(i,create){
  const block=dim().getBlock(address(i));
  if(!block)throw Error('Almacén aún sin cargar.');
  if(create && block.isAir)block.setType('minecraft:barrel');
  if(block.typeId!=='minecraft:barrel')throw Error('Respaldo personal inaccesible.');
  return block.getComponent('minecraft:inventory').container;
}
function write(owner,key,value){
  owner.setDynamicProperty(key,value);
  if(owner.getDynamicProperty(key)!==value)throw Error('No se pudo confirmar la reserva.');
}
// A physical 27-slot inventory retains complete native ItemStacks, including nested storage.
// Only a fresh, unpublished vault may be seeded. Every subsequent opening reads the vault.
function storage(p,eventId,source){
  const key='warland_venue:nativo_'+eventId+'_'+source;
  const token=p.getDynamicProperty(key);
  if(typeof token==='number'&&token>=0)return bag(token,false);
  const view=inspectRiftLoot(p,eventId,source);
  if(view.status==='retry')throw Error(view.message);
  let i;
  if(typeof token==='number'&&token<0)i=-1-token;
  else {
    const next='warland_venue:nativo_siguiente';
    i=world.getDynamicProperty(next)??0;
    while(!dim().getBlock(address(i))?.isAir)i++;
    write(world,next,i+1);
    write(p,key,-1-i);
  }
  const content=bag(i,true);
  content.clearAll();
  if(view.status==='ready')for(const {index,drop} of view.rows)content.setItem(index,materializeRiftLoot(drop));
  write(p,key,i);
  return content;
}
function report(error){console.warn('[Venue/CofreNativo] '+error);}
function copySlots(from,to){for(let i=0;i<27;i++)to.setItem(i,from(i));}
function finish(id,items){
  const s=active.get(id);
  if(!s)return;
  copySlots(i=>items?items[i]:s.chest.getItem(i),s.vault);
  active.delete(id);
}
export function closeRiftChest(p){
  const s=active.get(p.id);
  if(s)s.chest.close();
}
export function forgetRiftChest(id){
  // The close event contains the final cursor/slot state even when the participant leaves.
  const session=active.get(id);
  if(!session)return;
  system.runTimeout(()=>{if(active.get(id)===session)try{finish(id);}catch(e){report(e);}},40);
}
export async function openRiftChest(p,eventId,source,canUse){
  const id=p.id;
  if(active.has(id)||opening.has(id)||!canUse())return;
  opening.add(id);
  try{
    await loadVault();
    if(!p.isValid||!canUse())return;
    const vault=storage(p,eventId,source);
    const chest=world.virtualContainerManager.create({size:27,title:titles[source]});
    copySlots(i=>vault.getItem(i),chest);
    chest.open(p);
    active.set(id,{chest,vault,p,canUse});
  }catch(error){report(error);if(p.isValid)p.sendMessage('[Grieta] No se pudo abrir el cofre. Ciérralo y vuelve a tocarlo.');}
  finally{opening.delete(id);}
}
world.afterEvents.virtualContainerItemChange.subscribe(e=>{
  const s=active.get(e.player.id);
  if(s)try{s.vault.setItem(e.slot,e.itemStack);}catch(error){report(error);s.chest.close();}
});
world.afterEvents.virtualContainerClose.subscribe(e=>{
  try{finish(e.player.id,e.items);}catch(error){report(error);}
});
system.beforeEvents.shutdown.subscribe(()=>{
  for(const [id] of active)try{finish(id);}catch(error){report(error);}
});
system.runInterval(()=>{
  for(const s of active.values())if(s.p.isValid&&!s.canUse())try{s.chest.close();}catch(error){report(error);}
},5);
// The vault sits above a distant chunk. Player access and nearby block placement are blocked.
const inside=b=>b.dimension.id==='minecraft:overworld' &&
  b.x>=base.x-2&&b.x<=base.x+17&&b.z>=base.z-2&&b.z<=base.z+17&&b.y>=base.y-2;
world.beforeEvents.playerBreakBlock.subscribe(e=>{if(inside(e.block))e.cancel=true;});
world.beforeEvents.playerInteractWithBlock.subscribe(e=>{if(inside(e.block))e.cancel=true;});
world.beforeEvents.explosion.subscribe(e=>{
  const blocks=e.getImpactedBlocks();
  if(blocks.some(inside))e.setImpactedBlocks(blocks.filter(b=>!inside(b)));
});
// Practice chest uses a separate roll; operators can bind an empty single chest in this copy.
const sample='warland_venue:nativo_practica';
system.afterEvents.scriptEventReceive.subscribe(e=>{
  if(e.id!=='warland_venue:cofre_prueba'||!(e.sourceEntity instanceof Player))return;
  const p=e.sourceEntity;
  if(p.commandPermissionLevel<1||p.dimension.id!=='minecraft:overworld')return;
  const b=p.getBlockFromViewDirection({maxDistance:6})?.block;
  const inv=b?.getComponent('minecraft:inventory')?.container;
  if(b?.typeId!=='minecraft:chest'||inv?.size!==27||inv.emptySlotsCount!==27){
    p.sendMessage('Mira un cofre simple vacío a menos de seis bloques y repite el comando.');return;
  }
  write(world,sample,JSON.stringify(b.location));p.sendMessage('Cofre de prueba listo. Cada jugador puede abrirlo.');
});
world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
  if(e.block.typeId!=='minecraft:chest'||e.block.dimension.id!=='minecraft:overworld')return;
  const raw=world.getDynamicProperty(sample);
  if(!raw)return;
  const a=JSON.parse(raw),b=e.block;
  if(a.x!==b.x||a.y!==b.y||a.z!==b.z)return;
  e.cancel=true;
  if(!e.isFirstEvent)return;
  const p=e.player;
  const nearby=()=>p.isValid&&p.dimension.id==='minecraft:overworld'&&Math.hypot(p.location.x-a.x-.5,p.location.y-a.y-.5,p.location.z-a.z-.5)<=7;
  system.run(()=>{void openRiftChest(p,'ensayo_nativo','altar',nearby);});
});
