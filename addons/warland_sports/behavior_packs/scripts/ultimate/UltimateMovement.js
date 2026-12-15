import { tickPlayers } from "../bedrock/TickPlayers.js";
import { ultimateByFieldEnabled } from "./UltimateMode.js";
import { clearFieldPivot, establishFieldPivot, fieldTravelBlocked, tickFieldPivots } from "./UltimateFieldPivot.js";
import { system } from "@minecraft/server";
import { hasAnyDisc, hasSelectedDisc } from "./DiscHolder.js";
import { inUltimateMatch, ultimateMatchId } from "./UltimateMatch.js";
const PIVOT = "warland:ultimate_pivot_v1";
const MAX_DISTANCE = 3;
const RETURN_DISTANCE = 2.5;
const pivots = new Map();
function write(player, pivot) {
    if (pivot)
        pivots.set(player.id, pivot);
    else
        pivots.delete(player.id);
    try {
        player.setDynamicProperty(PIVOT, pivot ? JSON.stringify({ match: pivot.match, dimension: pivot.dimension, x: pivot.x, z: pivot.z, violation: pivot.violation }) : undefined);
    }
    catch { /* The in-memory pivot still protects the current session. */ }
}
function read(player) {
    const cached = pivots.get(player.id);
    if (cached?.match === ultimateMatchId())
        return cached;
    pivots.delete(player.id);
    try {
        const raw = player.getDynamicProperty(PIVOT);
        if (typeof raw !== "string")
            return null;
        const data = JSON.parse(raw);
        if (data.match !== ultimateMatchId() || typeof data.dimension !== "string" ||
            typeof data.x !== "number" || !Number.isFinite(data.x) || typeof data.z !== "number" || !Number.isFinite(data.z) || typeof data.violation !== "boolean")
            return null;
        const pivot = { match: data.match, dimension: data.dimension, x: data.x, z: data.z, violation: data.violation };
        pivots.set(player.id, pivot);
        return pivot;
    }
    catch {
        return null;
    }
}
/** A pickup establishes the pivot even if the disc enters a different inventory slot. */
export function establishUltimatePivot(player) {
    if (ultimateByFieldEnabled()) {
        establishFieldPivot(player);
        return;
    }
    if (!inUltimateMatch(player))
        return;
    if (read(player))
        return;
    const p = player.location;
    write(player, { match: ultimateMatchId(), dimension: player.dimension.id, x: p.x, z: p.z, violation: false });
}
export function clearUltimatePivot(player) {
    if (ultimateByFieldEnabled())
        clearFieldPivot(player);
    else
        write(player, null);
}
/** Rechecks at throw time too, so movement between scheduled ticks cannot bypass it. */
export function ultimateTravelBlocked(player) {
    if (ultimateByFieldEnabled())
        return fieldTravelBlocked(player);
    if (!inUltimateMatch(player))
        return false;
    let pivot = read(player);
    if (!pivot) {
        establishUltimatePivot(player);
        pivot = read(player);
    }
    if (!pivot)
        return false;
    if (player.dimension.id !== pivot.dimension) {
        if (!pivot.violation) {
            pivot.violation = true;
            write(player, pivot);
            try {
                player.playSound("warland.preview.foul", { volume: 0.65 });
            }
            catch { }
            try {
                player.sendMessage(`§cUltimate §7· §fVuelve al pivote en ${pivot.dimension} · X ${Math.floor(pivot.x)}, Z ${Math.floor(pivot.z)}.`);
            }
            catch { }
        }
        return true;
    }
    const distance = Math.hypot(player.location.x - pivot.x, player.location.z - pivot.z);
    if (!pivot.violation && distance > MAX_DISTANCE) {
        pivot.violation = true;
        write(player, pivot);
        try {
            player.playSound("warland.preview.foul", { volume: 0.65 });
        }
        catch { }
        try {
            player.sendMessage(`§cUltimate §7· §fDesplazamiento: vuelve al pivote X ${Math.floor(pivot.x)}, Z ${Math.floor(pivot.z)} para poder lanzar.`);
        }
        catch { }
    }
    else if (pivot.violation && distance <= RETURN_DISTANCE) {
        pivot.violation = false;
        write(player, pivot);
        try {
            player.sendMessage("§aUltimate §7· §fPivote recuperado: ya puedes lanzar.");
        }
        catch { }
    }
    return pivot.violation;
}
export function tickUltimateMovement() {
    if (ultimateByFieldEnabled())
        return;
    if (!ultimateMatchId()) {
        pivots.clear();
        return;
    } // Sin partido no hay pivotes que conservar.
    const online = new Set();
    for (const player of tickPlayers()) {
        try {
            if (!inUltimateMatch(player)) {
                pivots.delete(player.id);
                continue;
            }
            online.add(player.id);
            let pivot = read(player);
            const selected = hasSelectedDisc(player);
            const held = selected ? true : hasAnyDisc(player);
            if (!pivot && held === true) {
                establishUltimatePivot(player);
                pivot = read(player);
            }
            if (!pivot)
                continue;
            if (held === false) {
                pivot.missingSince ?? (pivot.missingSince = system.currentTick);
                // Avoid resetting the pivot on a transient inventory read.
                if (system.currentTick - pivot.missingSince >= 20) {
                    clearUltimatePivot(player);
                    continue;
                }
            }
            else if (held === true)
                delete pivot.missingSince;
            ultimateTravelBlocked(player);
        }
        catch { /* Retry without discarding the pivot on temporary API errors. */ }
    }
    for (const id of pivots.keys())
        if (!online.has(id))
            pivots.delete(id);
}
system.runInterval(tickUltimateMovement, 5);
system.runInterval(tickFieldPivots, 1);
