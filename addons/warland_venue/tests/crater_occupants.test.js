import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {IDS} from '../src/config/Constants.js';
import {intersectsVoxel} from '../src/core/Collision.js';
import {IMPACT} from '../src/events/meteor/ImpactPlan.js';

const data=source=>'data:text/javascript,'+encodeURIComponent(source);
const engine=data(`
export class Player {
 constructor(box){this.box=box;this.typeId='minecraft:player';}
 getAABB(){return this.box;}
}
export const system={currentTick:0};
export const world={getAllPlayers(){throw Error('La guardia debe consultar solo la zona local');}};
`);
const impact=data('export function pushPlayer(){throw Error("La guardia no empuja");} export function protectRemovalFall(){throw Error("La protección se aplica solo al escribir");}');
registerHooks({resolve(specifier,context,next){
 if(specifier==='@minecraft/server')return {url:engine,shortCircuit:true};
 if(context.parentURL?.endsWith('/src/bedrock/Occupants.js')&&specifier==='./Impact.js')return {url:impact,shortCircuit:true};
 return next(specifier,context);
}});
const {Player}=await import('@minecraft/server');
const {excavationSupportSafe,cleanupSupportSafe,clearConstruction}=await import('../src/bedrock/Occupants.js');
const p={x:0,y:64,z:0},lower={...p,y:63};
const air={type:'minecraft:air',states:{}},stone={type:'minecraft:stone',states:{}};
const water={type:'minecraft:water',states:{liquid_depth:0}},lava={type:'minecraft:lava',states:{liquid_depth:0}};
const rock={type:IDS.rock,states:{[IDS.slot]:1}};
const player=(x=.5)=>new Player({center:{x,y:65.9,z:.5},extent:{x:.3,y:.9,z:.3}});
const item=()=>({typeId:'minecraft:item',getAABB(){return {center:{x:.5,y:65.2,z:.5},extent:{x:.2,y:.2,z:.2}};}});
const event=(cells=[])=>({id:'crater-guard',dimension:'minecraft:overworld',center:{...p},phase:'building',
 terrainPolicy:'body_on_surface',adaptiveCrater:true,cells});
const cell=(after,before=stone)=>({p:{...lower},before,after,kind:after.type===IDS.rock?'meteor':'excavate',restoreOnCleanup:false});
function portFor(entities,{at=()=>air,budget=32,min=-64}={}){
 const port={queries:[],reads:[],budget:{remaining:budget,take(n=1){assert.ok(this.remaining>=n,'Presupuesto agotado');this.remaining-=n;}},
  dimension(){return dimension;},
  read(_dimension,q){this.budget.take();this.reads.push({...q});return at(q);},
  write(){throw Error('Una consulta de apoyo no debe modificar el mundo');}};
 const dimension={heightRange:{min,max:320},getEntities(options){port.queries.push(options);return entities;}};
 return port;
}

test('Cráter: detecta jugador u objeto apoyado aunque no intersecte el voxel que se excavará',()=>{
 for(const entity of [player(),item()]){
  assert.equal(intersectsVoxel(entity.getAABB(),p),false);
  for(const [floor,expected] of [[stone,true],[water,true],[lava,false],[air,false]]){
   const port=portFor([entity],{at:()=>floor});
   assert.equal(excavationSupportSafe(event(),port,p,air),expected,floor.type);
   assert.equal(port.queries.length,1);assert.ok(port.reads.length<=14);assert.ok(port.budget.remaining>=8);
  }
 }
 const near=portFor([player(3)]);
 assert.equal(excavationSupportSafe(event(),near,p,air),true,'Estar al lado no bloquea la excavación');
 assert.equal(near.reads.length,0);
});

test('Cráter: ignora una capa de piedra que el mismo plan excavará; exige apoyo que permanezca',()=>{
 const e=event([cell(air)]),original=structuredClone(e);
 const unsafe=portFor([player()],{at:q=>q.y===63?stone:lava});
 assert.equal(excavationSupportSafe(e,unsafe,p,air),false);
 assert.deepEqual(unsafe.reads.map(q=>q.y),[63,62]);
 const safe=portFor([player()],{at:q=>q.y===63||q.y===60?stone:air});
 assert.equal(excavationSupportSafe(e,safe,p,air),true);
 assert.deepEqual(safe.reads.map(q=>q.y),[63,62,61,60]);
 assert.deepEqual(e,original,'La consulta no modifica el plan, before ni cursores');
});

