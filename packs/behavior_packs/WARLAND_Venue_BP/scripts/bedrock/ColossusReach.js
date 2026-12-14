import { GameMode } from '@minecraft/server';
import { centipedeBite, geodeStomp, legacyColossusContact } from '../core/ColossusReach.js';
export function isColossusTarget(p) {
    if (!p.isValid)
        return false;
    const mode = p.getGameMode();
    return (mode === GameMode.Survival || mode === GameMode.Adventure) && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0;
}
export function traceColossusPath(d, from, to) {
    const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, length = Math.hypot(x, y, z);
    if (length <= .01)
        return;
    // Bedrock 1.26.70 can miss sub-block rays. Query whole blocks, then clip to the true endpoint.
    const hit = d.getBlockFromRay(from, { x: x / length, y: y / length, z: z / length }, {
        maxDistance: Math.ceil(length), includeLiquidBlocks: false, includePassableBlocks: false,
    });
    if (!hit)
        return;
    const { block, faceLocation: face } = hit;
    if (Math.hypot(block.x + face.x - from.x, block.y + face.y - from.y, block.z + face.z - from.z) <= length + .0001)
        return hit;
}
export function colossusContactClear(d, from, p, at = p.location) {
    const pos = p.location, head = p.getHeadLocation();
    try {
        return !traceColossusPath(d, from, { ...at, y: at.y + (head.y - pos.y) * .65 });
    }
    catch {
        return false;
    } // An unloaded ray cannot establish visibility.
}
export function colossusWarningRing(d, center, radius, particle) {
    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const at = { x: center.x + radius * Math.cos(angle), y: center.y + .15, z: center.z + radius * Math.sin(angle) };
        colossusParticle(d, particle, at);
    }
}
export function colossusParticle(d, particle, at) {
    if (!d.isChunkLoaded(at))
        return;
    try {
        d.spawnParticle('warland_venue:' + particle, at);
    }
    catch (error) {
        if (d.isChunkLoaded(at) && !failedParticles.has(particle)) {
            failedParticles.add(particle);
            console.warn('[Venue/colosos] Partícula ' + particle + ': ' + String(error));
        }
    }
}
const failedParticles = new Set();
// The old timer only permits a search. A live, visible player must already
// intersect the real jaw/hoof volume; the wind-up is still fully dodgeable.
export function canStartLandContact(d, base, tip, cent, allowed, focus) {
    const source = { ...base, y: base.y + (cent ? .8 : 1.1) };
    const eligible = (p) => isColossusTarget(p) && legacyColossusContact(p.location, base, tip, cent) &&
        allowed(p) && colossusContactClear(d, source, p);
    if (focus)
        return eligible(focus);
    const span = Math.hypot(tip.x - base.x, tip.z - base.z);
    const reach = cent ? centipedeBite : geodeStomp;
    const maxDistance = Math.hypot(reach.radius + span, reach.vertical + Math.abs(base.y - tip.y));
    return d.getPlayers({ location: tip, maxDistance }).some(eligible);
}
