import { RIFT_FOOTPRINT } from '../config/RiftFootprint.js';
import { EXPLORATION_LOOT, RIFT_LOOT_TABLE } from './RiftLoot.js';
export const VOID_RIFT_CONFIG = {
    autoSpawnEnabled: false, spawnIntervalMinutes: 1440, dungeonCenterY: -45, maxEventDurationMinutes: 25,
    loot: RIFT_LOOT_TABLE, explorationLoot: EXPLORATION_LOOT, participationMinDamage: 25, rewardSeconds: 30,
    waves: { firstSeconds: 75, secondSeconds: 90, thirdSeconds: 90, fourthSeconds: 105,
        maxScalingPlayers: 4,
        repair: { radius: 3.5, channelMs: 4000, pulseHp: 20, budgetHp: 100, completionHp: 30 },
        // Base para un defensor y reducción por cada compañero presente.
        cadence: { 1: [16, 2], 2: [24, 3], 3: [26, 3], 4: [20, 2] },
        floorGroupSize: { 1: 3, 2: 1, 3: 2, 4: 2 }, liveLimit: { 1: 8, 2: 6, 3: 5, 4: 6 },
        heraldCoreDamage: 20, ravagerCoreDamage: 15, bruteCoreDamage: 11, darknessPulseSeconds: 12, darknessRadius: 8, darknessTicks: 40 },
    structures: { surface: 'warland_venue:void_rift_surface', chamber: 'warland_venue:void_rift_chamber' },
    area: 'warland_venue_void_rift', journal: 'warland_venue:rift_session', returnKey: 'warland_venue:rift_return',
};
export const offset = (p, x, y, z) => ({ x: p.x + x, y: p.y + y, z: p.z + z });
export const floorCenter = (s) => ({ ...s, y: VOID_RIFT_CONFIG.dungeonCenterY });
export const chamberBounds = (s) => ({ min: offset(floorCenter(s), -16, -1, -21), max: offset(floorCenter(s), 15, 23, 15) });
const originalBand = { below: 3, above: 3 };
export const surfaceBounds = (s, band = originalBand) => ({ min: offset(s, -11, -band.below, -6), max: offset(s, 10, band.above, 5) });
export function contains(p, b, margin = 0) {
    return p.x >= b.min.x - margin && p.y >= b.min.y - margin && p.z >= b.min.z - margin && p.x < b.max.x + 1 + margin && p.y < b.max.y + 1 + margin && p.z < b.max.z + 1 + margin;
}
export const landing = (s) => offset(floorCenter(s), -8.5, 15, 13.5);
export function candidates(p, direction) {
    const angle = Math.atan2(direction.z, direction.x);
    const directions = [0, 1, -1, 2, -2, 3, -3, 4];
    return [24, 40].flatMap((radius, ring) => directions.map(i => {
        const heading = angle + i * Math.PI / 4 + ring * Math.PI / 8;
        return { x: Math.floor(p.x + radius * Math.cos(heading)), y: 0, z: Math.floor(p.z + radius * Math.sin(heading)) };
    }));
}
const maxAdjustment = 6;
export function surveyRiftSurface(center, groundAt) {
    let lowest = center.y, highest = center.y;
    const columns = [];
    for (const [dx, dz] of RIFT_FOOTPRINT) {
        const g = dx === 0 && dz === 0 ? center : groundAt(center.x + dx, center.z + dz);
        if (!g)
            return;
        lowest = Math.min(lowest, g.y);
        highest = Math.max(highest, g.y);
        if (highest - lowest > 2 * maxAdjustment)
            return;
        columns.push(g);
    }
    // Keep the original two-block blend wherever possible, then grow only as needed.
    const adjustment = Math.max(2, Math.ceil((highest - lowest) / 2));
    const y = Math.max(highest - adjustment, Math.min(center.y, lowest + adjustment));
    const band = { below: Math.max(3, y - lowest + 1), above: Math.max(3, highest - y + 2) };
    return { s: { ...center, y }, columns, band };
}
export function findRiftExit(s, groundAt, accept) {
    // Outside the surface backup, inside the chunks pinned for the chamber.
    for (const [dx, dz] of [[13, 0], [-13, 0], [0, 9], [0, -10]]) {
        const g = groundAt(s.x + dx, s.z + dz);
        if (!g || Math.abs(g.y - s.y) > 4)
            continue;
        const exit = offset(g, .5, 0, .5);
        if (!accept || accept(exit))
            return exit;
    }
}
export function onRiftReturnPad(at, pad) {
    return Math.abs(at.x - pad.x) < 1.5 && Math.abs(at.z - pad.z) < 1.3 && Math.abs(at.y - pad.y) < 1;
}
export function withinRepairRadius(at, core) {
    return Math.hypot(at.x - core.x, at.y - core.y, at.z - core.z) <= VOID_RIFT_CONFIG.waves.repair.radius;
}
