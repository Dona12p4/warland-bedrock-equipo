import * as server from '@minecraft/server';
import { GameMode, system, world } from '@minecraft/server';
import { COLOSSUS_TOKEN, beaconDirection, beaconPosition, beaconEmblem, beamCenters, beamVisible } from '../core/ColossusBeacon.js';
import { COAST } from '../core/CoastalCrab.js';
import { scoreSpecies } from '../core/ColossusScore.js';
import { actionBar, clearNotice } from './ActionBar.js';
import { hasOwnedCamera } from './Presentation.js';
import { venuePreferences } from './VenuePreferences.js';
import { createStarTracker } from './EventStars.js';
import { eventStar } from '../core/EventStar.js';
const height = { gorilla: 6, golden_owl: 5, coastal_crab: 4.5, geode_colossus: 6, astral_centipede: 3.5 };
function overhead(p, head, at) {
    const dx = at.x - head.x, dy = at.y - head.y, dz = at.z - head.z, length = Math.hypot(dx, dy, dz);
    if (length > 48 || !p.dimension.isChunkLoaded(at))
        return;
    if (!p.dimension.getBlockFromRay(head, { x: dx / length, y: dy / length, z: dz / length }, { maxDistance: length, includeLiquidBlocks: false, includePassableBlocks: false }))
        return at;
}
// One live sample for everyone. A missing entity leaves only the saved HUD bearing.
function livePosition(t) {
    if (!t.entityId)
        return;
    try {
        const entity = world.getEntity(t.entityId);
        const type = t.kind === 'coastal_crab' ? COAST.id : 'warland_meteor:' + t.kind;
        if (!entity?.isValid || entity.dimension.id !== 'minecraft:overworld' || entity.typeId !== type ||
            entity.getDynamicProperty(COLOSSUS_TOKEN) !== t.token ||
            !((entity.getComponent('minecraft:health')?.currentValue ?? 0) > 0))
            return;
        const pos = entity.location;
        if (Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z))
            return pos;
    }
    catch { /* Unloaded or removed between the read and the position sample. */ }
}
function sampleBeacon(t) {
    const position = livePosition(t);
    const target = position ? { token: t.token, kind: t.kind, position } : t;
    const above = position && { ...position, y: position.y + height[t.kind] };
    return { target, above };
}
function mayRender(p, head, at) {
    // Device ceiling in chunks, not a guarantee of the client's current view range.
    try {
        const max = p.clientSystemInfo?.maxRenderDistance;
        if (max > 0) {
            const dx = Math.floor(at.x / 16) - Math.floor(head.x / 16);
            const dz = Math.floor(at.z / 16) - Math.floor(head.z / 16);
            if (Math.max(Math.abs(dx), Math.abs(dz)) > max)
                return false;
        }
    }
    catch { /* Optional device information may not be available. */ }
    return p.dimension.isChunkLoaded(at);
}
function guide(p, t, above, now, state) {
    if (!p.isValid || p.dimension.id !== 'minecraft:overworld' || hasOwnedCamera(p))
        return;
    if (p.getGameMode() === GameMode.Spectator || (p.getComponent('minecraft:health')?.currentValue ?? 0) <= 0)
        return;
    const options = venuePreferences(p);
    if (!options.beacon)
        return;
    const head = p.getHeadLocation(), ray = beaconDirection(t, head, p.getRotation().y);
    if (!ray)
        return;
    if (state.token !== t.token) {
        state.token = t.token;
        state.visible = false;
        state.level = undefined;
    }
    state.visible = beamVisible(ray.distance, state.visible);
    try {
        const base = state.visible && above && mayRender(p, head, above) ? above : undefined;
        if (base)
            for (const center of beamCenters(base, head.y, p.dimension.heightRange.max)) {
                p.spawnParticle('warland_venue:beacon_' + t.kind, center);
            }
        const emblem = base && beaconEmblem(base, head, p.getViewDirection(), p.dimension.heightRange.max, state.level);
        state.level = undefined;
        if (emblem && p.dimension.isChunkLoaded(emblem.at)) {
            const variables = new server.MolangVariableMap();
            variables.setFloat('variable.icon_radius', emblem.radius);
            p.spawnParticle('warland_venue:beacon_emblem_' + t.kind, emblem.at, variables);
            state.level = emblem.level;
        }
    }
    catch {
        state.level = undefined;
    } // A missing particle never suppresses navigation text.
    // The nearby species trail keeps its old position and occlusion rules.
    if (above && options.particles && ray.distance <= 150 && now % 30 < 10)
        try {
            if (ray.distance > 32 || !overhead(p, head, above)) {
                const hit = p.dimension.getBlockFromRay(head, ray.unit, { maxDistance: ray.length + .55, includeLiquidBlocks: false, includePassableBlocks: false });
                const at = !hit && beaconPosition(head, ray);
                if (at && p.dimension.isChunkLoaded(at)) {
                    p.spawnParticle('warland_venue:' + scoreSpecies[t.kind].particle, { ...at, y: head.y - .6 });
                }
            }
        }
        catch { /* El rastro es decorativo. */ }
    const last = state.notice;
    if (!last || now - last.sent >= 20 || last.text !== ray.text) {
        if (actionBar(p, 'secondary', ray.text, now + 25))
            state.notice = { text: ray.text, sent: now };
    }
    return true;
}
export function registerColossusBeacon(read, otherEvent) {
    const stars = createStarTracker();
    world.afterEvents.playerLeave.subscribe(({playerId}) => stars.clear(playerId));
    const trackers = new Map();
    function clear(p) {
        const last = trackers.get(p)?.notice;
        if (last && p.isValid)
            clearNotice(p, last.text);
        trackers.delete(p);
    }
    system.runInterval(() => {
        const t = read(), now = system.currentTick;
        const ms = Date.now(), active = t?.phase === 'walk' && !t.closing && ms < t.due;
        const sample = active ? sampleBeacon(t) : undefined;
        const star = active ? eventStar('colossus', {...t,position:sample.target.position}, ms) : otherEvent?.(ms);
        const online = active || star ? new Set(world.getAllPlayers()) : undefined;
        stars.tick(star,online);
        if (online?.size && active) {
            const { target, above } = sample;
            for (const p of online) {
                try {
                    const state = trackers.get(p) ?? {};
                    if (!stars.visible(p) && guide(p, target, above, now, state)) {
                        trackers.set(p, state);
                        continue;
                    }
                }
                catch { /* Desconexión de un jugador. */ }
                clear(p);
            }
        }
        for (const p of trackers.keys())
            if (!active || !online?.has(p))
                clear(p);
    }, 10);
}
