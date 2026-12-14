import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Journal} from '../src/core/Persistence.js';
import {assertState} from '../src/core/Rules.js';
import {initialState} from '../src/core/Types.js';
import {applyFormationProgress} from '../src/core/FormationProgress.js';
import {prepareClearPlan} from '../src/core/FluidHandoff.js';
import {prepareGroupedClearPlan} from '../src/core/GroupedClear.js';
import {IDS,LIMITS} from '../src/config/Constants.js';
import {MSG} from '../src/config/Messages.js';

const data=code=>'data:text/javascript,'+encodeURIComponent(code);
const engine=data(`
export class Player {constructor(){this.id='ocupante-quieto';this.messages=[];}sendMessage(text){this.messages.push(text);}}
export const BlockPermutation={resolve(){throw Error('Esta prueba no debe escribir bloques');}};
export const system={currentTick:40,run(fn){fn();}};
const signal=()=>({subscribe(fn){this.fn=fn;}});
export const world={beforeEvents:{entityHurt:signal(),playerBreakBlock:signal(),playerInteractWithBlock:signal()},afterEvents:{playerPlaceBlock:signal()},store:new Map(),players:[],presentation:{clears:0,stops:0},
 getDynamicProperty(k){return this.store.get(k);},setDynamicProperty(k,v){this.store.set(k,v);},
 getAllPlayers(){return this.players;},sendMessage(){},
 getDimension(){return {heightRange:{min:-64,max:320},isChunkLoaded(){return true;}};}
};
`);
const port=data(`
import {world} from ${JSON.stringify(engine)};
export class WorldPort {
 loads=0;unloads=0;visualRemovals=0;occupiedChecks=0;reads=0;writes=0;fills=[];
 budget={remaining:32,reset(limit=32){this.remaining=limit;},take(n=1){if(this.remaining<n)throw Error('Presupuesto');this.remaining-=n;}};
 dimension(){return world.getDimension();}
 withReadCache(work){this.cacheScope=true;try{return work();}finally{this.cacheScope=false;}}
 async load(){this.loads++;}
 unload(){this.unloads++;}
 removeVisual(e){world.onRemoveVisual?.(e);this.visualRemovals++;}
 occupied(){this.occupiedChecks++;return true;}
 read(_dimension,p){this.reads++;this.budget.take();return world.blocks?.get(JSON.stringify(p))??world.currentBlock??{type:'warland_meteor:rock',states:{'warland_meteor:slot':1}};}
 guardWrite(e,p,current){this.budget.take(6);world.onGuard?.(e,p,current);}
 write(_dimension,p,value){if(!world.allowWrites)throw Error('No debe modificar bloques');world.onWrite?.(p,value);this.writes++;this.budget.take();if(world.blocks)world.blocks.set(JSON.stringify(p),value);else world.currentBlock=value;}
 fillClear(e,entries,target){if(!world.allowWrites)throw Error('No debe modificar bloques');this.budget.take();this.fills.push(entries.map(x=>x.index));if(world.onFill)return world.onFill(e,entries,target);for(const entry of entries)world.blocks.set(JSON.stringify(entry.p),target);this.writes+=entries.length;return entries.map(x=>x.p);}
}
`);
const presentation=data(`
import {world} from ${JSON.stringify(engine)};
export function clearCameras(){world.presentation.clears++;}
export function finishSceneCamera(){world.presentation.finish=(world.presentation.finish??0)+1;}
export function visualSettled(){return true;} export function prepareFormationVisual(){return world.coverageReady??true;}
export function stopPresentation(){world.presentation.stops++;clearCameras();}
export function tickCameras(){} export function tickVisual(){} export function ambient(){} export function impactSound(){}
export function nearby(){return [];} export function isCameraActive(p){return !!p.camera;} export function completeVisual(e){world.onCompleteVisual?.(e);return world.handoffReady??true;}
export function spawnVisual(e){world.onSpawnVisual?.(e);world.presentation.spawns=(world.presentation.spawns??0)+1;return {id:'actor-de-prueba'};}
`);
const impact=data(`import {world} from ${JSON.stringify(engine)}; export function applyImpact(e){world.impactCalls=(world.impactCalls??0)+1;world.onImpact?.(e);} export function ownImpactDamage(e){return !!e.own;} export function protectImpactFall(){} export function tickImpactFalls(){}`);
const occupants=data(`import {world} from ${JSON.stringify(engine)}; export function clearConstruction(e,port,knockback,count){if(world.onOccupants)return world.onOccupants(e,count);if(world.allowWrites)return true;throw Error("Cancelar no debe construir");} export function cleanupCellClear(){return world.allowCleanup??false;} export function cleanupSupportSafe(){return true;} export function protectCleanupSupport(){} export function excavationSupportSafe(e,port,p,target){if(e.groupedClear)port.budget.take();return world.onSupport?.(e,port,p,target)??true;}`);
const inventory=data('export function tickImpactInventory(){}');
const permissions=data('export function isVenueOperator(){return true;}');
registerHooks({resolve(specifier,context,next){
  if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
  if(context.parentURL?.endsWith('/src/bedrock/Venue.js')){
    const replacement={'./WorldPort.js':port,'./Presentation.js':presentation,'./Impact.js':impact,
      './Occupants.js':occupants,'./InventoryImpact.js':inventory,'./Permissions.js':permissions}[specifier];
    if(replacement)return {url:replacement,shortCircuit:true};
  }
  return next(specifier,context);
}});
const {world,system,Player}=await import('@minecraft/server');
const {Venue}=await import('../src/bedrock/Venue.js');
function event(phase){
  const now=Date.now();
  return {id:'meteor_cancel',type:'meteor',slot:1,center:{x:100,y:64,z:100},dimension:'minecraft:overworld',phase,
    createdAt:now,short:true,clue:{x:100,z:100},cells:[],cursor:0,pendingEnd:0,cleanupCursor:0,
    hadImpact:false,hadWrites:false,deadline:now+120000,impactV3:true,presentationV2:true,
    ...(phase==='falling'?{visualId:'actor-preexistente',visualTick:0}:{})};
}
function reset(){world.store.clear();world.players=[new Player()];world.presentation={clears:0,stops:0};world.currentBlock=undefined;world.allowWrites=false;world.onWrite=undefined;system.currentTick=40;
 for(const key of ['blocks','onRemoveVisual','onCompleteVisual','onSpawnVisual','handoffReady','impactCalls','onImpact','onOccupants','onFill','onGuard','onSupport','allowCleanup'])delete world[key];}

