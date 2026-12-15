import { contactRig } from '../config/ColossusRig.js';
export function flatDistanceSquared(a, b) {
    return (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
}
// Project horizontally onto the actual movement or contact span.
export function contactAlong(p, from, to) {
    const dx = to.x - from.x, dz = to.z - from.z, length = dx * dx + dz * dz;
    if (length < .00001)
        return from;
    const fraction = Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / length));
    return { x: from.x + dx * fraction, y: from.y + (to.y - from.y) * fraction, z: from.z + dz * fraction };
}
export const centipedeBite = { head: 86.45 / 16, tips: 6.6, radius: 2.1, vertical: 2.35, activationMargin: .65 };
export const geodeStomp = { front: contactRig.geode_colossus[0].along, radius: 5, vertical: 2.5, activationMargin: .65 };
export function legacyColossusContact(p, base, tip, centipede, forActivation = false) {
    const { radius, vertical, activationMargin } = centipede ? centipedeBite : geodeStomp;
    const center = contactAlong(p, base, tip);
    const reach = radius + (forActivation ? activationMargin : 0);
    return Math.abs(p.y - center.y) <= vertical && flatDistanceSquared(p, center) <= reach * reach;
}
export const owlReach = {
    vortex: { radius: 9, below: 8, above: 3 },
    dive: { radius: 4.5, below: 2, above: 2.75, minTarget: 7, maxTarget: 22 },
    feathers: { minTarget: 14, maxTarget: 32, travelMargin: 2, step: 1.5 }
};
export function inOwlBlast(p, center, dive) {
    const { radius, below, above } = dive ? owlReach.dive : owlReach.vortex;
    const relativeY = p.y - center.y;
    return relativeY >= -below && relativeY <= above && flatDistanceSquared(p, center) <= radius * radius;
}
const rotation = Math.PI * 2;
export function whipAngle(tick) {
    const u = Math.max(0, Math.min(1, (tick - 24) / 12));
    return rotation * u * u * (3 - 2 * u);
}
// The rotating tail starts behind the actor. Resolve the swept angle between samples.
export function inWhipSweep(p, center, h, from, to) {
    const r = flatDistanceSquared(p, center);
    if (r > 5.5 ** 2 || Math.abs(p.y - center.y) > 2.75)
        return false;
    if (r <= 1.15 ** 2)
        return true;
    const x = p.x - center.x, z = p.z - center.z;
    let angle = Math.atan2(x * h.dz - z * h.dx, -x * h.dx - z * h.dz);
    if (angle < 0)
        angle += rotation;
    // Tail width and a small allowance for interpolation between client frames.
    const width = Math.asin(Math.min(1, 1.05 / Math.sqrt(r)));
    const start = whipAngle(from) - width, end = whipAngle(to) + width;
    return [angle, angle - rotation, angle + rotation].some(a => a >= start && a <= end);
}
