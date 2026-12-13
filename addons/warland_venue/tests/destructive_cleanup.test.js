import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {cleanupDecision} from '../src/core/Transaction.js';
import {Journal} from '../src/core/Persistence.js';
import {assertState} from '../src/core/Rules.js';
import {initialState,keyOf} from '../src/core/Types.js';
import {IDS} from '../src/config/Constants.js';
import {applyFormationProgress} from '../src/core/FormationProgress.js';
import {formationContactTick,formationCameraReleaseTick} from '../src/events/meteor/ImpactFormation.js';

const air={type:'minecraft:air',states:{}};
const log={type:'minecraft:oak_log',states:{pillar_axis:'y'}};
const leaf={type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}};
const bricks={type:'minecraft:brick_block',states:{}};
const water={type:'minecraft:water',states:{liquid_depth:0}};
const lava={type:'minecraft:lava',states:{liquid_depth:0}};
const rock={type:IDS.rock,states:{[IDS.slot]:1}};
const core={type:IDS.core,states:{[IDS.slot]:1,[IDS.open]:false}};
const center={x:0,y:64,z:0};
const cell=(before,restoreOnCleanup=false,after=rock)=>({p:{...center},before,after,kind:'meteor',touched:true,
  ...(restoreOnCleanup===undefined?{}:{restoreOnCleanup})});

function event(phase,cells=[]){
 const now=Date.now();
 return {id:'destructive_cleanup',type:'meteor',slot:1,center:{...center},dimension:'minecraft:overworld',phase,
  createdAt:now,short:true,clue:{x:0,z:0},cells,cursor:0,pendingEnd:0,cleanupCursor:0,
  hadImpact:false,hadWrites:false,deadline:now+120000,adaptiveTerrain:true,impactV3:true,
  presentationV2:true,terrainPolicy:'body_on_surface',visualOffsetY:6};
}

test('Destrucción aprobada: limpieza elimina el cuerpo propio sin reconstruir tronco, hoja ni ladrillo',()=>{
 for(const before of [log,leaf,bricks]){
  const destructive=cell(before),original=structuredClone(destructive);
  assert.equal(cleanupDecision(destructive,rock,1,false,'dry',true),'remove',before.type);
  assert.deepEqual(destructive,original,'La limpieza no borra el estado previo necesario para rollback');
  assert.equal(cleanupDecision({...destructive,restoreOnCleanup:true},rock,1,false,'dry',true),'restore');
 }
});

test('Antes del sellado: rollback restaura el before real aunque la limpieza posterior sea destructiva',()=>{
 for(const before of [log,leaf,bricks,water,lava])for(const after of [rock,core]){
  const c=cell(before,false,after);
  assert.equal(cleanupDecision(c,after,1,true,'dry',true),'restore');
  assert.equal(cleanupDecision(c,before,1,true,'dry',true),'skip','No repite una restauración ya confirmada');
 }
});

test('Mineral extraído e inundación: no reaparece mineral ni se elimina agua o lava actuales',()=>{
 const mined=cell(bricks,false,core);
 assert.equal(cleanupDecision(mined,air,1,false,'dry',true),'skip');
 for(const current of [water,lava,{...water,type:'minecraft:flowing_water',states:{liquid_depth:5}},
  {...lava,type:'minecraft:flowing_lava',states:{liquid_depth:4}}]){
  assert.equal(cleanupDecision(mined,current,1,false,'dry',true),'skip');
  assert.equal(cleanupDecision(mined,current,1,true,'dry',true),'skip','Rollback tampoco sustituye un líquido actual');
 }
 for(const before of [water,lava]){
  const submerged=cell(before,true,core);
  assert.equal(cleanupDecision(submerged,core,1,false,'dry',true),'restore','El cuerpo propio repone su líquido previo');
  assert.equal(cleanupDecision(submerged,air,1,false,'dry',true),'skip','Un núcleo ya minado no se repone');
 }
});

test('Destrucción limitada: bloque ajeno y roca de otro slot siguen requiriendo conciliación',()=>{
 const c=cell(log);
 for(const current of [{type:'minecraft:chest',states:{},protected:true},bricks,
  {type:'other_addon:meteor_rock',states:{}},{type:IDS.rock,states:{[IDS.slot]:0}}]){
  for(const rollback of [false,true])assert.equal(cleanupDecision(c,current,1,rollback,'dry',true),'conflict');
 }
});