test('Venue real: cancelar o recargar sin escrituras termina; restaurar sólido solo espera la celda ocupada',async()=>{
  const warn=console.warn;console.warn=()=>{};
  try{
    for(const phase of ['survey','falling'])for(const reloaded of [false,true]){
      reset();const e=event(phase);let v;
      if(reloaded){
        const state=initialState();state.event=e;
        new Journal(world,assertState).write(state);v=new Venue();
        assert.equal(v.state.event.phase,'rollback','La recarga no reanuda caída ni sondeo');
      }else{
        v=new Venue();v.state.event=e;v.cancel();
        assert.equal(v.state.event.phase,'rollback');assert.equal(world.presentation.stops,1);
      }
      v.tick();
      assert.equal(v.state.event,undefined,`${phase}, recarga=${reloaded}: no hay nada que restaurar`);
      assert.equal(v.port.loads,0,'No hace falta cargar terreno para retirar un evento sin escrituras');
      assert.equal(v.port.occupiedChecks,0,'Un ocupante no debe bloquear una retirada sin bloques propios');
      assert.equal(v.port.reads,0);assert.equal(v.port.writes,0);
      assert.ok(v.port.visualRemovals>=1);assert.ok(world.presentation.clears>=2);
      assert.equal(world.presentation.spawns??0,0,'Cancelar no debe volver a lanzar');
      assert.equal(new Journal(world,assertState).read().event,undefined,'El cierre queda persistido');
    }
    reset();const v=new Venue(),e=event('building');
    e.cells=[{p:{...e.center},before:{type:'minecraft:stone',states:{}},
      after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor',touched:true}];
    e.hadWrites=true;e.cursor=1;e.pendingEnd=1;v.state.event=e;v.cancel();
    v.tick();await Promise.resolve();await Promise.resolve();system.currentTick=41;v.tick();
    assert.equal(v.state.event,e);assert.equal(e.phase,'rollback');
    assert.equal(v.port.loads,1,'Con bloques propios la recuperación sí necesita su región');
    assert.equal(v.port.occupiedChecks,0,'No consulta la antigua prohibición por cercanía');assert.equal(v.port.unloads,0);
    assert.equal(v.port.reads,1);assert.equal(v.port.writes,0);
    assert.match(e.reason,/celda que debe restaurarse está ocupada/);
  }finally{console.warn=warn;}
});
test('Venue real: búsqueda lejana carga una escena, revalida distancia y deja de buscar al iniciar una caída',async()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  for(const approach of [false,true]){
   reset();const p=world.players[0];p.dimension={id:'minecraft:overworld'};p.location={x:0,y:64,z:0};
   const v=new Venue();v.state.settings.enabled=true;v.state.settings.crater=true;
   const fixed={center:{x:30,y:64,z:30},dimension:'minecraft:overworld',authorizedBy:'test'};v.state.settings.site=fixed;
   v.startRandom();assert.equal(v.isSearching(),true);v.tick();const e=v.state.event;
   assert.equal(e.randomMode,'distant');assert.equal(e.terrainPolicy,'body_on_surface');assert.equal(v.state.settings.site,fixed);
   const distance=Math.hypot(e.center.x,e.center.z);assert.ok(distance>=128&&distance<=256);
   v.tick();await Promise.resolve();await Promise.resolve();assert.equal(v.port.loads,1);
   e.phase='ready';system.currentTick=41;if(approach)p.location={...e.center};v.tick();
   if(approach){assert.equal(v.state.event,undefined);assert.ok(v.searchToken());assert.equal(world.presentation.spawns??0,0);assert.equal(v.port.unloads,1);}
   else{assert.equal(e.phase,'falling');assert.equal(v.searchToken(),undefined);assert.equal(world.presentation.spawns,1);}
   v.cancel();assert.equal(v.searchToken(),undefined);
  }
 }finally{console.warn=warn;}
});
test('Venue real: hoja natural desaparecida confirma el nuevo before en journal ANTES de escribir; no adopta cofres',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  for(const type of ['minecraft:air','minecraft:chest']){
   reset();const v=new Venue(),e=event('building');e.terrainPolicy='body_on_surface';world.allowWrites=true;
   world.currentBlock={type,states:{}};
   const leaf={type:'minecraft:oak_leaves',states:{persistent_bit:false,update_bit:false}};
   e.cells=[{p:{...e.center},before:leaf,after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor',restoreOnCleanup:true}];v.state.event=e;
   let inspected=0;world.onWrite=()=>{inspected++;const saved=new Journal(world,assertState).read();
    assert.equal(saved.event.cells[0].before.type,'minecraft:air');assert.equal(saved.event.pendingEnd,1);assert.equal(saved.event.cursor,0);
   };
   v.build(e);
   if(type==='minecraft:air'){assert.equal(inspected,1);assert.equal(v.port.writes,1);assert.equal(e.cells[0].before.type,'minecraft:air');}
   else{assert.equal(inspected,0);assert.equal(v.port.writes,0);assert.equal(e.phase,'conflict');assert.equal(e.cells[0].before,leaf);}
  }
 }finally{console.warn=warn;reset();}
});

const readFormationJournal=()=>new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read();
function contactEvent(phase,cells,bodyEnd,gates){
 const e={...event(phase),adaptiveTerrain:true,adaptiveCrater:true,formationV2:true,contactDestruction:true,
  terrainPolicy:'body_on_surface',sceneWarmupTicks:40,fallHeight:120,visualOffsetY:6,
  sceneElapsed:0,visualComplete:false,cells,contactPlan:{bodyEnd,gates}};
 return e;
}

test('Venue contacto: un ocupante detiene el reloj; intención de daño único queda guardada antes de consultarlo',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),position={x:100,y:64,z:100};world.allowWrites=true;
  const cell={p:position,before:{type:'minecraft:air',states:{}},after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor'};
  const e=contactEvent('falling',[cell],1,[{tick:91,end:1}]);e.sceneElapsed=90;v.state.event=e;v.save();
  world.blocks=new Map([[JSON.stringify(position),cell.before]]);let calls=0;
  world.onImpact=()=>{
   const saved=readFormationJournal().event;
   assert.equal(saved.impactApplied,true,'La intención precede al efecto externo');assert.equal(saved.contactImpactTick,40);
   assert.equal(saved.hadImpact,false);assert.equal(saved.cursor,0);assert.equal(saved.sceneElapsed,90);
  };
  world.onOccupants=()=>{calls++;assert.equal(world.impactCalls,1,'El primer daño precede a la espera por ocupación');return false;};
  for(let tick=40;tick<=42;tick++){
   system.currentTick=tick;v.port.budget.reset();v.fall(e);
   assert.equal(e.sceneElapsed,90);assert.equal(e.cursor,0);assert.equal(e.phase,'falling');assert.equal(e.hadImpact,false);
  }
  assert.equal(calls,3);assert.equal(world.impactCalls,1);assert.equal(v.port.writes,0);
  world.onOccupants=()=>true;system.currentTick=43;v.port.budget.reset();v.fall(e);
  assert.equal(e.cursor,1);assert.equal(e.sceneElapsed,91);assert.equal(world.impactCalls,1);assert.equal(v.port.writes,1);
  assert.equal(e.hadImpact,false);assert.equal(readFormationJournal().event.impactApplied,true);
 }finally{console.warn=warn;reset();}
});

