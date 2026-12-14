import { tickPlayers } from '../bedrock/TickPlayers.js';
import { InputPermissionCategory, world } from "@minecraft/server";
import { sameMatchField } from "../core/MatchContracts.js";
import { discSlot, hasAnyDisc, selectedDiscState } from "./DiscHolder.js";
import { inUltimateCourt, readUltimateFieldMatch, ultimateMember } from "./UltimateFieldData.js";
import { ultimateByFieldEnabled } from "./UltimateMode.js";
const KEY = "warland:ultimate_field_pivot_v1";
const INPUT = "warland:ultimate_lateral_lock_v1";
const LATERAL = InputPermissionCategory.LateralMovement;
const cache = new Map();
function save(player, pivot) {
    cache.set(player.id, pivot ?? null);
    try {
        player.setDynamicProperty(KEY, pivot ? JSON.stringify(pivot) : undefined);
    }
    catch { }
}
function read(player, member) {
    let pivot = cache.get(player.id);
    if (!cache.has(player.id)) {
        const raw = player.getDynamicProperty(KEY);
        if (typeof raw !== "string")
            return;
        try {
            pivot = JSON.parse(raw);
        }
        catch {
            return;
        }
    }
    if (!pivot || pivot.member?.id !== member.id || pivot.member.serial !== member.serial ||
        pivot.member.revision !== member.revision || !pivot.member.field || !sameMatchField(pivot.member.field, member.field) ||
        !Number.isFinite(pivot.x) || !Number.isFinite(pivot.z) || typeof pivot.violation !== "boolean")
        return;
    return pivot;
}
function allowMovement(player, allowed) {
    try {
        const ownsLock = player.getDynamicProperty(INPUT) === true;
        if (allowed && ownsLock) {
            player.inputPermissions.setPermissionCategory(LATERAL, true);
            player.setDynamicProperty(INPUT, undefined);
        }
        else if (!allowed && player.inputPermissions.isPermissionCategoryEnabled(LATERAL)) {
            // Persist ownership before changing input so a reload can restore it.
            player.setDynamicProperty(INPUT, true);
            player.inputPermissions.setPermissionCategory(LATERAL, false);
        }
    }
    catch { /* Recheck next tick. The displacement check still guards throws. */ }
}
export function clearFieldPivot(player) {
    save(player);
    allowMovement(player, true);
}
export function establishFieldPivot(player, possession) {
    try {
        const member = ultimateMember(player);
        if (!member || !inUltimateCourt(player.dimension, member.field, player.location))
            return;
        if (possession || !read(player, member))
            save(player, {
                member, x: player.location.x, z: player.location.z, violation: false,
                airborne: player.isOnGround === false, possession
            });
        fieldTravelBlocked(player);
    }
    catch { /* The rule tick retries inventory and field reads. */ }
}
export function fieldHeldDiscSlot(player, member) {
    const pivot = read(player, member);
    if (pivot?.possession)
        return discSlot(player, pivot.possession);
    const selected = selectedDiscState(player);
    return selected ? player.selectedSlotIndex : pivot ? discSlot(player) : selected === false ? -1 : undefined;
}
export function fieldTravelBlocked(player) {
    try {
        const member = ultimateMember(player);
        if (!member || !inUltimateCourt(player.dimension, member.field, player.location)) {
            if (cache.get(player.id) || typeof player.getDynamicProperty(KEY) === "string")
                clearFieldPivot(player);
            else
                allowMovement(player, true);
            return false;
        }
        const match = readUltimateFieldMatch(member.field);
        if (match?.pull) {
            // Positioning before a pull is a distinct stoppage. Starting the next
            // live possession establishes a fresh pivot.
            if (read(player, member))
                clearFieldPivot(player);
            else
                allowMovement(player, true);
            return false;
        }
        let pivot = read(player, member);
        const held = pivot ? hasAnyDisc(player, pivot.possession) : selectedDiscState(player);
        if (held === undefined)
            return true;
        if (!held) {
            if (pivot)
                clearFieldPivot(player);
            else
                allowMovement(player, true);
            return false;
        }
        if (!pivot) {
            pivot = { member, x: player.location.x, z: player.location.z, violation: false, airborne: player.isOnGround === false };
            save(player, pivot);
            try {
                player.sendMessage("§bUltimate: pivote activo. Gira y lanza desde aquí.");
            }
            catch { }
        }
        if (pivot.airborne) {
            if (player.isOnGround === false)
                return false;
            pivot.x = player.location.x;
            pivot.z = player.location.z;
            pivot.airborne = false;
            save(player, pivot);
        }
        const distance = Math.hypot(player.location.x - pivot.x, player.location.z - pivot.z);
        if (!pivot.violation && distance > 3) {
            pivot.violation = true;
            save(player, pivot);
            try {
                player.playSound("warland.preview.foul", { volume: 0.65 });
            }
            catch { }
            try {
                player.sendMessage("§cUltimate: vuelve al pivote para lanzar.");
            }
            catch { }
        }
        else if (pivot.violation && distance <= 2.5) {
            pivot.violation = false;
            save(player, pivot);
            try {
                player.sendMessage("§aUltimate: pivote recuperado.");
            }
            catch { }
        }
        allowMovement(player, pivot.violation);
        return pivot.violation;
    }
    catch {
        return true;
    }
}
export function tickFieldPivots() {
    const online = new Set();
    const enabled = ultimateByFieldEnabled();
    for (const player of tickPlayers()) {
        online.add(player.id);
        if (enabled)
            fieldTravelBlocked(player);
        else if (cache.get(player.id) || player.getDynamicProperty(KEY) !== undefined)
            clearFieldPivot(player);
        else
            allowMovement(player, true);
    }
    for (const id of cache.keys())
        if (!online.has(id))
            cache.delete(id);
}
