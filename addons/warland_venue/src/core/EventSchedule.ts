import {ZEPHYR} from '../config/Zephyr.js';
import {VOID_RIFT_CONFIG} from './RiftLayout.js';
import {COLOSSI} from '../config/Colossi.js';
import {coastalBiome} from './CoastalCrab.js';
import {creatures,type ColossusKind} from './Colossi.js';

export type ScheduledSpecies='biome'|ColossusKind;
export const speciesLabels:Record<ScheduledSpecies,string>={biome:'Hábitat aleatorio',gorilla:creatures.gorilla.name,golden_owl:creatures.golden_owl.name,coastal_crab:creatures.coastal_crab.name,geode_colossus:creatures.geode_colossus.name,astral_centipede:creatures.astral_centipede.name};
interface ScheduleFields {visits:boolean;smithAuto:boolean;smithMode:'hours'|'meteors';smithHours:number;smithMeteors:number;smithMinutes:number;meteorAuto:boolean;meteorHours:number;nextSmith:number;nextMeteor:number;completed:number;seen:string[];}
export interface LegacySchedule extends ScheduleFields {schema:1}
interface ColossusSchedule extends LegacySchedule {
  colossiAuto:boolean;colossiHours:number;colossiSpecies:ScheduledSpecies;nextColossi:number;
}
export interface EventSchedule extends ColossusSchedule {
  riftAuto:boolean;riftHours:number;nextRift:number;
}
export type StoredSchedule=LegacySchedule|ColossusSchedule|EventSchedule;
export function migrateSchedule(s:StoredSchedule,now:number):EventSchedule {
  if('nextRift' in s)return s;
  const existing='nextColossi' in s?s:{...s,colossiAuto:COLOSSI.autoSpawnEnabled,
    colossiHours:COLOSSI.spawnIntervalMinutes/60,colossiSpecies:'biome' as const,nextColossi:now+COLOSSI.spawnIntervalMinutes*60000};
  return {...existing,riftAuto:VOID_RIFT_CONFIG.autoSpawnEnabled,riftHours:VOID_RIFT_CONFIG.spawnIntervalMinutes/60,
    nextRift:now+VOID_RIFT_CONFIG.spawnIntervalMinutes*60000};
}
export function eligibleSpecies(biome:string,choice:ScheduledSpecies):ColossusKind|undefined{
  if((choice==='biome'||choice==='golden_owl')&&ZEPHYR.mountains.includes(biome))return 'golden_owl';
  if((choice==='biome'||choice==='coastal_crab')&&coastalBiome(biome))return 'coastal_crab';
  if((choice==='biome'||choice==='gorilla')&&/^minecraft:(?:bamboo_)?jungle(?:_edge|_hills)?(?:_mutated)?$/.test(biome))return 'gorilla';
  if((choice==='biome'||choice==='geode_colossus')&&/^minecraft:savanna(?:_plateau)?(?:_mutated)?$/.test(biome))return 'geode_colossus';
  if((choice==='biome'||choice==='astral_centipede')&&/^minecraft:desert(?:_hills|_mutated)?$/.test(biome))return 'astral_centipede';
}
export const initialSchedule=(now:number):EventSchedule=>migrateSchedule({schema:1,visits:true,smithAuto:false,smithMode:'hours',smithHours:48,smithMeteors:3,smithMinutes:35,meteorAuto:false,meteorHours:168,nextSmith:now+48*3600000,nextMeteor:now+168*3600000,completed:0,seen:[]},now);
export function assertStoredSchedule(v:unknown):asserts v is StoredSchedule{
 const r=v as EventSchedule;if(!r||r.schema!==1||![r.visits,r.smithAuto,r.meteorAuto].every(v=>typeof v==='boolean')||!['hours','meteors'].includes(r.smithMode))throw Error('Programación incompatible.');
 for(const k of ['smithHours','meteorHours'] as const)if(!Number.isFinite(r[k])||r[k]<1||r[k]>720)throw Error('Intervalo: 1–720 horas.');
 if(!Number.isInteger(r.smithMeteors)||r.smithMeteors<1||r.smithMeteors>20||!Number.isInteger(r.smithMinutes)||r.smithMinutes<30||r.smithMinutes>45||![r.nextSmith,r.nextMeteor,r.completed].every(n=>Number.isSafeInteger(n)&&n>=0)||!Array.isArray(r.seen)||r.seen.length>32||new Set(r.seen).size!==r.seen.length||r.seen.some(s=>typeof s!=='string'||!s))throw Error('Datos de programación incompatibles.');
 if(['colossiAuto','colossiHours','colossiSpecies','nextColossi'].some(key=>Object.hasOwn(r,key)) && (typeof r.colossiAuto!=='boolean'||!Object.hasOwn(speciesLabels,r.colossiSpecies)||!Number.isFinite(r.colossiHours)||r.colossiHours<1||r.colossiHours>720||!Number.isSafeInteger(r.nextColossi)||r.nextColossi<0))throw Error('Colosos: elige una especie válida y un intervalo de 1 a 720 horas.');
 if(['riftAuto','riftHours','nextRift'].some(key=>Object.hasOwn(r,key)) &&
   (!Object.hasOwn(r,'nextColossi')||typeof r.riftAuto!=='boolean'||!Number.isFinite(r.riftHours)||r.riftHours<1||r.riftHours>720||!Number.isSafeInteger(r.nextRift)||r.nextRift<0))throw Error('Grietas: elige un intervalo de 1 a 720 horas.');
}
export function assertSchedule(v:unknown):asserts v is EventSchedule{
 assertStoredSchedule(v);if(!('nextRift' in v))throw Error('Hace falta migrar la programación.');
}
export function countMeteor(s:EventSchedule,id:string):boolean{if(s.seen.includes(id))return false;s.seen=[...s.seen,id].slice(-32);s.completed=Math.min(100000,s.completed+1);return true;}
export const smithDue=(s:EventSchedule,now:number)=>s.visits&&s.smithAuto&&(s.smithMode==='hours'?now>=s.nextSmith:s.completed>=s.smithMeteors&&now>=s.nextSmith);
export const afterScheduledVisit=(s:EventSchedule,now:number):EventSchedule=>({...s,completed:0,nextSmith:s.smithMode==='meteors'?now:Math.round(now+s.smithHours*3600000)});