test('Venue contacto: retiro temprano se persiste antes de eliminar entidad y no espera el exterior',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),rock={type:IDS.rock,states:{[IDS.slot]:1}},air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
  const cells=[{p:{x:100,y:64,z:100},before:air,after:rock,kind:'meteor',touched:true},
   ...Array.from({length:6},(_,i)=>({p:{x:101+i,y:63,z:100},before:stone,after:air,kind:'excavate'}))];
  const e=contactEvent('building',cells,1,[{tick:100,end:1}]);Object.assign(e,{sceneElapsed:100,cursor:1,pendingEnd:1,hadWrites:true,visualId:'actor-con-cuerpo-completo',visualTick:0});
  v.state.event=e;v.save();world.allowWrites=true;v.port.budget.remaining=0;let handoffs=0,removals=0;
  world.onCompleteVisual=()=>{handoffs++;assert.equal(e.cursor,1);};
  world.onRemoveVisual=()=>{
   removals++;const saved=readFormationJournal().event;
   assert.equal(saved.visualComplete,true);assert.equal(saved.cursor,1);assert.ok(saved.cursor<saved.cells.length);
   assert.equal(saved.phase,'building');assert.equal(saved.hadImpact,false);
  };
  v.build(e);assert.equal(handoffs,1);assert.equal(removals,1);assert.equal(e.visualComplete,true);
  assert.equal(e.phase,'building');assert.equal(e.cursor,1);assert.equal(v.port.writes,0);
  system.currentTick++;v.port.budget.remaining=0;v.build(e);
  assert.equal(handoffs,1,'No vuelve a exigir una entidad ya retirada');assert.equal(removals,1);
  assert.equal(readFormationJournal().event.visualComplete,true);assert.equal(e.hadImpact,false);
 }finally{console.warn=warn;reset();}
});

test('Venue contacto: el gate de frame cero queda despejado y confirmado antes de spawn',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),position={x:118,y:184,z:93},before={type:'minecraft:oak_log',states:{pillar_axis:'y'}},after={type:'minecraft:air',states:{}};
  const e=contactEvent('ready',[{p:position,before,after,kind:'excavate'}],1,[{tick:0,end:1}]);
  v.state.event=e;world.blocks=new Map([[JSON.stringify(position),before]]);world.allowWrites=true;
  const trace=[];world.onWrite=()=>trace.push('write');
  world.onSpawnVisual=()=>{
   trace.push('spawn');const saved=readFormationJournal().event;
   assert.equal(saved.cursor,1);assert.equal(saved.pendingEnd,1);assert.equal(saved.cells[0].touched,true);
   assert.equal(saved.visualId,undefined,'El ID se guarda después de crear la entidad');
   assert.equal(world.store.has('warland_venue:recent_events'),false);
   assert.equal(world.blocks.get(JSON.stringify(position)).type,'minecraft:air');assert.equal(e.sceneElapsed,0);
  };
  e.deadline=Date.now()+1;const beforeFall=Date.now();
  v.port.budget.remaining=5;v.beginFall(e);
  assert.ok(e.deadline>=beforeFall+LIMITS.maxPreparationMs,'La caída recibe presupuesto nuevo aunque el sondeo agotara el anterior');
  assert.equal(e.phase,'falling');assert.equal(e.visualId,undefined);assert.equal(v.port.writes,0);
  assert.equal(world.presentation.spawns??0,0);assert.equal(world.impactCalls??0,0);
  assert.equal(world.store.has('warland_venue:recent_events'),false);
  system.currentTick=41;v.port.budget.reset();v.fall(e);
  assert.deepEqual(trace,['write','spawn']);assert.equal(world.presentation.spawns,1);
  assert.equal(e.sceneElapsed,0);assert.equal(e.visualTick,41);assert.equal(e.hadImpact,false);
  assert.equal(readFormationJournal().event.visualId,'actor-de-prueba');assert.equal(world.impactCalls??0,0);
  const [start]=JSON.parse(world.store.get('warland_venue:recent_events')).starts;
  assert.deepEqual({kind:start.kind,token:start.token},{kind:'meteor',token:e.id});
 }finally{console.warn=warn;reset();}
});

test('Venue contacto96: consulta los ocho destinos y nunca escribe un noveno fuera de la tanda comprobada',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),air={type:'minecraft:air',states:{}},rock={type:IDS.rock,states:{[IDS.slot]:1}};
  const cells=Array.from({length:10},(_,i)=>({p:{x:100+i,y:64,z:100},before:air,after:rock,kind:'meteor'}));
  const e=contactEvent('building',cells,10,[{tick:100,end:10}]);e.sceneElapsed=100;v.state.event=e;v.save();
  world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),air]));world.allowWrites=true;
  let blocked=true,queries=0;world.onOccupants=(_event,count)=>{queries++;assert.equal(count,8,'El destino8 también debe estar cubierto por la consulta');return !blocked;};
  v.port.budget.reset(96);v.advanceFormation(e);assert.equal(v.port.writes,0);assert.equal(e.cursor,0);
  blocked=false;v.port.budget.reset(96);v.advanceFormation(e);
  assert.equal(queries,2);assert.equal(v.port.writes,8);assert.equal(e.cursor,8);assert.equal(e.pendingEnd,8);
  assert.equal(cells[8].touched,undefined);assert.equal(world.blocks.get(JSON.stringify(cells[8].p)).type,'minecraft:air');
  assert.equal(world.impactCalls,1);assert.equal(readFormationJournal().event.cursor,8);assert.equal(e.hadImpact,false);
 }finally{console.warn=warn;reset();}
});

test('Venue fluido: despeja madera en su tramo, aterriza sin sólidos prematuros y persiste ambos pasos',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),air={type:'minecraft:air',states:{}},wood={type:'minecraft:oak_log',states:{pillar_axis:'y'}},rock={type:IDS.rock,states:{[IDS.slot]:1,[IDS.readable]:true}};
  const cells=[{p:{x:100,y:66,z:100},before:wood,after:rock,kind:'meteor'},
   {p:{x:100,y:65,z:100},before:air,after:rock,kind:'meteor'}];
  const e=contactEvent('falling',cells,2,[{tick:99,end:2}]);Object.assign(e,{fluidHandoff:true,clearCursor:0,clearPendingEnd:0,sceneElapsed:98});e.clearPlan=prepareClearPlan(e);
  v.state.event=e;v.save();world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),c.before]));world.allowWrites=true;
  world.onWrite=(_p,value)=>{
   const saved=readFormationJournal().event;
   if(value.type==='minecraft:air'){assert.equal(saved.clearPendingEnd,1);assert.equal(saved.cursor,0);assert.equal(saved.cells[0].before.type,'minecraft:oak_log');}
   else{assert.equal(saved.clearCursor,1);assert.equal(saved.pendingEnd,saved.cursor+1);assert.equal(saved.impactApplied,true);}
  };
  v.port.budget.reset(96);v.fall(e);
  assert.equal(e.sceneElapsed,99);assert.equal(e.cursor,0);assert.equal(e.clearCursor,1);assert.equal(world.impactCalls??0,0);
  assert.ok([...world.blocks.values()].every(c=>c.type==='minecraft:air'));
  v.port.budget.reset(96);v.fall(e);assert.equal(e.phase,'building');assert.equal(e.cursor,0);assert.equal(world.impactCalls,1);
  assert.equal(readFormationJournal().event.impactApplied,true);
  v.port.budget.reset(96);v.build(e);assert.equal(e.cursor,2);assert.equal(e.hadImpact,true);assert.equal(world.impactCalls,1);
  assert.equal(world.presentation.finish,1,'Retorno normal único; la fase sealed no lo corta');
  assert.deepEqual(readFormationJournal().event.cells[0].before,wood);
 }finally{console.warn=warn;reset();}
});

