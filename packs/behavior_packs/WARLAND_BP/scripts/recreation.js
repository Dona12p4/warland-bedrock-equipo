import {world,system,BlockVolume,BlockPermutation,ItemStack,EquipmentSlot} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {PAST,leisureZone} from './past-policy.js';
import {ticket,allowed,dry} from './market.js';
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
const pad=k=>at(islands[k],.5,0,(k==='casino'?11:k==='paseo'?7:31)+.5);
const error=e=>console.warn('[EXCURSION] '+e);
export function prepareIsland(k){
 const c=islands[k],d=world.getDimension(PAST.dimension),lo=at(c,-c.w,-4,-c.h),hi=at(c,c.w,20,c.h);
 return ticket('wl_atlas_'+k,d,lo,hi,async()=>{
  const id='warland:isla_'+k,state=world.getDynamicProperty(id),field=k==='futbol'||k==='disco';
  if(state!=='ready'){
   const plan=layout(k),blocks=new Map();
   for(const cell of plan)if(!blocks.has(cell[6]))blocks.set(cell[6],BlockPermutation.resolve(cell[6]));
   if(!state){
    for(let x=lo.x;x<=hi.x;x+=10){
     const vol=new BlockVolume({...lo,x},{...hi,x:Math.min(hi.x,x+9)});
     if(!d.getBlocks(vol,{excludeTypes:['minecraft:air']}).getBlockLocationIterator().next().done)
      throw Error(k+' tiene bloques previos');
     await sleep(1);
    }
    world.setDynamicProperty(id,'building');
   }
   if(state!=='field'){
    let i=0;
    for(const [x,y,z,X,Y,Z,t]of plan){
     d.fillBlocks(new BlockVolume(at(c,x,y,z),at(c,X,Y,Z)),blocks.get(t));
     if(++i%60===0)await sleep(1);
    }
    if(field)world.setDynamicProperty(id,'field');
   }
   if(field){
    await sleep(2);
    const center=at(c,0,-1,0),result=create(d,center);
    if(d.getBlock(center)?.typeId!=='warland:center_spot_block'||/No se pudo|Se necesita|Error|Falta |[Oo]bstáculo/.test(result))throw Error(k+' '+result);
   }
   if(field){
    // No hanging geometry or collision with the ball. Illuminate only air above the field.
    const light=BlockPermutation.resolve('minecraft:light_block_15');
    for(let x=-28;x<=28;x+=7)for(let z=-18;z<=18;z+=6){
     const b=d.getBlock(at(c,x,5,z));if(b?.isAir)b.setPermutation(light);
    }
   }
   // Respect existing sessions and any manually configured preference.
   if(k==='disco'&&world.getDynamicProperty('warland:ultimate_by_field_v1')===undefined&&world.getDynamicProperty('warland:ultimate_match_active')===undefined)enableLocal(true);
   if(!dry(d,pad(k)))throw Error(k+' sin entrada');
   world.setDynamicProperty(id,'ready');
  }
  return d;
 });
}
const instructions={paseo:'§cIzquierda · Fútbol    §bDerecha · Disco    §fAtrás · Lobby',casino:'Usa una palanca para jugar. El arco azul te devuelve al lobby.',futbol:'Fútbol · Mando derecho para el equipo. Izquierdo para el partido. Taquillas al fondo.',disco:'Ultimate · Mando derecho para el disco. Izquierdo para el partido. Taquillas al fondo.'};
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
const accents=['Diamante','Esmeralda','Oro','Rubí','Lapislázuli'];
const ink=['§b','§a','§e','§c','§9'];
export async function play(p,table){
 const c=islands.casino,d=p.dimension,t=table.kind;
 const active=()=>p.isValid&&allowed(p)&&placeOf(p)==='casino'&&Math.hypot(p.location.x-c.x-.5-table.x,p.location.z-c.z-.5-table.z)<8;
 if(!active())return;
 if(locked.has(t)){p.onScreenDisplay.setActionBar('Partida en curso');return}
 locked.set(t,p.id);
 const set=(x,y,z,k)=>d.getBlock(at(c,x,y,z))?.setType('minecraft:'+k);
 const tone=(i=1)=>{if(active())p.playSound('note.pling',{volume:.6,pitch:.66+i*.16})};
 const choice=async(body,opts)=>{
  const f=new ActionFormData().title(table.name).body(body);
  for(const s of opts)f.button(s);
  const r=await f.show(p);return active()&&!r.canceled?r.selection:undefined;
 };
 let score=0,detail='';
 try{
  if(t==='rodillos'){
   const nums=[0,0,0];
   for(let i=0;i<15;i++){
    if(!active())return;
    for(let j=0;j<3;j++)if(i<7+4*j)set((j-1)*2,3,-12,symbols[nums[j]=dice(5)]);
    tone(i%4);await sleep(3);
   }
   score=slot(nums);detail=nums.map(v=>ink[v]+accents[v]).join(' §7· ');
  }else if(t==='ruleta'){
   const opts=['Verde','Rojo','Negro'],pick=await choice('Acierta el color de la última luz. Verde vale 12 puntos. Rojo o negro valen 2. No gastas monedas.',opts);
   if(pick==null)return;
   const n=12+dice(12);
   for(let i=0;i<=n;i++){
    if(!active())return;
    const index=i%12,[x,z]=ring[index];
    set(-10+x,1,1+z,'sea_lantern');tone(index%4);
    await sleep(i===n?16:i>n-5?6:2);
    set(-10+x,1,1+z,index===0?'emerald_block':index%2?'red_concrete':'black_concrete');
   }
   detail=roulette(n%12);score=opts[pick]===detail?(pick===0?12:2):0;
  }else if(t==='memoria'){
   const seq=Array.from({length:4},()=>dice(4));
   p.onScreenDisplay.setActionBar('Recuerda las cuatro luces');await sleep(18);
   for(const j of seq){
    if(!active())return;
    set(8+j*2,1,0,'sea_lantern');tone(j);p.onScreenDisplay.setActionBar(ink[j]+accents[j]);
    await sleep(10);set(8+j*2,1,0,symbols[j]);p.onScreenDisplay.setActionBar(' ');await sleep(5);
   }
   for(let i=0;i<seq.length;i++){
    const n=await choice('Repite la secuencia · '+(i+1)+' / 4',accents.slice(0,4));
    if(n==null)return;if(n!==seq[i])break;score+=2;tone(n);await sleep(3);
   }
   detail=score/2+' de 4';
  }else{
   p.onScreenDisplay.setActionBar('Agáchate cuando la luz llegue al centro');
   for(let j=0;j<60&&active()&&p.isSneaking;j++)await sleep(3);
   if(!active()||p.isSneaking)return;
   await sleep(18);
   for(let i=0;i<25;i++){
    if(!active())return;
    const j=6-Math.abs(6-i%12);
    set(7+j,1,-9,j===3?'gold_block':'sea_lantern');tone(j);
    await sleep(4);set(7+j,1,-9,'polished_blackstone_bricks');
    if(p.isSneaking){score=[6,2,0,0][Math.abs(3-j)];break}
   }
   detail=score===6?'¡En el centro!':'Pulso';
  }
  if(!active())return;
  const total=(p.getDynamicProperty(points)||0)+score;
  p.setDynamicProperty(points,total);p.setDynamicProperty(turns,(p.getDynamicProperty(turns)||0)+1);
  scoreEvent?.(p,score);
  p.sendMessage(detail+' §f· +'+score+' pts §7· Total '+total);
  p.playSound(score?'random.levelup':'note.bass',{volume:.5});
 }finally{locked.delete(t)}
}
async function choose(p){
 const r=await new ActionFormData().title('Plaza del encuentro').body('Elige tu cancha o usa el arco de su color.').button('§cFútbol · Brasa').button('§bUltimate · Fulgor').button('Lobby').show(p);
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
 world.afterEvents.playerLeave.subscribe(({playerId:id})=>{players.delete(id);cool.delete(id)});
 world.beforeEvents.playerBreakBlock.subscribe(e=>{if(here(e.player))e.cancel=true});
 world.beforeEvents.playerPlaceBlock.subscribe(e=>{if(here(e.player))e.cancel=true});
 world.beforeEvents.explosion.subscribe(e=>{if(e.dimension.id===PAST.dimension&&e.getImpactedBlocks().some(b=>leisureZone(b.location)))e.cancel=true});
 world.beforeEvents.playerInteractWithBlock.subscribe(e=>{
  const p=e.player;if(!here(p)||e.block.typeId!=='warland:gruta_mando')return;
  e.cancel=true;if(e.isFirstEvent===false)return;
  const k=placeOf(p),b=e.block.location;
  system.run(async()=>{
   if(!k||!allowed(p)||placeOf(p)!==k)return;
   try{
    if(k==='casino'){
     const table=tables.find(t=>t.x+islands.casino.x===b.x&&t.z+islands.casino.z===b.z);
     if(table)await play(p,table);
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
     if(t&&!locked.has(t.kind))p.onScreenDisplay.setActionBar('§6'+t.name+' §f· Usar');
    }else if(k!=='paseo'&&Math.abs(Math.abs(x)-5)<2.4&&Math.abs(z-31)<2.5)p.onScreenDisplay.setActionBar(x>0?'§eRecoger equipo':'§bVer partidos');
   }
   if(next)void visit(p,next,undefined,()=>placeOf(p)===k&&doorway(k,p.location)===next);
   else if(p.location.y<islands[k].y-5)void visit(p,k);
  }
 },4);
}