test('Compatibilidad persistida: true, false y ausencia de restoreOnCleanup conservan su significado',()=>{
 const store={values:new Map(),getDynamicProperty(k){return this.values.get(k);},setDynamicProperty(k,v){this.values.set(k,v);}};
 const cells=[cell(log,true),cell(bricks,false),cell(log)];delete cells[2].restoreOnCleanup;
 cells.forEach((c,i)=>{c.p.x=i;});
 const state=initialState();state.event=event('rollback',cells);state.event.hadWrites=true;
 const journal=new Journal(store,assertState);journal.write(state);
 const restored=journal.read().event.cells;
 assert.equal(restored[0].restoreOnCleanup,true);assert.equal(restored[1].restoreOnCleanup,false);
 assert.equal(Object.hasOwn(restored[2],'restoreOnCleanup'),false,'No migrar la política de un evento ya guardado');
 assert.deepEqual(restored.map(c=>cleanupDecision(c,rock,1,false,'dry',true)),['restore','remove','remove']);
 assert.deepEqual(restored.map(c=>cleanupDecision(c,rock,1,true,'dry',true)),['restore','restore','restore']);
});

// Motor mínimo: Venue, el plan, el journal y las decisiones de transacción son reales.
// Los dobles solo sustituyen Bedrock, presentación y comprobaciones de ocupación.
const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export class Player {}
export const BlockPermutation={resolve:(type,states)=>({type,states})};
export const system={currentTick:40,run:fn=>fn()};
export const world={store:new Map(),blocks:new Map(),messages:[],
 getDynamicProperty(k){return this.store.get(k);},setDynamicProperty(k,v){this.store.set(k,v);},
 getAllPlayers(){return [];},sendMessage(message){this.messages.push(message);},
 getDimension(){return {heightRange:{min:-64,max:320},isChunkLoaded:()=>true};}
};
`);
const port=data(`
import {world} from ${JSON.stringify(engine)};
const key=p=>[p.x,p.y,p.z].join(',');
export class WorldPort {
 writes=[];loads=0;unloads=0;
 budget={remaining:32,reset(){this.remaining=32;},take(n=1){if(this.remaining<n)throw Error('Presupuesto excedido');this.remaining-=n;}};
 dimension(){return world.getDimension();}
 async load(){this.loads++;} unload(){this.unloads++;} removeVisual(){}
 topmost(_dimension,p){this.budget.take();return {p:{x:p.x,y:63,z:p.z},value:{type:'minecraft:stone',states:{}}};}
 read(_dimension,p){this.budget.take();return world.blocks.get(key(p))??{type:p.y<64?'minecraft:stone':'minecraft:air',states:{}};}
 guardWrite(){this.budget.take(6);}
 write(_dimension,p,value){this.budget.take();this.writes.push({p:{...p},value:structuredClone(value)});world.blocks.set(key(p),structuredClone(value));}
}
`);
const presentation=data('export function finishSceneCamera(){} export function visualSettled(){return true;} export function prepareFormationVisual(){return true;} export function clearCameras(){} export function stopPresentation(){} export function tickCameras(){} export function tickVisual(){} export function ambient(){} export function impactSound(){} export function nearby(){return [];} export function isCameraActive(){return false;} export function completeVisual(){return true;} export function spawnVisual(){throw Error("La prueba no inicia caída");}');
const impact=data('export function applyImpact(){} export function ownImpactDamage(){return false;} export function protectImpactFall(){} export function tickImpactFalls(){}');
const occupants=data(`import {world} from ${JSON.stringify(engine)};export function clearConstruction(){return true;} export function cleanupCellClear(){return true;} export function cleanupSupportSafe(){return true;} export function protectCleanupSupport(){} export function excavationSupportSafe(){return Object.hasOwn(world,'supportSafeResult')?world.supportSafeResult:true;}`);
const inventory=data('export function tickImpactInventory(){}');
const permissions=data('export function isVenueOperator(){return true;}');
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/src/bedrock/Venue.js')){
  const url={'./WorldPort.js':port,'./Presentation.js':presentation,'./Impact.js':impact,
   './Occupants.js':occupants,'./InventoryImpact.js':inventory,'./Permissions.js':permissions}[specifier];
  if(url)return {url,shortCircuit:true};
 }
 return next(specifier,context);
}});
const {world,system}=await import('@minecraft/server');
const {Venue}=await import('../src/bedrock/Venue.js');

test('Venue real: scan persiste destrucción por celda y recarga antes de sealed restaura un lote incierto',async()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();system.currentTick=40;
  const originals=new Map([['0,64,0',log],['0,65,0',bricks],['1,64,0',leaf],['0,66,0',water]]);
  for(const [key,value] of originals)world.blocks.set(key,structuredClone(value));
  const v=new Venue();v.state.event=event('survey');
  v.tick();await Promise.resolve();await Promise.resolve();
  for(let i=0;i<500&&v.state.event?.phase==='survey';i++){system.currentTick++;v.tick();}
  assert.equal(v.fault,undefined);assert.equal(v.state.event?.phase,'ready');
  const saved=new Journal(world,assertState).read().event;
  assert.equal(saved.center.y,64,'Los obstáculos no levantan el relieve de referencia');
  const affected=[...originals].map(([key,before])=>{
   const c=saved.cells.find(c=>keyOf(c.p)===key);assert.ok(c,`Falta celda del cuerpo en ${key}`);
   assert.deepEqual(c.before,before,'El journal debe conservar el bloque real, no sustituir before por aire');
   assert.equal(c.restoreOnCleanup,before.type===water.type,`${key}: solo líquido se repone en limpieza normal`);
   return c;
  });
  assert.equal(v.port.writes.length,0,'El sondeo no modifica el terreno');
  // Corte tras escribir un lote, antes de confirmar su cursor y antes del sellado.
  saved.phase='building';saved.cells=affected;saved.cursor=0;saved.pendingEnd=affected.length;saved.hadWrites=true;
  for(const c of affected){delete c.touched;world.blocks.set(keyOf(c.p),structuredClone(c.after));}
  const state=initialState();state.event=saved;new Journal(world,assertState).write(state);
  const recovered=new Venue();assert.equal(recovered.state.event.phase,'rollback');
  assert.equal(recovered.state.event.hadImpact,false);assert.ok(recovered.state.event.cells.every(c=>c.touched));
  system.currentTick=1000;recovered.tick();await Promise.resolve();await Promise.resolve();
  for(let i=0;i<10&&recovered.state.event;i++){system.currentTick++;recovered.tick();}
  assert.equal(recovered.fault,undefined);assert.equal(recovered.state.event,undefined);
  assert.equal(recovered.port.writes.length,affected.length);
  for(const [key,before] of originals)assert.deepEqual(world.blocks.get(key),before,`Rollback debe restaurar ${key}`);
  assert.ok(recovered.port.writes.every(w=>originals.has(keyOf(w.p))),'No modifica suelo ni celdas ajenas');
  assert.equal(new Journal(world,assertState).read().event,undefined,'La recuperación terminada queda persistida');
 }finally{console.warn=warn;}
});

test('Cráter: el intento durable incluye solo la celda inspeccionada; rollback no recrea mineral quitado por otro',async()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();system.currentTick=50;
  const ore={type:'minecraft:diamond_ore',states:{}},stone={type:'minecraft:stone',states:{}},gold={type:'minecraft:gold_ore',states:{}};
  const records=[ore,stone,gold].map((before,x)=>({p:{x,y:63,z:0},before,after:x===2?rock:air,kind:x===2?'meteor':'excavate',restoreOnCleanup:false}));
  world.blocks.set('0,63,0',air);world.blocks.set('1,63,0',stone);world.blocks.set('2,63,0',gold);
  const v=new Venue();const e=event('building',records);e.adaptiveCrater=true;v.state.event=e;
  const guard=v.port.guardWrite.bind(v.port);v.port.guardWrite=(_e,p,current)=>{if(p.x===2)throw Error('Guardia antes de declarar intento');guard(_e,p,current);};
  assert.throws(()=>v.build(e),/Guardia antes de declarar intento/);
  const durable=new Journal(world,assertState).read();assert.equal(durable.event.pendingEnd,2);assert.equal(durable.event.cursor,1);
  assert.deepEqual(durable.event.cells[0].before,air,'El hueco ajeno debe quedar registrado antes de continuar');
  assert.equal(durable.event.cells[2].touched,undefined,'La celda rechazada por guardia no se atribuye al evento');
  const recovered=new Venue();assert.equal(recovered.state.event.phase,'rollback');
  system.currentTick=80;recovered.tick();await Promise.resolve();await Promise.resolve();
  for(let i=0;i<12&&recovered.state.event;i++){system.currentTick++;recovered.tick();}
  assert.equal(recovered.fault,undefined);assert.equal(recovered.state.event,undefined);
  assert.deepEqual(world.blocks.get('0,63,0'),air);assert.deepEqual(world.blocks.get('1,63,0'),stone);assert.deepEqual(world.blocks.get('2,63,0'),gold);
 }finally{console.warn=warn;}
});

test('Cráter mojado real: limpieza usa cleanupTarget y deja agua sobre el antiguo lecho, sin reconstruir piedra',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();
  const c={p:{x:0,y:63,z:0},before:{type:'minecraft:stone',states:{}},after:rock,kind:'meteor',touched:true,restoreOnCleanup:false,cleanupTarget:water};
  const v=new Venue(),e=event('cleaning',[c]);e.adaptiveCrater=true;e.hadImpact=true;e.hadWrites=true;e.cursor=1;e.pendingEnd=1;
  e.impactAt=e.createdAt;e.sealUntil=e.createdAt+100;e.expiresAt=e.createdAt+1000;
  v.state.event=e;world.blocks.set('0,63,0',rock);v.cleanup(e);
  assert.equal(v.state.event,undefined);assert.deepEqual(world.blocks.get('0,63,0'),water);
  assert.equal(v.port.writes.length,1);assert.deepEqual(v.port.writes[0].value,water);
 }finally{console.warn=warn;}
});

test('Formación real: escribe un obstáculo al contacto previo al impacto; reiniciar recupera ese bloque',async()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();world.messages.length=0;
  const c={p:{x:0,y:84,z:0},before:log,after:air,kind:'excavate',restoreOnCleanup:false};
  world.blocks.set(keyOf(c.p),log);
  const v=new Venue(),e=event('falling',[c]);Object.assign(e,{adaptiveCrater:true,formationV2:true,sceneWarmupTicks:40,fallHeight:120,visualTick:0});v.state.event=e;v.save();
  const contact=formationContactTick({p:{x:0,y:20,z:0}},e);assert.ok(contact<100);
  system.currentTick=contact-1;v.fall(e);assert.equal(v.port.writes.length,0);
  system.currentTick=contact;v.fall(e);assert.equal(e.phase,'falling');assert.equal(e.cursor,1);assert.deepEqual(world.blocks.get(keyOf(c.p)),air);
  const durable=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read();assert.equal(durable.event.cursor,1);assert.deepEqual(durable.event.cells[0].before,log);
  const recovered=new Venue();assert.equal(recovered.state.event.phase,'rollback');
  system.currentTick=120;recovered.tick();await Promise.resolve();await Promise.resolve();
  for(let i=0;i<8&&recovered.state.event;i++){system.currentTick++;recovered.tick();}
  assert.equal(recovered.state.event,undefined);assert.deepEqual(world.blocks.get(keyOf(c.p)),log);
  assert.equal(world.messages.filter(s=>s.includes('ha impactado')).length,0);
 }finally{console.warn=warn;}
});

test('Formación real: coordenadas aproximadas se anuncian una vez al devolver cámara aunque quede cola',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();world.messages.length=0;
  const cells=Array.from({length:20},(_,x)=>({p:{x:x%5,y:64+Math.floor(x/5),z:0},before:air,after:rock,kind:'meteor',restoreOnCleanup:false}));
  const v=new Venue(),e=event('building',cells);Object.assign(e,{adaptiveCrater:true,formationV2:true,sceneWarmupTicks:40,visualTick:0});v.state.event=e;v.save();
  system.currentTick=formationCameraReleaseTick(e);v.build(e);
  assert.equal(e.phase,'building');assert.ok(e.cursor<cells.length);assert.equal(e.clueAnnounced,true);
  assert.equal(world.messages.filter(s=>s.includes('ha impactado')).length,1);
  v.port.budget.reset();system.currentTick++;v.build(e);assert.equal(world.messages.filter(s=>s.includes('ha impactado')).length,1);
 }finally{console.warn=warn;}
});

test('Formación real: una roca aparecida tras sondeo no se adopta como escritura propia',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();
  const c={p:{...center},before:air,after:rock,kind:'meteor'};world.blocks.set(keyOf(center),rock);
  const v=new Venue(),e=event('building',[c]);Object.assign(e,{adaptiveCrater:true,formationV2:true,visualTick:system.currentTick});v.state.event=e;v.save();v.build(e);
  assert.equal(e.phase,'conflict');assert.equal(c.touched,undefined);assert.equal(e.pendingEnd,0);assert.equal(v.port.writes.length,0);
 }finally{console.warn=warn;}
});
test('Formación real: un readback interrumpido reconcilia la roca con intención ya confirmada',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();
  const c={p:{...center},before:air,after:rock,kind:'meteor'};
  const v=new Venue(),e=event('building',[c]);Object.assign(e,{adaptiveCrater:true,formationV2:true,visualTick:system.currentTick});v.state.event=e;v.save();
  const read=v.port.read.bind(v.port);let calls=0;
  v.port.read=(d,p)=>{if(++calls===2)throw Error('Chunk descargado en readback');return read(d,p);};
  assert.throws(()=>v.build(e),/readback/);assert.equal(e.cursor,0);assert.equal(e.pendingEnd,1);assert.equal(v.port.writes.length,1);
  v.port.read=read;v.port.budget.reset();v.build(e);
  assert.equal(e.phase,'building');assert.equal(e.cursor,1);assert.equal(c.touched,true);assert.equal(v.port.writes.length,1,'No repite la escritura ya conciliada');
 }finally{console.warn=warn;}
});

test('Anillo: la retirada confirmada conserva la cicatriz y cambios ajenos; rollback restaura el suelo',()=>{
 const basalt={type:'minecraft:basalt',states:{pillar_axis:'y'}},stone={type:'minecraft:stone',states:{}};
 const c={p:{...center},before:stone,after:basalt,kind:'decoration',restoreOnCleanup:false,touched:true};
 for(const current of [basalt,air,bricks])assert.equal(cleanupDecision(c,current,1,false,'dry',true,true,true),'skip');
 assert.equal(cleanupDecision(c,basalt,1,true,'dry',true,true,true),'restore');
 assert.equal(cleanupDecision(c,bricks,1,true,'dry',true,true,true),'conflict');
 assert.equal(cleanupDecision(c,basalt,1,false,'dry',true,true,false),'conflict','No cambiar diarios viejos');
});
test('Formación real: rebase de hoja y pausa por presupuesto conservan un delta legible y recuperable',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  world.store.clear();world.blocks.clear();world.supportSafeResult=undefined;
  const current={...leaf,states:{...leaf.states,update_bit:true}};
  const c={p:{...center},before:leaf,after:air,kind:'excavate'};world.blocks.set(keyOf(center),current);
  const v=new Venue(),e=event('building',[c]);Object.assign(e,{adaptiveCrater:true,formationV2:true,visualTick:system.currentTick});v.state.event=e;v.save();v.build(e);
  assert.equal(e.cursor,0);assert.equal(e.pendingEnd,1);assert.equal(v.port.writes.length,0);
  const got=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read();assert.deepEqual(got.event.cells[0].before,current);
  const recovered=new Venue();assert.equal(recovered.fault,undefined);assert.equal(recovered.state.event.phase,'rollback');
  recovered.cleanup(recovered.state.event);assert.equal(recovered.state.event,undefined);assert.equal(recovered.port.writes.length,0);
 }finally{delete world.supportSafeResult;console.warn=warn;}
});
test('Formación real: aire/líquido con intención previa conserva suelo original tras readback interrumpido',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  const stone={type:'minecraft:stone',states:{}};
  for(const [after,current] of [[air,air],[water,water],[water,{type:'minecraft:flowing_water',states:{liquid_depth:4}}]]){
   world.store.clear();world.blocks.clear();world.blocks.set(keyOf(center),stone);
   const c={p:{...center},before:stone,after,kind:'excavate'};
   const v=new Venue(),e=event('building',[c]);Object.assign(e,{adaptiveCrater:true,formationV2:true,visualTick:system.currentTick});v.state.event=e;v.save();
   const read=v.port.read.bind(v.port);let calls=0;
   v.port.read=(d,p)=>{if(++calls===2)throw Error('Readback interrumpido');return read(d,p);};
   assert.throws(()=>v.build(e),/Readback/);assert.equal(e.pendingEnd,1);world.blocks.set(keyOf(center),current);
   v.port.read=read;v.port.budget.reset();v.build(e);
   assert.equal(e.cursor,1);assert.deepEqual(c.before,stone,'La escritura confirmada no se confunde con un hueco ajeno');
   const recovered=new Venue();recovered.cleanup(recovered.state.event);
   assert.equal(recovered.state.event,undefined);assert.deepEqual(world.blocks.get(keyOf(center)),stone);
  }
 }finally{console.warn=warn;}
});
test('Copa: rollback restaura hojas excavadas confirmadas; no repone decadencia ajena ni intento incierto',()=>{
 const c={p:{...center},before:leaf,after:air,kind:'excavate',touched:true};
 assert.equal(cleanupDecision(c,air,1,true,'dry',true,true,true,true),'restore');
 assert.equal(cleanupDecision(c,air,1,false,'dry',true,true,true,true),'skip');
 assert.equal(cleanupDecision(c,air,1,true,'dry',true,true,true,false),'skip','touched por sí solo no acredita confirmación');
 assert.equal(cleanupDecision({...c,before:air},air,1,true,'dry',true,true,true,true),'skip','El rebase protege el hueco ajeno');
 assert.equal(cleanupDecision(c,air,1,true,'dry',true,true,false,true),'skip','La ruta guardada anterior se conserva');
});
