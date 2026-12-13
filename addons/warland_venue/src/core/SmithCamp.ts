import {campReplaceable,trimmableCampGround} from './SmithPreviewPlacement.js';
import {assertSmithVisit,type SmithVisit} from './SmithVisit.js';
/** Pure, bounded transaction for the vanilla-block study camp. */
export type CampState=Record<string,string|number|boolean>;
export interface CampValue {type:string;states:CampState;}
export interface CampPoint {x:number;y:number;z:number;}
export interface CampCell {p:CampPoint;before:CampValue;after:CampValue;}
export interface CampRecord {schema:1;phase:'building'|'open'|'cleaning'|'idle';token:string;anchor:CampPoint;cells:CampCell[];next:number;cleaned:number[];visit?:SmithVisit;}
export interface CampPort {read(p:CampPoint):CampValue;write(p:CampPoint,v:CampValue):void;occupiedInventory(p:CampPoint):boolean;blockedByPlayer?(p:CampPoint):boolean;save(r:CampRecord):void;}
export function sameCamp(a:CampValue,b:CampValue):boolean{return a.type===b.type&&Object.keys(a.states).length===Object.keys(b.states).length&&Object.entries(a.states).every(([k,v])=>b.states[k]===v);}
/** Bedrock recalculates these four fence connections when neighbours change.
 * Match the material and all other states; never ignore orientation or inventories. */
export function sameOwnedCamp(a:CampValue,b:CampValue):boolean {
 if(a.type!=='minecraft:spruce_fence'||b.type!==a.type)return sameCamp(a,b);
 const connections=new Set(['minecraft:connection_west','minecraft:connection_east','minecraft:connection_north','minecraft:connection_south']);
 const stable=(v:CampValue):CampValue=>({type:v.type,states:Object.fromEntries(Object.entries(v.states).filter(([k])=>!connections.has(k)))});
 return sameCamp(stable(a),stable(b));
}
export function validateCamp(value:unknown):asserts value is CampRecord {
 const r=value as CampRecord;
 if(!r||r.schema!==1||!['building','open','cleaning','idle'].includes(r.phase)||typeof r.token!=='string'||!r.anchor||![r.anchor.x,r.anchor.y,r.anchor.z].every(Number.isInteger)||!Array.isArray(r.cells)||r.cells.length>128||!Number.isInteger(r.next)||r.next<0||r.next>r.cells.length||!Array.isArray(r.cleaned)||new Set(r.cleaned).size!==r.cleaned.length)throw Error('Diario de campamento incompatible');
 if(r.visit!==undefined){assertSmithVisit(r.visit);if(r.visit.id!==r.token)throw Error('Identidad de visita incompatible');}
 const keys=new Set<string>();
 for(const c of r.cells){
  if(!c||!c.p||![c.p.x,c.p.y,c.p.z].every(Number.isInteger)||Math.abs(c.p.x-r.anchor.x)>3||Math.abs(c.p.z-r.anchor.z)>3||c.p.y<r.anchor.y-1||c.p.y>r.anchor.y+3)throw Error('Celda fuera de campamento');
  const key=JSON.stringify(c.p);if(keys.has(key))throw Error('Celda duplicada');keys.add(key);
  for(const v of [c.before,c.after])if(!v||!v.type.startsWith('minecraft:')||!v.states||Object.values(v.states).some(x=>!['string','number','boolean'].includes(typeof x)))throw Error('Bloque incompatible');
  if(c.p.y===r.anchor.y-1&&(c.after.type!=='minecraft:dirt'||!campReplaceable(c.before.type)))throw Error('Relleno de suelo incompatible');
  if(!campReplaceable(c.before.type)&&!(c.p.y===r.anchor.y&&trimmableCampGround(c.before.type)))throw Error('Origen no reemplazable');
 }
 if(r.cleaned.some(i=>!Number.isInteger(i)||i<0||i>=r.next))throw Error('Cursor de retirada incompatible');
 if(r.phase==='open'&&r.next!==r.cells.length)throw Error('Escena incompleta');
}
/** Intent is durable before each write; a restart restores, never resumes building. */
export function buildCampSlice(r:CampRecord,port:CampPort,budget=6):void {
 for(let n=0;n<budget&&r.next<r.cells.length;n++){
  const c=r.cells[r.next]!;
  if(port.blockedByPlayer?.(c.p))throw Error('Un jugador entró durante la colocación');
  if(!sameCamp(port.read(c.p),c.before)||port.occupiedInventory(c.p))throw Error('El lugar cambió durante la colocación');
  r.next++;port.save(r);
  port.write(c.p,c.after);
  const actual=port.read(c.p);
  if(!sameOwnedCamp(actual,c.after))throw Error('Bloque no confirmado '+JSON.stringify({p:c.p,expected:c.after,actual}));
 }
 if(r.next===r.cells.length){r.phase='open';port.save(r);}
}
/** Top-down restore. Changed/foreign blocks survive; nonempty owned containers wait. */
export function cleanCampSlice(r:CampRecord,port:CampPort,budget=6):{done:boolean;waiting:boolean;preserved:number} {
 let work=0,waiting=false,preserved=0;
 for(let i=r.next-1;i>=0&&work<budget;i--){
  if(r.cleaned.includes(i))continue;work++;const c=r.cells[i]!;const current=port.read(c.p);
  if(sameOwnedCamp(current,c.after)){
   if(port.occupiedInventory(c.p)){waiting=true;continue;}
   port.write(c.p,c.before);
   if(!sameCamp(port.read(c.p),c.before))throw Error('Retirada no confirmada');
  }else if(!sameCamp(current,c.before))preserved++;
  r.cleaned.push(i);port.save(r);
 }
 const done=r.cleaned.length===r.next;
 if(done){r.phase='idle';port.save(r);}
 return {done,waiting,preserved};
}
