import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const base=new URL('../packs/behavior_packs/WARLAND_BP/scripts/',import.meta.url);
const plain=n=>fs.readFileSync(new URL(n,base),'utf8').replace(/^import .+;\r?\n/gm,'').replace(/\bexport /g,'');
const props=new Map(),all=[],forms=[],picks=[];
const world={getAllPlayers:()=>all.filter(p=>p.isValid),getDynamicProperty:k=>props.get(k),
 getDynamicPropertyIds:()=>[...props.keys()],setDynamicProperty:(k,v)=>v===undefined?props.delete(k):props.set(k,v)};
class Form{
 constructor(){this.rows=[]}button(t,i){this.rows.push({t,i});return this}
 title(t){this.name=t;return this}body(b){this.caption=b;return this}
 async show(){forms.push(this);const next=picks.shift();return typeof next==='function'?next():{selection:next,canceled:next===undefined}}
}
const ctx=vm.createContext({world,GameMode:{Creative:"creative",Survival:"survival",Adventure:"adventure"},ADMIN_NAMES:['danielgamersc','hatsudemiku'],CommandPermissionLevel:{Admin:2,GameDirectors:1,Any:0},ActionFormData:Form,EquipmentSlot:{Head:0,Chest:1,Legs:2,Feet:3,Offhand:4}});
for (const file of ['operators.js','cajero-inventory-icons.js','admin-inspector.js']) vm.runInContext(plain(file),ctx);
const api=vm.runInContext('({operator,owner,roster,setOperator,listOperators,applyOperator,inventorySnapshot,inspectPlayer,itemIcon})',ctx);
const create=(id,name)=>{
 const tags=new Map(),slots=Array.from({length:36},(_,i)=>({typeId:'minecraft:apple',amount:i+1,getComponent(){},getLore(){return ['firma']}}));
 const p={id,name,isValid:true,nameTag:'Hatsudemiku',commandPermissionLevel:0,mode:'survival',getGameMode(){return this.mode},setGameMode(m){this.mode=m},
  getDynamicProperty:k=>tags.get(k),setDynamicProperty:(k,v)=>tags.set(k,v),
  getComponent:k=>({'minecraft:inventory':{container:{size:36,getItem:i=>slots[i]}},'minecraft:ender_inventory':{container:{size:27,getItem:i=>slots[26-i]}},
   'minecraft:equippable':{getEquipment:i=>slots[i]},'minecraft:cursor_inventory':{item:slots[7]}})[k]};
 all.push(p);return p;
};
const a=create('1','DanielGamerSC'),b=create('2','Hatsudemiku'),m=create('3','Admin'),p=create('4','Player');
assert(api.owner(a)&&api.owner(b)&&!api.owner(p));
assert.throws(()=>api.setOperator(a,b.id,b.name,true),/permanentes/);
assert.throws(()=>api.inventorySnapshot(p,m,false),/autorizados/);
api.setOperator(a,m.id,m.name,true);
assert.equal(m.commandPermissionLevel,1);
assert.throws(()=>api.setOperator(m,p.id,p.name,true),/dueños/);
assert.throws(()=>api.roster(m,'operators',()=>{}),/dueños/);
assert.throws(()=>api.setOperator(a,p.id,'not the target',true),/cambió/);
assert.throws(()=>api.setOperator(a,m.id,m.name,true),/cambió/);
m.name='Nuevo';
api.applyOperator(m);
assert.equal(api.listOperators(b)[0].name,'Nuevo');
const sameName=create('6','Admin');
assert(!api.operator(sameName));
const bag=api.inventorySnapshot(m,p,false);
assert.equal(bag.length,42);
assert.deepEqual(Array.from(bag,x=>x.item.amount),[...Array.from({length:27},(_,i)=>i+10),1,2,3,4,5,6,7,8,9,1,2,3,4,5,8]);
assert.equal(api.inventorySnapshot(m,p,true)[26].item.amount,1);
picks.push(0,44,0,42,44,43,42);
await api.inspectPlayer(m,p.id);
assert.equal(forms[0].rows.length,45);
for(let i=0;i<42;i++)assert(forms[0].rows[i].t.startsWith('§'+i%9+'§r'));
assert.deepEqual(forms[0].rows.slice(42).map(x=>x.t),['Volver','Actualizar','Ender']);
assert.equal(forms[0].rows[0].t,'§0§r10');
assert.equal(forms[0].rows[0].i,'textures/items/apple');
assert.equal(forms[2].caption.rawtext[1].text.includes('firma'),true);
assert.equal(forms[5].caption,'Cofre de Ender');
assert.equal(forms[5].rows[0].t,'§0§r27');
assert.equal(forms[5].rows[27].i.endsWith('/empty'),true);
// The operator loses access between the two forms, before a destination
// can be committed. A full backpack must never replace the clicked stack.
const full=api.inventorySnapshot(m,m,false)[0].item;
picks.push(0,0,42,42);await api.inspectPlayer(m,p.id);
assert.equal(api.inventorySnapshot(m,m,false)[0].item,full);
picks.push(0,()=>{api.setOperator(b,m.id,m.name,false);return {selection:0}});
await assert.rejects(()=>api.inspectPlayer(m,p.id),/autorizados/);
api.setOperator(b,m.id,m.name,true);
m.mode='creative';m.isValid=false;
api.setOperator(a,m.id,m.name,false);
m.isValid=true;api.applyOperator(m);
assert(!api.operator(m)&&m.commandPermissionLevel===0&&m.mode==='survival');
p.commandPermissionLevel=2;assert.throws(()=>api.setOperator(a,p.id,p.name,true),/nativo/);
assert.equal(p.commandPermissionLevel,2);
assert.equal(api.itemIcon('warland:administracion'),'textures/ui/bitacora/stick');
assert.equal(api.itemIcon('minecraft:ender_pearl'),'textures/items/ender_pearl');
assert.equal(api.itemIcon('warland:peluche_hamster'),'textures/items/peluche_hamster');
assert.equal(api.itemIcon('warland:selector_terreno'),'textures/ui/bitacora/delimitador');
assert.equal(api.itemIcon('warland:claridad_umbral_i'),'textures/items/claridad_i');
assert.equal(api.itemIcon('warland:claridad_umbral'),'textures/items/claridad_ii');
assert.equal(api.itemIcon('warland:alarma'),'textures/blocks/wl_siren_base');
assert.equal(api.itemIcon('warland:umbral_glowcap'),'textures/blocks/umbral_fungus_cap');
console.log('PASS · privileges, stale dialogs, player IDs, offline revocation, slots and Ender');
