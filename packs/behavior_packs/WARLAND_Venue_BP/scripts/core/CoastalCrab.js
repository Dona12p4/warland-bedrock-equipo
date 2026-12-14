import { surfaceAt } from './ColossusContacts.js';
export const COAST = {
    id: 'warland_venue:coastal_crab', claw: 'warland_venue:molt_claw', name: 'Crustáceo costero',
    moltHealthFraction: .5,
    poses: { rest: 0, walk: 1, rock: 2, swim: 3, hook: 4, sweep: 5, emerge: 6, molt: 7, charge: 8, brine: 9 },
    lengths: { sweep: 56, charge: 87, brine: 80, hook: 58, emerge: 112, molt: 52 },
    strikes: { sweep: 16, charge: 20, brine: 12 },
};
export const coastalBiome = (id) => /^minecraft:(?:beach|stone_beach|stony_shore|cold_beach|snowy_beach|(?:deep_)?(?:cold_|frozen_|lukewarm_|warm_)?ocean)$/.test(id);
// The approved model's forward axis is -Z. Positive script side is +X at yaw zero; Blockbench +X is its opposite.
export function coastalOffset(p, h, ahead, side) {
    return { x: p.x + h.dx * ahead + h.dz * side, y: p.y, z: p.z + h.dz * ahead - h.dx * side };
}
function smooth(t) { const n = Math.min(1, Math.max(0, t)); return n * n * (3 - 2 * n); }
function track(t, keys) {
    for (let i = 1; i < keys.length; i++) {
        const [end, b] = keys[i], [start, a] = keys[i - 1];
        if (t <= end)
            return a + (b - a) * smooth((t - start) / (end - start));
    }
    return keys[keys.length - 1][1];
}
const emergence = [[0, 0], [.95, 9], [1.85, 9], [2.75, 50], [3.45, 67], [4.65, 81]];
const rise = [[0, -29], [1, -17], [1.8, -17], [2.5, -9], [2.95, 2], [3.4, -2], [4.4, 0]];
export function emergenceAt(origin, shore, ticks) {
    const f = track(ticks / 20, emergence) / 81, dy = track(ticks / 20, rise);
    return { x: origin.x + (shore.x - origin.x) * f, z: origin.z + (shore.z - origin.z) * f,
        y: shore.y + (dy < 0 ? (shore.y - origin.y) * dy / 29 : dy / 16) };
}
export function chargeDistance(ticks) {
    const t = Math.max(0, ticks / 20 - 1.48), v = 78 / 16;
    const a = Math.min(t, .3), c = Math.min(Math.max(0, t - .3), 1), b = Math.min(Math.max(0, t - 1.3), .48);
    return v * (a * a / .6 + c + b - b * b / .96);
}
export const hookDistance = (tick) => 27 / 16 * smooth((tick / 20 - .92) / .58);
export function coastHit(kind, origin, h, target, reach = 6.35) {
    const dx = target.x - origin.x, dz = target.z - origin.z;
    const ahead = dx * h.dx + dz * h.dz, side = dx * h.dz - dz * h.dx;
    if (Math.abs(target.y - origin.y) > 2.3)
        return false;
    if (kind === 'brine')
        return ahead >= .55 && ahead <= reach && Math.abs(side) < .83;
    if (kind === 'charge')
        return Math.abs(ahead) < 1.9 && Math.abs(side) < 2.35;
    return ahead >= -.6 && Math.hypot(ahead, side) < 4.1;
}
const contacts = [-1, 1].flatMap(sign => [-13.4, -4.4, 5.0, 14.5].map((z, i) => ({
    ahead: -z / 16, side: -sign * [33.9, 38.4, 38.9, 34.5][i] / 16,
})));
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export function coastFeet(p, h) {
    return contacts.map(({ ahead, side }) => coastalOffset(p, h, ahead, side));
}
export function coastalSupport(p, h, read) {
    const center = read(p.x, p.z);
    if (!center)
        return;
    const level = center.y - (center.water ? .65 : 0);
    const floor = (x, z) => {
        const s = read(x, z);
        return s?.water ? (s.bed ?? s.y - .65) : s?.y;
    };
    const points = coastFeet(p, h);
    const swimming = center.water && points.every(foot => read(foot.x, foot.z)?.water);
    const heights = points.map(foot => swimming ? level : clamp(surfaceAt(foot.x, foot.z, floor) ?? level, level - 1.3, level + 1.3));
    const mean = heights.reduce((a, b) => a + b) / heights.length;
    const meanAhead = contacts.reduce((sum, c) => sum + c.ahead, 0) / contacts.length;
    let rise = 0, run = 0, across = 0, width = 0;
    contacts.forEach(({ ahead, side }, i) => {
        rise += (ahead - meanAhead) * (heights[i] - mean);
        run += (ahead - meanAhead) ** 2;
        across += side * (heights[i] - mean);
        width += side ** 2;
    });
    // Fit one rigid shell to its eight supports. Keep the centre above the traversable shelf.
    const angle = (slope) => Math.round(clamp(Math.atan(slope) * 180 / Math.PI, -25, 25) * 10);
    const pitch = angle(rise / run), roll = angle(across / width);
    let y = clamp(mean - (rise / run) * meanAhead, level - .52, level + .65);
    const radians = Math.PI / 1800, tiltP = pitch * radians, tiltR = roll * radians;
    const offset = (ahead, side) => Math.sin(tiltR) * side + Math.cos(tiltR) * Math.sin(tiltP) * ahead;
    for (const side of [-1.15, 0, 1.15])
        for (const ahead of [-.85, 0, 1.1]) {
            const at = coastalOffset(p, h, ahead, side), ground = read(at.x, at.z);
            if (!ground || (!ground.water && ground.y > center.y + 1.35))
                return;
            if (!ground.water)
                y = Math.max(y, ground.y - offset(ahead, side) - .42);
        }
    const vertical = Math.cos(tiltR) * Math.cos(tiltP), pivot = 13 / 16, sole = 1.15 / 16;
    // The additive IK is in torso space. Remove the movement about the 13 px pivot.
    const footPixels = (bodyY) => contacts.map(({ ahead, side }, i) => {
        const base = pivot + (sole - pivot) * vertical + offset(ahead, side);
        return swimming ? 0 : Math.round(clamp(16 * ((heights[i] + sole - bodyY - base) / vertical), -20, 20));
    });
    return { y, pitch, roll, offset, footPixels, swimming };
}
