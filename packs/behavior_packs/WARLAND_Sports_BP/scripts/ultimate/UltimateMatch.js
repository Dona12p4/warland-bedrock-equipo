import { ultimateByFieldEnabled, GLOBAL_ULTIMATE_ACTIVE as ACTIVE } from "./UltimateMode.js";
import { world } from "@minecraft/server";
import { sportsWorldState } from "../bedrock/WorldStateAdapter.js";
const SERIAL = "warland:ultimate_match_serial";
const PARTICIPATION = "warland:ultimate_match_id";
/** One explicit world-wide session; it does not isolate scores or fields. */
export function ultimateMatchId() {
    if (ultimateByFieldEnabled())
        return 0;
    const value = sportsWorldState.number(ACTIVE);
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
}
export function inUltimateMatch(player) {
    const id = ultimateMatchId();
    if (!id)
        return false;
    try {
        return player.getDynamicProperty(PARTICIPATION) === id;
    }
    catch {
        return false;
    }
}
export function startUltimateMatch() {
    if (ultimateByFieldEnabled() || ultimateMatchId())
        return false;
    const previous = sportsWorldState.number(SERIAL);
    const id = Number.isSafeInteger(previous) && previous >= 0 && previous < Number.MAX_SAFE_INTEGER ? previous + 1 : 1;
    sportsWorldState.set(SERIAL, id);
    sportsWorldState.set(ACTIVE, id);
    try {
        world.sendMessage("§bUltimate §7· §fPartido abierto. Únete desde el menú para jugar con la regla de desplazamiento.");
    }
    catch { }
    return true;
}
export function endUltimateMatch() {
    if (!ultimateMatchId())
        return false;
    const red = sportsWorldState.number("warland:ultimate_red_score");
    const blue = sportsWorldState.number("warland:ultimate_blue_score");
    sportsWorldState.set(ACTIVE, 0);
    try {
        world.sendMessage(`§bUltimate §7· §fPartido finalizado. Marcador global: §cRojo ${red} §f- §9Azul ${blue}§f. Puede incluir jugadas fuera de la sesión.`);
    }
    catch { }
    return true;
}
export function setUltimateParticipation(player, joined) {
    if (ultimateByFieldEnabled())
        return false;
    const id = ultimateMatchId();
    if (joined && !id)
        return false;
    try {
        player.setDynamicProperty(PARTICIPATION, joined ? id : undefined);
        return true;
    }
    catch {
        return false;
    }
}
