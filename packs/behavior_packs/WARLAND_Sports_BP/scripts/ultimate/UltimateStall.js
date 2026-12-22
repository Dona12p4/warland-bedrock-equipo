import { tickPlayers } from "../bedrock/TickPlayers.js";
import { ultimateByFieldEnabled, ultimateModeGeneration } from "./UltimateMode.js";
import { inUltimateCourt, readUltimateFieldMatch, sameUltimateMatch, ultimateMember } from "./UltimateFieldData.js";
import { establishFieldPivot, fieldHeldDiscSlot } from "./UltimateFieldPivot.js";
import { system } from "@minecraft/server";
import { teamOf } from "../core/Teams.js";
import { DISC_POSSESSION, hasSelectedDisc } from "./DiscHolder.js";
import { inUltimateMatch, ultimateMatchId } from "./UltimateMatch.js";
import { clearUltimatePivot, establishUltimatePivot, ultimateTravelBlocked } from "./UltimateMovement.js";
import { nearbyTestDummies } from "../bedrock/TestDummyTools.js";
const LIMIT = 10;
const counts = new Map();
let countGeneration;
/** Move exactly the selected item; do not remove it if the receiver has no free slot. */
function transferDisc(holder, marker, slot, fieldMode) {
    const from = holder.getComponent("minecraft:inventory")?.container;
    const to = marker.getComponent("minecraft:inventory")?.container;
    if (!from || !to || slot < 0)
        return false;
    const original = from.getItem(slot);
    if (!original)
        return false;
    let destination = -1;
    for (let i = 0; i < to.size; i++)
        if (!to.getItem(i)) {
            destination = i;
            break;
        }
    if (destination < 0)
        return false;
    const moved = original.clone();
    moved.amount = 1;
    to.setItem(destination, moved);
    try {
        if (original.amount > 1) {
            const remaining = original.clone();
            remaining.amount--;
            from.setItem(slot, remaining);
        }
        else
            from.setItem(slot, undefined);
    }
    catch (error) {
        to.setItem(destination, undefined);
        throw error;
    }
    clearUltimatePivot(holder);
    clearUltimatePivot(marker);
    if (fieldMode) {
        const token = moved.getDynamicProperty?.(DISC_POSSESSION);
        establishFieldPivot(marker, typeof token === "string" ? token : undefined);
    }
    else
        establishUltimatePivot(marker);
    return true;
}
export function tickUltimateStall() {
    const generation = ultimateModeGeneration();
    if (countGeneration !== generation) {
        counts.clear();
        countGeneration = generation;
    }
    const fieldMode = ultimateByFieldEnabled();
    if (!fieldMode && !ultimateMatchId()) {
        counts.clear();
        return;
    } // Sin partido no hay cuentas que conservar.
    const seen = new Set();
    for (const player of tickPlayers()) {
        try {
            if (fieldMode)
                seen.add(player.id); // Preserve the count if a transient read fails.
            const member = fieldMode ? ultimateMember(player) : null;
            const team = fieldMode ? member?.team : teamOf(player);
            const participating = fieldMode ? !!member && inUltimateCourt(player.dimension, member.field, player.location) : inUltimateMatch(player);
            if (member && readUltimateFieldMatch(member.field)?.pull) {
                counts.delete(player.id);
                continue;
            }
            const slot = member ? fieldHeldDiscSlot(player, member) : hasSelectedDisc(player) ? player.selectedSlotIndex : -1;
            if (fieldMode && participating && slot === undefined) {
                const count = counts.get(player.id);
                if (count)
                    count.pausedAt ?? (count.pausedAt = system.currentTick);
                continue;
            }
            if (!participating || !team || slot === undefined || slot < 0) {
                counts.delete(player.id);
                continue;
            }
            seen.add(player.id);
            const opponents = player.dimension.getPlayers({ location: player.location, maxDistance: 3 })
                .filter(other => {
                if (other.id === player.id)
                    return false;
                if (!member)
                    return inUltimateMatch(other) && teamOf(other) !== null && teamOf(other) !== team;
                const defender = ultimateMember(other);
                return !!defender && defender.team !== team && sameUltimateMatch(member, defender) &&
                    inUltimateCourt(other.dimension, member.field, other.location);
            });
            const current = counts.get(player.id);
            const dummies = nearbyTestDummies(player.dimension, player.location, 3)
                .filter(other => teamOf(other) !== null && teamOf(other) !== team);
            const marker = opponents.find(other => other.id === current?.markerId) ?? dummies.find(other => other.id === current?.markerId) ?? opponents[0] ?? dummies[0];
            if (!marker) {
                counts.delete(player.id);
                continue;
            }
            const realMarker = opponents.find(other => other.id === marker.id);
            const markerRevision = member && realMarker ? ultimateMember(realMarker)?.revision : undefined;
            const membershipKey = member ? `${member.revision}:${markerRevision ?? "dummy"}` : undefined;
            let count = current;
            if (!count || count.markerId !== marker.id || count.team !== team || count.membershipKey !== membershipKey) {
                count = { markerId: marker.id, started: system.currentTick, lastNotice: -1, team, membershipKey };
                counts.set(player.id, count);
            }
            if (ultimateTravelBlocked(player)) {
                count.pausedAt ?? (count.pausedAt = system.currentTick);
                continue;
            }
            if (count.pausedAt !== undefined) {
                count.started += system.currentTick - count.pausedAt;
                delete count.pausedAt;
            }
            const remaining = Math.max(0, LIMIT - Math.floor((system.currentTick - count.started) / 20));
            if (remaining !== count.lastNotice) {
                count.lastNotice = remaining;
                const message = `§bUltimate §7· §fMarcaje: ${remaining} s`;
                player.sendMessage(message);
                realMarker?.sendMessage(message);
            }
            if (remaining === 0) {
                if (!realMarker) {
                    if (!count.failed) {
                        count.failed = true;
                        player.sendMessage("§ePrueba con dummy: tiempo agotado. Conservas el disco; no se simula la transferencia.");
                    }
                }
                else if (transferDisc(player, realMarker, slot, fieldMode)) {
                    try {
                        player.dimension.playSound("warland.preview.foul", player.location, { volume: 0.65 });
                    }
                    catch { }
                    player.sendMessage(`§cTiempo agotado. Disco para ${realMarker.name}.`);
                    realMarker.sendMessage(`§aTiempo agotado. Recibiste el disco de ${player.name}.`);
                    counts.delete(player.id);
                }
                else if (!count.failed) {
                    count.failed = true;
                    player.sendMessage("§cTiempo agotado: el defensor necesita una ranura libre para recibir el disco.");
                    realMarker.sendMessage("§cLibera una ranura para recibir el disco por tiempo agotado.");
                }
            }
        }
        catch {
            if (fieldMode) {
                const count = counts.get(player.id);
                if (count)
                    count.pausedAt ?? (count.pausedAt = system.currentTick);
            }
        }
    }
    for (const id of counts.keys())
        if (!seen.has(id))
            counts.delete(id);
}
system.runInterval(tickUltimateStall, 5);
