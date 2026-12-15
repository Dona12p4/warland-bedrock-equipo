export function turn({ dx, dz }, degrees) {
    const a = degrees * Math.PI / 180;
    return { dx: dx * Math.cos(a) - dz * Math.sin(a), dz: dx * Math.sin(a) + dz * Math.cos(a) };
}
/** First try the familiar spot in front, then both sides and behind at the same distance. */
export function* summonSites(at, forward) {
    for (const radius of [12, 24, 40])
        for (const angle of [0, -45, 45, -90, 90, -135, 135, 180]) {
            const radial = turn(forward, angle);
            yield { x: Math.floor(at.x + radius * radial.dx) + .5, z: Math.floor(at.z + radius * radial.dz) + .5 };
        }
}
/** Conservative projection of a rotated body onto block columns. Padding covers
 * the arc between two poses and the translation between two simulation steps. */
export function* bodyColumns(x, z, h, length, width, padding = 0) {
    const cellRadius = (Math.abs(h.dx) + Math.abs(h.dz)) / 2;
    const along = length + padding, across = width + padding;
    const rx = Math.abs(h.dx) * along + Math.abs(h.dz) * across;
    const rz = Math.abs(h.dz) * along + Math.abs(h.dx) * across;
    for (let bx = Math.floor(x - rx); bx <= Math.floor(x + rx); bx++) {
        for (let bz = Math.floor(z - rz); bz <= Math.floor(z + rz); bz++) {
            const ox = bx + .5 - x, oz = bz + .5 - z;
            if (Math.abs(ox * h.dx + oz * h.dz) < along + cellRadius && Math.abs(oz * h.dx - ox * h.dz) < across + cellRadius)
                yield { x: bx, z: bz };
        }
    }
}
/** Keep a three-column-wide way out from a spectator towards the nearest edge. */
export function leaveExit(x, z, center, player) {
    const px = Math.floor(player.x), pz = Math.floor(player.z), dx = player.x - center.x, dz = player.z - center.z;
    if (Math.abs(dx) >= Math.abs(dz))
        return Math.abs(z - pz) <= 1 && (x - px) * (dx < 0 ? -1 : 1) >= -1;
    return Math.abs(x - px) <= 1 && (z - pz) * (dz < 0 ? -1 : 1) >= -1;
}
const grids = new Map();
/** Keep the original eight spokes first. Fill their gaps on a three-block grid
 * from near to far. A remote probe stays within its already loaded sector. */
export function* landCandidates(at, h, remote) {
    const used = new Set(), radius = remote ? 32 : 40;
    const add = (p) => {
        const key = p.x + ',' + p.z;
        if (used.has(key))
            return false;
        used.add(key);
        return true;
    };
    const x = Math.floor(at.x) + .5, z = Math.floor(at.z) + .5;
    if (remote) {
        add({ x, z });
        yield { x, z };
    }
    for (const p of summonSites(at, h)) {
        if (remote && Math.hypot(p.x - at.x, p.z - at.z) > radius)
            continue;
        if (add(p))
            yield p;
    }
    let offsets = grids.get(radius);
    if (!offsets) {
        offsets = [];
        for (let a = -39; a <= 39; a += 3)
            for (let b = -39; b <= 39; b += 3) {
                const r = Math.hypot(a, b);
                if (r <= radius && (remote || r >= 8))
                    offsets.push({ x: a, z: b });
            }
        offsets.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z);
        grids.set(radius, offsets);
    }
    for (const v of offsets) {
        const candidate = { x: x + v.x, z: z + v.z };
        if (add(candidate))
            yield candidate;
    }
}
