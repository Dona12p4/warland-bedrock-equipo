import {world,system,GameMode} from '@minecraft/server';
import {entries} from './bitacora-guide.js';
import {category} from './bitacora.js';
import {eventDiscoveries} from './guide-events.js';
import {claimGoal} from './rewards.js';
const sightings='warland:wildlife_1';
const future=new Set(['warland:mummy_creeper','warland:skeleton_creeper']);
let all;
function fauna(){
 return all??=new Map(entries.filter(([id])=>category(id)===1&&!future.has(id)).map(([id,label])=>[id,label]));
}
function seen(p){
 const list=p.getDynamicProperty(sightings);
 return new Set(list?list.split('|'):[]);
}
const explorer=p=>p?.isValid&&p.typeId==='minecraft:player'&&[GameMode.Survival,GameMode.Adventure].includes(p.getGameMode());
export function observe(p,type){
 if(!explorer(p))return;
 const id=type==='warland:pasado_coloso'?'warland:coloso_pasivo':type;
 if(!fauna().has(id))return;
 const found=seen(p);
 if(found.has(id))return;
 found.add(id);
 p.setDynamicProperty(sightings,[...found].join('|'));
}
export function registerGoals(){
 // A bounded forward ray, not a scan of every nearby mob. Spread work across ticks.
 let queue=[],index=0;
 system.runInterval(()=>{
  if(index>=queue.length)return;
  for(let i=0;i<2&&index<queue.length;i++){
   const p=queue[index++];
   try{
    if(!explorer(p))continue;
    const hit=p.getEntitiesFromViewDirection({maxDistance:36})[0];
    if(hit)observe(p,hit.entity.typeId);
   }catch{/* dimension or connection changed between samples */}
  }
 },2);
 system.runInterval(()=>{if(index>=queue.length){queue=world.getAllPlayers();index=0}},20);
 world.afterEvents.entityHitEntity.subscribe(e=>observe(e.damagingEntity,e.hitEntity.typeId));
 world.afterEvents.entityDie.subscribe(e=>observe(e.damageSource.damagingEntity??e.damageSource.damagingProjectile?.getComponent('minecraft:projectile')?.owner,e.deadEntity.typeId));
}
export function goals(p,r){
 const observed=seen(p);
 // A live rift unlocks reading, not credit for seeing its defenders.
 for(const id of eventDiscoveries(p))observed.add(id);
 const missing=[...fauna()].filter(([id])=>!observed.has(id));
 return [
  ['scout','Safari',fauna().size-missing.length,5,5,'Observa 5 especies distintas.'],
  ['keeper','Bestiario',fauna().size-missing.length,fauna().size,40,'Observa las especies activas de la Guía.',missing],
  ['guard','Cacería',r.mobs,100,10,'Derrota 100 criaturas.'],
  ['builder','Construcción',r.placed,500,8,'Coloca 500 bloques.'],
  ['miner','Minería',r.broken,1000,8,'Rompe 1.000 bloques.'],
  ['veteran','Horas',Math.floor(r.playMs/3600000),10,12,'Acumula 10 horas de juego.']
 ];
}
export function goalsPage(ctx,p,r,a,page,info){
 const rows=[],status=a.goals??{},list=goals(p,r),art='textures/ui/bitacora/';
 if(page==='wildlife'){
  const missing=list[1][6];
  return {title:'Por descubrir',symbol:'mob_sculk',body:'Mira de frente\na cada criatura',guideList:true,rows:[
   ...(missing.length?missing.map(([,label])=>({text:label,page:'wildlife',icon:art+'mob_sculk'})):[{text:'¡Colección completa!',page:'goals'}]),
   {text:'Volver',page:'goals'}]};
 }
 for(const [key,title,value,total,amount,desc] of list){
  const done=!!status[key],ready=value>=total;
  const hint=done?'§aCobrado':ready?'§eCobrar '+amount+' WC':Math.min(value,total)+' / '+total+' · '+amount+' WC';
  rows.push({text:title+'  '+hint,icon:art+(done?'crown':ready?'gift':'quest'),run:()=>{
   if(!ready||done)return info(p,title,desc+'\n\n'+hint,'quest');
   const current=ctx.recordFor(p),goal=goals(p,current).find(g=>g[0]===key);
   if(current.id!==r.id||!goal||goal[2]<goal[3])throw Error('El progreso cambió.');
   claimGoal(p,key,amount);
   p.sendMessage('§a'+title+' · +'+amount+' WC');
   p.playSound('random.levelup',{volume:.45});
  }});
 }
 rows.push({text:'Especies pendientes',icon:art+'mob_sculk',page:'wildlife'},{text:'Volver',page:'main'});
 return {title:'Globales',symbol:'quest',body:'Una vez por\njugador',rows};
}
