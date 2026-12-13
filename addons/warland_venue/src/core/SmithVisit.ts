import {SMITH_VISIT as C} from '../config/SmithVisit.js';
export interface SmithVisit {id:string;endsAt:number;durationMs:number;announced:boolean;warned:boolean;short:boolean;}
export function assertSmithVisit(v:unknown):asserts v is SmithVisit{
 const r=v as SmithVisit;if(!r||typeof r.id!=='string'||!r.id||r.id.length>160||!Number.isSafeInteger(r.endsAt)||r.endsAt<0||!Number.isSafeInteger(r.durationMs)||r.durationMs<60000||r.durationMs>2700000||![r.announced,r.warned,r.short].every(x=>typeof x==='boolean'))throw Error('Visita del Herrero incompatible.');
}
export function visitAction(v:SmithVisit,now:number):'close'|'announce'|'warn'|'none'{
 if(now>=v.endsAt)return 'close';if(!v.announced)return 'announce';
 if(!v.warned&&v.endsAt-now<=(v.short?C.shortWarningMs:C.warningMs))return 'warn';return 'none';
}
export interface Quota {schema:1;visits:{id:string;receipts:string[]}[];}
export function assertQuota(v:unknown):asserts v is Quota{
 const r=v as Quota;if(!r||r.schema!==1||!Array.isArray(r.visits)||r.visits.length>8||new Set(r.visits.map(v=>v.id)).size!==r.visits.length)throw Error('Cupo del Herrero incompatible.');
 for(const v of r.visits)if(typeof v.id!=='string'||!v.id||!Array.isArray(v.receipts)||v.receipts.length>C.limit||new Set(v.receipts).size!==v.receipts.length||v.receipts.some(s=>typeof s!=='string'||!s))throw Error('Recibos de cupo incompatibles.');
}
export const quotaUsed=(q:Quota|undefined,id:string)=>q?.visits.find(v=>v.id===id)?.receipts.length??0;
/** Contabilizar el recibo confirmado; repetir recuperación no consume otro cupo. */
export function creditQuota(q:Quota|undefined,visit:string,receipt:string):Quota{
 const next:Quota={schema:1,visits:(q?.visits??[]).map(v=>({id:v.id,receipts:[...v.receipts]}))};let entry=next.visits.find(v=>v.id===visit);
 if(!entry){entry={id:visit,receipts:[]};next.visits.push(entry);if(next.visits.length>8)next.visits.shift();}
 if(!entry.receipts.includes(receipt)){if(entry.receipts.length>=C.limit)throw Error('Cupo completo con recibo desconocido.');entry.receipts.push(receipt);}
 assertQuota(next);return next;
}
export interface Located {location:{x:number;y:number;z:number};dimension:{id:string};typeId?:string;id?:string;}
export function inSmithSanctuary(anchor:{x:number;y:number;z:number}|undefined,p:Located):boolean{
 return !!anchor&&['overworld','minecraft:overworld'].includes(p.dimension.id)&&Math.hypot(p.location.x-anchor.x,p.location.z-anchor.z)<=C.radius&&Math.abs(p.location.y-anchor.y)<=C.radius;
}
export function protectedSmithPair(anchor:{x:number;y:number;z:number}|undefined,a:Located,b:Located):boolean{
 return a.id!==b.id&&a.typeId==='minecraft:player'&&b.typeId==='minecraft:player'&&(inSmithSanctuary(anchor,a)||inSmithSanctuary(anchor,b));
}
