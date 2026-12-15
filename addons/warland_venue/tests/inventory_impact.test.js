import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export const ItemLockMode={none:'none',slot:'slot',inventory:'inventory'};
export const EquipmentSlot={Head:'Head',Chest:'Chest',Legs:'Legs',Feet:'Feet',Offhand:'Offhand',Mainhand:'Mainhand'};
export const properties=new Map();export const system={currentTick:1};
export const world={players:[],afterEvents:{playerSpawn:{subscribe(f){(world.spawnHooks??=[]).push(f);}},playerLeave:{subscribe(f){(world.leaveHooks??=[]).push(f);}}},getAllPlayers(){return this.players;},getDynamicProperty(k){return properties.get(k);},setDynamicProperty(k,v){properties.set(k,v);}};
export class Slot {
 constructor(item){this.item=item;this.fail=undefined;}
 hasItem(){return !!this.item;}
 getItem(){if(!this.item)return;const item=this.item;return {...item,getRawLore:()=>structuredClone(item.lore),getComponent:id=>id==='minecraft:enchantable'?{getEnchantments:()=>item.enchants.map(id=>({type:{id}}))}:undefined};}
 change(op,fn){if(this.fail?.op===op&&this.fail.when==='before'){this.fail=undefined;throw Error('fallo antes de '+op);}fn();if(this.fail?.op===op&&this.fail.when==='after'){this.fail=undefined;throw Error('fallo después de '+op);}}
 getRawLore(){return structuredClone(this.item.lore);}
 setLore(lore){this.change('lore',()=>this.item.lore=structuredClone(lore));}
 get keepOnDeath(){return this.item.keep;}set keepOnDeath(v){this.change('keep',()=>this.item.keep=v);}
 get lockMode(){return this.item.lock;}set lockMode(v){this.change('lock',()=>this.item.lock=v);}
}
export function item(typeId='minecraft:stone',extra={}){return {typeId,amount:12,nameTag:undefined,lore:[],keep:false,lock:'none',enchants:[],...extra};}
export class Player {
 constructor(id){this.id=id;this.isValid=true;this.hp=20;this.messages=[];this.inv=Array.from({length:36},()=>new Slot());this.gear=Object.fromEntries(['Head','Chest','Legs','Feet','Offhand'].map(k=>[k,new Slot()]));this.held=undefined;}
 getComponent(id){if(id==='minecraft:health')return {currentValue:this.hp};if(id==='minecraft:inventory')return {container:{size:this.inv.length,getSlot:i=>this.inv[i]}};if(id==='minecraft:equippable')return {getEquipmentSlot:k=>{if(k==='Mainhand')throw Error('mainhand duplicada');return this.gear[k];}};if(id==='minecraft:cursor_inventory')return {item:this.held};}
 sendMessage(m){this.messages.push(m);}
}
`);
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  return next(specifier,context);
}});
const {Player,Slot,item,world,properties,system}=await import('@minecraft/server');
const {withImpactInventory,tickImpactInventory}=await import('../src/bedrock/InventoryImpact.js');
const {Journal}=await import('../src/core/Persistence.js');
// Cada llamada simula un tick nuevo: la lista de jugadores y el reposo se renuevan.
const tick=()=>{system.currentTick+=101;tickImpactInventory();};
const newPlayer=id=>{const p=new Player(id);world.players=[p];return p;};
const ledger=p=>new Journal(world,()=>{},`warland_venue:impact_inventory:${p.id}`).read();
const occupied=p=>[...p.inv,...Object.values(p.gear)].filter(s=>s.hasItem());
const snapshots=p=>occupied(p).map(s=>structuredClone(s.item));

test('Impacto: protege inventario, cuatro armaduras y offhand; restaura flags y lore estructurado del superviviente',()=>{
  const p=newPlayer('survives');p.inv[0]=new Slot(item('minecraft:stone',{lore:[{translate:'custom.key',with:['x']}]}));
  p.inv[1]=new Slot(item('minecraft:stone',{keep:true,lock:'inventory'}));
  for(const k of Object.keys(p.gear))p.gear[k]=new Slot(item('minecraft:diamond_helmet',{amount:1,nameTag:k}));
  const before=snapshots(p);let calls=0;
  const result=withImpactInventory(p,()=>{calls++;assert.ok(occupied(p).every(s=>s.keepOnDeath&&s.lockMode==='slot'&&s.getRawLore().at(-1).text.startsWith('WV-IP:')));p.hp=13;return true;});
  assert.equal(result.applied,true);assert.equal(calls,1);assert.deepEqual(snapshots(p),before);assert.equal(ledger(p).stage,'idle');
});

test('Impacto: muerte conserva registro; módulo recargado restaura al respawn sin repetir daño',async()=>{
  const p=newPlayer('respawn');p.inv[0]=new Slot(item());const before=snapshots(p);let calls=0;
  assert.equal(withImpactInventory(p,()=>{calls++;p.hp=0;return true;}).applied,true);
  tick();assert.equal(ledger(p).stage,'armed');assert.equal(p.inv[0].lockMode,'slot');
  const reloaded=await import('../src/bedrock/InventoryImpact.js?inventory-reload');
  p.hp=20;system.currentTick+=101;reloaded.tickImpactInventory();assert.deepEqual(snapshots(p),before);assert.equal(calls,1);assert.equal(ledger(p).stage,'idle');
});

test('Impacto: cursor, maldición y lore lleno omiten solo efecto, sin alterar objetos',()=>{
  for(const kind of ['cursor','curse','lore']){
    const p=newPlayer('blocked-'+kind);p.inv[0]=new Slot(item());
    if(kind==='cursor')p.held={getRawLore:()=>[]};
    if(kind==='curse')p.inv[0].item.enchants=['vanishing'];
    if(kind==='lore')p.inv[0].item.lore=Array.from({length:20},(_,i)=>({text:String(i)}));
    const before=snapshots(p);let calls=0;const result=withImpactInventory(p,()=>{calls++;return true;});
    assert.equal(result.applied,false);assert.ok(result.reason);assert.equal(calls,0);assert.deepEqual(snapshots(p),before);
  }
});

test('Impacto: setter que arroja después de escribir se confirma; fallo parcial anterior deshace flags sin golpear',()=>{
  const ok=newPlayer('setter-after');ok.inv[0]=new Slot(item());ok.inv[0].fail={op:'keep',when:'after'};
  assert.equal(withImpactInventory(ok,()=>true).applied,true);assert.equal(ok.inv[0].keepOnDeath,false);
  const p=newPlayer('setter-before');p.inv[0]=new Slot(item());p.inv[1]=new Slot(item('minecraft:dirt'));
  const before=snapshots(p);p.inv[1].fail={op:'keep',when:'before'};let called=false;
  assert.equal(withImpactInventory(p,()=>{called=true;return true;}).applied,false);
  assert.equal(called,false);assert.deepEqual(snapshots(p),before);assert.equal(ledger(p).stage,'idle');
});

test('Impacto: marcador sigue al objeto, nunca revierte una pila ajena por su antigua ranura',()=>{
  const p=newPlayer('moved');p.inv[0]=new Slot(item());
  withImpactInventory(p,()=>{p.hp=0;return true;});
  const original=p.inv[0];p.inv[0]=new Slot(item('minecraft:gold_ingot',{keep:true,lock:'inventory'}));p.inv[8]=original;
  const foreign=structuredClone(p.inv[0].item);p.hp=20;tick();
  assert.deepEqual(p.inv[0].item,foreign);assert.equal(p.inv[8].keepOnDeath,false);assert.equal(p.inv[8].lockMode,'none');
  assert.equal(p.inv[8].getRawLore().length,0);assert.equal(ledger(p).stage,'idle');
});

test('Impacto: un tótem consumido nunca se repone; un objeto ausente deja recuperación visible',()=>{
  const p=newPlayer('totem');p.inv[0]=new Slot(item());p.gear.Offhand=new Slot(item('minecraft:totem_of_undying',{amount:1}));
  assert.equal(withImpactInventory(p,()=>{p.gear.Offhand.item=undefined;p.hp=1;return true;}).applied,true);
  assert.equal(p.gear.Offhand.hasItem(),false);assert.equal(ledger(p).stage,'idle');
  const missing=newPlayer('missing');missing.inv[0]=new Slot(item());withImpactInventory(missing,()=>{missing.hp=0;return true;});
  missing.inv[0].item=undefined;missing.hp=20;tick();
  assert.equal(ledger(missing).stage,'armed');assert.ok(missing.messages.some(m=>m.includes('Falta un objeto')));
  assert.equal(withImpactInventory(missing,()=>{throw Error('no debe golpear');}).applied,false);
});

test('Impacto: duplicación de token conserva registro y no cambia flags de ninguna copia',()=>{
  const p=newPlayer('duplicate');p.inv[0]=new Slot(item());withImpactInventory(p,()=>{p.hp=0;return true;});
  p.inv[1]=new Slot(structuredClone(p.inv[0].item));p.hp=20;tick();
  assert.equal(ledger(p).stage,'armed');assert.equal(p.inv[0].keepOnDeath,true);assert.equal(p.inv[1].keepOnDeath,true);
  assert.ok(p.messages.some(m=>m.includes('duplicado')));
});

test('Impacto: corte al retirar marcador conserva fase durable y permite terminar después sin copias',()=>{
  const p=newPlayer('strip-retry');p.inv[0]=new Slot(item());const before=snapshots(p);
  withImpactInventory(p,()=>{p.hp=0;return true;});p.hp=20;p.inv[0].fail={op:'lore',when:'before'};
  tick();assert.equal(ledger(p).entries[0].releaseReady,true);assert.equal(p.inv[0].keepOnDeath,false);
  tick();assert.equal(ledger(p).stage,'idle');assert.deepEqual(snapshots(p),before);
});

test('Impacto: registro corrupto impide daño y no se sustituye por uno vacío',()=>{
  const p=newPlayer('corrupt'),key=`warland_venue:impact_inventory:${p.id}`;p.inv[0]=new Slot(item());properties.set(key,'roto');
  let calls=0;assert.equal(withImpactInventory(p,()=>{calls++;return true;}).applied,false);
  assert.equal(calls,0);assert.equal(properties.get(key),'roto');assert.equal(p.inv[0].keepOnDeath,false);
});

test('Impacto: pila nueva en una ranura antes vacía impide daño y se conserva intacta',()=>{
  const p=newPlayer('new-stack');p.inv[0]=new Slot(item());const original=p.inv[0].setLore.bind(p.inv[0]);
  p.inv[0].setLore=lore=>{original(lore);if(lore.some(l=>l.text?.startsWith('WV-IP:'))&&!p.inv[9].hasItem())p.inv[9]=new Slot(item('minecraft:diamond',{amount:3}));};
  let calls=0;const result=withImpactInventory(p,()=>{calls++;return true;});
  assert.equal(result.applied,false);assert.equal(calls,0);assert.equal(p.inv[9].item.amount,3);
  assert.equal(p.inv[9].keepOnDeath,false);assert.equal(p.inv[0].getRawLore().length,0);
});

test('Impacto: corte tras quitar token y antes de confirmar fin nunca revierte un reemplazo posterior',()=>{
  const p=newPlayer('finish-cut');p.inv[0]=new Slot(item());withImpactInventory(p,()=>{p.hp=0;return true;});p.hp=20;
  const key=`warland_venue:impact_inventory:${p.id}`,write=world.setDynamicProperty;
  world.setDynamicProperty=(k,v)=>{
    if(k===key){const meta=JSON.parse(v);const next=JSON.parse(properties.get(key+':'+meta.bank+':0'));if(next.stage==='idle')throw Error('corte antes de confirmar fin');}
    write.call(world,k,v);
  };
  try{tick();}finally{world.setDynamicProperty=write;}
  assert.equal(ledger(p).entries[0].releaseReady,true);assert.equal(p.inv[0].getRawLore().length,0);
  p.inv[0]=new Slot(item('minecraft:gold_ingot',{keep:true,lock:'inventory'}));const foreign=structuredClone(p.inv[0].item);
  tick();assert.equal(ledger(p).stage,'idle');assert.deepEqual(p.inv[0].item,foreign);
});

test('Impacto: un registro en reposo duerme 100 ticks; reconexión, salida y transacción lo despiertan; uno armado no duerme',()=>{
  const p=newPlayer('idle-sleep');p.inv[0]=new Slot(item());
  let reads=0;const read=world.getDynamicProperty;
  world.getDynamicProperty=function(k){if(String(k).includes('idle-sleep'))reads++;return read.call(this,k);};
  try{
    system.currentTick+=1000;tickImpactInventory();const first=reads;assert.ok(first>0);
    system.currentTick+=1;tickImpactInventory();system.currentTick+=98;tickImpactInventory();assert.equal(reads,first);
    system.currentTick+=1;tickImpactInventory();assert.ok(reads>first);
    const second=reads;system.currentTick+=1;tickImpactInventory();assert.equal(reads,second);
    for(const f of world.spawnHooks)f({player:p});system.currentTick+=1;tickImpactInventory();assert.ok(reads>second);
    const third=reads;system.currentTick+=1;tickImpactInventory();assert.equal(reads,third);
    for(const f of world.leaveHooks)f({playerId:p.id});system.currentTick+=1;tickImpactInventory();assert.ok(reads>third);
    const fourth=reads;system.currentTick+=1;tickImpactInventory();assert.equal(reads,fourth);
    // Una transacción que deja el registro armado nunca duerme: se reintenta en el siguiente tick.
    assert.equal(withImpactInventory(p,()=>{p.hp=0;return true;}).applied,true);
    system.currentTick+=1;tickImpactInventory();assert.equal(ledger(p).stage,'armed');
    p.hp=0;const armed=reads;system.currentTick+=1;tickImpactInventory();system.currentTick+=1;tickImpactInventory();assert.ok(reads>armed+1);
    p.hp=20;system.currentTick+=1;tickImpactInventory();assert.equal(ledger(p).stage,'idle');
  }finally{world.getDynamicProperty=read;}
});
