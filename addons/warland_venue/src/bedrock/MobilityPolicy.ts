import type {Player} from '@minecraft/server';
import {actionBar} from './ActionBar.js';

// WARLAND usa el End para el Umbral. Se conservan el equipo, los ataques normales
// y los efectos ajenos; solo la habilidad de movimiento del objeto no está disponible.
export function travelBlocked(dimensionId:string):boolean{
  return dimensionId==='minecraft:the_end'||dimensionId==='the_end';
}
export const TRAVEL_BLOCKED_TEXT='§7El Umbral bloquea el desplazamiento de este objeto.';
export function blockedTravelHint(player:Player):void{
  if(player.isValid&&travelBlocked(player.dimension.id))actionBar(player,'weapon',TRAVEL_BLOCKED_TEXT);
}
