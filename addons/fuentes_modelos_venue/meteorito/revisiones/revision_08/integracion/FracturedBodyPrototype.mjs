// Prototipo puro, fuera del addon y sin llamadas al mundo. No migra eventos.
import study from '../estudio.json' with {type:'json'};
import {IDS,LIMITS} from '../../../../../addon/behavior_packs/scripts/config/Constants.js';
import {keyOf,sameBlock} from '../../../../../addon/behavior_packs/scripts/core/Types.js';
import {liquidKind} from '../../../../../addon/behavior_packs/scripts/core/Fluids.js';
import {surfaceStates} from '../../../../../addon/behavior_packs/scripts/events/meteor/SurfaceMaterial.js';
import {TERRAIN_CONTAINER_SCAN,TerrainPlanError,terrainSamplesForPolicy,inspectTerrainBlock,isTerrainSupport,isProtectedTerrainBlock,terrainPreservationError} from '../../../../../addon/behavior_packs/scripts/events/meteor/TerrainPlan.js';
import {crystalRimPlan} from '../../../../../addon/behavior_packs/scripts/events/meteor/CrystalRimPlan.js';
import {canopySurveyCells} from '../../../../../addon/behavior_packs/scripts/events/meteor/CanopyPlan.js';
import {finishImpactScene,finishContactScene} from '../../../../../addon/behavior_packs/scripts/events/meteor/ImpactScenePlan.js';
import {contactFormationOrder} from '../../../../../addon/behavior_packs/scripts/events/meteor/ImpactFormation.js';
import {CRATER_RADIUS,craterSurveyCells} from '../../../../../addon/behavior_packs/scripts/events/meteor/CraterSurvey.js';
import {adaptiveCraterPlan} from './FracturedCraterBridge.mjs';

export const ADAPTATION_LIMITS=Object.freeze({baseExtension:1,fragmentMinShift:-3,fragmentMaxShift:3,fragmentRelocationXZ:2});
const SIDES=[{x:1,y:0,z:0},{x:-1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:-1,z:0},{x:0,y:0,z:1},{x:0,y:0,z:-1}];
const HALO=[{x:0,y:0,z:0},...SIDES];
const plus=(p,d)=>({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});
const down=p=>({...p,y:p.y-1});
const order=(a,b)=>b.p.y-a.p.y||a.p.x-b.p.x||a.p.z-b.p.z;
const copy=value=>({...value,states:{...value.states}});
const clone=c=>({...c,p:{...c.p},sourcePosition:{...c.sourcePosition}});
const columnBases=entries=>{
 const columns=new Map();
 for(const c of entries){const key=`${c.p.x},${c.p.z}`;if(!columns.has(key)||columns.get(key).p.y>c.p.y)columns.set(key,c);}
 return [...columns.values()];
};
const read=(samples,p)=>{
 const value=samples.get(keyOf(p));
 if(!value)throw new TerrainPlanError('incomplete','Falta una muestra R8; no se presume aire',p);
 return value;
};
const usable=value=>!isProtectedTerrainBlock(value)&&!value.preserve&&value.type!=='minecraft:bedrock'&&isTerrainSupport(value,'body_on_surface');
const surface=(samples,x,z)=>{
 for(let y=TERRAIN_CONTAINER_SCAN.maxY;y>=TERRAIN_CONTAINER_SCAN.minY;y--){
  const value=read(samples,{x,y,z});
  if(inspectTerrainBlock(value,'body_on_surface')==='ground')return y<TERRAIN_CONTAINER_SCAN.maxY?y+1:undefined;
 }
};

/** La pendiente de estudio es un fixture. Esta candidata conserva la masa270 y
 * todos sus núcleos; solo prolonga corteza basal una celda hasta apoyo existente.
 * Las piezas laterales se trasladan enteras en Y, con la misma extensión acotada. */
