import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,sameBlock} from '../src/core/Types.js';
import {prepareClearPlan,clearEnd} from '../src/core/FluidHandoff.js';
import {formationProgress,applyFormationProgress} from '../src/core/FormationProgress.js';
import {assertState} from '../src/core/Rules.js';
import {Journal} from '../src/core/Persistence.js';
import {reconcileWrite,cleanupDecision} from '../src/core/Transaction.js';
const air={type:'minecraft:air',states:{}},wood={type:'minecraft:oak_log',states:{pillar_axis:'y'}},
 rock={type:'warland_meteor:rock',states:{'warland_meteor:slot':1,'warland_meteor:readable':true}};
function state(){
 const s=initialState();s.schema=4;s.event={id:'two_stage',type:'meteor',slot:1,center:{x:0,y:64,z:0},dimension:'minecraft:overworld',phase:'falling',
  short:true,clue:{x:0,z:0},createdAt:0,deadline:120000,hadImpact:false,hadWrites:false,cursor:0,pendingEnd:0,cleanupCursor:0,
  impactV3:true,adaptiveCrater:true,formationV2:true,terrainPolicy:'body_on_surface',contactDestruction:true,fluidHandoff:true,sceneElapsed:60,
  clearCursor:0,clearPendingEnd:0,contactPlan:{bodyEnd:2,gates:[{tick:80,end:1},{tick:100,end:2}]},
  cells:[{p:{x:0,y:65,z:0},kind:'meteor',before:wood,after:rock},{p:{x:0,y:64,z:0},kind:'meteor',before:air,after:rock}]};
 s.event.clearPlan=prepareClearPlan(s.event);return s;
}
function store(){return{data:new Map(),calls:0,failAt:Infinity,after:false,getDynamicProperty(k){return this.data.get(k);},setDynamicProperty(k,v){this.calls++;if(this.calls===this.failAt&&!this.after)throw Error('disk');this.data.set(k,v);if(this.calls===this.failAt&&this.after)throw Error('uncertain');}};}
const journal=s=>new Journal(s,assertState,'test',applyFormationProgress);
test('Relevo: aire previo no obliga a formar la masa durante la caída; solo obstáculo entra al despeje',()=>{
 const s=state(),e=s.event;assertState(s);
 assert.deepEqual(e.clearPlan,{indices:[0],gates:[{tick:80,end:1}]});
 assert.equal(clearEnd(e,79),0);assert.equal(clearEnd(e,80),1);assert.equal(clearEnd(e,100),1);
 assert.deepEqual(e.cells[0].intermediate,air);assert.equal(e.cells[1].intermediate,undefined);
 const empty=state().event;for(const c of empty.cells){c.before=air;delete c.intermediate;}
 assert.deepEqual(prepareClearPlan(empty),{indices:[],gates:[]});
});
test('Relevo: agua y lava existentes bajo un sólido futuro se conservan hasta la formación',()=>{
 for(const type of ['minecraft:water','minecraft:lava']){
  const e=state().event;e.cells[0].before={type,states:{liquid_depth:0}};delete e.cells[0].intermediate;
  assert.equal(prepareClearPlan(e).indices.length,0);
 }
});
test('Relevo sumergido: suelo sólido se despeja al medio conservado, sin hueco de aire que entre en conflicto',()=>{
 for(const type of ['minecraft:water','minecraft:lava']){
  const e=state().event,cell=e.cells[0];cell.cleanupTarget={type,states:{liquid_depth:0}};
  prepareClearPlan(e);assert.deepEqual(cell.intermediate,cell.cleanupTarget);cell.cleared=true;
  const flowing={type:type.replace('minecraft:','minecraft:flowing_'),states:{liquid_depth:3}};
  assert.equal(reconcileWrite(cell,flowing),'write');assert.equal(cleanupDecision(cell,flowing,1,true,type.endsWith('water')?'water':'lava',true,true,true),'restore');
 }
});
test('Diario4: distingue intención/confirmación de despeje y nunca adelanta cursor sólido',()=>{
 const s=state(),db=store(),j=journal(db);j.write(s);const e=s.event;
 e.clearPendingEnd=1;e.hadWrites=true;j.patch(formationProgress(e,new Map()));
 let read=j.read().event;assert.equal(read.clearCursor,0);assert.equal(read.clearPendingEnd,1);assert.equal(read.cells[0].cleared,undefined);assert.equal(read.cursor,0);
 e.clearCursor=1;e.clearPendingEnd=1;j.patch(formationProgress(e,new Map()));
 read=j.read().event;assert.equal(read.cells[0].cleared,true);assert.equal(read.cells[0].touched,undefined);assert.equal(read.cursor,0);assert.deepEqual(read.cells[0].before,wood);
 read.phase='building';s.event=read;j.write(s);
 read.pendingEnd=1;j.patch(formationProgress(read,new Map()));
 const pending=j.read().event;assert.equal(pending.pendingEnd,1);assert.equal(pending.cells[0].cleared,true);
 read.cursor=1;read.pendingEnd=1;j.patch(formationProgress(read,new Map()));
 const final=j.read().event;assert.equal(final.cells[0].touched,true);assert.deepEqual(final.cells[0].before,wood);
});
test('Diario4: corte en cualquiera de las escrituras del delta conserva intención confirmada',()=>{
 for(const after of [false,true])for(const failAt of [1,2,3]){
  const s=state(),db=store(),j=journal(db);j.write(s);s.event.clearPendingEnd=1;s.event.hadWrites=true;j.patch(formationProgress(s.event,new Map()));
  db.calls=0;db.failAt=failAt;db.after=after;s.event.clearCursor=1;
  try{j.patch(formationProgress(s.event,new Map()));}catch{}
  const e=j.read().event;assert.ok([0,1].includes(e.clearCursor));assert.equal(e.clearPendingEnd,1);assert.equal(e.cursor,0);assert.deepEqual(e.cells[0].before,wood);
 }
});
test('Dos pasos: rollback repone original desde aire confirmado; no adopta sólidos ajenos ni destruye cofres',()=>{
 const cell=state().event.cells[0];cell.cleared=true;
 assert.equal(reconcileWrite(cell,air),'write');assert.equal(cleanupDecision(cell,air,1,true,'dry',true,true,true),'restore');
 assert.equal(cleanupDecision(cell,wood,1,true),'skip');
 for(const value of [rock,{type:'minecraft:chest',states:{}},{type:'minecraft:stone',states:{}}])assert.equal(cleanupDecision(cell,value,1,true),'conflict');
 cell.touched=true;assert.equal(cleanupDecision(cell,rock,1,true),'restore');assert.equal(cleanupDecision(cell,rock,1,false),'remove');
});
test('Diario4: desaparición previa ajena queda en before y no reconstruye el árbol al cancelar',()=>{
 const s=state(),db=store(),j=journal(db);j.write(s);s.event.clearCursor=1;s.event.clearPendingEnd=1;
 j.patch(formationProgress(s.event,new Map([[0,air]])));
 const e=j.read().event;assert.deepEqual(e.cells[0].before,air);assert.equal(cleanupDecision(e.cells[0],air,1,true),'skip');
 assert.throws(()=>applyFormationProgress(state(),{...formationProgress(s.event,new Map([[1,air]]))}),/rebase/);
});
test('Diario4: disminución nativa de caras de vine conserva delta legible sin admitir crecimiento ni inventario',()=>{
 const s=state(),e=s.event,old={type:'minecraft:vine',states:{vine_direction_bits:10},preserve:true,terrainSafety:'ordinary'};
 e.cells[0].before=old;const db=store(),j=journal(db);j.write(s);e.clearPendingEnd=1;
 const next={...old,states:{vine_direction_bits:2}};j.patch(formationProgress(e,new Map([[0,next]])));
 assert.deepEqual(j.read().event.cells[0].before,next);
 for(const bad of [{...old,states:{vine_direction_bits:15}},{...next,protected:true},{...next,terrainSafety:'foreign_data'},{...next,states:{vine_direction_bits:2,extra:1}}]){
  const base=state();base.event.cells[0].before=old;
  assert.throws(()=>applyFormationProgress(base,formationProgress(e,new Map([[0,bad]]))),/formation-progress/);
 }
});
test('Diario4: no se acepta con lector/esquema anterior ni con cursores, gates o sólidos prematuros',()=>{
 for(const mutate of [s=>s.schema=3,s=>s.event.cursor=1,s=>s.event.clearPlan.indices.push(1),s=>s.event.clearPendingEnd=2,
  s=>s.event.clearPlan.gates[0].end=2,s=>s.event.clearPlan.indices[0]=-1,s=>s.event.cells[0].intermediate=rock]){
  const s=state();mutate(s);assert.throws(()=>assertState(s));
 }
 const s=state(),p=formationProgress(s.event,new Map());
 for(const change of [{kind:'formation_v2'},{clearCursor:-1},{clearCursor:2,clearPendingEnd:2},{clearPendingEnd:2}])assert.throws(()=>applyFormationProgress(state(),{...p,...change}));
});
test('Material legible: defaultfalse de Bedrock conserva igualdad legacy, true no se confunde',()=>{
 const old={type:rock.type,states:{'warland_meteor:slot':1}};
 assert.equal(sameBlock(old,{type:old.type,states:{...old.states,'warland_meteor:readable':false}}),true);
 assert.equal(sameBlock(old,rock),false);
});

