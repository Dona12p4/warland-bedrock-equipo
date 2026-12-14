import { creatures } from './Colossi.js';
export const COLOSSUS_TOKEN = 'warland_venue:colossus_token';
const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
export function beaconDirection(t, head, yaw) {
    const dx = t.position.x - head.x, dz = t.position.z - head.z, distance = Math.hypot(dx, dz);
    if (!(distance > 19) || !Number.isFinite(distance) || !Number.isFinite(yaw))
        return;
    // In Bedrock yaw zero faces south (+Z), with west (-X) to the right.
    const sector = Math.round((Math.atan2(-dx, dz) * 180 / Math.PI - yaw) / 45);
    const arrow = arrows[(sector % 8 + 8) % 8];
    const band = distance < 48 ? 'muy cerca' : distance < 96 ? 'cerca' : distance < 192 ? 'a media distancia' : distance < 384 ? 'lejos' : 'muy lejos';
    const length = Math.hypot(7, 1.3);
    return { distance, length, unit: { x: 7 * dx / distance / length, y: 1.3 / length, z: 7 * dz / distance / length },
        text: '§e' + arrow + ' §f' + creatures[t.kind].name + ' §7· ' + band };
}
export function beaconPosition(head, ray, wall) {
    const reach = Math.min(ray.length, (wall ?? Infinity) - .55);
    if (!(reach >= 2.5))
        return;
    return { x: head.x + ray.unit.x * reach, y: head.y + ray.unit.y * reach, z: head.z + ray.unit.z * reach };
}
// Horizontal distance only. A close flyover should not put the shaft inside the camera.
export function beamVisible(distance, wasVisible = false) {
    return distance > (wasVisible ? 48 : 56);
}
export function* beamCenters(base, headY, maxY) {
    // 24-block vertical billboards. Cull distant heights without sliding the
    // actual grid when the player climbs or flies.
    const first = base.y + 12;
    const bottom = first + 24 * Math.max(0, Math.ceil((headY - 96 - first) / 24));
    for (let y = bottom; y < maxY && y < headY + 96; y += 24)
        yield { ...base, y };
}
const degrees = Math.PI / 180;
const enterEmblem = Math.cos(8 * degrees), retainEmblem = Math.cos(12 * degrees);
// Two primary sockets per visible 24-block section. Head height and aim choose a
// socket, never translate the emblem up/down as the player tilts the camera.
export function beaconEmblem(base, head, view, maxY, previous) {
    const dx = base.x - head.x, dz = base.z - head.z, r = Math.hypot(dx, dz);
    const length = Math.hypot(view.x, view.y, view.z);
    if (!Number.isFinite(length) || length <= 0 || !(r > 0))
        return;
    const vx = view.x / length, vy = view.y / length, vz = view.z / length, horizontal = Math.hypot(vx, vz);
    if (horizontal < 1e-5)
        return;
    const alignment = (dx * vx + dz * vz) / (r * horizontal);
    if (alignment + 1e-10 < (previous === undefined ? enterEmblem : retainEmblem))
        return;
    const pitch = Math.atan2(vy, horizontal);
    let level, best = Infinity;
    for (const center of beamCenters(base, head.y, maxY)) {
        // Half-steps fill the gap at short range when the primary socket
        // would cover the reticle or be too high to see.
        for (const offset of [-6, 6, -9, 0, 12]) {
            const y = center.y + offset;
            if (y >= maxY)
                continue;
            const index = Math.round((y - base.y) / 3);
            const delta = Math.atan2(y - head.y, r) - pitch;
            // Keep the same socket through small turns, jumps and changes of pitch.
            if (index === previous && Math.abs(delta) <= 26 * degrees) {
                level = index;
                best = -1;
                break;
            }
            if (alignment + 1e-10 < enterEmblem || Math.abs(delta) > 20 * degrees)
                continue;
            // Prefer just above the aim point. Never acquire directly on the reticle.
            if (Math.abs(delta) < 2.6 * degrees && alignment > Math.cos(2.6 * degrees))
                continue;
            const score = Math.abs(delta - 7 * degrees) + (offset === -6 || offset === 6 ? 0 : 1);
            if (score < best) {
                level = index;
                best = score;
            }
        }
        if (best === -1)
            break;
    }
    if (level === undefined)
        return;
    const y = base.y + 3 * level;
    const radius = Math.min(2.04, .032 * Math.hypot(r, y - head.y));
    // Bedrock +Z faces south. The viewer's right is (-dz, dx), even in flight.
    // Keep the emblem clear of the 2-block beam radius and at the same depth.
    const right = (2 + radius + .8) / r;
    return { level, radius, at: { x: base.x - right * dz, y, z: base.z + right * dx } };
}
