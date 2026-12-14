import {atRetirementHealth} from './ColossusHealth.js';
import {COAST} from './CoastalCrab.js';
import {COLOSSI as C} from '../config/Colossi.js';

export type LandColossus='geode_colossus'|'astral_centipede';
export type ColossusKind=LandColossus|'coastal_crab'|'golden_owl'|'gorilla';
export type Point={x:number;y:number;z:number};
export const smallFlora=new Set(['short_grass','tallgrass','fern','dandelion','poppy','deadbush','dead_bush','azure_bluet','oxeye_daisy','blue_orchid'].map(id=>'minecraft:'+id));
export type Rock={p:Point;type:string;before?:string;states?:Record<string,string|number|boolean>};
export interface Journey {
  kind:ColossusKind; token:string; entityId:string; origin:Point; position:Point;
  dx:number;dz:number; distance:number; start:number; due:number; quick:boolean;
  duel?:true; // Modern encounter logic. Independent of duration since 0.1.163.
  frenzy?:true; // Active on all new encounters. Older trips retain their original rules.
  wear?:1|2;
  exceptional?:true;
  completedMs?:number; // Only full runs retired by HP before the deadline.
  frenzyBroken?:true; // Legacy 0.1.161 checkpoint. Accepted on read, never drives visuals.
  frenzyStage?:number; // Highest damage stage reserved before a native heal.
  frenzyCycles?:number; // Absent for the pre-164 single-use protocol.
  frenzyReadyAt?:number; // Missing after a commit means interrupted mid-cycle.
  coastLanding?:Point; // Present only during the coastal entrance.
  coastAnchor?:Point; // Exposed face contacted by the small claw.
  coastStone?:Point; // Only a temporary block placed by this encounter.
  coastStones?:Point[]; // Temporary outcrop; coastStone is the single-block 0.1.121 record.
  manualTravel?:number;
  clearanceY?:number; // Height envelope for route planning, independent of the visible supports.
  owed?:number; // Highest earned threshold, including an optional last lot on expiry.
  closing?:boolean;
  phase:'walk'|'ending'|'forming'; endAt:number; paid:number; rewards:number[];
  rockCenter?:Point;
  rocks:Rock[]; cursor:number;
}
export interface ColossusRecord {schema:1; disableFrenzy?:boolean; trip?:Journey; formation?:Rock[]}
export const creatures={
  gorilla:{name:'Gorila de la selva',biome:'minecraft:jungle',fragment:'warland_meteor:primordial_totem'},
  golden_owl:{name:'Búho Áureo del Páramo',biome:'minecraft:jagged_peaks',fragment:'warland_meteor:zephyr_feather'},
  coastal_crab:{name:COAST.name,biome:'minecraft:beach',fragment:COAST.claw},
  geode_colossus:{name:'Coloso de Geoda',biome:'minecraft:savanna',fragment:'warland_meteor:colossus_fragment'},
  astral_centipede:{name:'Ciempiés Astral',biome:'minecraft:desert',fragment:'warland_meteor:centipede_fragment'}
};
export function rewardPlan(random:()=>number):number[]{
  const min=C.fragmentsPerThresholdMin,max=C.fragmentsPerThresholdMax;
  const amounts=Array.from({length:10},()=>min+Math.floor(random()*(max-min+1)));
  let remaining=24-amounts.reduce((a,b)=>a+b,0);
  for(let i=0;i<amounts.length&&remaining>0;i++){
    if(amounts[i]!<max){amounts[i]!++;remaining--;}
  }
  return amounts;
}
export function damageStage(hp:number,max:number):number{
  return atRetirementHealth(hp)?10:Math.max(0,Math.min(9,Math.floor(10*(max-hp)/max)));
}
export function inColossusAura(t:Journey|undefined,p:Point,dimension:string):boolean{
  return !!t&&t.phase==='walk'&&dimension==='minecraft:overworld'&&Math.hypot(p.x-t.position.x,p.y-t.position.y,p.z-t.position.z)<=C.pvpRadiusBlocks;
}
const point=(p:Point)=>!!p&&[p.x,p.y,p.z].every(Number.isFinite);
const rock=(c:Rock)=>c&&point(c.p)&&(c.before===undefined||smallFlora.has(c.before))&&
  (c.states===undefined||(c.before!==undefined&&c.states!==null&&typeof c.states==='object'&&!Array.isArray(c.states)&&
    Object.values(c.states).every(v=>typeof v==='string'||typeof v==='boolean'||Number.isFinite(v))))&&['minecraft:stone','minecraft:andesite','minecraft:tuff'].includes(c.type);