export function fracturedBodyPlan(slot,samples,environmentHint){
 const centerOffsetY=surface(samples,0,0);
 if(centerOffsetY===undefined)throw new TerrainPlanError('no_ground','No se encontró apoyo central R8');
 const absolute=p=>({...p,y:p.y+centerOffsetY});
 const extend=entries=>{
  const extended=entries.map(clone);
  for(const base of columnBases(entries)){
   const q=absolute(down(base.p));
   if(usable(read(samples,q)))continue;
   const below=down(q);
   if(usable(read(samples,below)))extended.push({...clone(base),p:down(base.p),core:false,supportExtension:true});
  }
  return extended;
 };
 let placements=extend(study.cellsMap.filter(c=>c.part==='masa'));
 const fragmentReports=[];
 for(const part of ['fragmento_1','fragmento_2','fragmento_3']){
  const source=study.cellsMap.filter(c=>c.part===part),bases=columnBases(source);
  const floors=bases.map(c=>surface(samples,c.p.x,c.p.z));
  const shift=floors.every(y=>y!==undefined)?Math.max(...floors)-centerOffsetY:undefined;
  if(shift===undefined||shift<ADAPTATION_LIMITS.fragmentMinShift||shift>ADAPTATION_LIMITS.fragmentMaxShift){
   fragmentReports.push({part,status:'omitted_before_corridor',reason:'El apoyo sale de la adaptación acotada',shift});continue;
  }
  const fragment=extend(source.map(c=>({...clone(c),p:{...c.p,y:c.p.y+shift}})));
  const supported=columnBases(fragment).every(c=>usable(read(samples,absolute(down(c.p)))));
  if(!supported){fragmentReports.push({part,status:'omitted_before_corridor',reason:'Desnivel de apoyo mayor que una celda',shift});continue;}
  placements.push(...fragment);fragmentReports.push({part,status:'candidate',shift,cells:fragment.length});
 }
 if(!columnBases(placements.filter(c=>c.part==='masa')).some(c=>usable(read(samples,absolute(down(c.p))))))
  throw new TerrainPlanError('core_space','La masa R8 no conserva contacto con terreno observado');
 const positions=new Set();
 const cells=placements.map(c=>{
  const p=c.p,q=absolute(p),key=keyOf(p);
  if(positions.has(key))throw new TerrainPlanError('overlap','Solapamiento interno R8',p);positions.add(key);
  if(Math.abs(p.y)>12||q.y<=TERRAIN_CONTAINER_SCAN.minY||q.y>=TERRAIN_CONTAINER_SCAN.maxY)
   throw new TerrainPlanError('relief','El cuerpo R8 sale de la altura comprobada',q);
  for(const d of HALO){
   const near=plus(q,d),value=read(samples,near);
   if(isProtectedTerrainBlock(value))throw new TerrainPlanError('container','El cuerpo R8 tocaría un contenedor o su soporte inmediato',near,value.type);
   if(value.preserve||value.type==='minecraft:bedrock')throw terrainPreservationError(value,near,'El cuerpo R8');
  }
  const type=c.core?IDS.core:IDS.rock;
  return {p:{...p},kind:'meteor',restoreOnCleanup:!!liquidKind(read(samples,q).type),
   after:{type,states:{[IDS.slot]:slot,...(c.core?{[IDS.open]:false}:{}),...surfaceStates(c.sourcePosition),[IDS.readable]:true}}};
 });
 if(cells.filter(c=>c.after.type===IDS.core).length!==24)throw new TerrainPlanError('core_space','R8 debe conservar exactamente24núcleos');
 const medium=liquidKind(read(samples,{x:0,y:centerOffsetY,z:0}).type);
 return {centerOffsetY,environment:environmentHint??medium??'dry',cells:cells.sort(order),
  study:{placements,fragments:fragmentReports,
   // Antes de que body sobrescriba cuts: necesario si luego se omite un fragmento.
   substrates:new Map(placements.map(c=>[keyOf(c.p),copy(read(samples,absolute(c.p)))]))}};
}

/** Primera etapa. extra son muestras reales pendientes, no inferencias de aire. */
export function prepareFracturedScene(slot,samples,environmentHint){
 const working=terrainSamplesForPolicy(samples,true);
 const terrain=crystalRimPlan(adaptiveCraterPlan(slot,working,environmentHint,true,true,fracturedBodyPlan),working);
 return {terrain,extra:canopySurveyCells(terrain.cells,working,terrain.centerOffsetY,true)};
}

