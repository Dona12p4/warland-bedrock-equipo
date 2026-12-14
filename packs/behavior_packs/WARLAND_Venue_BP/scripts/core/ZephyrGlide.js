import { ZEPHYR } from '../config/Zephyr.js';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Average two position intervals: Bedrock can deliver a stationary tick followed by both steps.
export function observeGlideVelocity(prior, pos, reported) {
    if (!prior || Math.hypot(pos.x - prior.last.x, pos.y - prior.last.y, pos.z - prior.last.z) >= 5)
        return { last: pos, velocity: reported };
    const before = prior.before;
    const velocity = before ? {
        x: .5 * reported.x + .25 * (pos.x - before.x),
        y: .5 * reported.y + .25 * (pos.y - before.y),
        z: .5 * reported.z + .25 * (pos.z - before.z),
    } : reported;
    return { last: pos, before: prior.last, velocity };
}
// The maximum recoverable altitude sinks with time and follows a dive at most
// three blocks above the flyer. Only the active burst raises this ceiling.
export function glideCeiling(previous, altitude, rank) {
    return Math.min(previous - ZEPHYR.glideSink[rank], altitude + 3);
}
export function glideImpulse(v, look, rank, headroom, launching = false, previous, reduced = false) {
    const speed = Math.hypot(v.x, v.z), flat = Math.hypot(look.x, look.z);
    const up = Math.max(0, look.y), down = Math.max(0, -look.y);
    const cruise = ZEPHYR.cruise[rank];
    const desired = Math.min(1, flat * 2) * (cruise + .39 * down - .47 * up);
    const heading = Math.atan2(v.z, v.x), aim = Math.atan2(look.z, look.x);
    const angle = Math.atan2(Math.sin(aim - heading), Math.cos(aim - heading));
    const yaw = speed > .04 ? heading + clamp(angle, -.11, .11) * Math.min(1, 4 * flat) : aim;
    const turnLoss = .09 * (1 - Math.cos(angle)) * flat;
    const response = up > 0 && desired < speed ? .065 : .24;
    const correction = clamp((desired - speed) * response + .07 * speed - turnLoss * speed, -.17, .085);
    const next = Math.max(0, Math.min(speed + correction, Math.max(ZEPHYR.glideLimit, speed - .17)));
    const flare = Math.max(0, speed - .34) * up * 1.9;
    const sink = -(ZEPHYR.glideSink[rank] + .045) - .72 * down;
    const targetY = Math.min(sink + Math.min(.38, flare), .32 * headroom - ZEPHYR.glideSink[rank]);
    // During the initial paid impulse gravity can act normally. Above the budget
    // even a motionless player receives no upward assistance.
    const support = .065 * clamp(Math.max(headroom / .35, (targetY - v.y) / .06), 0, 1);
    const vertical = launching && headroom > 0 && v.y > 0 ? 0 : clamp(support + .38 * (targetY - v.y), -.24, .23);
    const x = next * Math.cos(yaw) - v.x, z = next * Math.sin(yaw) - v.z;
    if (!previous)
        return { x, y: vertical, z };
    // Ease changes to steering over a few ticks. Keep vanilla collisions and the paid launch immediate.
    // Keep the correction for sudden turns, collisions and launch. Filter small fluctuations only.
    const weight = reduced && !launching && Math.hypot(x - previous.x, z - previous.z) < .055 ? .26 : .45;
    const vx = v.x + weight * x + (1 - weight) * previous.x, vz = v.z + weight * z + (1 - weight) * previous.z;
    const speedLimit = Math.max(ZEPHYR.glideLimit, speed - .17);
    const scale = Math.min(1, speedLimit / Math.max(.001, Math.hypot(vx, vz)));
    const liftWeight = reduced && Math.abs(vertical - previous.y) < .045 ? .23 : .45;
    const vy = liftWeight * vertical + (1 - liftWeight) * previous.y;
    return { x: vx * scale - v.x, y: launching ? vertical : headroom <= 0 ? Math.min(vy, vertical) : vy, z: vz * scale - v.z };
}