test('Venue fluido: una recarga entre aire y masa conserva despeje incierto para rollback',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();const v=new Venue(),air={type:'minecraft:air',states:{}},wood={type:'minecraft:oak_log',states:{pillar_axis:'y'}};
  const e=contactEvent('falling',[{p:{x:100,y:66,z:100},before:wood,after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor'}],1,[{tick:99,end:1}]);
  Object.assign(e,{fluidHandoff:true,clearCursor:0,clearPendingEnd:0,sceneElapsed:98});e.clearPlan=prepareClearPlan(e);
  v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map([[JSON.stringify(e.cells[0].p),wood]]);
  world.onWrite=()=>{throw Error('corte después de guardar intención');};
  assert.throws(()=>v.advanceClear(e,99),/corte/);
  const recovered=new Venue().state.event;
  assert.equal(recovered.phase,'rollback');assert.equal(recovered.cells[0].cleared,true);assert.equal(recovered.cells[0].touched,undefined);
  assert.equal(recovered.cursor,0);assert.deepEqual(recovered.cells[0].before,wood);assert.deepEqual(recovered.cells[0].intermediate,air);
 }finally{console.warn=warn;reset();}
});

test('Oficial: migra ajustes antiguos OFF sin convertir un evento persistido ni cambiar preferencias administrativas',()=>{
 reset();const s=initialState(),legacy=event('sealed');
 legacy.hadImpact=true;legacy.impactAt=Date.now();legacy.sealUntil=Date.now()+30000;legacy.expiresAt=Date.now()+60000;s.event=legacy;
 const fixed=['crater','presentationV2','impactV3','adaptiveTerrain','adaptiveCrater','formationV2','contactDestruction','fluidHandoff','knockback'];
 for(const key of fixed)s.settings[key]=false;
 Object.assign(s.settings,{enabled:false,reduced:true,camera:false,knockback:false,diagnostics:true,
  site:{center:{x:21,y:70,z:22},dimension:'minecraft:overworld',authorizedBy:'operador'},
  exclusions:[{dimension:'minecraft:overworld',min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}}]});
 new Journal(world,assertState).write(s);
 const v=new Venue();assert.equal(v.fault,undefined);
 for(const key of fixed)assert.equal(v.state.settings[key],true,key);
 for(const key of ['enabled','reduced','camera','diagnostics','site','exclusions'])assert.deepEqual(v.state.settings[key],s.settings[key],key);
 assert.deepEqual(v.state.event,legacy,'No convierte la variante ni el plan del impacto ya existente');
 assert.deepEqual(new Journal(world,assertState).read(),s,'Leer no sobrescribe el registro antiguo');
 reset();
});
test('Oficial: solo admite ajustes administrativos y todo nuevo impacto usa la ruta completa',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{
  const v=new Venue();
  for(const key of ['crater','adaptiveTerrain','adaptiveCrater','formationV2','contactDestruction','fluidHandoff','presentationV2','impactV3','knockback']){
   assert.throws(()=>v.setFlag(key,false),/meteorito oficial/);assert.equal(v.state.settings[key],true);
  }
  v.setFlag('reduced',true);v.setFlag('camera',false);v.setFlag('diagnostics',false);v.setFlag('enabled',true);
  v.authorizeCoordinates({x:21,y:70,z:22},'operador');v.start();const e=v.state.event;
  assert.equal(e.short,true);assert.equal(e.terrainPolicy,'body_on_surface');assert.equal(v.state.schema,7);assert.equal(e.aquaticPlants,true);assert.equal(e.groupedClear,true);assert.equal(e.obliqueEntry,true);
  for(const key of ['adaptiveTerrain','adaptiveCrater','formationV2','contactDestruction','fluidHandoff','presentationV2','impactV3'])assert.equal(e[key],true,key);
  assert.deepEqual(e.clearPlan,{indices:[],gates:[]});assert.equal(v.state.settings.camera,false);
  assert.throws(()=>v.setFlag('enabled',false),/Hay una operación pendiente/);
 }finally{console.warn=warn;reset();}
});

