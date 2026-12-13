import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
if(!vm.SourceTextModule){process.exit(spawnSync(process.execPath,['--experimental-vm-modules',fileURLToPath(import.meta.url)],{stdio:'inherit'}).status??1);}
const root=new URL('../behavior_packs/scripts/',import.meta.url);
const main={x:218,y:139,z:420}, second={x:101,y:129,z:310};
const properties=new Map();
const key=(dim,c)=>'warland:stadium_v1_'+[dim.replace(/[^a-z0-9_]/gi,'_'),c.x,c.y,c.z].join('_');
const centersKey=dim=>'warland:soccer_centers_'+dim.replace(/[^a-z0-9_]/gi,'_');
const dimension='minecraft:overworld';
properties.set(centersKey(dimension),JSON.stringify([main,second]));
for(const c of [main,second]) properties.set(key(dimension,c),JSON.stringify({phase:'installed',side:'north',ground:{}}));
let propertyWrites=0, inventoryWrites=0, blockWrites=0;
async function boot(){
 const handlers={}, modules=new Map(), context=vm.createContext({console});
 const event=name=>({subscribe(fn){handlers[name]=fn;}});
 const world={getDynamicProperty:k=>properties.get(k),setDynamicProperty(){propertyWrites++;},beforeEvents:{playerBreakBlock:event('break'),playerInteractWithBlock:event('place')},afterEvents:{entitySpawn:event('spawn'),entityHitEntity:event('hit'),playerInteractWithEntity:event('interact')}};
 const blocks=new Set(['minecraft:stone','minecraft:stone_block_slab','minecraft:iron_bars','minecraft:double_plant']);
 const api={LiquidType:{Water:"Water"},world,system:{runInterval(){},runTimeout(){}},BlockTypes:{get:id=>blocks.has(id)?{}:undefined},ItemStack:class{},EquipmentSlot:{}};
 function shim(id,obj){if(!modules.has(id))modules.set(id,new vm.SyntheticModule(Object.keys(obj),function(){for(const[k,v]of Object.entries(obj))this.setExport(k,v);},{context,identifier:id}));return modules.get(id);}
 function source(id){if(!modules.has(id))modules.set(id,new vm.SourceTextModule(readFileSync(new URL(id,root),'utf8'),{context,identifier:id}));return modules.get(id);}
 const actual=new Set(['soccer/index.js','bedrock/StadiumManualProtection.js','bedrock/StadiumLayout.js','soccer/FieldRegistry.js']);
 await source('soccer/index.js').link((specifier,parent)=>{
  if(specifier==='@minecraft/server')return shim(specifier,api);
  const id=new URL(specifier,new URL(parent.identifier,root)).href.slice(root.href.length);
  if(actual.has(id))return source(id);
  if(id==='bedrock/WorldStateAdapter.js')return shim(id,{sportsWorldState:{string:(k,f)=>properties.get(k)??f,set(){propertyWrites++;}}});
  const text=readFileSync(new URL(parent.identifier,root),'utf8');
  const match=[...text.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)].find(m=>m[2]===specifier);
  const obj={};for(const entry of (match?.[1]??'').split(',').map(x=>x.trim()).filter(Boolean))obj[entry]=()=>{};
  if(id==='soccer/SoccerField.js')obj.isProtectedPitchBlock=(_d,p)=>p.x===999;
  return shim(id,obj);
 });
 await source('soccer/index.js').evaluate();
 const dim={id:dimension,getBlock(){throw Error('must not require loaded chunks');}};
 const player={hasTag:()=>false,isSneaking:false,getViewDirection:()=>({x:1,y:0,z:0}),getComponent(){inventoryWrites++;throw Error('inventory must not be touched');}};
 function breaking(pos,editor=false,d=dim){const e={player:{...player,hasTag:()=>editor},dimension:d,block:{location:pos,typeId:'minecraft:iron_bars',setType(){blockWrites++;}},cancel:false};handlers.break(e);return e.cancel;}
 function placing(pos,face='Up',id='minecraft:stone',options={}){const e={player:{...player,...options.player},block:{location:pos,dimension:options.dim??dim,typeId:options.block??'minecraft:stone',canContainLiquid:()=>options.waterlog??false,getItemStack:()=>({typeId:options.blockItem??options.block}),permutation:{getAllStates:()=>options.states??{'minecraft:vertical_half':'bottom'}},setType(){blockWrites++;}},itemStack:id?{typeId:id,amount:64}:undefined,blockFace:face,faceLocation:{x:0.5,y:options.faceY??0.75,z:0.5},isFirstEvent:options.first??true,cancel:false};handlers.place(e);assert.equal(e.itemStack?.amount,id?64:undefined);return e.cancel;}
 return {breaking,placing};
}
let {breaking,placing}=await boot();
for(const c of [main,second]){
 const at=(x,y,z)=>({x:c.x+x,y:c.y+y,z:c.z+z});
 // Actual two installation coordinates. Fences, goal glass, pole, lamp, seat, bench, chest.
 for(const p of [[36,1,0],[32,2,0],[35,4,22],[35,8,22],[18,4,27],[0,1,-25],[0,2,-28]])for(const editor of [false,true])assert.equal(breaking(at(...p),editor),true,JSON.stringify({c,p,editor}));
 for(const x of [-36,36])for(const z of [-29,29])for(const y of [0,8,10])assert.equal(breaking(at(x,y,z)),true);
 for(const p of [[37,2,0],[-37,2,0],[0,2,30],[0,2,-30],[0,-1,0],[0,11,0]])assert.equal(breaking(at(...p)),false);
 for(const [p,face]of [[[37,1,0],'West'],[[-37,1,0],'East'],[[0,1,30],'North'],[[0,1,-30],'South']]){
  for(const id of ['stone','stone_block_slab','oak_sign','wooden_door','bed','water_bucket','lava_bucket','powder_snow_bucket','tropical_fish_bucket','redstone'])
   for(const first of [true,false])assert.equal(placing(at(...p),face,'minecraft:'+id,{first,player:{hasTag:()=>true}}),true,JSON.stringify({c,p,id,first}));
 }
 assert.equal(placing(at(35,8,22)),true,'air above lamp');
 assert.equal(placing(at(18,4,27)),true,'air above seats');
 assert.equal(placing(at(0,1,26)),true,'public entrance');
 assert.equal(placing(at(36,1,0),'East','minecraft:stone',{block:'minecraft:tallgrass'}),true,'replaceable cell');
 for(const first of [true,false])for(const block of ['minecraft:short_grass','minecraft:tallgrass']) {
  assert.equal(placing(at(37,1,0),'West','minecraft:stone',{block,first}),false,'replace exterior grass, do not occupy adjacent interior');
  assert.equal(placing(at(36,1,0),'East','minecraft:stone',{block,first}),true,'replace interior grass stays blocked');
  assert.equal(placing(at(37,1,0),'West','minecraft:stone_block_slab',{block,first}),false,'slab replaces exterior grass');
 }

 assert.equal(placing(at(-38,1,0),'East','minecraft:bed'),true,'bed head crosses boundary');
 assert.equal(placing(at(-38,1,0),'East','minecraft:bed',{player:{getViewDirection:()=>({x:-1,y:0,z:0})}}),false,'bed points outside');
 assert.equal(placing(at(0,-2,0),'Up','minecraft:wooden_door'),true,'upper door crosses floor');
 assert.equal(placing(at(37,1,0),'East'),false,'fully exterior');
 assert.equal(placing(at(0,11,0),'Up'),false,'above volume');
 assert.equal(placing(at(0,10,0),'Up'),false,'placement into +11 from solid top boundary');
 assert.equal(placing(at(36,1,0),'East'),false,'placement outward from solid boundary');
 assert.equal(placing(at(0,10,0),'Up','minecraft:water_bucket'),false,'solid roof cannot waterlog, exterior destination');
 assert.equal(placing(at(36,1,0),'East','minecraft:water_bucket',{block:'minecraft:iron_bars',waterlog:true}),true,'waterlogging modifies protected fence');
 assert.equal(placing(at(36,1,0),'East','minecraft:stone_block_slab',{block:'minecraft:oak_slab',blockItem:'minecraft:wooden_slab'}),false,'different slabs cannot merge');
 assert.equal(placing(at(36,1,0),'East','minecraft:stone_block_slab',{block:'minecraft:stone_block_slab',faceY:0.75}),true,'compatible merge');
 assert.equal(placing(at(36,1,0),'East','minecraft:stone_block_slab',{block:'minecraft:stone_block_slab',faceY:0.25}),false,'side below bottom slab cannot merge');
 assert.equal(placing(at(0,10,0),'Up','minecraft:stone_block_slab',{block:'minecraft:stone_block_slab',states:{'minecraft:vertical_half':'top'}}),false,'top slab places outside above');
 assert.equal(breaking(at(0,1,0),false,{id:'minecraft:nether'}),false,'dimension isolation');
 for(const id of [null,'minecraft:stone','minecraft:water_bucket'])assert.equal(placing(at(0,2,-28),'Up',id,{block:'minecraft:ender_chest'}),false,'open personal chest');
 assert.equal(placing(at(0,2,-28),'Up','minecraft:stone',{block:'minecraft:ender_chest',player:{isSneaking:true}}),true,'sneaking attempts placement');
 for(const x of [-4,4])for(const z of [-23,23]) {
  for(const id of [null,'minecraft:stone','minecraft:water_bucket'])
   assert.equal(placing(at(x,2,z),x<0?'East':'West',id,{block:'minecraft:ender_chest'}),false,'native personal locker remains usable');
  assert.equal(placing(at(x,2,z),'Up','minecraft:stone',{block:'minecraft:ender_chest',player:{isSneaking:true}}),true,'sneaking cannot place into open locker');
  assert.equal(breaking(at(x,2,z),true),true,'open/closed lower is inside registered protection');
  assert.equal(breaking(at(x,3,z),true),true,'upper closure panel is inside registered protection');
 }
 assert.equal(placing(at(0,1,0),'Up','warland:soccer_ball'),false);
}
// Restart rebuilds FieldRegistry cache from persistent data, including pending install.
properties.set(key(dimension,second),JSON.stringify({phase:'pending',side:'north',ground:{}}));
({breaking,placing}=await boot());
assert(breaking({x:137,y:130,z:310},true));
assert(breaking({x:254,y:140,z:420},true));
// Nearby different elevations must examine every containing registry entry, never nearest centre.
const stacked={...main,y:main.y+20};
properties.set(centersKey(dimension),JSON.stringify([main,second,stacked]));
properties.set(key(dimension,stacked),JSON.stringify({phase:'installed'}));
({breaking,placing}=await boot());
assert(breaking({...stacked,y:stacked.y+8}));
assert.equal(breaking({...main,y:main.y+15}),false);
// Standalone/compact and unrelated materials retain their former rules.
properties.delete(key(dimension,second));
assert.equal(breaking({x:137,y:130,z:310}),false);
assert.equal(breaking({x:999,y:0,z:0}),true);
assert.equal(breaking({x:999,y:0,z:0},true),false);
assert.equal(placing({x:999,y:0,z:0}),true);
assert.equal(placing({x:999,y:0,z:0},'Up','minecraft:stone',{player:{hasTag:()=>true}}),false);
assert.equal(propertyWrites+inventoryWrites+blockWrites,0,'cancel only, no world/inventory changes');
console.log('Stadium manual events: both existing coordinates, inclusive bounds, external/held placement, beds/doors/buckets, chest, editor, dimension, pending/restart/stacked centres and standalone pitch policy pass. API simulated; client interaction pending.');
