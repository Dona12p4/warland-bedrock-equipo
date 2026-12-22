import { actionBar } from './ActionBar.js';
// WARLAND usa el End para el Umbral. Se conservan el equipo, los ataques normales
// y los efectos ajenos; solo la habilidad de movimiento del objeto no está disponible.
export function travelBlocked(dimensionId) {
    return dimensionId === 'minecraft:the_end' || dimensionId === 'the_end';
}
export const TRAVEL_BLOCKED_TEXT = '§7El Umbral bloquea el desplazamiento de este objeto.';
export function blockedTravelHint(player) {
    if (player.isValid && travelBlocked(player.dimension.id))
        actionBar(player, 'weapon', TRAVEL_BLOCKED_TEXT);
}
