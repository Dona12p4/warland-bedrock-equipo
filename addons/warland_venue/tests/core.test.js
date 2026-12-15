import test from 'node:test';
import assert from 'node:assert/strict';
import {Journal,writeConfirmed} from '../src/core/Persistence.js';
import {initialState,sameBlock} from '../src/core/Types.js';
import {assertState,lifecycle,inCylinder,canMine,intersectsSite} from '../src/core/Rules.js';
import {cleanupDecision,reconcileWrite} from '../src/core/Transaction.js';
import {meteorPlan,craterDepth} from '../src/events/meteor/Shape.js';
import {IDS} from '../src/config/Constants.js';
class Store {
  data=new Map();calls=0;failAt=Infinity;after=false;
  getDynamicProperty(k){return this.data.get(k);}
  setDynamicProperty(k,v){this.calls++;if(this.calls===this.failAt&&!this.after)throw Error('disk');this.data.set(k,v);if(this.calls===this.failAt&&this.after)throw Error('uncertain');}
}
const event=()=>({id:'meteor_1',type:'meteor',slot:1,center:{x:0,y:80,z:0},dimension:'minecraft:overworld',phase:'sealed',createdAt:0,impactAt:10,sealUntil:180010,expiresAt:1800010,short:false,clue:{x:0,z:0},cells:[],cursor:0,pendingEnd:0,cleanupCursor:0,hadImpact:true,hadWrites:true,deadline:120000});
const air={type:'minecraft:air',states:{}},dirt={type:'minecraft:dirt',states:{}};
const own={type:IDS.rock,states:{[IDS.slot]:1}},foreign={type:IDS.rock,states:{[IDS.slot]:0}};
test('Caracterización de guardado: setter que arroja después de guardar se confirma por lectura',()=>{
 const s=new Store();s.failAt=1;s.after=true;writeConfirmed(s,'x','correct');assert.equal(s.data.get('x'),'correct');
});
test('Caracterización de guardado: escritura perdida no autoriza continuar',()=>{
 const s=new Store();s.failAt=1;assert.throws(()=>writeConfirmed(s,'x','wrong'));assert.equal(s.data.size,0);
});
test('Journal: cada corte anterior al puntero conserva íntegra la generación confirmada',()=>{
 for(let failure=1;failure<=5;failure++){
  const s=new Store(),j=new Journal(s,x=>{assert.equal(typeof x.payload,'string');});
  j.write({payload:'old'});s.calls=0;s.failAt=failure;
  try{j.write({payload:'new'.repeat(9000)});}catch{}
  const got=j.read();assert.ok(got.payload==='old'||got.payload==='new'.repeat(9000));
 }
});
test('Journal: corrupción o fragmento ausente no se convierte en mundo nuevo ni banco antiguo',()=>{
 const s=new Store(),j=new Journal(s,assertState);j.write(initialState());
 s.data.set('warland_venue:journal:0:0','broken');assert.throws(()=>j.read());
 s.data.delete('warland_venue:journal:0:0');assert.throws(()=>j.read());
});
test('Esquema: fase, cursor o coordenada corruptos se rechazan',()=>{
 for(const mutation of [s=>s.schema=2,s=>s.event.cursor=-1,s=>s.event.cells=[{p:{x:100,y:80,z:0},before:dirt,after:air}],s=>s.settings.enabled='true']){
  const s=initialState();s.event=event();mutation(s);assert.throws(()=>assertState(s));
 }
});
test('Tiempo absoluto: expiración prevalece sobre apertura después de servidor apagado',()=>{
 const e=event();assert.equal(lifecycle(e,180009),'wait');assert.equal(lifecycle(e,180010),'open');assert.equal(lifecycle(e,1800010),'expire');assert.equal(lifecycle(e,999999999),'expire');
});
test('Ámbito: dimensión, borde horizontal, techo y suelo sin alcanzar cuevas profundas',()=>{
 const e=event();assert.equal(inCylinder({x:50,y:80,z:0},e.dimension,e),true);
 for(const [p,d] of [[{x:50.01,y:80,z:0},e.dimension],[{x:0,y:69,z:0},e.dimension],[{x:0,y:101,z:0},e.dimension],[{x:0,y:80,z:0},'minecraft:nether']])assert.equal(inCylinder(p,d,e),false);
});
test('Exclusiones: intersección con borde del área aunque el centro esté fuera',()=>{
 assert.equal(intersectsSite({x:0,y:80,z:0},'minecraft:overworld',[{dimension:'minecraft:overworld',min:{x:49,y:75,z:-2},max:{x:60,y:90,z:2}}]),true);
});
test('Extracción: herramientas, sello, plazo exacto y propiedad; no core reutilizable por jugador',()=>{
 const e=event();assert.equal(canMine(IDS.core,1,'minecraft:iron_pickaxe',e,180011),'tool');
 assert.equal(canMine(IDS.core,1,'minecraft:diamond_pickaxe',e,180009),'sealed');
 assert.equal(canMine(IDS.core,1,'minecraft:netherite_pickaxe',e,180010),'allow');
 assert.equal(canMine(IDS.core,1,'minecraft:diamond_pickaxe',e,1800010),'reserved');
 assert.equal(canMine(IDS.core,0,'minecraft:diamond_pickaxe',e,180011),'reserved');
 assert.equal(canMine(IDS.rock,0,'minecraft:diamond_pickaxe',undefined,0),'allow');
});
test('Transacción incierta: repetir no escribe dos veces y cambio ajeno detiene',()=>{
 const cell={p:{x:0,y:0,z:0},before:dirt,after:own,kind:'meteor'};
 assert.equal(reconcileWrite(cell,dirt),'write');assert.equal(reconcileWrite(cell,own),'already');assert.equal(reconcileWrite(cell,foreign),'conflict');
});
test('Limpieza: conservar cráter, bloque reemplazado por el mismo tipo y celdas minadas',()=>{
 const cell={p:{x:0,y:0,z:0},before:dirt,after:own,kind:'meteor'};
 assert.equal(cleanupDecision(cell,own,1,false),'remove');assert.equal(cleanupDecision(cell,foreign,1,false),'conflict');
 assert.equal(cleanupDecision(cell,air,1,false),'skip');
 assert.equal(cleanupDecision({...cell,kind:'excavate',after:air},air,1,false),'skip');
});
test('Cancelación parcial: restaurar solo estado esperado, nunca cubrir construcción posterior',()=>{
 const cell={p:{x:0,y:0,z:0},before:dirt,after:air,kind:'excavate'};
 assert.equal(cleanupDecision(cell,air,1,true),'restore');assert.equal(cleanupDecision(cell,dirt,1,true),'skip');
 assert.equal(cleanupDecision(cell,{type:'minecraft:chest',states:{}},1,true),'conflict');
});
test('Forma: 24 núcleos únicos, sin cajas de colisión de la entidad visual ni celdas duplicadas',()=>{
 const cells=meteorPlan(1);assert.equal(cells.filter(c=>c.after.type===IDS.core).length,24);
 assert.equal(new Set(cells.map(c=>JSON.stringify(c.p))).size,cells.length);
 assert.ok(cells.length<2500);assert.ok(cells.every(c=>c.p.y>=-6&&c.p.y<=3));
});
test('Dos salidas: peldaños de a lo sumo un bloque y paso sin meteorito en ambas rampas',()=>{
 const cells=meteorPlan(1);
 for(const sign of [-1,1]){
  let previous=6;
  for(let n=1;n<=7;n++){
   const x=sign===1?n:-n-1,depth=craterDepth(x,0);
   assert.ok(Math.abs(previous-depth)<=1,`${x}: ${previous}→${depth}`);previous=depth;
   assert.ok(!cells.some(c=>c.kind==='meteor'&&c.p.x===x&&c.p.z===0&&c.p.y>=-depth));
  }
 }
});
test('Comparar bloques incluye estados, independientemente del orden de claves',()=>{
 assert.ok(sameBlock({type:'a',states:{b:1,c:true}},{type:'a',states:{c:true,b:1}}));
 assert.equal(sameBlock(own,foreign),false);
});
test('Journal: un puntero corrupto en write/patch lanza un error descriptivo y no escribe',()=>{
  for(const bad of ['{no json','null','{"bank":7,"count":1,"hash":"x"}','{"bank":0,"count":0,"hash":"x"}']){
    const s=new Store(),j=new Journal(s,()=>{},"warland_venue:journal",()=>{});
    s.data.set("warland_venue:journal",bad);
    assert.throws(()=>j.write({payload:'x'}),e=>e instanceof Error&&!(e instanceof TypeError));
    assert.throws(()=>j.patch({a:1}),e=>e instanceof Error&&!(e instanceof TypeError));
    assert.equal(s.calls,0);assert.equal(s.data.get("warland_venue:journal"),bad);assert.equal(s.data.size,1);
  }
});
test('quarantine: registra una sola vez por etiqueta y readGuarded conserva el estado',async()=>{
  const {quarantine,readGuarded}=await import('../src/core/Persistence.js');
  const warn=console.warn,logs=[];console.warn=m=>logs.push(m);
  try{
    for(let i=0;i<3;i++)assert.deepEqual(readGuarded('prueba/uno',()=>{throw Error('roto');}),{ok:false});
    quarantine('prueba/dos',Error('x'));quarantine('prueba/dos',Error('x'));
    assert.equal(logs.length,2);assert.match(logs[0],/^\[Venue\/prueba\/uno\] Estado no legible; se conserva sin cambios: Error: roto/);
    assert.deepEqual(readGuarded('prueba/tres',()=>5),{ok:true,value:5});
  }finally{console.warn=warn;}
});