test('Cráter: el cuerpo futuro no inventa apoyo; una roca o suelo ya existentes sí cuentan',()=>{
 const e=event([cell(rock,air)]);
 const future=portFor([player()],{at:q=>q.y===63?air:lava});
 assert.equal(excavationSupportSafe(e,future,p,air),false);
 for(const existing of [stone,rock]){
  const present=portFor([player()],{at:q=>q.y===63?existing:lava});
  assert.equal(excavationSupportSafe(e,present,p,air),true);
  assert.equal(present.reads.length,1,'No sustituye una lectura real por el before del cuerpo');
 }
});

test('Relevo fluido: durante el despeje no usa como apoyo piedra que pasará a aire antes de la masa',()=>{
 const planned={...cell(rock),intermediate:air},base={...event([planned]),fluidHandoff:true,phase:'falling'};
 const unsafe=portFor([player()],{at:q=>q.y===63?stone:lava});
 assert.equal(excavationSupportSafe(base,unsafe,p,air),false,'El sólido final aún no sostiene al jugador');
 assert.deepEqual(unsafe.reads.map(q=>q.y),[63,62]);
 const safe=portFor([player()],{at:q=>q.y===63?stone:water});
 assert.equal(excavationSupportSafe({...base},safe,p,air),true);assert.deepEqual(safe.reads.map(q=>q.y),[63,62]);
 for(const patch of [{fluidHandoff:false},{phase:'building'}]){
  const legacy=portFor([player()],{at:q=>q.y===63?stone:lava});
  assert.equal(excavationSupportSafe({...base,...patch},legacy,p,air),true,'Solo la fase de despeje proyecta el intermedio');
  assert.deepEqual(legacy.reads.map(q=>q.y),[63]);
 }
 const preview={...cell(rock),intermediate:water},actualLava=portFor([player()],{at:()=>lava});
 assert.equal(excavationSupportSafe({...base,cells:[preview]},actualLava,p,air),false,'El agua futura nunca oculta lava real');
});

test('Cráter: proyecta el líquido final; lava presente nunca queda oculta por una previsión de agua',()=>{
 for(const [after,expected] of [[water,true],[lava,false]]){
  const port=portFor([player()],{at:()=>stone});
  assert.equal(excavationSupportSafe(event([cell(after)]),port,p,air),expected);
 }
 const changed=portFor([player()],{at:()=>lava});
 assert.equal(excavationSupportSafe(event([cell(water)]),changed,p,air),false);
 for(const [target,expected] of [[water,true],[lava,false]]){
  const port=portFor([item()]);
  assert.equal(excavationSupportSafe(event(),port,p,target),expected);assert.equal(port.reads.length,0);
 }
});

test('Cráter: saturación local rechaza conservadoramente incluso si aparece un ocupante conocido',()=>{
 for(const first of [player(),player(3)]){
  const entities=[first,...Array.from({length:IMPACT.queryLimit-1},()=>player(3))];
  const port=portFor(entities,{at:()=>stone});
  assert.equal(excavationSupportSafe(event(),port,p,air),false);assert.equal(port.reads.length,0);
  const query=port.queries[0];assert.equal(query.closest,IMPACT.queryLimit);
  assert.deepEqual(query.volume,{x:5,y:4,z:5});assert.deepEqual(query.excludeTypes,[IDS.meteor,IDS.meteorV2]);
 }
});

test('Cráter: reserva ocho operaciones para escribir; presupuesto parcial difiere sin gastar de más',()=>{
 for(const budget of [0,1,8]){
  const port=portFor([player()],{budget,at:()=>stone});
  assert.equal(excavationSupportSafe(event(),port,p,air),undefined);assert.equal(port.budget.remaining,budget);
  assert.equal(port.queries.length,0);assert.equal(port.reads.length,0);
 }
 const deferred=portFor([player()],{budget:9,at:()=>stone});
 assert.equal(excavationSupportSafe(event(),deferred,p,air),undefined);assert.equal(deferred.budget.remaining,8);
 const exact=portFor([player()],{budget:10,at:()=>stone});
 assert.equal(excavationSupportSafe(event(),exact,p,air),true);assert.equal(exact.budget.remaining,8);
 const empty=portFor([],{budget:9});assert.equal(excavationSupportSafe(event(),empty,p,air),true);assert.equal(empty.budget.remaining,8);
 const abyss=portFor([player()]);assert.equal(excavationSupportSafe(event(),abyss,p,air),false);assert.equal(abyss.reads.length,14);
 const boundary=portFor([player()],{min:64});assert.equal(excavationSupportSafe(event(),boundary,p,air),false);assert.equal(boundary.reads.length,0);
});

