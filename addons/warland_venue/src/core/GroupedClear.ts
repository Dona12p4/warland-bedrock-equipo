import {LIMITS} from '../config/Constants.js';
import {prepareClearPlan} from './FluidHandoff.js';
import {liquidKind,sameLiquid} from './Fluids.js';
import {sameBlock,type BlockValue,type EventRecord,type Vec} from './Types.js';

export type GroupClearEntry={index:number;p:Vec;before:BlockValue};
export const clearPendingLimit=(e:Pick<EventRecord,'groupedClear'>):number=>e.groupedClear?LIMITS.groupedClearCells:1;
export const isClearTarget=(value:BlockValue):boolean=>value.type==='minecraft:air'||!!liquidKind(value.type);
export const matchesClear=(current:BlockValue,target:BlockValue):boolean=>sameBlock(current,target)||sameLiquid(current,target);

/** Solo al crear un evento nuevo: el exterior excavable comparte el contacto final.
 * No mueve ninguna celda ni convierte decoración/mineral en un hueco. */
export function prepareGroupedClearPlan(e:Pick<EventRecord,'cells'|'contactPlan'>,impact:number):NonNullable<EventRecord['clearPlan']>{
  const plan=prepareClearPlan(e),bodyEnd=e.contactPlan!.bodyEnd;
  for(let i=bodyEnd;i<e.cells.length;i++){
    const cell=e.cells[i]!;
    if(!isClearTarget(cell.after)||matchesClear(cell.before,cell.after))continue;
    cell.intermediate={type:cell.after.type,states:{...cell.after.states}};plan.indices.push(i);
  }
  const end=plan.indices.length,last=plan.gates.at(-1);
  if(end>(last?.end??0)){
    if(last&&last.tick>impact)throw Error('group-clear-impact');
    if(last?.tick===impact)last.end=end;else plan.gates.push({tick:impact,end});
  }
  return plan;
}
/** Una ventana ya anunciada nunca se recorta ni se mezcla con un destino nuevo. */
export function clearGroupWindow(e:Pick<EventRecord,'cells'|'clearPlan'|'clearCursor'|'clearPendingEnd'>,eligibleEnd:number):{start:number;end:number;target:BlockValue}|undefined{
  const plan=e.clearPlan,start=e.clearCursor??0;
  if(!plan||start>=eligibleEnd)return;
  const target=e.cells[plan.indices[start]!]!.intermediate;
  if(!target||!isClearTarget(target))throw Error('group-clear-target');
  const pending=e.clearPendingEnd??start;
  let end=start;
  const limit=pending>start?pending:Math.min(eligibleEnd,start+LIMITS.groupedClearCells);
  for(;end<limit;end++){
    const next=e.cells[plan.indices[end]!]!.intermediate;
    if(!next||!sameBlock(next,target)){
      if(pending>start)throw Error('group-clear-mixed-intent');
      break;
    }
  }
  return{start,end,target};
}
/** Resultado nativo = posiciones, nunca una cantidad asumida como prefijo. */
export function clearReceipt(entries:readonly GroupClearEntry[],returned:readonly Vec[]):Set<string>{
  const key=(p:Vec)=>`${p.x},${p.y},${p.z}`,allowed=new Set(entries.map(entry=>key(entry.p))),receipt=new Set<string>();
  for(const p of returned){
    const k=key(p);
    if(![p.x,p.y,p.z].every(Number.isSafeInteger)||!allowed.has(k)||receipt.has(k))throw Error('group-clear-receipt');
    receipt.add(k);
  }
  return receipt;
}
