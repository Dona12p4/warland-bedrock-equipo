// Model extents in blocks. The RP faces -Z, hit-test pivots face +Z.
// Leave broad movement collisions and every classic encounter untouched.
export const box = (x, y, z, width, height) => ({ pivot: [x, y, z], width, height });
const mirrored = (x, y, z, w, h) => [-x, x].map(a => box(a, y, z, w, h));
export const trialBoxes = {
    gorilla: [
        box(0, 2.05, 0, 2.3, 2.15), box(0, 3.08, 1, 1.4, 1.22),
        ...mirrored(1.28, 1.48, .58, .9, 2.85), ...mirrored(.64, .8, -.55, .88, 1.6)
    ],
    geode_colossus: [
        box(0, 2.34, -1.14, 2.8, 2.55), box(0, 2.34, .48, 2.85, 2.55),
        box(0, 2.52, 2.46, 2, 2.38), box(0, 2.15, 3.58, 1.68, 1.75),
        box(0, 2.12, -2.93, .86, .76),
        box(0, 4.18, -.12, 1.85, 1.98),
        ...mirrored(1.12, 1.04, 1.16, 1.1, 2.08), ...mirrored(1.08, 1, -1.51, 1.1, 2)
    ],
    coastal_crab: [
        box(0, .99, 0, 2.48, 1.32), ...mirrored(1.15, .86, 0, .94, .74),
        box(1.42, .96, 1.48, 1.32, .94), box(-1.45, .94, 1.62, .97, .77)
    ],
    astral_centipede: Array.from({ length: 11 }, (_, i) => box(0, .79, +(5.8 - i * 1.16).toFixed(2), 1.72, 1.52))
};
function owlBody(airborne, carrying) {
    const hitboxes = [
        { pivot: [0, 3.06, 0], width: 2.35, height: 3.18 },
        { pivot: [0, airborne ? 5.2 : 5.8, airborne ? 1.45 : .24], width: 3.18, height: 2.75 },
    ];
    for (const side of [-1, 1]) {
        hitboxes.push({ pivot: [side * .56, airborne ? 1.72 : .99, airborne ? -1.28 : 0], width: .94, height: 1.93 });
        if (airborne || carrying)
            hitboxes.push({ pivot: [side * 1.61, 4.4, 0], width: 1.45, height: 1.36 });
    }
    return hitboxes;
}
export const owlBoxes = { perched: owlBody(false, false), air: owlBody(true, false), talons: owlBody(false, true) };
const clean = (n) => +n.toFixed(3) || 0;
export function orientedBox(body, cent, dx, dz, front, rear) {
    const { pivot: [x, y, z], width, height } = body;
    const grade = (z > 0 ? front : rear) / 100, cos = 1 / Math.sqrt(1 + grade * grade);
    const along = cent ? z : (z - y * grade) * cos, up = (y + z * grade) * (cent ? 1 : cos);
    return box(clean(x * dz + along * dx), clean(up), clean(along * dz - x * dx), width, height);
}
// BDS uses a finite set of 464 yaw/grade profiles. Retain just the ones
// actually visited. The generator and runtime share the same rounded pivots.
const projections = new Map();
export function landBoxes(kind, pose) {
    const key = kind + pose.key;
    let boxes = projections.get(key);
    if (!boxes) {
        boxes = trialBoxes[kind].map(raw => orientedBox(raw, kind === 'astral_centipede', pose.dx, pose.dz, pose.front, pose.rear));
        projections.set(key, boxes);
    }
    return boxes;
}
// Distance between a standing player and the closest actual targeting prism.
// Only land profiles rotate in BDS. This metric never expands an attack.
export function colossusBodyGap(t, p) {
    const x = p.x - t.position.x, y = p.y - t.position.y, z = p.z - t.position.z;
    const cent = t.kind === 'astral_centipede', land = cent || t.kind === 'geode_colossus';
    const boxes = t.boxes ?? (t.kind === 'golden_owl' ? owlBoxes[t.owl ?? 'perched'] : trialBoxes[t.kind]);
    let best = Infinity;
    for (const raw of boxes) {
        const { pivot: [px, py, pz], width, height } = land && !t.boxes ?
            orientedBox(raw, cent, t.dx, t.dz, t.front ?? 0, t.rear ?? 0) : raw;
        const half = width * .5 + .3;
        const xx = Math.max(0, Math.abs(x - px) - half), zz = Math.max(0, Math.abs(z - pz) - half);
        const yy = Math.max(0, Math.abs(y + .9 - py) - height * .5 - .9);
        best = Math.min(best, xx * xx + yy * yy + zz * zz);
        if (best === 0)
            break;
    }
    return Math.sqrt(best);
}
