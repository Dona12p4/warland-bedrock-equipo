import {ItemStack} from '@minecraft/server';
import {insuredItem} from './warland3/insurance.js';
import {FEE,buyRound,skillResult,completeGoal} from './warland3/domain.js';
import {updateWarcoinSidebar} from './warcoins-sidebar.js';
let ctx;
export function configureRewards(context){ctx=context}
function account(p){
 if(!ctx?.ready()||!p?.isValid)throw Error('Cuenta no disponible.');
 const r=ctx.w3.ensure(p);
 return {repo:ctx.w3.repo,r,a:ctx.w3.repo.get(r.id)};
}
function write({repo,r},op,change){
 let tx;
 try{repo.mutate(r.id,d=>{tx=change(d)})}
 catch(e){if(!tx||!repo.get(r.id).recentOperations.includes(op))throw e}
 r.coins=repo.get(r.id).balance;
 try{ctx.persistPlayer(r);updateWarcoinSidebar(r)}catch(e){console.warn('[SALDO] '+String(e))}
 return tx;
}
export function claimGoal(p,key,amount){
 return write(account(p),'global:'+key,a=>completeGoal(a,key,amount,Date.now()));
}
const names={totem_of_undying:'Tótem de inmortalidad',golden_apple:'Manzana dorada'};
// Never drop a personal prize on a public floor. If the bag is full the
// account keeps the item until the next use of any machine.
export function collectPrize(p){
 const {r,a,repo}=account(p),gift=a.eclipseItem;
 if(!gift)return false;
 if(!names[gift.item])throw Error('Premio desconocido.');
 const inv=p.getComponent('minecraft:inventory')?.container;
 let slot=-1;
 if(inv)for(let i=0;i<inv.size;i++)if(!inv.getItem(i)){slot=i;break}
 if(slot<0){p.sendMessage('§e'+names[gift.item]+' guardado. Libera un espacio y toca otra vez cualquier máquina.');return true}
 const base=new ItemStack('minecraft:'+gift.item,1);
 inv.setItem(slot,insuredItem(base,a.insurance)??base);
 try{
  repo.mutate(r.id,d=>{
   if(d.eclipseItem?.op!==gift.op)throw Error('El premio cambió.');
   if(d.eclipseQueue?.length){
    d.eclipseItem=d.eclipseQueue.shift();if(!d.eclipseQueue.length)delete d.eclipseQueue;
   }else delete d.eclipseItem;
  });
 }catch(e){if(repo.get(r.id)?.eclipseItem?.op===gift.op){inv.setItem(slot,undefined);throw e}}
 p.sendMessage('§aPremio · '+names[gift.item]);
 return true;
}
export function balance(p){return account(p).a.balance}
export function startRound(p,kind,roll,parallel=false){
 const data=account(p),op='eclipse:'+(data.a.sequence+1);
 return write(data,op,a=>buyRound(a,kind,Date.now(),op,roll,parallel));
}
export function finishSkill(p,kind,score,op){
 return write(account(p),'win:'+op,a=>skillResult(a,kind,score,Date.now(),op));
}
export const terms={
 rodillos:'Pareja · 3 WC\nTrío · 10 WC\nTres diamantes también dan un tótem (1 de 125).',
 ruleta:'Rojo (6/12) o negro (5/12) · 4 WC\nVerde (1/12) · 16 WC',
 memoria:'Una luz al azar. Si termina en la estrella ganas 6 WC (1 de 4).',
 reflejos:'Agáchate justo cuando la luz llegue al centro.'
};
export function offer(kind,coins){
 const skill=kind==='reflejos';
 return 'Saldo · '+coins+' WC\n'+terms[kind]+(skill?'\nPrimer acierto perfecto del día · 4 WC y una manzana dorada. Luego · 2 WC por acierto perfecto.':'')+
  '\n\nLa entrada cuesta '+FEE+' WC. La tirada continúa aunque te alejes.';
}
