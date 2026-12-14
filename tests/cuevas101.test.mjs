import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const base='packs/behavior_packs/';
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function load(name,exports,vars={}){
 const js=fs.readFileSync(base+'WARLAND_Dark_BP/scripts/'+name+'.js','utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
 return vm.runInNewContext(js+'\n;({'+exports+'})',vars);
}
test('Catálogo de equipo incluye cada prenda una vez y según su ranura',()=>{
 const slot={head:'helmet',chest:'chestplate',legs:'leggings',feet:'boots'};
 const groups=json(base+'WARLAND_BP/item_catalog/crafting_item_catalog.json')['minecraft:crafting_items_catalog'].categories[0];
 const map=new Map();
 for(const g of groups.groups)for(const k of g.items){
  assert.equal(map.has(k),false,k);map.set(k,g.group_identifier.name);
 }
 assert.equal(groups.category_name,'equipment');
 let worn=0;
 for(const pack of fs.readdirSync(base)){
  const root=base+pack+'/items/';if(!fs.existsSync(root))continue;
  for(const f of fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.json'))){
   const v=json(root+f)['minecraft:item'];if(!v)continue;
   const {identifier,menu_category}=v.description;
   const name=slot[v.components['minecraft:wearable']?.slot?.split('.').at(-1)];
   if(name){assert.equal(map.get(identifier),'minecraft:itemGroup.name.'+name,identifier);worn++}
   if(map.has(identifier)){
    assert.equal(menu_category.category,'equipment');assert.equal(menu_category.group,map.get(identifier));map.delete(identifier);
   }
  }
 }
 assert.equal(worn,36);assert.equal(map.size,0);
});
test('Remalla diagonal mantiene las tres familias de las reservas antiguas sin talar chunks ya visitados',()=>{
 const {createCaverns}=load('umbral-caverns','createCaverns');
 const env={store:{getDynamicProperty(){}},recorded:()=>false,surfaceAt:()=>({floor:72,solid:false}),hash:()=>.6,arrival:{x:99999,z:99999}};
 const cv=createCaverns(env);
 for(let i=-6;i<=6;i+=3)for(let j=-6;j<=6;j+=3){
  const prev=cv.plan(i,j),next=cv.plan(i+1,j+1);
  assert.equal(prev.kind,['garden','opal','pool'][((i-j)/3%3+3)%3]);assert.notEqual(prev.kind,next.kind);
  assert.equal(cv.plan(i+1,j),null);
 }
 assert.equal(createCaverns({...env,recorded:(x,z)=>x===12&&z===12}).plan(1,1),null);
});
const world={afterEvents:new Proxy({},{get:()=>({subscribe(){}})}),getAbsoluteTime:()=>100};
test('Una columna en preparación no tapa la vista del jugador ni altera la máscara del corazón',()=>{
 const system={currentTick:0};let pending=false;
 const {generationFogFor}=load('umbral-generation-visibility','generationFogFor',{world,system,clearSightActive:p=>p.clear,echoFogPhase:()=>12,ECHO_FOG_STEPS:12,isGenerated:(x,z)=>!pending&&x===0&&z===0});
 const p={location:{x:15.9,z:3},hasTag:()=>false};
 assert.equal(generationFogFor(p),'generation_8');
 p.clear=true;assert.equal(generationFogFor(p),'clear_generation_8');
 pending=true;assert.equal(generationFogFor(p),'generation_4');
 p.hasTag=()=>true;assert.equal(generationFogFor(p),'generation_0');
});
test('La nocturna normal conserva su reloj y la Claridad II retira solo su propia prórroga',()=>{
 const {reconcileNightVision,clearSightActive}=load('umbral-clear-sight','reconcileNightVision,clearSightActive',{world,system:{currentTick:22}});
 const effects=new Map(),props=new Map();
 const p={id:'abc',dimension:{id:'minecraft:the_end'},getDynamicProperty:k=>props.get(k),setDynamicProperty:(k,v)=>props.set(k,v),
  getEffect:k=>effects.get(k),addEffect:(k,duration,{amplifier})=>effects.set(k,{duration,amplifier}),removeEffect:k=>effects.delete(k)};
 const native={duration:640,amplifier:0};effects.set('night_vision',native);reconcileNightVision(p,100);
 assert.equal(p.getEffect('night_vision'),native);assert.equal(clearSightActive(p,100),false);
 native.duration=280;props.set('warland:clear_sight_until',560);reconcileNightVision(p,460);
 assert.equal(p.getEffect('night_vision').duration,500);
 p.getEffect('night_vision').duration=400;reconcileNightVision(p,560);
 assert.equal(p.getEffect('night_vision').duration,180);
 p.dimension.id='minecraft:overworld';reconcileNightVision(p,560);assert.equal(p.getEffect('night_vision').duration,180);
});
test('La huida rodea roca real y solo usa el suelo, sin atravesar un vacío de dos bloques',()=>{
 const logic=fs.readFileSync(base+'WARLAND_Dark_BP/scripts/cave-life.js','utf8');
 const {trail}=vm.runInNewContext(logic.slice(logic.indexOf('function foothold('),logic.indexOf('function attackHead('))+';({trail})',
  {dist:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)});
 const s={a:{x:4.5,y:1.5,z:.5},dim:{getBlock(p){const x=Math.floor(p.x),z=Math.floor(p.z);
  const y=z===0&&x===2?4:z===1?-2:0;
  return {isAir:p.y>y,isSolid:p.y<=y}}}};
 const path=trail(s,{x:.5,y:1,z:.5});
 assert.equal(path[0].x,4.5);assert.equal(path[0].z,.5);assert(path.some(p=>p.z<0));
 assert(path.every(p=>p.y===1&&p.z<1&&!(p.z===.5&&p.x===2.5)));
});
test('Solo el pie de la luz acepta los colores nuevos para aterrizar',()=>{
 const code=fs.readFileSync(base+'WARLAND_Lobby_BP/scripts/lobby-policy.js','utf8').replace(/\bexport /g,'');
 const valid=vm.runInNewContext(code+';safeArrival');
 const at={x:1240.5,y:72,z:-1367.5};
 for(const hue of ['white','light_blue','cyan','blue','purple','gray','black','orange','magenta','red','yellow']){
  const dim={getBlock:p=>({typeId:'minecraft:'+hue+'_stained_glass',isAir:p.y>71})};
  assert(valid(dim,at));assert.equal(valid(dim,{...at,x:-1240.5}),hue==='white');
 }
 assert.equal(valid({getBlock:()=>({typeId:'minecraft:air',isAir:true})},at),false);
});
test('Explorar cuevas serializa las visitas, renueva una reserva bloqueada y suelta el área al salir',async()=>{
 const src=fs.readFileSync(base+'WARLAND_Dark_BP/scripts/terrain.js','utf8');
 const entry=src.substring(src.indexOf('let previewQueue=')).replace(/\bexport /g,'');
 const cells=[],reservations=[];let active=0;
 const dim={
  isChunkLoaded:()=>reservations.length>1,
  runCommand(cmd){
   if(cmd.startsWith('tickingarea remove')){active=0;return {successCount:1}}
   assert.equal(active,0);active=1;reservations.push(cmd);return {successCount:1};
  },
  getBlock:({y})=>({typeId:'rock',isAir:y>55})
 };
 const site={x:0,z:0,top:55};
 const testLoad=vm.runInNewContext(entry+';prepareCavern',{
  system:{runTimeout:f=>queueMicrotask(f)},console:{warn(){}},
  world:{getDimension:()=>dim},DIM:'the_end',caverns:{plan:()=>site,saved:()=>site},
  ensureChunk:(x,z)=>{assert(active&&dim.isChunkLoaded());cells.push([x,z])},
  localToWorld:(s,x,z)=>({x,z}),naturalGround:id=>id==='rock'
 });
 const pos={x:10,z:5};
 const visits=await Promise.all([testLoad(pos,'garden'),testLoad(pos,'pool')]);
 assert.equal(reservations.length,3);assert.equal(cells.length,162);assert.equal(active,0);
 assert(visits.every(v=>v.location.y===56));
});
