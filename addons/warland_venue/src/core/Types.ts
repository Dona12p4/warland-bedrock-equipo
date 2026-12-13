import {normalizeSurfaceStates} from '../events/meteor/SurfaceMaterial.js';
import {OFFICIAL_METEOR_SETTINGS} from '../config/Settings.js';
export type Vec = {x: number; y: number; z: number};
export type Box = {dimension: string; min: Vec; max: Vec};
export type BlockValue = {type: string; states: Record<string, string | number | boolean>; waterlogged?:boolean; protected?:boolean; preserve?:boolean; support?:boolean; detachableVine?:boolean; terrainSafety?:'ordinary'|'technical'|'block_data'|'foreign_data'|'waterlogged'};
export type Cell = {p: Vec; before: BlockValue; after: BlockValue; kind: "excavate" | "meteor" | "decoration"; touched?: boolean; restoreOnCleanup?: boolean; cleanupTarget?: BlockValue; intermediate?:BlockValue; cleared?:boolean};
export type Phase = "survey" | "ready" | "falling" | "building" | "sealed" | "open" | "cleaning" | "rollback" | "conflict";
export type EventRecord = {
  id: string; type: "meteor"; slot: number; center: Vec; dimension: string; phase: Phase;
  createdAt: number; impactAt?: number; sealUntil?: number; expiresAt?: number;
  short: boolean; clue: {x: number; z: number}; cells: Cell[]; cursor: number;
  // Se confirma antes de escribir: [cursor,pendingEnd) es el lote de resultado incierto tras recarga.
  pendingEnd: number; cleanupCursor: number; visualId?: string; visualTick?: number;
  hadImpact: boolean; hadWrites: boolean; deadline: number; reason?: string;
  resumePhase?: "cleaning" | "rollback"; warned?: boolean;
  // Ausente en eventos 0.1.1: conservar su ruta y orden de celdas.
  presentationV2?: boolean;
  impactV3?: boolean;
  // Ausente: trayectoria anterior; presente: diario6 y corredor oblicuo.
  obliqueEntry?:boolean;
  aquaticPlants?:boolean; // Diario7 conserva agua secundaria de plantas nativas.
  fallHeight?: number;
  sceneWarmupTicks?: number;
  adaptiveTerrain?: boolean;
  adaptiveCrater?: boolean;
  formationV2?: boolean;
  // Variante 0.1.11: el reloj visible no adelanta el despeje confirmado.
  contactDestruction?: boolean;
  sceneElapsed?: number;
  visualComplete?: boolean;
  impactApplied?: boolean;
  contactImpactTick?: number;
  contactPlan?: {bodyEnd:number;gates:{tick:number;end:number}[]};
  // Dos pasos explícitos: retirar obstáculos durante la caída; sólidos tras aterrizar.
  fluidHandoff?:boolean;
  // Variante del diario 5: una llamada nativa retira un grupo exacto y acotado.
  groupedClear?:boolean;
  clearPlan?:{indices:number[];gates:{tick:number;end:number}[]};
  clearCursor?:number;
  clearPendingEnd?:number;
  clueAnnounced?: boolean;
  terrainEnvironment?: 'dry'|'water'|'lava';
  fluidSurfaceY?: number;
  terrainPolicy?: 'containers'|'body_on_surface';
  terrainFallback?: 'body_only';
  randomSite?: boolean;
  randomMode?: 'distant';
  visualOffsetY?: number;
};
export type Settings = {
  enabled: boolean; reduced: boolean; diagnostics: boolean; crater: boolean;
  camera: boolean; knockback: boolean; site?: {center: Vec; dimension: string; authorizedBy: string};
  exclusions: Box[];
  presentationV2?: boolean;
  impactV3?: boolean;
  adaptiveTerrain?: boolean;
  adaptiveCrater?: boolean;
  formationV2?: boolean;
  contactDestruction?: boolean;
  fluidHandoff?:boolean;
};
// Esquema 2 durante la formación nueva: lectores anteriores se detienen en vez de ignorar su delta.
export type State = {schema: 1|2|3|4|5|6|7; serial: number; settings: Settings; event?: EventRecord};
export const initialState = (): State => ({schema: 1, serial: 0,
  settings: {enabled: false, reduced: false, diagnostics: false, camera: true, ...OFFICIAL_METEOR_SETTINGS, exclusions: []}});
export const keyOf = (p: Vec): string => `${p.x},${p.y},${p.z}`;
export const add = (a: Vec, b: Vec): Vec => ({x: a.x+b.x, y: a.y+b.y, z: a.z+b.z});
export function sameBlock(a: BlockValue, b: BlockValue): boolean {
  if(a.type!==b.type||(a.waterlogged??false)!==(b.waterlogged??false))return false;
  const left=normalizeSurfaceStates(a.type,a.states),right=normalizeSurfaceStates(b.type,b.states),keys=Object.keys(left);
  return keys.length===Object.keys(right).length&&keys.every(k=>left[k]===right[k]);
}