export function validateColossi(value:unknown):void {
  const r=value as ColossusRecord,t=r?.trip;
  if(r?.schema!==1||(r.disableFrenzy!==undefined&&typeof r.disableFrenzy!=='boolean')||r.formation&&(!Array.isArray(r.formation)||r.formation.length>180||!r.formation.every(rock)))throw Error('Registro de formación incompatible.');
  const coast=t?.kind==='coastal_crab',single=coast||t?.kind==='gorilla',lots=single?1:10;
  if(t&&(!Object.hasOwn(creatures,t.kind)||!t.token||typeof t.entityId!=='string'||!point(t.origin)||!point(t.position)||(t.rockCenter!==undefined&&!point(t.rockCenter))||
    (t.duel!==undefined&&(t.duel!==true||typeof t.quick!=='boolean'||!t.quick&&!t.frenzy))||
    (t.frenzy!==undefined&&(!t.duel||t.frenzy!==true))||
    (t.wear!==undefined&&(!t.frenzy||t.wear!==1&&t.wear!==2))||
    (t.exceptional!==undefined&&(t.exceptional!==true||!t.frenzy||t.kind!=='geode_colossus'))||
    (t.completedMs!==undefined&&(t.quick||!Number.isSafeInteger(t.completedMs)||t.completedMs<=0||t.completedMs>=t.due-t.start))||
    (t.frenzyBroken!==undefined&&(t.frenzyBroken!==true||t.frenzyStage===undefined))||
    (t.frenzyCycles!==undefined&&(!t.frenzy||!Number.isSafeInteger(t.frenzyCycles)||t.frenzyCycles<0||
       (t.frenzyCycles>0)!==(t.frenzyStage!==undefined)))||
    (t.frenzyReadyAt!==undefined&&(!t.frenzyCycles||!Number.isSafeInteger(t.frenzyReadyAt)||t.frenzyReadyAt<0))||
    (t.frenzyStage!==undefined&&(!t.frenzy||!Number.isInteger(t.frenzyStage)||t.frenzyStage<(t.frenzyCycles?0:5)||t.frenzyStage>9))||
    (t.coastLanding!==undefined&&(t.kind!=='coastal_crab'||!point(t.coastLanding)))||
    (t.coastAnchor!==undefined&&(!coast||!point(t.coastAnchor)))||
    (t.coastStone!==undefined&&(!coast||!point(t.coastStone)||![t.coastStone.x,t.coastStone.y,t.coastStone.z].every(Number.isInteger)))||
    (t.coastStones!==undefined&&(!coast||!Array.isArray(t.coastStones)||t.coastStones.length>4||
      !t.coastStones.every(p=>point(p)&&[p.x,p.y,p.z].every(Number.isInteger))))||
    (t.clearanceY!==undefined&&!Number.isFinite(t.clearanceY))||
    (t.manualTravel!==undefined&&(!Number.isFinite(t.manualTravel)||t.manualTravel<0||t.manualTravel>t.distance+.01))||
    !['walk','ending','forming'].includes(t.phase)||![t.start,t.due,t.dx,t.dz,t.distance,t.endAt].every(Number.isFinite)||t.due<=t.start||
    !Array.isArray(t.rewards)||t.rewards.length!==lots||!t.rewards.every(n=>single?n===1:Number.isInteger(n)&&n>=2&&n<=3)||
    (t.owed!==undefined&&(!Number.isInteger(t.owed)||t.owed<t.paid||t.owed>lots))||
    (t.closing!==undefined&&(typeof t.closing!=='boolean'||t.owed===undefined))||
    !Number.isInteger(t.paid)||t.paid<0||t.paid>lots||!Array.isArray(t.rocks)||t.rocks.length>180||!t.rocks.every(rock)||
    !Number.isInteger(t.cursor)||t.cursor<0||t.cursor>t.rocks.length))throw Error('Registro de recorrido incompatible.');
}
