import { flatDistanceSquared } from './ColossusReach.js';
import { turn } from './ColossusSummon.js';
export function followup(id, now, pause, travel, connected = false) {
    return { id, ready: now + pause, expires: now + pause + travel, connected };
}
/** Call after rechecking dimension, visibility and eligibility. A ready result authorizes only
 * the next wind-up, which still needs its own aim, terrain, contact and damage checks. */
export function approachStep(at, face, target, remaining, reach, speed, turnLimit) {
    const x = target.x - at.x, z = target.z - at.z, gap = Math.hypot(x, z);
    if (remaining < 0 || gap > reach + Math.floor(remaining / 2) * speed + .001)
        return;
    const angle = Math.atan2(face.dx * z - face.dz * x, face.dx * x + face.dz * z) * 180 / Math.PI;
    // Crossing behind the creature during the pause breaks the combination.
    if (Math.abs(angle) > 105)
        return;
    const heading = turn(face, Math.max(-turnLimit, Math.min(turnLimit, angle)));
    if (gap <= reach + .001 && Math.abs(angle) <= turnLimit)
        return { heading, stride: 0, ready: true };
    if (remaining < 2 || speed <= 0)
        return;
    return { heading, stride: Math.abs(angle) > 50 || gap <= reach ? 0 : Math.min(speed, gap - reach), ready: false };
}
/** At most one additional ray per decision. Invisible or invalid targets disclose no behaviour. */
export function readThreat(combat, now, at, attackers, eligible, visible) {
    let target, best = Infinity;
    for (const p of attackers) {
        if (!combat.recentHit(p.id, now) || !eligible(p))
            continue;
        const cost = combat.targetCost(p.id, flatDistanceSquared(at, p.location));
        if (cost < best) {
            best = cost;
            target = p;
        }
    }
    if (!target || !visible(target))
        return;
    return { target, tactic: combat.read(target.id, target.location, now, at) };
}
