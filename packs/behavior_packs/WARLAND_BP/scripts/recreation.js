import {world,system,BlockVolume,BlockPermutation,ItemStack,EquipmentSlot} from '@minecraft/server';
import {operator} from './operators.js';
import {GameMode} from '@minecraft/server';
import {FEE} from './warland3/domain.js';
import {balance,collectPrize,startRound,finishSkill,offer} from './rewards.js';
import {ActionFormData} from '@minecraft/server-ui';
import {PAST,leisureZone} from './past-policy.js';
import {ticket,allowed,dry} from './market.js';
import {architecture,legacyLayout} from './recreation-architecture.js';
import {islands,layout,ring,symbols,tables,roulette,slot} from './recreation-layout.js';
const sleep=t=>new Promise(r=>system.runTimeout(r,t)),dice=n=>Math.floor(Math.random()*n);
const players=new Map(),cool=new Map(),locked=new Map();
const here=(p)=>p.dimension.id===PAST.dimension&&leisureZone(p.location);
export function placeOf(p){
 if(!p?.isValid||!here(p))return;
 const {x,z}=p.location;
 return Object.keys(islands).find(k=>Math.abs(x-islands[k].x-.5)<islands[k].w+7&&Math.abs(z-islands[k].z-.5)<islands[k].h+7);
}
let create,menu,gate,scoreEvent,enableLocal;
export function onGameComplete(fn){scoreEvent=fn}
const at=(c,x,y,z)=>({x:c.x+x,y:c.y+y,z:c.z+z});
const pad=k=>at(islands[k],.5,0,(k==='casino'?11:k==='paseo'?7:-20)+.5);
const error=e=>console.warn('[EXCURSION] '+e);
// Versioned floor plan. Never install the old shell and decorate it later.
// On existing islands, only touch cells that still match an automatic plan.
const revision=k=>'warland:taller04_'+k;
const machineId=t=>'warland:eclipse_'+t.kind;
const removedKey=t=>'warland:retired_eclipse_'+t.x+'_'+t.z;
function machines(d,c){
 for(const t of tables){
  if(world.getDynamicProperty(removedKey(t)))continue;
  const pos=at(c,t.x+.5,0,t.z+.5),type=machineId(t);
  if(d.getBlock(at(c,t.x,0,t.z))?.typeId!=='warland:gruta_mando')continue;
  if(!d.getEntities({location:pos,maxDistance:1,type}).length)d.spawnEntity(type,pos);
 }
}
function surface(plan){
 const cells=new Map();
 for(const [x,y,z,X,Y,Z,id]of plan){
  if(Y< -1)continue;
  for(let a=x;a<=X;a++)for(let b=Math.max(y,-1);b<=Y;b++)for(let f=z;f<=Z;f++)
   cells.set(a+','+b+','+f,[a,b,f,id]);
 }
 return cells;
}
const air='minecraft:air';
function oldGame(x,y,z,id){
 if(y===3&&z===-12&&[-2,0,2].includes(x))return symbols.some(s=>id==='minecraft:'+s);
 return y===1&&id==='minecraft:sea_lantern'&&(
  ring.some(([a,b])=>a-10===x&&b+1===z)||
  (z===0&&[8,10,12,14].includes(x))||(z===-9&&x>=7&&x<=13));
}
async function upgrade(d,c,k){
 const current=world.getDynamicProperty('warland:taller03_'+k)===true;
 const prev=surface(current?layout(k,true):legacyLayout(k)),overlay=current?new Map():architecture(k),next=surface(layout(k));
 const types=new Map();
 const hadOverlay=world.getDynamicProperty('warland:architecture_95_'+k)===true;
 // Older releases only used the overlay where the plain building matched.
 const all=new Map([...prev,...overlay,...next]);
 let n=0;
 for(const [pos,[x,y,z]]of all){
  const was=prev.get(pos)?.[3]??air,then=overlay.get(pos)?.[3]??was,now=next.get(pos)?.[3]??air;
  if(now===was&&was===then)continue;
  if(++n%240===0)await sleep(1);
  const b=d.getBlock(at(c,x,y,z));
  if(!b)throw Error('Se descargó la isla');
  const live=b.typeId;
  if(live===now)continue;
  // Even an air edit in a previously installed column is a player's edit.
  if(current&&live!==was)continue;
  if(live!==(hadOverlay?then:was)&&!(live===was&&was!==air)&&!(k==='casino'&&oldGame(x,y,z,live)))continue;
  if(!types.has(now))types.set(now,BlockPermutation.resolve(now));
  b.setPermutation(types.get(now));
 }
}
async function place(d,c,plan){
 const blocks=new Map();
 for(const cell of plan)if(!blocks.has(cell[6]))blocks.set(cell[6],BlockPermutation.resolve(cell[6]));
 let i=0;
 for(const [x,y,z,X,Y,Z,t]of plan){
  d.fillBlocks(new BlockVolume(at(c,x,y,z),at(c,X,Y,Z)),blocks.get(t));
  if(++i%95===0)await sleep(1);
 }
}
export function prepareIsland(k){
 const c=islands[k],d=world.getDimension(PAST.dimension),lo=at(c,-c.w,-4,-c.h),hi=at(c,c.w,25,c.h);
 return ticket('wl_atlas_'+k,d,lo,hi,async()=>{
  const id='warland:isla_'+k,field=k==='futbol'||k==='disco';
  let state=world.getDynamicProperty(id);
  const empty=async()=>{
   for(let x=lo.x;x<=hi.x;x+=10){
    const vol=new BlockVolume({...lo,x},{...hi,x:Math.min(hi.x,x+9)});
    if(!d.getBlocks(vol,{excludeTypes:['minecraft:air']}).getBlockLocationIterator().next().done)return false;
    await sleep(1);
   }
   return true;
  };
  // A terrain-only reset may keep flags but remove every actual block.
  if(state==='ready'&&d.getBlock(at(c,0,-2,0))?.isAir&&await empty())state=undefined;
  if(state!=='ready'){
   if(!state){
    if(!await empty())throw Error(k+' tiene bloques previos');
    world.setDynamicProperty(id,'building');
   }
   const plan=layout(k);
   if(state!=='field'){
    await place(d,c,field?plan.slice(0,4):plan);
    if(field)world.setDynamicProperty(id,'field');
   }
   if(field){
    await sleep(2);
    const center=at(c,0,-1,0);
    if(d.getBlock(center)?.typeId!=='warland:center_spot_block'){
     const result=create(d,center);
     if(d.getBlock(center)?.typeId!=='warland:center_spot_block'||/No se pudo|Se necesita|Error|Falta |[Oo]bstáculo/.test(result))throw Error(k+' '+result);
    }
    await place(d,c,plan.slice(4));
    const light=BlockPermutation.resolve('minecraft:light_block_15');
    for(let x=-28;x<=28;x+=7)for(let z=-18;z<=18;z+=6){
     const b=d.getBlock(at(c,x,5,z));if(b?.isAir)b.setPermutation(light);
    }
   }
   if(k==='disco'&&world.getDynamicProperty('warland:ultimate_by_field_v1')===undefined&&world.getDynamicProperty('warland:ultimate_match_active')===undefined)enableLocal(true);
   if(!dry(d,pad(k)))throw Error(k+' sin entrada');
   world.setDynamicProperty(revision(k),true);
   world.setDynamicProperty(id,'ready');
  }else if(world.getDynamicProperty(revision(k))!==true){
   await upgrade(d,c,k);
   if(!dry(d,pad(k)))throw Error(k+' sin entrada');
   world.setDynamicProperty(revision(k),true);
  }
  // Lobby membranes face X. On these islands the same gateways face Z.
  // Correct the plane even for visited islands whose block ID has not changed.
  if(!world.getDynamicProperty('warland:portal04_'+k)){
   const arches=k==='paseo'?[[0,c.h-4],[-10,-5],[10,-5]]:[[0,field?34:c.h-4]];
   const gateId='warland:umbral_lobby_'+(k==='casino'?'reserva':'juegos');
   for(const [cx,z] of arches)for(let x=cx-2;x<=cx+2;x++)for(let y=0;y<5;y++){
    const block=d.getBlock(at(c,x,y,z));
    if(!block)throw Error('Arco sin cargar');
    if(block.typeId===gateId)block.setPermutation(block.permutation.withState('warland:frontal',true));
   }
   world.setDynamicProperty('warland:portal04_'+k,true);
  }
  if(k==='casino'){
   // Saves that visited the four-machine floor already have taller03 set.
   const extra='warland:eclipse_gallery_v1';
   if(!world.getDynamicProperty(extra)){
    for(const t of tables.slice(4)){
     const b=d.getBlock(at(c,t.x,0,t.z));
     if(!b)throw Error('Se descargó la galería');
     if(b.isAir)b.setType('warland:gruta_mando');
    }
    world.setDynamicProperty(extra,true);
   }
   machines(d,c);
  }
  return d;
 });
}
const instructions={paseo:'§cIzquierda · Fútbol    §bDerecha · Disco    §fAtrás · Lobby',casino:'Cada partida cuesta 2 WC. Toca una máquina para ver sus premios. El arco azul te devuelve al lobby.',futbol:'Fútbol · Mando derecho para el equipo. Izquierdo para el partido. Taquillas al fondo.',disco:'Ultimate · Mando derecho para el disco. Izquierdo para el partido. Taquillas al fondo.'};
export async function visit(p,k,leave=()=>{},still=()=>true){
 if(!allowed(p)||players.has(p.id)||system.currentTick<(cool.get(p.id)||0))return false;
 const id=p.id,token={},from=p.dimension.id;players.set(id,token);
 try{
  const back=k==='lobby',source=placeOf(p);
  const a=back?gate(source==='casino'?3:1,0,36,80):null;
  const target=back?{x:a.x+.5,y:a.y,z:a.z+.5}:pad(k);
  const d=back?await ticket('wl_atlas_home_'+source,world.getDimension('overworld'),a,a,async d=>d):await prepareIsland(k);
  if(players.get(id)!==token||!allowed(p)||p.dimension.id!==from||!still())return false;
  if(!dry(d,target))throw Error(k+' ocupado');
  leave();
  p.teleport(target,{dimension:d,rotation:{x:3,y:back?(source==='casino'?-90:90):180}});
  p.clearVelocity();cool.set(id,system.currentTick+16);
  p.playSound('random.orb',{volume:.6,pitch:1.25});
  if(!back){
   p.onScreenDisplay.setActionBar(islands[k].name);
   p.sendMessage('§6[Dios]§f: '+instructions[k]);
   p.playSound('note.harp');
  }
  return true;
 }catch(e){
  error(e);if(p?.isValid){cool.set(id,system.currentTick+100);leave();p.sendMessage('§eEspera un momento y cruza otra vez.')}
  return false;
 }finally{if(players.get(id)===token)players.delete(id)}
}
export function doorway(k,p){
 const c=islands[k],x=p.x-c.x-.5,z=p.z-c.z-.5;
 if(p.y<c.y-1||p.y>c.y+4.9)return;
 if(k==='paseo'&&Math.abs(z+5)<.75&&Math.abs(Math.abs(x)-10)<2.65)return x<0?'futbol':'disco';
 const field=k==='futbol'||k==='disco';
 if(Math.abs(x)<2.65&&Math.abs(z-(field?34:c.h-4))<.75)return field?'paseo':'lobby';
}
const points='warland:sala_puntos',turns='warland:sala_partidas';
const accents=['Diamante','Corazón','Estrella','Trébol','Amatista'];
const ink=['§b','§d','§e','§a','§5'];
const keys=['Estrella','Joya','Rombo','Equis'];
const colors=['§b','§c','§e','§d'];
const occupied=new Map(),results=new Map();
world.afterEvents.playerLeave.subscribe(({playerId})=>results.delete(playerId));
const station=t=>t.x+','+t.z;
function unlock(id,token){
 if(occupied.get(id)!==token)return;
 occupied.delete(id);
 locked.delete(token.key);
 if(token.timer!==undefined)system.clearRun(token.timer);
 try{token.reset?.()}catch(e){error(e)}
}
export function stationAt(type,position){
 const c=islands.casino;
 return tables.find(t=>type===machineId(t)&&Math.abs(position.y-c.y)<1&&
  Math.hypot(position.x-c.x-.5-t.x,position.z-c.z-.5-t.z)<1);
}
const prompt=async(p,t,body,opts)=>{
 const f=new ActionFormData().title(t.name).body(body);
 for(const s of opts)f.button(s);
 const r=await f.show(p);return !r.canceled?r.selection:undefined;
};
export async function play(p,table,ask=prompt){
 const c=islands.casino,d=p.dimension,t=table.kind,id=p.id,key=station(table);
 const near=()=>p.isValid&&allowed(p)&&placeOf(p)==='casino'&&Math.abs(p.location.y-c.y)<4&&Math.hypot(p.location.x-c.x-.5-table.x,p.location.z-c.z-.5-table.z)<6;
 if(!near()||occupied.has(id)||!tables.includes(table))return;
 if(locked.has(key)){p.onScreenDisplay.setActionBar('Ocupada · Busca otra máquina');return}
 const token={key};
 const active=()=>occupied.get(id)===token&&near();
 const model=d.getEntities({type:machineId(table),location:at(c,table.x+.5,0,table.z+.5),maxDistance:1})[0];
 if(!model?.isValid)return;
 const show=(k,v)=>{if(model.isValid)model.setProperty('warland:'+k,v)};
 const tone=(i=1,sound='tick')=>{if(active())p.playSound('warland.sala.'+sound,{volume:.58,pitch:.93+i*.035})};
 const hud=line=>{if(active())p.onScreenDisplay.setActionBar('§b◆ §f'+table.name+' §8│ §r'+line+' §8│ §e'+FEE+' WC')};
 const choice=async(body,opts)=>{
  const n=await ask(p,table,body,opts);
  return active()&&Number.isInteger(n)&&n>=0&&n<opts.length?n:undefined;
 };
 occupied.set(id,token);locked.set(key,id);
 let score=0,detail='',pay;
 try{
  token.timer=system.runTimeout(()=>unlock(id,token),1800);
  if(collectPrize(p))return;
  const coins=balance(p);
  if(coins<FEE){p.sendMessage('§eNecesitas '+FEE+' WC. Saldo · '+coins+' WC');return}
  const opts=['Verde','Rojo','Negro'];
  const pick=t==='ruleta'?await choice('Elige el color. Confirmarás el precio después.',opts):null;
  if(t==='ruleta'&&pick==null)return;
  const body=offer(t,coins)+(pick==null?'':'\nColor · '+opts[pick]);
  if(await choice(body,['Jugar · '+FEE+' WC','Cancelar'])!==0||!model.isValid)return;
  // Commit chance outcomes with the entry before revealing a single frame.
  // Leaving mid-spin cannot avoid a loss, reroll a result or lose a prize.
  tone(1,'lever');
  if(t==='rodillos'){
   const nums=[dice(5),dice(5),dice(5)];
   score=slot(nums);detail=nums.map(v=>ink[v]+accents[v]).join(' §7· ');
   pay=startRound(p,t,{score,diamond:nums.every(x=>x===0)});
   token.reset=()=>show('pull',0);
   show('pull',1);
   // Always advance one face. Reel two has a one-face offset in the atlas.
   const stops=nums.map((n,j)=>(n+(j===1?4:0))%5);
   const origin=nums.map((_,j)=>model.getProperty('warland:roll'+j)??0);
   const turns=stops.map((n,j)=>10+10*j+(n-origin[j]+5)%5);
   for(let i=1;i<=turns[2];i++){
    if(!active())return;
    if(i===3)show('pull',0);
    for(let j=0;j<3;j++)if(i<=turns[j])show('roll'+j,(origin[j]+i)%5);
    if(turns.includes(i))tone(1,'lever');else if(i%2)tone(i%4);
    hud(nums.map((n,j)=>turns[j]<i?ink[n]+accents[n]:'§7◆').join(' §8| '));
    await sleep(i>turns[2]-4?4:2);
   }
  }else if(t==='ruleta'){
   const n=12+dice(12);
   detail=roulette(n%12);score=opts[pick]===detail?(pick===0?12:2):0;
   pay=startRound(p,t,{score});
   for(let i=0;i<=n;i++){
    if(!active())return;
    const index=i%12;show('stop',index);tone(index%4);hud(roulette(index)+' · '+index);
    await sleep(i===n?16:i>n-5?6:2);
   }
  }else if(t==='memoria'){
   const hit=dice(4);
   score=hit===0?8:0;
   pay=startRound(p,t,{score});
   token.reset=()=>show('key',4);
   for(let i=0;i<=16+hit;i++){
    if(!active())return;
    const n=i%4;show('key',n);tone(n);
    hud(keys.map((name,j)=>j===n?colors[j]+name:'§8◇').join('  '));
    await sleep(i===16+hit?15:i>=13?5:2);
   }
   detail=colors[hit]+keys[hit];
  }else{
   for(let j=0;j<60&&active()&&p.isSneaking;j++)await sleep(3);
   if(!active()||p.isSneaking)return;
   pay=startRound(p,t);
   p.onScreenDisplay.setActionBar('Agáchate cuando la luz llegue al centro');
   await sleep(18);
   for(let i=0;i<25&&active();i++){
    const j=6-Math.abs(6-i%12);
    show('needle',j);tone(j);hud(Array.from({length:7},(_,n)=>n===j?'§a◆':n===3?'§e▣':'§8·').join(' ')+' §fAgáchate');await sleep(4);
    if(active()&&p.isSneaking){score=[6,2,0,0][Math.abs(3-j)];break}
   }
   detail=score===6?'¡En el centro!':'Pulso';
  }
  if(!active())return;
  if(t==='reflejos')pay=finishSkill(p,t,score,pay.operation);
  const total=(p.getDynamicProperty(points)||0)+score;
  p.setDynamicProperty(points,total);p.setDynamicProperty(turns,(p.getDynamicProperty(turns)||0)+1);
  const net=pay.reward-FEE;
  p.sendMessage(detail+' §r· '+(net>0?'§a+':net<0?'§c':'§e')+net+' WC §r· Saldo '+balance(p)+' WC §7· +'+score+' pts');
  if(pay.prize)collectPrize(p);
  const final=detail+' §r· '+(net>0?'§a+':net<0?'§c':'§e')+net+' WC §7· §e'+balance(p)+' WC';
  results.set(id,{until:system.currentTick+55,text:final});
  p.onScreenDisplay.setActionBar(final);
  tone(1,pay.reward?'coins':'lever');
  scoreEvent?.(p,score);
 }catch(e){if(p.isValid)p.sendMessage('§e'+(e.message||'No se pudo completar la partida.'))}
 finally{unlock(id,token)}
}
async function choose(p){
 const r=await new ActionFormData().title('Plaza de los Dos Soles').body('Elige tu cancha o usa el arco de su color.').button('§cFútbol · Brasa').button('§bUltimate · Fulgor').button('Lobby').show(p);
 if(!r.canceled&&placeOf(p)==='paseo')await visit(p,['futbol','disco','lobby'][r.selection]);
}
export function kit(p,k){
 if(!allowed(p)||placeOf(p)!==k||!['futbol','disco'].includes(k))return;
 const id='warland:equipo_'+k,bag=p.getComponent('inventory')?.container;
 if(!bag)return;
 const now=world.getAbsoluteTime(),last=p.getDynamicProperty(id);
 const items=k==='futbol'?['soccer_boot','soccer_ball','goalkeeper_gloves']:['frisbee'];
 const have=new Set([p.getComponent('equippable')?.getEquipment(EquipmentSlot.Offhand)?.typeId]);
 for(let i=0;i<bag.size;i++)have.add(bag.getItem(i)?.typeId);
 const ids=items.map(v=>'warland:'+v).filter(v=>!have.has(v));
 if(!ids.length)return p.onScreenDisplay.setActionBar('Tienes todo el equipo');
 if(last!==undefined&&now>=last&&now-last<6000)return p.onScreenDisplay.setActionBar('Reposición en '+Math.ceil((6000-now+last)/20)+' s');
 if(bag.emptySlotsCount<ids.length)return p.onScreenDisplay.setActionBar('Deja '+ids.length+' espacios libres');
 const equipment=ids.map(t=>new ItemStack(t,1));
 p.setDynamicProperty(id,now);
 for(const item of equipment)bag.addItem(item);
 p.playSound('random.pop');p.sendMessage('§6[Dios]§f: Equipo entregado. Usa el otro mando para unirte al partido.');
}
export function registerRecreation(connect,atGate,build,sports,mode){
 create=build;menu=sports;gate=atGate;enableLocal=mode;
 connect((p,key,leave,still)=>visit(p,key==='juegos'?'paseo':'casino',leave,still));
 world.afterEvents.playerLeave.subscribe(({playerId:id})=>{players.delete(id);cool.delete(id);const token=occupied.get(id);if(token)unlock(id,token)});
 world.beforeEvents.playerBreakBlock.subscribe(e=>{if(here(e.player))e.cancel=true});
 world.beforeEvents.playerPlaceBlock.subscribe(e=>{if(here(e.player))e.cancel=true});
 world.beforeEvents.explosion.subscribe(e=>{if(e.dimension.id===PAST.dimension&&e.getImpactedBlocks().some(b=>leisureZone(b.location)))e.cancel=true});
 world.beforeEvents.playerInteractWithEntity.subscribe(e=>{
  const p=e.player;
  if(placeOf(p)!=='casino')return;
  const t=stationAt(e.target.typeId,e.target.location);
  if(!t)return;
  e.cancel=true;
  if(e.isFirstEvent===false)return;
  if(p.isSneaking&&p.getGameMode()===GameMode.Creative&&operator(p)){
   const actor=e.target;
   system.run(()=>{
    if(!actor.isValid||!p.isValid||placeOf(p)!=='casino'||!operator(p)||p.getGameMode()!==GameMode.Creative||locked.has(station(t)))return;
    actor.remove();world.setDynamicProperty(removedKey(t),true);
    p.onScreenDisplay.setActionBar('Máquina retirada · agáchate y usa la base para reponerla');
   });
  }else system.run(()=>play(p,t).catch(error));
 });
 world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
  const p=e.player;if(!here(p)||e.block.typeId!=='warland:gruta_mando')return;
  e.cancel=true;if(e.isFirstEvent===false)return;
  const k=placeOf(p),b=e.block.location;
  system.run(async()=>{
   if(!k||!allowed(p)||placeOf(p)!==k)return;
   try{
    if(k==='casino'){
     const table=tables.find(t=>t.x+islands.casino.x===b.x&&t.z+islands.casino.z===b.z);
     if(table&&p.isSneaking&&operator(p)&&p.getGameMode()===GameMode.Creative&&world.getDynamicProperty(removedKey(table))){
      world.setDynamicProperty(removedKey(table),undefined);machines(p.dimension,islands.casino);
     }else if(table)await play(p,table);
    }else if(k==='paseo')await choose(p);
    else if(b.x>islands[k].x)kit(p,k);
    else await menu(p,k==='futbol'?'soccer':'ultimate');
   }catch(e){error(e)}
  });
 });
 system.runInterval(()=>{
  for(const p of world.getPlayers()){
   const k=placeOf(p);if(!k||!allowed(p))continue;
   const next=doorway(k,p.location);
   if(system.currentTick%20<4){
    const c=islands[k],x=p.location.x-c.x-.5,z=p.location.z-c.z-.5;
    if(k==='casino'){
     const t=tables.find(t=>Math.hypot(t.x-x,t.z-z)<3.65);
     const result=results.get(p.id);
     if(!occupied.has(p.id)){
      if(result?.until>system.currentTick)p.onScreenDisplay.setActionBar(result.text);
      else if(t&&!world.getDynamicProperty(removedKey(t)))p.onScreenDisplay.setActionBar('§b◆ §f'+t.name+(locked.has(station(t))?' §c· Ocupada':' §8│ §fJugar §e'+FEE+' WC §8│ §7Saldo §e'+balance(p)+' WC'));
     }
    }else if(k!=='paseo'&&Math.abs(Math.abs(x)-5)<2.4&&Math.abs(z-31)<2.5)p.onScreenDisplay.setActionBar(x>0?'§eRecoger equipo':'§bVer partidos');
   }
   if(next)void visit(p,next,undefined,()=>placeOf(p)===k&&doorway(k,p.location)===next);
   else if(p.location.y<islands[k].y-5)void visit(p,k);
  }
 },4);
}
