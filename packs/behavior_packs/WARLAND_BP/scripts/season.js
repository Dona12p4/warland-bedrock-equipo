import {world,system,GameMode,ItemStack} from '@minecraft/server';
import {ActionFormData,FormCancelationReason} from '@minecraft/server-ui';
import {days,building,mining,denizens,labels} from './season-days.js';
import {notifyPlayer} from './chat-notice.js';
import {placeOf} from './recreation.js';
import {allowed} from './market.js';
const key='warland:agenda_30_v1',ticks=new Map();
import {operator} from './operators.js';
export const gifts=[
 ['apple','Cosecha','12,5 % de probabilidad extra de obtener una manzana al romper hojas de roble o roble oscuro.','apple'],
 ['guard','Guardia','Derrota 12 monstruos para recibir un tótem adicional.','totem']
];
const epoch=()=>JSON.parse(world.getDynamicProperty('warland:beta_season')||world.getDynamicProperty('warland3:season')||'{}').startedAt||1;
const firstWeek=()=>day()>=1&&day()<=7;
export const gifted=id=>firstWeek()&&world.getDynamicProperty('warland:gift_'+id)===epoch();
export function changeGift(p,id,action,expected=gifted(id)){
 if(!operator(p))throw Error('Solo administradores.');
 const row=gifts.find(v=>v[0]===id);
 if(!row||!firstWeek())throw Error('Disponible en la primera semana.');
 if(gifted(id)!==expected)throw Error('El estado cambió. Abre de nuevo.');
 if(action==='announce'){
  if(!expected)throw Error('Activa primero esta ventaja.');
  for(const q of world.getPlayers())notifyPlayer(q,row[2]);
 }else if(action==='toggle')world.setDynamicProperty('warland:gift_'+id,expected?undefined:epoch());
 else throw Error('Opción desconocida.');
 console.warn('[WARLAND_GIFT] '+JSON.stringify({actor:p.name,id,action}));
}
export async function giftsMenu(p){
 while(p.isValid&&operator(p)){
  const f=new ActionFormData().title('WL > Ventajas').body(firstWeek()?'Semana 1\n§a● §rActiva':'Solo semana 1');
  for(const [id,label,,icon]of gifts)f.button((gifted(id)?'§a● §r':'§7○ §r')+label,'textures/items/'+icon);
  const a=await f.button('Volver','textures/ui/bitacora/back').show(p),row=gifts[a.selection];
  if(a.canceled||!row||!firstWeek())return;
  const [id,label,desc]=row,on=gifted(id),date=day(),token=epoch();
  const options=new ActionFormData().title('WL > '+label).body(id==='apple'?'Manzanas\n+12,5 %':'Un tótem por\n12 monstruos').button(on?'Desactivar':'Activar','textures/ui/bitacora/quest');
  if(on)options.button('Anunciar','textures/ui/bitacora/next');
  const choice=await options.button('Volver','textures/ui/bitacora/back').show(p);
  if(!choice.canceled&&p.isValid&&date===day()&&token===epoch()&&(choice.selection===0||(on&&choice.selection===1)))
   changeGift(p,id,choice.selection?'announce':'toggle',on);
 }
}
const sleep=t=>new Promise(done=>system.runTimeout(done,t));
let day;
const eligible=p=>p?.isValid&&allowed(p)&&p.getGameMode()===GameMode.Survival;
function record(p){
 const tag=world.getDynamicProperty('warland:beta_season')||world.getDynamicProperty('warland3:season');
 const epoch=tag?JSON.parse(tag).startedAt||1:1;
 const old=p.getDynamicProperty(key);
 const data=old&&JSON.parse(old);
 if(data?.epoch===epoch)return data;
 return {epoch,count:{},claimed:{},first:0};
}
function save(p,o){p.setDynamicProperty(key,JSON.stringify(o))}
function give(p,o,k,id,n){
 if(o.claimed[k])return false;
 const bag=p.getComponent('minecraft:inventory')?.container;
 if(!bag||bag.emptySlotsCount<1){
  if(!o.pending){notifyPlayer(p,'Haz espacio y abre /warland:agenda para recibir tu premio.');o.pending=true;save(p,o)}
  return false;
 }
 const reward=new ItemStack('minecraft:'+id,n);
 o.claimed[k]=true;delete o.pending;save(p,o);
 try{
  if(bag.addItem(reward)){delete o.claimed[k];save(p,o);return false}
 }catch(e){delete o.claimed[k];save(p,o);throw e}
 notifyPlayer(p,labels[id]+' × '+n+' · '+(k==='week'?'Guardia':'Reto completado'));
 return true;
}
function claim(p,o,n){
 const row=days[n-1];
 if(row&&o.count[n]>=row[2])give(p,o,n,row[4],row[5]);
 if(gifted('guard')&&o.first>=12)give(p,o,'week','totem_of_undying',1);
}
export function advance(p,kind,n=1){
 const t=day(),task=days[t-1];
 if(!task||!kind||!p?.isValid||n<1)return;
 const guard=kind==='hostile'&&gifted('guard');
 if(!guard&&kind!==task[1])return;
 const o=record(p);
 if(guard&&o.first<12)o.first++;
 if(kind===task[1])o.count[t]=Math.min(task[2],(o.count[t]||0)+n);
 save(p,o);claim(p,o,t);
}
async function agenda(p){
 const t=day(),o=record(p);
 if(o.pending){
  for(const k of Object.keys(o.count))claim(p,o,Number(k));
  claim(p,o,t);
 }
 let page=Math.floor((Math.min(30,Math.max(t,1))-1)/7),tries=0;
 while(p?.isValid){
  const start=page*7,lines=[];
  for(let i=start;i<Math.min(start+7,30);i++){
   const [name,type,total,action,item,n]=days[i],d=i+1;
   const mark=o.claimed[d]?'§a✓':d===t?'§6▶':'§7·';
   lines.push(mark+' '+d+'  '+name+'§r\n'+action+(t===d?'  §e'+(o.count[d]||0)+'/'+total:'')+'\n§7'+labels[item]+' × '+n+'§r');
  }
  const head=page===0?gifts.filter(([id])=>gifted(id)).map(([id,,desc])=>desc+(id==='guard'?' ('+o.first+'/12)':'')+'\n\n').join(''):'';
  const status=days[t-1]?'Día '+t:'Fuera de temporada';
  const f=new ActionFormData().title('WL / Agenda · '+status).body(head+lines.join('\n\n')+'\n\n§7Solo cuenta el día activo. Recolección, combate y construcción en Supervivencia.').button('Ver eventos del mundo','textures/ui/warland_venue/agenda/book');
  const pages=[];if(page>0){f.button('Semana anterior','textures/ui/bitacora/back');pages.push(page-1)}
  if(page<4){f.button('Semana siguiente','textures/ui/bitacora/next');pages.push(page+1)}
  const r=await f.show(p);
  if(r.cancelationReason===FormCancelationReason.UserBusy&&++tries<10){await sleep(4);continue}
  if(r.canceled)return false;
  if(r.selection===0){await sleep(2);return true}
  page=pages[r.selection-1];await sleep(2);
 }
 return false;
}
export function registerSeason(getDay,connect,registerScores){
 day=getDay;connect(agenda);
 registerScores((p,n)=>{advance(p,'arcade');advance(p,'score',n)});
 world.afterEvents.playerLeave.subscribe(({playerId})=>{ticks.delete(playerId)});
 world.afterEvents.playerBreakBlock.subscribe(e=>{
  const p=e.player,b=e.brokenBlockPermutation;
  if(!eligible(p))return;
  const id=b.type.id;advance(p,mining(id));
  if(gifted('apple')&&/^minecraft:(dark_)?oak_leaves$/.test(id)&&Math.random()<.125&&!b.getAllStates().persistent_bit){
   p.dimension.spawnItem(new ItemStack('minecraft:apple'),e.block.center());
  }
 });
 world.afterEvents.playerPlaceBlock.subscribe(e=>{if(eligible(e.player))advance(e.player,building(e.block.typeId))});
 world.afterEvents.entityDie.subscribe(e=>{
  const p=e.damageSource.damagingEntity,m=e.deadEntity;
  if(p?.typeId!=='minecraft:player'||!eligible(p))return;
  if(denizens.has(m.typeId)&&m.typeId!=='warland:candil'&&m.typeId!=='warland:cascajo')advance(p,'den');
  if(m.getComponent('minecraft:type_family')?.hasTypeFamily('monster'))advance(p,'hostile');
 });
 system.runInterval(()=>{
  const t=day(),task=days[t-1];if(!task)return;
  for(const p of world.getPlayers()){
   if(!allowed(p))continue;
   const kind=task[1];
   if(kind==='minute'||(kind==='dark'&&p.dimension.id==='minecraft:the_end')||kind===placeOf(p)){
    const prev=ticks.get(p.id),v=prev?.t===t?prev.v+1:1;
    if(v>=30){advance(p,kind);ticks.delete(p.id)}
    else ticks.set(p.id,{t,v});
   }
  }
 },40);
}