test('Agua que invade un despeje confirmado no bloquea construcción ni recuperación',()=>{
 const before={type:'minecraft:dirt',states:{}},water={type:'minecraft:water',states:{liquid_depth:0}};
 const cell={p:{x:1,y:2,z:3},before,after:rock,kind:'meteor',intermediate:air,cleared:true};
 assert.equal(reconcileWrite(cell,water),'write');
 assert.equal(reconcileWrite({...cell,kind:'excavate',after:air},water),'already');
 assert.equal(cleanupDecision(cell,water,1,true,'dry',true,true,true),'skip');
 for(const current of [{type:'minecraft:lava',states:{}},{type:'minecraft:chest',states:{},protected:true},{type:'minecraft:stone',states:{}},{...water,protected:true}]){
  assert.equal(reconcileWrite(cell,current),'conflict');
  assert.equal(cleanupDecision(cell,current,1,true,'dry',true,true,true),'conflict');
 }
 assert.equal(reconcileWrite({...cell,cleared:false},water),'conflict');
 assert.equal(cleanupDecision({...cell,cleared:false},water,1,true),'conflict');
});

test('Diario7: conserva planta y agua secundaria, rechaza su uso en lectores/esquemas anteriores',()=>{
 const s=state(),e=s.event;s.schema=7;Object.assign(e,{groupedClear:true,obliqueEntry:true,aquaticPlants:true});
 const plant={type:'minecraft:seagrass',states:{sea_grass_type:'default'},waterlogged:true,preserve:true,terrainSafety:'ordinary'};
 e.cells[0].before=plant;e.clearPlan=prepareClearPlan(e);
 assert.equal(e.cells[0].intermediate.type,'minecraft:water');
 const db=store(),j=journal(db);j.write(s);assert.deepEqual(j.read().event.cells[0].before,plant);
 const old=structuredClone(s);old.schema=6;delete old.event.aquaticPlants;assert.throws(()=>assertState(old),/aquatic-block/);
 e.clearPendingEnd=1;e.clearCursor=1;j.patch(formationProgress(e,new Map([[0,{type:'minecraft:water',states:{liquid_depth:0}}]])));
 assert.equal(j.read().event.cells[0].before.type,'minecraft:water');
});

test('Kelp: cortar la punta permite rebase de edad nativa con agua, no datos arbitrarios',async()=>{
 const {naturalAquaticChange}=await import('../src/core/AquaticPlants.js');
 const kelp={type:'minecraft:kelp',states:{kelp_age:25},waterlogged:true,preserve:true,terrainSafety:'ordinary'};
 assert.equal(naturalAquaticChange(kelp,{...kelp,states:{kelp_age:14}}),true);
 for(const v of [{...kelp,waterlogged:false},{...kelp,protected:true},{...kelp,states:{kelp_age:26}},{...kelp,states:{kelp_age:14,other:1}},{type:'minecraft:lava',states:{}}])assert.equal(naturalAquaticChange(kelp,v),false);
 const s=state(),e=s.event;s.schema=7;Object.assign(e,{groupedClear:true,obliqueEntry:true,aquaticPlants:true});e.cells[0].before=kelp;e.clearPlan=prepareClearPlan(e);
 const db=store(),j=journal(db);j.write(s);e.clearPendingEnd=1;
 const aged={...kelp,states:{kelp_age:14}};j.patch(formationProgress(e,new Map([[0,aged]])));
 assert.deepEqual(j.read().event.cells[0].before,aged);
});
