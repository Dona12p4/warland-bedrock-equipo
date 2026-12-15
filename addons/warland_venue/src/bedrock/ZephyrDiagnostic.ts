import {Player,world} from '@minecraft/server';
import {actionBar} from './ActionBar.js';
import {quarantine} from '../core/Persistence.js';
import {parseZephyrDiagnostic,type ZephyrDiagnostic} from '../core/ZephyrGlide.js';

const KEY='warland_venue:zephyr_diagnostic';
export const names:Record<ZephyrDiagnostic,string>={normal:'normal',clasico:'clásico',sin_pose:'sin pose'};
// Se lee una vez y se mantiene en memoria; solo el menú lo cambia.
let cached:ZephyrDiagnostic|undefined;
export function setZephyrDiagnostic(mode:ZephyrDiagnostic){world.setDynamicProperty(KEY,mode==='normal'?undefined:mode);cached=mode;}
export function zephyrDiagnostic():ZephyrDiagnostic{
  if(cached)return cached;
  let raw:unknown;
  try{raw=world.getDynamicProperty(KEY);}catch(error){quarantine('capa/diagnóstico',error);}
  cached=parseZephyrDiagnostic(raw);
  if(raw!==undefined&&raw!==cached)quarantine('capa/diagnóstico',Error('Valor desconocido: '+String(raw)));
  return cached;
}
// Solo informativo (1 = GameDirectors; el mock de pruebas no exporta el enum): escribir el modo exige requireVenueOperator.
const isOperator=(p:Player)=>{try{return p.commandPermissionLevel>=1;}catch{return false;}};
export function announceZephyrDiagnostic(p:Player){
  const mode=zephyrDiagnostic();
  if(mode!=='normal'&&isOperator(p))actionBar(p,'weapon','[Diagnóstico capa: '+names[mode]+']');
}