function settledClearedEvent(length=35){
 const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
 const cells=Array.from({length},(_,i)=>({p:{x:100+i%8,y:64+Math.floor(i/8),z:100},before:stone,after:air,kind:'excavate'}));
 cells.push({p:{x:100,y:70,z:100},before:air,after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor'});
 const e=contactEvent('building',cells,cells.length,[{tick:100,end:cells.length}]);
 Object.assign(e,{fluidHandoff:true,sceneElapsed:100,hadWrites:true,clearCursor:length,clearPendingEnd:length});e.clearPlan=prepareClearPlan(e);
 for(const c of cells)if(c.intermediate)c.cleared=true;
 return e;
}

function groupedFixture(length=70){
 reset();const v=new Venue(),before={type:'minecraft:stone',states:{}},after={type:'minecraft:air',states:{}};
 const cells=Array.from({length},(_,i)=>({p:{x:100+i%12,y:64,z:100+Math.floor(i/12)},before,after,kind:'excavate'}));
 const e=contactEvent('falling',cells,length,[{tick:99,end:length}]);
 Object.assign(e,{fluidHandoff:true,groupedClear:true,clearCursor:0,clearPendingEnd:0,sceneElapsed:98});e.clearPlan=prepareGroupedClearPlan(e,100);
 v.state.event=e;v.save();world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),c.before]));world.allowWrites=true;v.port.budget.reset(LIMITS.groupedOperationsPerTick);
 return{v,e,cells};
}
test('Grupo real: intención de 64 antes de una sola llamada; guarda lectura y seis vecinos de cada destino',()=>{
 const {v,e}=groupedFixture(),seen=[];world.onGuard=(_e,p)=>seen.push(JSON.stringify(p));
 world.onFill=(_e,entries,target)=>{
  assert.equal(v.port.cacheScope,false,'La llamada nativa queda fuera del alcance de caché');
  const saved=readFormationJournal().event;assert.equal(saved.clearCursor,0);assert.equal(saved.clearPendingEnd,64);assert.equal(saved.hadWrites,true);
  assert.equal(entries.length,64);assert.equal(seen.length,64);assert.equal(new Set(seen).size,64);
  for(const entry of entries)world.blocks.set(JSON.stringify(entry.p),target);return entries.map(entry=>entry.p);
 };
 v.fall(e);assert.equal(v.port.fills.length,1);assert.equal(e.clearCursor,64);assert.equal(e.clearPendingEnd,64);
 assert.equal(e.sceneElapsed,98,'El actor espera que termine el gate entero');assert.equal(world.impactCalls,undefined);
 assert.equal(v.port.budget.remaining,63,'64*(lectura+consulta de apoyo+6 vecinos+readback)+1 fill');
 world.onFill=undefined;v.port.budget.reset(LIMITS.groupedOperationsPerTick);v.fall(e);assert.equal(v.port.fills.length,1,'Una segunda entrada del mismo tick no duplica la llamada');
 system.currentTick++;v.port.budget.reset(LIMITS.groupedOperationsPerTick);v.fall(e);
 assert.equal(v.port.fills.length,2);assert.equal(v.port.fills[1].length,6);assert.equal(e.clearCursor,70);assert.equal(e.sceneElapsed,99);
 v.port.budget.reset(LIMITS.groupedOperationsPerTick);v.fall(e);assert.equal(e.phase,'building');assert.equal(world.impactCalls,1);
 reset();
});
test('Grupo parcial: huecos de respuesta no adelantan prefijo ni borran before; siguiente llamada solo completa faltantes',()=>{
 const {v,e,cells}=groupedFixture(5);world.onFill=(_e,entries,target)=>{
  for(const i of [0,2])world.blocks.set(JSON.stringify(entries[i].p),target);return[entries[2].p,entries[0].p];
 };
 v.advanceClear(e,99);assert.equal(e.clearCursor,1);assert.equal(e.clearPendingEnd,5);
 let saved=readFormationJournal().event;assert.equal(saved.clearPendingEnd,5);assert.equal(saved.clearCursor,1);assert.ok(saved.cells.every(c=>c.before.type==='minecraft:stone'));
 world.onFill=undefined;system.currentTick++;v.port.budget.reset(LIMITS.groupedOperationsPerTick);v.advanceClear(e,99);
 assert.deepEqual(v.port.fills[1],[1,3,4]);assert.equal(e.clearCursor,5);assert.equal(e.clearPendingEnd,5);
 saved=readFormationJournal().event;assert.ok(saved.cells.every(c=>c.cleared));assert.ok(cells.every(c=>world.blocks.get(JSON.stringify(c.p)).type==='minecraft:air'));reset();
});
test('Grupo incierto: corte antes, parcial y después de llamada recupera originales al cancelar/recargar',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{for(const count of [0,2,5])for(const reloaded of [false,true]){
  const {v,e,cells}=groupedFixture(5);world.onFill=(_e,entries,target)=>{
   for(const entry of entries.slice(0,count))world.blocks.set(JSON.stringify(entry.p),target);
   throw Error('corte de API');
  };
  assert.throws(()=>v.advanceClear(e,99),/corte de API/);
  const saved=readFormationJournal().event;assert.equal(saved.clearPendingEnd,5);assert.ok(saved.cells.every(c=>c.before.type==='minecraft:stone'));
  const recovery=reloaded?new Venue():v;if(!reloaded)recovery.cancel();assert.equal(recovery.state.event.phase,'rollback');
  world.onFill=undefined;world.allowCleanup=true;
  for(let i=0;i<10&&recovery.state.event;i++){recovery.port.budget.reset();recovery.cleanup(recovery.state.event);}
  assert.equal(recovery.state.event,undefined);assert.ok(cells.every(c=>world.blocks.get(JSON.stringify(c.p)).type==='minecraft:stone'));
 }}finally{console.warn=warn;reset();}
});
test('Grupo: cambio ajeno dentro de ventana parcial impide nueva llamada y no sobrescribe inventario',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  const {v,e,cells}=groupedFixture(5);world.onFill=(_e,entries,target)=>{world.blocks.set(JSON.stringify(entries[0].p),target);return[entries[0].p];};
  v.advanceClear(e,99);const chest={type:'minecraft:chest',states:{},protected:true};world.blocks.set(JSON.stringify(cells[2].p),chest);
  world.onFill=undefined;system.currentTick++;v.port.budget.reset(LIMITS.groupedOperationsPerTick);v.advanceClear(e,99);
  assert.equal(e.phase,'conflict');assert.equal(v.port.fills.length,1);assert.equal(world.blocks.get(JSON.stringify(cells[2].p)),chest);assert.ok(e.cells.every(c=>c.before.type==='minecraft:stone'));
 }finally{console.warn=warn;reset();}
});
test('Grupo: bambú con hojas nuevas persiste la permutación observada y recupera solo esa tras un corte',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  const {v,e,cells}=groupedFixture(2),planted=cells[0];
  const before={type:'minecraft:bamboo',states:{age_bit:false,bamboo_leaf_size:'no_leaves',bamboo_stalk_thickness:'thin'},preserve:true,terrainSafety:'ordinary'};
  const grown={...before,states:{...before.states,age_bit:true,bamboo_leaf_size:'small_leaves'}};
  planted.before=before;v.save();
  const key=JSON.stringify(planted.p);world.blocks.set(key,grown);
  let guarded=false;
  world.onGuard=(_e,pos)=>{if(JSON.stringify(pos)===key)guarded=true;};
  world.onFill=(_e,entries,target)=>{
   assert.equal(guarded,true);
   const saved=readFormationJournal().event;
   assert.equal(saved.clearPendingEnd,2);assert.deepEqual(saved.cells[0].before,grown);
   assert.deepEqual(entries[0].before,grown);
   world.blocks.set(key,target);throw Error('corte parcial de bambú');
  };
  assert.throws(()=>v.advanceClear(e,99),/corte parcial de bambú/);
  const recovered=new Venue();assert.equal(recovered.state.event.phase,'rollback');
  assert.deepEqual(recovered.state.event.cells[0].before,grown);
  world.allowCleanup=true;world.onFill=undefined;
  for(let i=0;i<5&&recovered.state.event;i++){recovered.port.budget.reset();recovered.cleanup(recovered.state.event);}
  assert.equal(recovered.state.event,undefined);assert.deepEqual(world.blocks.get(key),grown);
 }finally{console.warn=warn;reset();}
});
test('Grupo: guardia rechazada no publica intención; apoyo bloqueado conserva su celda y permiso de cámara',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  let f=groupedFixture(5);world.onGuard=(_e,p)=>{if(p.x===102)throw Error('Contenedor vecino');};
  assert.throws(()=>f.v.advanceClear(f.e,99),/Contenedor vecino/);assert.equal(f.v.port.fills.length,0);assert.equal(readFormationJournal().event.clearPendingEnd,0);
  f=groupedFixture(5);world.onSupport=(_e,_port,p)=>p.x!==102;
  f.v.advanceClear(f.e,99);assert.deepEqual(f.v.port.fills,[[0,1]]);assert.equal(f.e.clearCursor,2);assert.equal(world.blocks.get(JSON.stringify(f.cells[2].p)).type,'minecraft:stone');
  assert.equal(world.impactCalls,undefined);assert.ok(world.presentation.clears>0);assert.equal(f.e.reason,MSG.craterSupportWaiting);
 }finally{console.warn=warn;reset();}
});
test('Grupo: escritura del diario rechazada nunca llega a fillBlocks; soporte costoso respeta reserva de readbacks',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  let f=groupedFixture(5),save=world.setDynamicProperty;world.setDynamicProperty=()=>{throw Error('disco');};
  try{assert.throws(()=>f.v.advanceClear(f.e,99),/disco/);}finally{world.setDynamicProperty=save;}
  assert.equal(f.v.port.fills.length,0);assert.equal(readFormationJournal().event.clearPendingEnd,0);
  f=groupedFixture(64);world.onSupport=(_e,port)=>{port.budget.take(14);return true;};
  f.v.advanceClear(f.e,99);assert.equal(f.v.port.fills.length,1);assert.ok(f.v.port.fills[0].length>16);assert.ok(f.v.port.fills[0].length<64);
  assert.ok(f.v.port.budget.remaining>=0);assert.equal(f.e.clearPendingEnd,f.e.clearCursor);assert.equal(f.e.clearCursor,f.v.port.fills[0].length);
 }finally{console.warn=warn;reset();}
});
test('Grupo: aire sin recibo ni intención anterior se rebasa; rollback no reconstruye una extracción sin acreditar',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  const {v,e,cells}=groupedFixture(5);world.onFill=(_e,entries,target)=>{
   for(const entry of entries)world.blocks.set(JSON.stringify(entry.p),target);
   // El doble simula que tres posiciones llegaron a aire por otra causa, sin recibo nativo.
   return[entries[0].p,entries[2].p];
  };
  v.advanceClear(e,99);const saved=readFormationJournal().event;
  assert.deepEqual(saved.cells.map(c=>c.before.type),['minecraft:stone','minecraft:air','minecraft:stone','minecraft:air','minecraft:air']);
  v.cancel();world.allowCleanup=true;
  for(let i=0;i<8&&v.state.event;i++){v.port.budget.reset();v.cleanup(v.state.event);}
  assert.equal(v.state.event,undefined);assert.deepEqual(cells.map(c=>world.blocks.get(JSON.stringify(c.p)).type),saved.cells.map(c=>c.before.type));
 }finally{console.warn=warn;reset();}
});
test('Grupo: interrupción del readback conserva lista previa completa y recupera todas las escrituras reales',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  const {v,e,cells}=groupedFixture(5),read=v.port.read;let mutated=false;
  world.onFill=(_e,entries,target)=>{for(const entry of entries)world.blocks.set(JSON.stringify(entry.p),target);mutated=true;return entries.map(entry=>entry.p);};
  v.port.read=function(d,p){if(mutated&&p.x===102)throw Error('readback interrumpido');return read.call(this,d,p);};
  assert.throws(()=>v.advanceClear(e,99),/readback interrumpido/);
  const saved=readFormationJournal().event;assert.equal(saved.clearCursor,0);assert.equal(saved.clearPendingEnd,5);
  const recovery=new Venue();world.onFill=undefined;world.allowCleanup=true;
  for(let i=0;i<8&&recovery.state.event;i++){recovery.port.budget.reset();recovery.cleanup(recovery.state.event);}
  assert.equal(recovery.state.event,undefined);assert.ok(cells.every(c=>world.blocks.get(JSON.stringify(c.p)).type==='minecraft:stone'));
 }finally{console.warn=warn;reset();}
});
test('Relevo: confirma hasta 32 celdas despejadas sin escritura; persiste antes de colocar sólidos con sus guardias',()=>{
 reset();const v=new Venue(),e=settledClearedEvent();v.state.event=e;v.save();world.allowWrites=true;
 world.blocks=new Map(e.cells.map(c=>[JSON.stringify(c.p),{type:'minecraft:air',states:{}}]));v.port.budget.reset(96);
 v.advanceConfirmedClear(e);
 assert.equal(e.cursor,32);assert.equal(v.port.reads,32);assert.equal(v.port.writes,0);assert.equal(v.port.budget.remaining,64);
 assert.equal(readFormationJournal().event.cursor,32,'El delta de confirmación queda guardado');
 let guarded=0;world.onOccupants=(event,count)=>{guarded++;assert.equal(event.cursor,32);assert.ok(count>=4);return false;};
 v.advanceFormation(e);assert.equal(guarded,1);assert.equal(v.port.writes,0);assert.equal(e.cursor,32,'Un ocupante conserva el bloqueo de escritura');
 world.onOccupants=()=>true;v.advanceFormation(e);assert.equal(v.port.writes,1);assert.equal(e.cursor,36);
 const saved=readFormationJournal().event;assert.equal(saved.cursor,36);assert.equal(saved.cells[35].touched,true);reset();
});
test('Relevo: el avance rápido relee celdas, detecta una construcción posterior y no evita el conflicto',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{
  const v=new Venue(),e=settledClearedEvent();v.state.event=e;v.save();world.allowWrites=true;
  world.blocks=new Map(e.cells.map(c=>[JSON.stringify(c.p),{type:'minecraft:air',states:{}}]));
  const foreign={type:'minecraft:barrel',states:{},protected:true};world.blocks.set(JSON.stringify(e.cells[5].p),foreign);
  v.port.budget.reset(96);v.advanceConfirmedClear(e);assert.equal(e.cursor,5);assert.equal(v.port.writes,0);
  v.advanceFormation(e);assert.equal(e.phase,'conflict');assert.equal(v.port.writes,0);
  assert.equal(world.blocks.get(JSON.stringify(e.cells[5].p)),foreign);
 }finally{console.warn=warn;reset();}
});
test('Relevo: no adelanta caída, ruta antigua ni intenciones pendientes; respeta el presupuesto restante',()=>{
 for(const patch of [{phase:'falling'},{fluidHandoff:false},{pendingEnd:1}]){
  reset();const v=new Venue(),e=settledClearedEvent();Object.assign(e,patch);v.advanceConfirmedClear(e);assert.equal(e.cursor,0);assert.equal(v.port.reads,0);
 }
 reset();const v=new Venue(),e=settledClearedEvent();v.state.event=e;v.save();world.currentBlock={type:'minecraft:air',states:{}};
 v.port.budget.reset(3);v.advanceConfirmedClear(e);assert.equal(e.cursor,3);assert.equal(v.port.budget.remaining,0);assert.equal(v.port.writes,0);reset();
});
test('Relevo: recargar después de la confirmación rápida conserva originales e intermedios para rollback',()=>{
 reset();const v=new Venue(),e=settledClearedEvent();v.state.event=e;v.save();world.currentBlock={type:'minecraft:air',states:{}};
 v.port.budget.reset(96);v.advanceConfirmedClear(e);assert.equal(e.cursor,32);
 const resumed=new Venue(),saved=readFormationJournal().event;
 assert.equal(resumed.fault,undefined);assert.equal(saved.phase,'rollback');assert.equal(saved.cursor,32);assert.equal(saved.clearCursor,35);
 assert.equal(saved.cells.slice(0,32).every(c=>c.touched&&c.cleared&&c.before.type==='minecraft:stone'&&c.intermediate.type==='minecraft:air'),true);
 assert.equal(saved.cells[32].touched,undefined);assert.equal(saved.cells[32].cleared,true);assert.equal(v.port.writes,0);reset();
});