// Misma noción de salida del cráter actual: dos huecos, apoyo estable y saltos
// de como máximo una celda. Solo se usa para rechazar una recolocación que corte
// una salida antes alcanzable; no excava escaleras ni repara desniveles previos.
function reachableFloors(value,offset){
 const columns=new Map([...craterSurveyCells()].map(p=>[`${p.x},${p.z}`,{x:p.x,z:p.z}]));
 const free=b=>b&&(b.type==='minecraft:air'||inspectTerrainBlock(b,'legacy')==='plant'&&b.type!=='minecraft:snow_layer');
 const stand=p=>free(value(p))&&free(value({...p,y:p.y+1}))&&usable(value(down(p))??{type:'minecraft:air',states:{}});
 const nodes=new Map(),reachable=new Set(),queue=[];
 for(const [key,{x,z}] of columns){
  for(let y=TERRAIN_CONTAINER_SCAN.maxY-1-offset;y>TERRAIN_CONTAINER_SCAN.minY-offset;y--){
   if(!stand({x,y,z}))continue;nodes.set(key,{x,y,z});
   if(Math.hypot(x+.5,z+.5)>=CRATER_RADIUS){reachable.add(key);queue.push(key);}break;
  }
 }
 for(let i=0;i<queue.length;i++){
  const p=nodes.get(queue[i]);
  for(const d of SIDES.filter(d=>d.y===0)){
   const key=`${p.x+d.x},${p.z+d.z}`,next=nodes.get(key);
   if(next&&!reachable.has(key)&&Math.abs(p.y-next.y)<=1){reachable.add(key);queue.push(key);}
  }
 }
 return {nodes,reachable,stand};
}

function relocateFragment(part,slot,scene,placements,working){
 const offset=scene.centerOffsetY,absolute=p=>({...p,y:p.y+offset});
 const final=new Map(scene.cells.map(c=>[keyOf(c.p),c]));
 const original=p=>working.get(keyOf(absolute(p)));
 const value=p=>final.get(keyOf(p))?.after??original(p);
 const beforeRoutes=reachableFloors(value,offset);
 const shifts=[];
 for(let dx=-ADAPTATION_LIMITS.fragmentRelocationXZ;dx<=ADAPTATION_LIMITS.fragmentRelocationXZ;dx++)
  for(let dz=-ADAPTATION_LIMITS.fragmentRelocationXZ;dz<=ADAPTATION_LIMITS.fragmentRelocationXZ;dz++)shifts.push({dx,dz});
 shifts.sort((a,b)=>a.dx*a.dx+a.dz*a.dz-b.dx*b.dx-b.dz*b.dz||a.dx-b.dx||a.dz-b.dz);
 const source=study.cellsMap.filter(c=>c.part===part),existing=new Set(placements.map(c=>keyOf(c.p)));
 let attempts=0;
 for(const {dx,dz} of shifts){
  attempts++;
  let candidate=source.map(c=>({...clone(c),p:{...c.p,x:c.p.x+dx,z:c.p.z+dz}}));
  if(candidate.some(c=>[0,1].some(x=>[0,1].some(z=>Math.hypot(c.p.x+x,c.p.z+z)>CRATER_RADIUS))))continue;
  const bases=columnBases(candidate),floors=bases.map(c=>{
   for(let y=Math.min(ADAPTATION_LIMITS.fragmentMaxShift,TERRAIN_CONTAINER_SCAN.maxY-offset);y>=ADAPTATION_LIMITS.fragmentMinShift;y--){
    const p={...c.p,y};if(usable(value(down(p))??{type:'minecraft:air',states:{}})&&!existing.has(keyOf(down(p))))return y;
   }
  });
  if(floors.some(y=>y===undefined))continue;
  const shift=Math.max(...floors);
  candidate=candidate.map(c=>({...c,p:{...c.p,y:c.p.y+shift}}));
  for(const base of columnBases(candidate)){
   const below=down(base.p);
   if(usable(value(below)??{type:'minecraft:air',states:{}})&&!existing.has(keyOf(below)))continue;
   if(usable(value(down(below))??{type:'minecraft:air',states:{}})&&!existing.has(keyOf(down(below))))
    candidate.push({...clone(base),p:below,core:false,supportExtension:true});
  }
  if(columnBases(candidate).some(c=>!usable(value(down(c.p))??{type:'minecraft:air',states:{}})||existing.has(keyOf(down(c.p)))))continue;
  let safe=true;
  for(const c of candidate){
   const current=value(c.p);
   if(Math.abs(c.p.y)>12||!current||current.type!=='minecraft:air'&&!liquidKind(current.type)||HALO.some(d=>existing.has(keyOf(plus(c.p,d))))){safe=false;break;}
   for(const d of HALO){
    const near=original(plus(c.p,d));
    if(!near||isProtectedTerrainBlock(near)||near.preserve||near.type==='minecraft:bedrock'){safe=false;break;}
   }
   if(!safe)break;
  }
  if(!safe)continue;
  const cells=candidate.map(c=>{
   const before=original(c.p),substrate=value(c.p);
   return {p:{...c.p},kind:'meteor',restoreOnCleanup:!!liquidKind(before.type),
    ...(liquidKind(substrate.type)?{cleanupTarget:copy(substrate)}:{}),
    after:{type:IDS.rock,states:{[IDS.slot]:slot,...surfaceStates(c.sourcePosition),[IDS.readable]:true}}};
  });
  const overlay=new Map(cells.map(c=>[keyOf(c.p),c.after]));
  const afterRoutes=reachableFloors(p=>overlay.get(keyOf(p))??value(p),offset);
  if([...beforeRoutes.reachable].some(key=>{
   const p=beforeRoutes.nodes.get(key);
   return afterRoutes.stand(p)&&(!afterRoutes.reachable.has(key)||afterRoutes.nodes.get(key)?.y!==p.y);
  }))continue;
  for(const cell of cells)final.set(keyOf(cell.p),cell);
  return {scene:{...scene,cells:[...final.values()]},placements:candidate,
   report:{part,status:'relocated_after_corridor',dx,dz,shift,cells:cells.length,attempts}};
 }
 return {report:{part,status:'omitted_after_relocation',reason:'Sin apoyo y salida seguros en25desplazamientosXZ, sin nueva excavación',attempts}};
}

