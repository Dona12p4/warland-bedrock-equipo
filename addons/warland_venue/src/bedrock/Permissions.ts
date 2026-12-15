import {CommandPermissionLevel,CustomCommandSource,Player,PlayerPermissionLevel,type CustomCommandOrigin} from "@minecraft/server";
import {MSG} from "../config/Messages.js";

// El nivel de operadores para comandos es GameDirectors. Admin no es un
// equivalente numérico universal de «jugador operador» en un servidor dedicado.
export const VENUE_PERMISSION=CommandPermissionLevel.GameDirectors;
export function isVenueOperator(player:Player):boolean {
  try{return player.isValid && player.playerPermissionLevel===PlayerPermissionLevel.Operator && player.commandPermissionLevel>=VENUE_PERMISSION;}
  catch{return false;}
}
export function requireVenueOperator(player:Player):void {
  if(!isVenueOperator(player))throw Error(MSG.permissions);
}
export function requireVenueCommand(origin:CustomCommandOrigin):void {
  // GameDirectors también permite automatizaciones: Venue conserva el acceso
  // explícito de jugador operador/consola, sin habilitar bloques ni diálogos NPC.
  if(origin.sourceType===CustomCommandSource.Server && !origin.sourceBlock && !origin.sourceEntity)return;
  if(origin.sourceType===CustomCommandSource.Entity && !origin.sourceBlock && origin.sourceEntity instanceof Player){
    requireVenueOperator(origin.sourceEntity);return;
  }
  throw Error(MSG.commandPermissions);
}