test('Suelo vivo: cambio tierra/césped antes de despejar y en formación se guarda sin cancelar ni adoptar contenedores',()=>{
 const dirt={type:'minecraft:dirt',states:{dirt_type:'normal'}},grass={type:'minecraft:grass_block',states:{}},air={type:'minecraft:air',states:{}};
 const warn=console.warn;console.warn=()=>{};
 try{for(const [before,current] of [[dirt,grass],[grass,dirt]])for(const phase of ['falling','building']){
  reset();const v=new Venue(),e=contactEvent(phase,[{p:{x:100,y:64,z:100},before,after:air,kind:'excavate'}],phase==='falling'?1:0,phase==='falling'?[{tick:100,end:1}]:[]);
  Object.assign(e,{fluidHandoff:true,sceneElapsed:100,clearCursor:0,clearPendingEnd:0});e.clearPlan=prepareClearPlan(e);
  v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map([[JSON.stringify(e.cells[0].p),current]]);v.port.budget.reset(96);
  if(phase==='falling')v.advanceClear(e,100);else v.advanceFormation(e);
  assert.equal(e.phase,phase);assert.deepEqual(e.cells[0].before,current);assert.equal(v.port.writes,1);
  const recovered=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read().event;
  assert.deepEqual(recovered.cells[0].before,current,'El rebase permitido también sobrevive la recarga del delta');
 }
 }finally{console.warn=warn;reset();}
});

