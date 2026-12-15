import {world,system,ItemStack} from '@minecraft/server';
import {ActionFormData} from '@minecraft/server-ui';
import {W3,marketPurchase,purchase,marketLots,heartQuote} from './warland3/domain.js';
import {insuredItem} from './warland3/insurance.js';
import {updateWarcoinSidebar} from './warcoins-sidebar.js';
import {isBeta,freeBetaShop} from './beta-policy.js';
import {inMarket} from './past-policy.js';

const names=['Salud','Provisiones','Estilo'];
const offers=[
 ['insurance','Seguro',W3.insurancePrice,'Conservas el inventario al morir una vez. No protege los corazones ni la experiencia.','totem'],
 ['heart','Recuperar corazón',W3.heartPrice,'Recuperas un corazón de vida máxima, hasta diez.','apple_golden'],
 ...[
  ['totem_of_undying','Tótem de inmortalidad','Llévalo en la mano para salvarte de un golpe mortal.','totem'],
  ['golden_apple','Manzana dorada','Otorga absorción y regeneración.','apple_golden'],
  ['bread','Pan','Provisiones para tu próxima expedición.','bread'],
  ['torch','Antorchas','Ilumina las cuevas.','torch_on'],
  ['trail','Estela de ámbar','Destellos dorados al caminar. Puedes apagarlos en este puesto.','glowstone_dust'],
  ['badge','Insignia violeta','Estrella violeta junto a tu nombre en el perfil de la Bitácora.','amethyst_shard']
 ].map(([id,label,note,icon])=>{
  const [price,count]=marketLots[id],unique=id==='trail'||id==='badge';
  return [id,label+(count>1?' ×'+count:''),price,note,icon,unique?undefined:count];
 })
];
const stalls=[[0,1,2,3],[4,5],[6,7]];
function offerFor(a,i){
 const item=offers[i];
 if(item[0]!=='heart')return item;
 const q=heartQuote(a);
 return q.points===1?['heart','Recuperar medio corazón',q.regular,'Recuperas el medio corazón de vida máxima que falta para llegar a diez.',item[4]]:item;
}
const forms=new Set(),walking=new Map(),off='warland:trail_hidden';
let ctx;
export function configureMarket(context){ctx=context}
function state(p){
 if(!ctx?.ready()||!p.isValid||!inMarket(p))throw Error('El mercado no está disponible.');
 const row=ctx.w3.ensure(p);
 return {row,account:ctx.w3.repo.get(row.id)};
}
function label(amount,list){return amount?amount+' WC':'Gratis en beta'+(list?' · '+list+' WC normal':'')}
function delivery(p,id,count,active){
 const inventory=p.getComponent('minecraft:inventory').container;
 const basic=new ItemStack('minecraft:'+id,count),item=insuredItem(basic,active)??basic;
 let empty=-1,target=-1,prior;
 for(let i=0;i<inventory.size;i++){
  const old=inventory.getItem(i);
  if(!old){if(empty===-1)empty=i;continue}
  if(item.isStackableWith(old)&&old.amount+count<=old.maxAmount){
   prior=old;target=i;item.amount=old.amount+count;break;
  }
 }
 if(target<0)target=empty;
 if(target<0)throw Error('Haz espacio en tu inventario antes de comprar.');
 inventory.setItem(target,item);
 return ()=>inventory.setItem(target,prior);
}
// Apply the confirmed quote in one script tick. A failed account write must
// not leave free goods; an already committed operation must never be repeated.
function buy(p,i,cost,quotedFree,quotedHP){
 const {row,account:a}=state(p),[id,name,price,,,count]=offerFor(a,i),w3=ctx.w3;
 if(id==='heart'&&quotedHP!==undefined&&quotedHP!==a.maximumHealth)throw Error('Tu vida máxima cambió. Revisa la compra.');
 if(quotedFree!==freeBetaShop()||cost!==(quotedFree?0:price))throw Error('El precio cambió. Vuelve a abrir el puesto.');
 if(cost>a.balance)throw Error('Warcoins insuficientes.');
 if(id==='insurance')w3.insurance.activate(p,quotedFree);
 else {
  if(id==='heart'&&!isBeta())throw Error('La recuperación de corazones está en validación.');
  const op='mercado:'+id+':'+(a.sequence+1);
  const undo=count?delivery(p,id,count,!!a.insurance):null;
  try{
   w3.repo.mutate(row.id,d=>id==='heart'?purchase(d,id,Date.now(),op,cost):marketPurchase(d,id,cost,Date.now(),op,quotedFree));
  }catch(e){
   if(!w3.repo.get(row.id)?.recentOperations.includes(op)){undo?.();throw e}
  }
 }
 row.coins=w3.repo.get(row.id).balance;ctx.persistPlayer(row);updateWarcoinSidebar(row);
 if(id==='heart')w3.health.restore(p,true,heartQuote(a).points);
 if(id==='trail'){walking.delete(p.id);p.setDynamicProperty(off,undefined)}
 if(id!=='insurance')ctx.message(p,'§a'+name+' §r· '+label(cost)+' · Saldo '+row.coins+' WC');
 p.playSound('random.orb',{volume:.5,pitch:1.2});
}
export async function showStall(p,n,closeEnough){
 const pid=p.id;
 if(forms.has(pid)||!closeEnough()||!Number.isInteger(n)||n<0||n>2)return;
 forms.add(pid);
 try{
  const {account:a}=state(p),free=freeBetaShop();
  const form=new ActionFormData().title('WL $ '+names[n]).body('§6'+a.balance+'§r Warcoins');
  for(const [id,name,price,,icon] of stalls[n].map(i=>offerFor(a,i))){
   const blocked=id==='insurance'&&!a.insurance&&ctx.w3.insurance.unavailable();
   const status=blocked?blocked.title:id==='heart'&&!isBeta()?'Solo en la beta':id==='trail'&&a.market?.trail?(p.getDynamicProperty(off)?'Activar':'Ocultar'):a.market?.[id]?'Adquirida':id==='insurance'&&a.insurance?'Activo':id==='heart'&&a.maximumHealth>=W3.maximumHealth?'Vida completa':label(free?0:price,price);
   form.button(name+'\n§e'+status,'textures/items/'+icon);
  }
  const result=await form.button('Cerrar').show(p);
  if(result.canceled||!Number.isInteger(result.selection)||stalls[n][result.selection]===undefined||!closeEnough())return;
  const i=stalls[n][result.selection],[id,name,price,detail]=offerFor(a,i),cost=free?0:price;
  if(id==='trail'&&a.market?.trail){
   const hide=!p.getDynamicProperty(off);p.setDynamicProperty(off,hide||undefined);walking.delete(pid);
   ctx.message(p,hide?'Estela oculta.':'Estela activada.');return;
  }
  if(a.market?.[id])throw Error('Ya tienes este cosmético.');
  if(id==='insurance'){
   if(a.insurance)throw Error('Ya tienes un seguro activo.');
   const blocked=ctx.w3.insurance.unavailable();
   if(blocked)throw Error(blocked.reason);
  }
  if(id==='heart'&&!isBeta())throw Error('Recuperar corazones solo está disponible en la beta.');
  if(id==='heart'&&a.maximumHealth>=W3.maximumHealth)throw Error('Ya tienes diez corazones.');
  if(cost>a.balance)throw Error('Te faltan '+(cost-a.balance)+' WC.');
  const confirm=await new ActionFormData().title('WL ! '+name).body(detail+'\n\nPrecio  §6'+label(cost,price)+'§r\nSaldo final  '+(a.balance-cost)+' WC').button('Confirmar','textures/items/'+offers[i][4]).button('Cancelar').show(p);
  if(confirm.canceled||confirm.selection!==0||!closeEnough())return;
  if(state(p).account.balance!==a.balance)throw Error('Tu saldo cambió. Revisa el precio de nuevo.');
  buy(p,i,cost,free,a.maximumHealth);
 }catch(e){if(p.isValid)ctx.message(p,'§e'+(e.message??String(e)))}
 finally{forms.delete(pid)}
}
world.afterEvents.playerLeave.subscribe(({playerId})=>{walking.delete(playerId);forms.delete(playerId)});
export function marketTrail(p){
 if(!ctx?.ready()||!p.isValid)return;
 const id=p.getDynamicProperty('warland:player_id');
 if(!id||p.getDynamicProperty(off)||p.hasTag('warland_lobby_cinematic')||p.hasTag('warland_heart_spectator')||p.hasTag('warland_past_film')||p.dimension.id!=='minecraft:overworld'&&!inMarket(p))return;
 const old=walking.get(p.id),v=p.location;
 if(!old||old.id!==id||system.currentTick>=old.next){
  walking.set(p.id,{id,enabled:!!ctx.w3.repo.get(id)?.market?.trail,next:system.currentTick+600,x:v.x,z:v.z});return;
 }
 const d=Math.hypot(v.x-old.x,v.z-old.z);old.x=v.x;old.z=v.z;
 if(old.enabled&&p.isOnGround&&d>.25&&d<6)try{p.dimension.spawnParticle('warland:gate_tienda',{x:v.x,y:v.y+.18,z:v.z})}catch{}
}
