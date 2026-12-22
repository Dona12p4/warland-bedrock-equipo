import { CommandPermissionLevel, CustomCommandSource, Player, PlayerPermissionLevel } from "@minecraft/server";
import { MSG } from "../config/Messages.js";
// El nivel de operadores para comandos es GameDirectors. Admin no es un
// equivalente numérico universal de «jugador operador» en un servidor dedicado.
export const VENUE_PERMISSION = CommandPermissionLevel.GameDirectors;
export function isVenueOperator(player) {
    try {
        return player.isValid && player.playerPermissionLevel === PlayerPermissionLevel.Operator && player.commandPermissionLevel >= VENUE_PERMISSION;
    }
    catch {
        return false;
    }
}
export function requireVenueOperator(player) {
    if (!isVenueOperator(player))
        throw Error(MSG.permissions);
}
export function requireVenueCommand(origin) {
    // GameDirectors también permite automatizaciones: Venue conserva el acceso
    // explícito de jugador operador/consola, sin habilitar bloques ni diálogos NPC.
    if (origin.sourceType === CustomCommandSource.Server && !origin.sourceBlock && !origin.sourceEntity)
        return;
    if (origin.sourceType === CustomCommandSource.Entity && !origin.sourceBlock && origin.sourceEntity instanceof Player) {
        requireVenueOperator(origin.sourceEntity);
        return;
    }
    throw Error(MSG.commandPermissions);
}
