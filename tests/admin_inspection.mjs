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

// El registro usa spawn_egg_<especie>, los ItemStack usan <especie>_spawn_egg.
const icons=vm.runInContext('cashInventoryIcons',ctx);
const eggKeys=Object.keys(icons).filter(k=>k.startsWith('minecraft:spawn_egg_'));
assert(eggKeys.includes('minecraft:spawn_egg_warden'));
for(const key of eggKeys){
  const type='minecraft:'+key.slice('minecraft:spawn_egg_'.length)+'_spawn_egg';
  assert.equal(api.itemIcon(type),icons[type]??icons[key],type);
}
assert.equal(api.itemIcon('minecraft:bee_spawn_egg'),'textures/items/spawn_eggs/spawn_egg_bee');
assert.equal(api.itemIcon('minecraft:tropical_fish_spawn_egg'),icons['minecraft:spawn_egg_tropicalfish']);
assert.equal(api.itemIcon('minecraft:zombie_pigman_spawn_egg'),icons['minecraft:spawn_egg_zombified_piglin']);
assert.equal(api.itemIcon('minecraft:evocation_illager_spawn_egg'),icons['minecraft:spawn_egg_evoker']);
assert.equal(api.itemIcon('minecraft:egg'),'textures/items/egg');
assert.equal(api.itemIcon('minecraft:nonexistent_spawn_egg'),'textures/items/egg');
assert.equal(api.itemIcon('example:warden_spawn_egg'),'textures/items/egg');
icons['example:warden_spawn_egg']='textures/items/test_own_egg';
icons['minecraft:egg_example']='textures/items/test_legacy_egg';
try {
  assert.equal(api.itemIcon('example:warden_spawn_egg'),'textures/items/test_own_egg');
  assert.equal(api.itemIcon('minecraft:example_spawn_egg'),'textures/items/test_legacy_egg');
} finally {
  delete icons['example:warden_spawn_egg'];
  delete icons['minecraft:egg_example'];
}

// Registro de Bedrock 1.26.70.3. Los iconos dependen de la clave de atlas real.
for (const [name,path] of Object.entries({
  frostbite_spawn_egg:'items/spawn_eggs/spawn_egg_frostbite',dark_oak_sign:'items/sign_darkoak',
  light_gray_harness:'items/harness/harness_light_gray',red_bundle:'items/bundle_red',
  music_disc_flurry:'items/music_disc_flurry',music_disc_cat:'items/record_cat',
  melon_seeds:'items/seeds_melon',light_block_15:'items/light_block_15',
  snow_brick_wall:'blocks/snow_bricks',cooked_rabbit:'items/rabbit_cooked'
})) assert.equal(api.itemIcon('minecraft:'+name),'textures/'+path,name);
assert.equal(api.itemIcon('minecraft:banner'),'textures/ui/loom_banner_empty');
assert.equal(api.itemIcon('minecraft:sea_lantern'),'textures/blocks/sea_lantern');
assert.equal(api.itemIcon('minecraft:seaLantern'),api.itemIcon('minecraft:sea_lantern'));

// Bedrock también registra el objeto implícito del bloque. Solo comparte imagen.
for (const animal of ['caballo','conejo','gato','hamster','perro','rata']) {
  const real='warland:peluche_'+animal,implicit='warland:item.peluche_'+animal;
  assert.equal(api.itemIcon(implicit),api.itemIcon(real),implicit);
  assert.notEqual(api.itemIcon(implicit),api.itemIcon(real+'_spawn_egg'));
}
assert.equal(api.itemIcon('warland:item.peluche_inexistente'),'textures/ui/warland_cajero/unknown');
assert.equal(api.itemIcon('otro:item.peluche_gato'),'textures/ui/warland_cajero/unknown');
assert.equal(api.itemIcon('warland:item.peluche_gato_spawn_egg'),'textures/items/egg');
icons['warland:item.peluche_gato']='textures/items/gato_alternativo';
try {
  assert.equal(api.itemIcon('warland:item.peluche_gato'),'textures/items/gato_alternativo');
} finally {
  delete icons['warland:item.peluche_gato'];
}

// La selección no puede enseñar el objeto anterior tras actualizar o volver.
{
 const target=create('stale','Probe');
 const original=target.getComponent;
 const baseItem={typeId:'minecraft:apple',amount:4,getLore:()=>['antes'],getComponent(){}};
 let live;
 target.getComponent=k=>{
  const c=original(k);
  if(c?.container)c.container.getItem=()=>live;
  if(c?.getEquipment)c.getEquipment=()=>live;
  if(k==='minecraft:cursor_inventory')c.item=live;
  return c;
 };
 const mode=a.mode;
 a.mode='creative';
 const change=i=>()=>{live={...live,amount:3,getLore:()=>['después']};return {selection:i}};
 for(const [prefix,pos] of [[[],0], [[],35], [[],36], [[],40], [[44],26]]){
  for(const seq of [[change(pos)],[pos,change(43)],[pos,change(44)],[pos,44,change(0)]]){
   live=baseItem;
   picks.push(...prefix,...seq);
   await assert.rejects(()=>api.inspectPlayer(a,target.id),/El objeto cambió/);
   assert.equal(live.amount,3);
   assert.equal(picks.length,0);
  }
 }
 for(const pos of [41,0]){
  live=pos===41?baseItem:{...baseItem,lockMode:'slot'};
  picks.push(change(pos));
  await assert.rejects(()=>api.inspectPlayer(a,target.id),/El objeto cambió/);
 }
 a.mode=mode;
 target.isValid=false;
}