test('Limpieza anterior: conserva proyección de before en rollback/restoretrue y aire en destrucción',()=>{
 for(const [phase,restoreOnCleanup,expected] of [['cleaning',false,false],['cleaning',true,true],['rollback',false,true]]){
  const c={...cell(rock),restoreOnCleanup},e={...event([c]),phase};
  const port=portFor([player()],{at:q=>q.y===63?rock:lava});
  assert.equal(cleanupSupportSafe(e,port,p,air),expected,`${phase}/${restoreOnCleanup}`);
 }
 const unmarked={...cell(rock)};delete unmarked.restoreOnCleanup;
 const port=portFor([player()],{at:q=>q.y===63?rock:lava});
 assert.equal(cleanupSupportSafe({...event([unmarked]),phase:'cleaning'},port,p,air),false);
});

test('Cuerpo sobre lecho excavado: limpieza proyecta cleanupTarget; rollback conserva el before original',()=>{
 for(const [before,target,phase,expected] of [[stone,water,'cleaning',true],[stone,lava,'cleaning',false],
  [lava,water,'cleaning',true],[lava,water,'rollback',false]]){
  const c={...cell(rock,before),cleanupTarget:target},e={...event([c]),phase};
  const port=portFor([player()],{at:q=>q.y===63?rock:lava});
  assert.equal(cleanupSupportSafe(e,port,p,air),expected,`${before.type}/${target.type}/${phase}`);
 }
});

test('Cráter: un cuerpo dentro de una celda que será aire no bloquea excavación; una roca sólida sí',()=>{
 const entity=new Player({center:{x:.5,y:64.5,z:.5},extent:{x:.3,y:.3,z:.3}});entity.getComponent=()=>undefined;
 for(const after of [air,water,rock]){
  const e=event([{p:{...p},after,before:stone,kind:after===rock?'meteor':'excavate'}]);e.cursor=0;
  const port=portFor([entity]);assert.equal(clearConstruction(e,port,false),after!==rock);
  assert.equal(port.queries.length,after===rock?1:0);
 }
});

test('Contacto: AABB solo en destino8 bloquea la tanda completa y queda dentro de la consulta',()=>{
 const cells=Array.from({length:8},(_,i)=>({p:{x:i*2,y:64,z:0},after:rock,before:air,kind:'meteor'}));
 const e={...event(cells),cursor:0,contactDestruction:true},before=structuredClone(e);
 const entity=new Player({center:{x:14.5,y:64.5,z:.5},extent:{x:.3,y:.3,z:.3}});
 entity.getComponent=()=>undefined;
 assert.ok(cells.slice(0,7).every(c=>!intersectsVoxel(entity.getAABB(),c.p)));
 assert.equal(intersectsVoxel(entity.getAABB(),cells[7].p),true);
 const narrow=portFor([entity],{budget:96});
 assert.equal(clearConstruction(e,narrow,false,3),true,'Control: consultar solo3 omite el destino8');
 const blocked=portFor([entity],{budget:96});
 assert.equal(clearConstruction(e,blocked,false,8),false,'No debe autorizar escritura sobre el octavo ocupante');
 assert.equal(blocked.queries.length,1);assert.equal(blocked.budget.remaining,95);assert.equal(blocked.reads.length,0);
 const query=blocked.queries[0],box=entity.getAABB();
 for(const axis of ['x','y','z']){
  assert.ok(query.location[axis]<=box.center[axis]-box.extent[axis]);
  assert.ok(query.location[axis]+query.volume[axis]>=box.center[axis]+box.extent[axis]);
 }
 const clear=portFor([],{budget:96});assert.equal(clearConstruction(e,clear,false,8),true);
 assert.deepEqual(e,before,'Consultar ocupación no modifica plan, cursor ni inventario');
});