test('Ocupación V3 al vencer plazo: conserva evento y entidad; no convierte la espera en cancelación',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{for(const phase of ['falling','building'])for(const reason of ['[Venue] El impacto espera a que el empuje despeje la construcción.','apoyo']){
  reset();const v=new Venue(),e=event(phase);
  // Usar los textos reales para asegurar que el estado de espera sobrevive recarga.
  e.reason=reason==='apoyo'?MSG.craterSupportWaiting:MSG.impactWaiting;
  e.deadline=Date.now()-1000;e.hadWrites=true;e.visualId='actor-ocupado';v.state.event=e;v.save();
  // Escena descargada: el tick solo renueva el plazo de espera, no escribe.
  v.tick();assert.equal(v.state.event,e);assert.equal(e.phase,phase);assert.ok(e.deadline>Date.now());
  assert.equal(v.port.visualRemovals,0);assert.equal(world.presentation.stops,0);
 }
 }finally{console.warn=warn;reset();}
});

test('Formación nueva: consulta todo el lote ampliado y conserva ocho destinos base si el reloj ya agotó el margen adicional',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{
  const air={type:'minecraft:air',states:{}};
  const cells=Array.from({length:20},(_,i)=>({p:{x:100+i,y:64,z:100},before:air,after:{type:IDS.rock,states:{[IDS.slot]:1}},kind:'meteor'}));
  const e=contactEvent('building',cells,20,[{tick:100,end:20}]);Object.assign(e,{fluidHandoff:true,sceneElapsed:100,clearCursor:0,clearPendingEnd:0});e.clearPlan=prepareClearPlan(e);
  const v=new Venue();v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),air]));
  let checked=0;world.onOccupants=(_e,count)=>{checked=count;return true;};
  let available=true;v.workSlice={start(){},available:()=>available};world.onWrite=()=>{available=false;};
  v.port.budget.reset(160);v.advanceFormation(e);
  assert.equal(checked,15);assert.equal(e.cursor,8);assert.equal(e.pendingEnd,8);assert.equal(v.port.writes,8);
  const recovered=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read().event;
  assert.equal(recovered.cursor,8);assert.equal(recovered.cells[7].touched,true);assert.equal(recovered.cells[8].touched,undefined);
  available=true;world.onWrite=undefined;v.port.budget.reset(160);v.advanceFormation(e);
  assert.equal(e.cursor,20);assert.equal(v.port.writes,20,'El margen permite completar la cola sin exceder la tanda consultada');
 }finally{console.warn=warn;reset();}
});

test('Despeje nuevo: mantiene ocho despejes con reloj agotado sin adelantar el reloj visual',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{
  const stone={type:'minecraft:stone',states:{}},air={type:'minecraft:air',states:{}};
  const cells=Array.from({length:20},(_,i)=>({p:{x:100+i,y:64,z:100},before:stone,after:air,kind:'excavate'}));
  const e=contactEvent('falling',cells,20,[{tick:99,end:20}]);Object.assign(e,{fluidHandoff:true,sceneElapsed:98,clearCursor:0,clearPendingEnd:0});e.clearPlan=prepareClearPlan(e);
  const v=new Venue();v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),stone]));
  let available=true;v.workSlice={start(){},available:()=>available};world.onWrite=()=>{available=false;};
  v.port.budget.reset(160);v.fall(e);assert.equal(e.sceneElapsed,98);assert.equal(e.clearCursor,8);assert.equal(e.clearPendingEnd,8);
  const recovered=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read().event;
  assert.equal(recovered.clearCursor,8);assert.equal(recovered.cells[7].cleared,true);
 }finally{console.warn=warn;reset();}
});

test('Suelo vivo: corte tras intención recupera el césped observado, nunca la tierra anterior al cambio',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{
  const dirt={type:'minecraft:dirt',states:{dirt_type:'normal'}},grass={type:'minecraft:grass_block',states:{}},air={type:'minecraft:air',states:{}};
  const e=contactEvent('falling',[{p:{x:100,y:64,z:100},before:dirt,after:air,kind:'excavate'}],1,[{tick:99,end:1}]);
  Object.assign(e,{fluidHandoff:true,sceneElapsed:98,clearCursor:0,clearPendingEnd:0});e.clearPlan=prepareClearPlan(e);
  const v=new Venue();v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map([[JSON.stringify(e.cells[0].p),grass]]);
  world.onWrite=()=>{throw Error('corte después de intención');};v.port.budget.reset(160);
  assert.throws(()=>v.advanceClear(e,99),/corte/);
  const recovered=new Venue().state.event;
  assert.equal(recovered.phase,'rollback');assert.deepEqual(recovered.cells[0].before,grass);
  assert.deepEqual(world.blocks.get(JSON.stringify(e.cells[0].p)),grass);assert.equal(v.port.writes,0);
 }finally{console.warn=warn;reset();}
});

