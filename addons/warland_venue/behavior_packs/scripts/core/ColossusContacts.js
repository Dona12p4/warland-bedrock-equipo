import { contactRig } from '../config/ColossusRig.js';
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
// Block centres are flat. Blend only across the edge under the hoof/tarsus.
// An adjacent void or unrelated cliff must not pull the foot off its shelf.
export function surfaceAt(x, z, read) {
    const bx = Math.floor(x), bz = Math.floor(z), base = read(bx, bz);
    if (base === undefined)
        return;
    const dx = x - bx - .5, dz = z - bz - .5;
    // On a staircase lift on the low side before the vertical riser, and
    // lower after leaving the ledge. A symmetric blend buries the leading foot.
    const wx = clamp((Math.abs(dx) - .16) / .34, 0, 1), wz = clamp((Math.abs(dz) - .16) / .34, 0, 1);
    const near = (sx, sz) => {
        const y = read(sx, sz);
        return y !== undefined && Math.abs(y - base) <= 2 ? y : base;
    };
    const nx = bx + Math.sign(dx), nz = bz + Math.sign(dz);
    let y = base;
    if (wx)
        y = Math.max(y, base + (near(nx, bz) - base) * wx);
    if (wz)
        y = Math.max(y, base + (near(bx, nz) - base) * wz);
    if (wx && wz)
        y = Math.max(y, base + (near(nx, nz) - base) * wx * wz);
    return y;
}
export function groundContacts(kind, x, z, h, read) {
    const rig = contactRig[kind], heights = [];
    for (const foot of rig) {
        const y = surfaceAt(x + h.dx * foot.along + h.dz * foot.side, z + h.dz * foot.along - h.dx * foot.side, read);
        if (y === undefined)
            return;
        heights.push(y);
    }
    // Over a ravine a leg has finite reach. Anchor on the traversable centre
    // and follow neighbouring pairs, so a deep hole under one foot or the
    // tail can't drag an entire animal into it.
    const center = surfaceAt(x, z, read);
    if (center === undefined)
        return;
    const geode = kind === 'geode_colossus';
    const fitPair = (i, previous, distance) => {
        const along = rig[i].along;
        const mid = surfaceAt(x + h.dx * along, z + h.dz * along, read) ?? previous;
        const supported = clamp(mid, previous - distance, previous + distance);
        for (const n of [i, i + 1]) {
            heights[n] = clamp(heights[n], supported - 1.2, supported + 1.2);
        }
        return supported;
    };
    if (geode) {
        fitPair(0, center, 1.5);
        fitPair(2, center, 2);
    }
    else {
        let rear = center, front = center;
        for (let i = 12; i >= 0; i -= 2)
            rear = fitPair(i, rear, i === 12 ? .65 : 1);
        for (let i = 14; i < heights.length; i += 2)
            front = fitPair(i, front, i === 14 ? .65 : 1);
    }
    const mean = (i) => (heights[i] + heights[i + 1]) / 2;
    const y = geode ? (mean(0) + mean(2)) / 2 : (mean(12) + mean(14)) / 2;
    const pixels = heights.map(value => Math.round(clamp((value - y) * 16, -256, 256)));
    const grade = (a, b) => Math.round(100 * clamp((mean(a) - mean(b)) / (rig[a].along - rig[b].along), -.65, .65));
    return { y, pixels, front: geode ? grade(0, 2) : grade(26, 14), rear: geode ? grade(0, 2) : grade(12, 0) };
}