/** Composición posterior a copa/corredor. Nunca deja apoyos que el propio corredor
 * borrará. Omitir una pieza restaura su destino de cráter, no su terreno original. */
export function finishFracturedScene(prepared,samples,corridor){
 const working=terrainSamplesForPolicy(samples,true);
 let base=finishImpactScene(prepared.terrain,working,true);
 let scene=finishContactScene(base,working,corridor,true);
 const {centerOffsetY}=scene,absolute=p=>({...p,y:p.y+centerOffsetY});
 const final=new Map(scene.cells.map(c=>[keyOf(c.p),c]));
 const value=p=>final.get(keyOf(p))?.after??read(working,absolute(p));
 const rejected=new Set(),reports=[];
 for(const report of base.study.fragments){
  if(report.status!=='candidate'){reports.push({...report});continue;}
  const part=base.study.placements.filter(c=>c.part===report.part);
  const missing=columnBases(part).filter(c=>!usable(value(down(c.p))));
  if(missing.length){
   rejected.add(report.part);reports.push({...report,status:'omitted_after_corridor',
    reason:'El mundo final proyectado no conserva todos sus apoyos',unsupported:missing.map(c=>down(c.p))});
  }else reports.push({...report,status:'kept'});
 }
 if(rejected.size){
  const cells=new Map(base.cells.map(c=>[keyOf(c.p),c]));
  for(const c of base.study.placements.filter(c=>rejected.has(c.part))){
   const key=keyOf(c.p),substrate=base.study.substrates.get(key),before=read(working,absolute(c.p));
   cells.delete(key);
   if(!sameBlock(before,substrate))cells.set(key,{p:{...c.p},kind:'excavate',after:copy(substrate),restoreOnCleanup:false});
  }
  base={...base,cells:[...cells.values()]};scene=finishContactScene(base,working,corridor,true);
 }
 const placements=base.study.placements.filter(c=>!rejected.has(c.part));
 for(let i=0;i<reports.length;i++){
  if(reports[i].status==='kept')continue;
  const previous=reports[i];
  const relocated=relocateFragment(previous.part,scene.cells.find(c=>c.after.type===IDS.core).after.states[IDS.slot],scene,placements,working);
  reports[i]={...relocated.report,previous};
  if(relocated.scene){scene=relocated.scene;placements.push(...relocated.placements);}
 }
 const own=scene.cells.filter(c=>c.kind==='meteor');
 if(own.filter(c=>c.after.type===IDS.core).length!==24)throw new TerrainPlanError('core_space','La composición R8 perdió núcleos');
 if(scene.cells.length>LIMITS.maxCells)throw new TerrainPlanError('limit','R8 supera el límite existente de destinos');
 const {study:ignored,...terrain}=scene;
 const ordered=contactFormationOrder(terrain.cells,corridor);
 return {terrain:{...terrain,cells:ordered.cells},contactPlan:ordered.contactPlan,
  study:{placements,fragments:reports,baseExtension:ADAPTATION_LIMITS.baseExtension,integrated:false}};
}