test('Margen adicional: el reloj empieza después del octavo destino y cede sin perder la confirmación',()=>{
 reset();const warn=console.warn;console.warn=()=>{};
 try{for(const phase of ['falling','building']){
  reset();const stone={type:'minecraft:stone',states:{}},air={type:'minecraft:air',states:{}};
  const cells=Array.from({length:20},(_,i)=>({p:{x:100+i,y:64,z:100},before:phase==='falling'?stone:air,after:phase==='falling'?air:{type:IDS.rock,states:{[IDS.slot]:1}},kind:phase==='falling'?'excavate':'meteor'}));
  const e=contactEvent(phase,cells,20,[{tick:99,end:20}]);Object.assign(e,{fluidHandoff:true,sceneElapsed:98,clearCursor:0,clearPendingEnd:0});e.clearPlan=prepareClearPlan(e);
  const v=new Venue();v.state.event=e;v.save();world.allowWrites=true;world.blocks=new Map(cells.map(c=>[JSON.stringify(c.p),c.before]));
  let starts=0;v.workSlice={start(ms){assert.equal(ms,3);assert.equal(v.port.writes,8);starts++;},available:()=>v.port.writes<10};
  v.port.budget.reset(160);if(phase==='falling')v.advanceClear(e,99);else v.advanceFormation(e);
  assert.equal(starts,1);assert.equal(v.port.writes,10);
  const got=new Journal(world,assertState,'warland_venue:journal',applyFormationProgress).read().event;
  if(phase==='falling'){assert.equal(got.clearCursor,10);assert.equal(got.clearPendingEnd,10);}else{assert.equal(got.cursor,10);assert.equal(got.pendingEnd,10);}
 }
 }finally{console.warn=warn;reset();}
});

test('Planificación R8: cancelar descarta generadores sin reanudarlos ni escribir',()=>{
 reset();const v=new Venue(),e=event('survey');let resumed=0;
 function* job(){resumed++;yield;return {};}
 v.state.event=e;v.prepareJob=job();v.finishJob=job();v.fracturedPrepared={terrain:{},extra:[]};v.fracturedResult={cells:[]};
 v.cancel();v.tick();
 assert.equal(v.state.event,undefined);assert.equal(v.prepareJob,undefined);assert.equal(v.finishJob,undefined);assert.equal(v.fracturedPrepared,undefined);assert.equal(v.fracturedResult,undefined);assert.equal(resumed,0);
});

test('Planificación R8: completar preparación cede el tick antes de copa/composición',()=>{
 for(const extra of [[],[{x:0,y:10,z:0}]]){
  reset();const v=new Venue(),e=event('survey');Object.assign(e,{formationV2:true,groupedClear:true,adaptiveTerrain:false,contactDestruction:true});
  const prepared={terrain:{centerOffsetY:0,environment:'dry',cells:[]},extra};let finishCalls=0;
  v.state.event=e;v.survey=(function*(){return;})();v.prepareJob=(function*(){return prepared;})();
  v.finishJob=(function*(){finishCalls++;return prepared.terrain;})();
  assert.doesNotThrow(()=>v.scanTerrain(e));assert.equal(v.fracturedPrepared,prepared);
  assert.equal(v.prepareJob,undefined);assert.equal(finishCalls,0);assert.equal(v.port.reads,0);assert.equal(e.phase,'survey');
 }
});

test('Planificación R8: al terminar composición cede antes de ordenar y persistir',()=>{
 reset();const v=new Venue(),e=event('survey');Object.assign(e,{formationV2:true,groupedClear:true,adaptiveTerrain:false,contactDestruction:true});
 const terrain={centerOffsetY:0,environment:'dry',cells:[]};
 v.state.event=e;v.survey=(function*(){return;})();v.sceneDraft=terrain;v.fracturedPrepared={terrain,extra:[]};v.corridor={};
 v.finishJob=(function*(){return terrain;})();v.scanTerrain(e);
 assert.equal(v.fracturedResult,terrain);assert.equal(v.finishJob,undefined);assert.equal(e.phase,'survey');assert.equal(world.store.size,0);
});


test('Venue: no coloca el primer bloque hasta que la cobertura dé paso',()=>{
 reset();const v=new Venue(),e=event('building');e.cells=[{}];e.cursor=0;v.state.event=e;
 const calls=[];v.advanceConfirmedClear=()=>calls.push('clear');v.advanceFormation=()=>calls.push('body');
 try{
  world.coverageReady=false;v.build(e);assert.deepEqual(calls,[]);assert.equal(e.phase,'building');
  world.coverageReady=true;v.build(e);assert.deepEqual(calls,['clear','body']);
 }finally{delete world.coverageReady;reset();}
});

test('Formación: avanzar sobre despeje confirmado conserva cursores al guardar un conflicto posterior',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();world.allowWrites=true;const v=new Venue(),e=settledClearedEvent(2);
  world.blocks=new Map(e.cells.map(c=>[JSON.stringify(c.p),c.intermediate??c.before]));
  world.blocks.set(JSON.stringify(e.cells[2].p),{type:'minecraft:chest',states:{},protected:true});
  v.state.event=e;v.save();v.port.budget.reset(200);
  assert.doesNotThrow(()=>v.advanceFormation(e));
  assert.equal(e.phase,'conflict');assert.equal(e.cursor,2);assert.ok(e.pendingEnd>=e.cursor);
  assert.equal(readFormationJournal().event.phase,'conflict');assert.equal(v.port.writes,0);
 }finally{console.warn=warn;reset();}
});

test('Venue: agua sobre tierra despejada termina el lote y deja el journal recuperable',()=>{
 const warn=console.warn;console.warn=()=>{};
 try{
  reset();world.allowWrites=true;const v=new Venue(),e=settledClearedEvent(3),water={type:'minecraft:water',states:{liquid_depth:0}};
  world.blocks=new Map(e.cells.map(c=>[JSON.stringify(c.p),c.kind==='excavate'?water:c.before]));
  v.state.event=e;v.save();v.port.budget.reset(200);v.advanceFormation(e);
  assert.equal(e.cursor,e.cells.length);assert.equal(e.pendingEnd,e.cursor);assert.equal(e.phase,'building');
  assert.equal(v.port.writes,1);assert.equal(readFormationJournal().event.cursor,e.cells.length);
  assert.equal(world.blocks.get(JSON.stringify(e.cells[0].p)),water);
 }finally{console.warn=warn;reset();}
});

// Caracterización del guard previo a extraerlo: protege cámara/región para TODAS las armas.
test('Venue: protección general no equivale a restricción de armas',()=>{
 const v=Object.create(Venue.prototype);v.state={};v.registerSafety();
 const make=(x,camera=false)=>Object.assign(new Player(),{location:{x,y:64,z:100},dimension:{id:'minecraft:overworld'},camera});
 const inside=make(100),outside=make(200),camera=make(200,true),mob={location:{x:100,y:64,z:100},dimension:{id:'minecraft:overworld'}};
 const run=(target,attacker,own=false,cancel=false)=>{const e={hurtEntity:target,damageSource:{damagingEntity:attacker},own,cancel};world.beforeEvents.entityHurt.fn(e);return e.cancel;};
 assert.equal(run(outside,inside),false);assert.equal(run(camera,outside),true);
 v.state.event=event('open');
 assert.equal(run(inside,outside),true);assert.equal(run(outside,inside),true);
 assert.equal(run(outside,outside),false);assert.equal(run(mob,inside),false);
 assert.equal(run(inside,undefined,true),false);assert.equal(run(inside,undefined,true,true),true);
 assert.equal(run(outside,outside,false,true),true);
});
