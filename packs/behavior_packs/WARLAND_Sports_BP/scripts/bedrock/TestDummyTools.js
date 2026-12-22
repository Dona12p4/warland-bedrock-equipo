import { tickPlayers } from "./TickPlayers.js";
import { world, system } from "@minecraft/server";
import { sportsWorldState } from "./WorldStateAdapter.js";
const KEY = "warland:dummy_test_enabled";
const TYPES = { neutral: "warland:test_dummy", red: "warland:test_dummy_red", blue: "warland:test_dummy_blue" };
const MODE = "warland:dummy_mode", OWNER = "warland:dummy_owner", ORIGIN = "warland:dummy_origin", DIRECTION = "warland:dummy_direction", RECEIVER = "warland:dummy_receiver";
const WALK = "warland:dummy_walking";
const moving = new Map();
function showWalking(dummy, walking) {
    try {
        if (dummy.getProperty(WALK) !== walking)
            dummy.setProperty(WALK, walking);
    }
    catch { /* Visual state is optional. */ }
    if (walking)
        moving.set(dummy.id, dummy);
    else
        moving.delete(dummy.id);
}
// A saved visual state must not leave a reloaded, stationary dummy walking in place.
world.afterEvents.entityLoad.subscribe(({ entity }) => {
    if (Object.values(TYPES).some(type => type === entity.typeId))
        showWalking(entity, false);
});
/** Only explicitly enabled test systems may recognize the dummies. */
export function dummyTestsEnabled() { return sportsWorldState.number(KEY) === 1; }
export function setDummyTestsEnabled(enabled) { sportsWorldState.set(KEY, enabled ? 1 : 0); }
export function dummyReceiverEnabled(entity) {
    try {
        return entity.getDynamicProperty(RECEIVER) === true;
    }
    catch {
        return false;
    }
}
/** Look up a loaded dummy, including when the global switch is off. */
export function closestDummy(player) {
    try {
        const candidates = Object.values(TYPES).flatMap(type => player.dimension.getEntities({ type, location: player.location, maxDistance: 4 }));
        candidates.sort((a, b) => distance(a.location, player.location) - distance(b.location, player.location) || a.id.localeCompare(b.id));
        return candidates[0];
    }
    catch {
        return undefined;
    }
}
function canConfigure(player, dummy) {
    try {
        return !!dummy && dummy.isValid && dummy.dimension.id === player.dimension.id && distance(dummy.location, player.location) <= 4;
    }
    catch {
        return false;
    }
}
/** Configure the selected dummy; the control switch is independent. */
export function configureNearbyDummy(player, mode, dummy) {
    try {
        if (!canConfigure(player, dummy))
            return false;
        dummy.setDynamicProperty(OWNER, player.id);
        dummy.setDynamicProperty(ORIGIN, dummy.location);
        dummy.setDynamicProperty(DIRECTION, 1);
        dummy.setDynamicProperty(MODE, mode);
        return true;
    }
    catch {
        return false;
    }
}
/** Returns the new receiver state, or null if the selected dummy is unavailable. */
export function toggleDummyReceiver(player, dummy) {
    try {
        if (!canConfigure(player, dummy))
            return null;
        const next = dummy.getDynamicProperty(RECEIVER) !== true;
        dummy.setDynamicProperty(RECEIVER, next);
        return next;
    }
    catch {
        return null;
    }
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
/** Short horizontal steps, checked against blocks and supporting ground; no terrain changes. */
export function tickDummyMovement() {
    if (!dummyTestsEnabled()) {
        for (const dummy of moving.values())
            showWalking(dummy, false);
        return;
    }
    const players = tickPlayers(), seen = new Set();
    for (const observer of players)
        for (const dummy of nearbyTestDummies(observer.dimension, observer.location, 24)) {
            if (seen.has(dummy.id))
                continue;
            seen.add(dummy.id);
            let walked = false;
            try {
                const mode = dummy.getDynamicProperty(MODE), position = dummy.location;
                let target;
                if (mode === "follow") {
                    const owner = players.find(p => p.id === dummy.getDynamicProperty(OWNER) && p.dimension.id === dummy.dimension.id);
                    if (!owner || distance(owner.location, position) <= 1.6 || distance(owner.location, position) > 24 || Math.abs(owner.location.y - position.y) > 1)
                        continue;
                    target = owner.location;
                }
                else if (mode === "patrol") {
                    const origin = dummy.getDynamicProperty(ORIGIN);
                    if (!origin || typeof origin !== "object")
                        continue;
                    let direction = dummy.getDynamicProperty(DIRECTION) === -1 ? -1 : 1;
                    if (direction === 1 && position.x >= origin.x + 3 || direction === -1 && position.x <= origin.x - 3) {
                        direction *= -1;
                        dummy.setDynamicProperty(DIRECTION, direction);
                    }
                    target = { x: origin.x + 3 * direction, y: position.y, z: origin.z };
                }
                else
                    continue;
                const dx = target.x - position.x, dz = target.z - position.z, length = Math.hypot(dx, dz);
                if (length < 0.01)
                    continue;
                // At a two-tick cadence follow is 3.5 blocks/s; patrol retains 1 block/s.
                const step = Math.min(mode === "follow" ? 0.35 : 0.1, length), next = { x: position.x + dx / length * step, y: position.y, z: position.z + dz / length * step };
                const floor = dummy.dimension.getBlock({ x: Math.floor(next.x), y: Math.floor(next.y - 0.15), z: Math.floor(next.z) });
                if (!floor || floor.isAir || floor.isLiquid)
                    continue;
                walked = dummy.tryTeleport(next, { checkForBlocks: true, facingLocation: { x: target.x, y: next.y, z: target.z } });
            }
            catch { /* A missing chunk, owner or blocked path simply stops the dummy. */ }
            finally {
                showWalking(dummy, walked);
            }
        }
    for (const [id, dummy] of moving)
        if (!seen.has(id))
            showWalking(dummy, false);
}
system.runInterval(tickDummyMovement, 2);
/** Query loaded test entities only; team is determined by their actual tags. */
export function nearbyTestDummies(dimension, location, maxDistance) {
    if (!dummyTestsEnabled())
        return [];
    const result = [];
    for (const type of Object.values(TYPES)) {
        try {
            result.push(...dimension.getEntities({ type, location, maxDistance }));
        }
        catch { /* Unloaded or unavailable dimension. */ }
    }
    return result;
}
export function createDummy(player, team) {
    try {
        const p = player.location;
        const entity = player.dimension.spawnEntity(TYPES[team], { x: p.x + 1, y: p.y, z: p.z });
        try {
            entity.setRotation({ x: 0, y: 90 });
        }
        catch { /* No impedir la creación si la orientación falla. */ }
        try {
            if (team !== "neutral" && !entity.addTag(team === "red" ? "warland_red" : "warland_blue")) {
                entity.remove();
                return false;
            }
        }
        catch {
            try {
                entity.remove();
            }
            catch { }
            return false;
        }
        return true;
    }
    catch {
        return false;
    }
}
/** Only currently available entities are enumerable; unloaded chunks are not guaranteed. */
export function removeLoadedDummies() {
    let removed = 0, failed = 0;
    for (const dimensionId of ["overworld", "nether", "the_end"]) {
        for (const type of Object.values(TYPES)) {
            try {
                for (const entity of world.getDimension(dimensionId).getEntities({ type })) {
                    try {
                        entity.remove();
                        removed++;
                    }
                    catch {
                        failed++;
                    }
                }
            }
            catch {
                failed++;
            }
        }
    }
    return { removed, failed };
}
