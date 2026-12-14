// Admin atlas. The seed is a hint, the loaded terrain has the final say.
import {world,system} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {requireAccess} from './operators.js';
import {registerAction} from './actions.js';
export const landscapes=[
 ['bosque_amatista','Bosque de amatista'],
 ['bosque_zafiro','Bosque de zafiros'],
 ['bosque_otono','Bosque de otoño'],
 ['caverna_palida','Caverna pálida'],
 ['costa_tropical','Costa tropical'],
 ['oceano_musgo','Océano de musgo'],
 ['oasis_desierto','Oasis de desierto'],
 ['playa_palmeras','Playa de palmeras'],
 ['ribera_cerezos','Orilla de los cerezos'],
 ['selva_manglares','Selva de manglares']
].map(([key,name])=>({id:'warland:'+key,name,icon:'textures/ui/bitacora/atlas_'+key}));
const pause=t=>new Promise(resolve=>system.runTimeout(resolve,t));
const ticket='wl_admin_biome_search',east=1240,north=-1368;
let active=false;
const stop=d=>{try{d.runCommand('tickingarea remove '+ticket)}catch{}};
const unsafe=/(?:magma|cactus|fire|campfire|powder_snow|berry_bush|pointed_dripstone|lava|wither_rose|portal)$/;
const deep='warland:caverna_palida',sea='warland:oceano_musgo';
function landing(d,x,y,z,id){
 if(y<d.heightRange.min+1||y>=d.heightRange.max-1)return;
 const a={x,y,z},b=d.getBlock(a),top=d.getBlock({x,y:y+1,z});
 if(!b?.isAir||!top?.isAir)return;
 const below=d.getBlock({x,y:y-1,z});
 const water=below?.typeId==='minecraft:water';
 if(!below||(!below.isSolid&&!water)||unsafe.test(below.typeId))return;
 if(d.getBiome(a)?.id!==id&&d.getBiome(below.location)?.id!==id)return;
 return {x:x+.5,y,z:z+.5};
}
async function arrival(d,spot,id,verify){
 // Screen a small, loaded area in slices. Never dig or place a platform.
 const x0=Math.floor(spot.x),z0=Math.floor(spot.z);
 const offsets=[0,3,-3,7,-7,12,-12,18,-18,23,-23];
 let best,high=-1,wet;
 for(const dz of offsets){
  verify();
  for(const dx of offsets){
   const x=x0+dx,z=z0+dz;
   if(!d.isChunkLoaded({x,y:70,z}))continue;
   if(id===sea){
    // getTopmostBlock can give the seabed. Check open air above water,
    // without excavating or inserting a temporary island.
    for(let y=67;y>=59;y--){
     if(d.getBlock({x,y:y-1,z})?.typeId!=='minecraft:water')continue;
     const pos=landing(d,x,y,z,id);
     if(pos)return pos;
    }
    continue;
   }
   const ground=d.getTopmostBlock({x,z});
   if(!ground)continue;
   if(id===deep){
    for(let y=Math.min(ground.y-2,62);y>=-58;y--){
     if(!d.getBlock({x,y,z})?.isAir)continue;
     const pos=landing(d,x,y,z,id);
     if(pos)return pos;
    }
    continue;
   }
   const y=ground.y+1;
   const pos=landing(d,x,y,z,id);
   if(!pos)continue;
   if(ground.typeId==='minecraft:water'){wet??=pos;continue}
   let score=0;
   for(const [a,b] of [[8,0],[-8,0],[0,8],[0,-8],[16,0],[-16,0],[0,16],[0,-16]]){
    if(d.getBiome({x:x+a,y,z:z+b})?.id===id)score++;
   }
   if(score>high){high=score;best=pos}
   if(score===8)return pos;
  }
  await pause(1);
 }
 return best??wet;
}
export async function visitLandscape(p,id){
 const entry=landscapes.find(q=>q.id===id);
 requireAccess(p);
 if(!entry||active)throw Error(entry?'Hay otra búsqueda en curso. Inténtalo en unos segundos.':'Bioma inválido.');
 active=true;
 try{
 const d=world.getDimension('overworld'),home=p.dimension.id;
 const base=home===d.id?p.location:{x:east,z:north};
 const verify=()=>{requireAccess(p);if(p.dimension.id!==home)throw Error('Viaje cancelado al cambiar de dimensión.')};
 const searched=new Set();
 for(const [ox,oz] of [[0,0],[2440,1560],[-2496,-1632],[2416,-2384],[-2016,2032]]){
  await pause(4);verify();
  const spot=d.calculateClosestBiomeFromSeed({x:Math.floor(base.x+ox),y:id===deep?0:70,z:Math.floor(base.z+oz)},id,{boundingSize:{x:4096,y:160,z:4096}});
  if(!spot||Math.hypot(spot.x-east,spot.z-north)<168)continue;
  const key=spot.x+','+spot.z;
  if(searched.has(key))continue;
  searched.add(key);
  const r=d.runCommand('tickingarea add circle '+spot.x+' 64 '+spot.z+' 3 '+ticket+' true');
  if(!r.successCount)throw Error('No hay una zona de carga libre.');
  try{
   for(let t=0;t<28;t++){
    await pause(4);verify();
    if([[-32,-32],[32,32],[-32,32],[32,-32],[0,0]].every(([x,z])=>d.isChunkLoaded({x:spot.x+x,y:64,z:spot.z+z})))break;
   }
   const pos=await arrival(d,spot,id,verify);
   if(!pos)continue;
   verify();
   if(!p.tryTeleport(pos,{dimension:d,checkForBlocks:true}))continue;
   await pause(10);
   return pos;
  }finally{stop(d)}
 }
 throw Error('No encontré una llegada segura en '+entry.name+'. Inténtalo desde otra región.');
 }finally{active=false}
}
export function registerBiomeVisits(biomes,caves,travel){
 world.afterEvents.worldLoad.subscribe(()=>stop(world.getDimension('overworld')));
 const groups=[['WARLAND',landscapes,'plot'],['Umbral',biomes,'sanctuary'],['Cuevas',caves,'mob_sculk']];
 async function browse(p){
  for(;;){
   requireAccess(p);
   const root=new ActionFormData().title('WL > Biomas').body('Elige destino');
   for(const [title,,art] of groups)root.button(title==='Cuevas'?'Cuevas del Umbral':title,'textures/ui/bitacora/'+art);
   const a=await root.button('Cerrar','textures/ui/bitacora/close').show(p),group=groups[a.selection];
   if(a.canceled||!group)return;
   requireAccess(p);
   const [label,list,art]=group,form=new ActionFormData().title('WL > '+label).body('Viaje directo');
   for(const entry of list)form.button(entry.name,entry.icon||'textures/ui/bitacora/'+art);
   const result=await form.button('Volver','textures/ui/bitacora/back').show(p);
   if(result.canceled)return;
   const item=list[result.selection];if(!item)continue;
   requireAccess(p);
   p.onScreenDisplay.setActionBar('§b'+item.name+'…');
   if(a.selection===0)await visitLandscape(p,item.id);
   else await travel(p,item.id,a.selection===2);
   if(p.isValid)p.onScreenDisplay.setActionBar('§a'+item.name);return;
  }
 }
 registerAction('biomas',p=>{requireAccess(p);system.run(()=>browse(p).catch(e=>{if(p.isValid)p.sendMessage('§c'+e.message)}))});
}
