// WARLAND uses the End for the Umbral. Keep gear, normal attacks and unrelated
// effects intact. Only the item's movement ability is unavailable here.
export function travelBlocked(dimensionId) {
    return dimensionId === 'minecraft:the_end' || dimensionId === 'the_end';
}
export function blockedTravelHint(player) {
    if (player.isValid && travelBlocked(player.dimension.id))
        player.onScreenDisplay.setActionBar('§7El Umbral bloquea el desplazamiento de este objeto.');
}
