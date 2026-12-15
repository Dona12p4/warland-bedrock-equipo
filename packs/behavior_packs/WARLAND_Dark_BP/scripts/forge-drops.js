import {ItemStack} from '@minecraft/server';

// One claim per successful participant and encounter. A full inventory never
// converts a personal drop into a public item or loses an earlier pending one.
const types={
 astado:['asta_dorada','Asta dorada'],regente:['ala_nacar','Ala de nácar'],
 quebramareas:['espina_marea','Espina de marea'],fundidor:['corazon_fragua','Corazón de fragua']
};
const prop='warland:forja_pendiente';
function pending(p){
 const raw=p.getDynamicProperty(prop);
 return raw?JSON.parse(raw):{};
}
function save(p,q){p.setDynamicProperty(prop,Object.keys(q).length?JSON.stringify(q):undefined)}
export function claimForge(p){
 const q=pending(p);
 for(const key of Object.keys(q)){
  if(!Object.hasOwn(types,key)||!(q[key]>0))continue;
  const [id,name]=types[key],bag=p.getComponent('minecraft:inventory')?.container;
  if(!bag||bag.addItem(new ItemStack('warland:'+id,1)))continue;
  if(--q[key]===0)delete q[key];
  save(p,q);p.sendMessage('§6Forja §8· §f'+name);
 }
}
export function awardForge(p,key){
 if(!Object.hasOwn(types,key)||!p?.isValid||!/survival|adventure/i.test(String(p.getGameMode())))return;
 const q=pending(p);q[key]=(q[key]||0)+1;save(p,q);
 claimForge(p);
 if(pending(p)[key])p.sendMessage('§eDeja espacio para recoger '+types[key][1]+'.');
}
