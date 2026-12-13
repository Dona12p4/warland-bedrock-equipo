/** Red has priority if a player has both legacy tags. */
export function teamOf(player) {
    try {
        if (player.hasTag("warland_red"))
            return "red";
        if (player.hasTag("warland_blue"))
            return "blue";
    }
    catch { /* A disconnected player has no usable team. */ }
    return null;
}
