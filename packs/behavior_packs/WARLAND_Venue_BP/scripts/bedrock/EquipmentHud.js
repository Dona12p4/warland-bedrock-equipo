// The walker's lower prompt belongs to the story, including on a replay.
export function showEquipmentHint(player, text) {
    if (player.dimension.id === 'warland:el_pasado' &&
        (player.getDynamicProperty('warland:first_journey_v1') === 'guide' || player.hasTag('warland_past_film')))
        return false;
    player.onScreenDisplay.setActionBar(text);
    return true;
}
