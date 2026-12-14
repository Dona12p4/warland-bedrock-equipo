import { MODEL_CELLS } from "./ShapeData.js";
import { LIMITS, IDS } from "../../config/Constants.js";
import { keyOf } from "../../core/Types.js";
export function craterDepth(x, z) {
    const r = Math.hypot(x + .5, z + .5);
    if (r >= LIMITS.radius)
        return 0;
    const bowl = Math.min(LIMITS.depth, Math.floor(Math.sqrt(LIMITS.radius ** 2 - r * r)));
    // Dos rampas opuestas; terreno conservado y sin meteorito encima del paso.
    return Math.abs(z + .5) <= 1 && Math.abs(x + .5) >= 1.5 ? Math.min(bowl, Math.max(0, 7 - Math.ceil(Math.abs(x + .5)))) : bowl;
}
const isRamp = (p) => Math.abs(p.z + .5) <= 1 && Math.abs(p.x + .5) >= 1.5 && p.y >= -craterDepth(p.x, p.z);
export function meteorPlan(slot) {
    const map = new Map();
    for (let x = -7; x <= 6; x++)
        for (let z = -7; z <= 6; z++)
            for (let y = -craterDepth(x, z); y < 0; y++) {
                const p = { x, y, z };
                map.set(keyOf(p), { p, after: { type: "minecraft:air", states: {} }, kind: "excavate" });
            }
    const body = MODEL_CELLS.filter(p => !isRamp(p));
    const candidates = [...body].sort((a, b) => {
        const score = (p) => (p.x + .5) ** 2 + (p.z + .5) ** 2 + (p.y + 2) ** 2;
        return score(a) - score(b) || a.y - b.y || a.x - b.x || a.z - b.z;
    });
    const core = new Set(candidates.slice(0, LIMITS.coreCount).map(keyOf));
    for (const p of body) {
        const type = core.has(keyOf(p)) ? IDS.core : IDS.rock;
        map.set(keyOf(p), { p, kind: "meteor", after: { type, states: { [IDS.slot]: slot, ...(type === IDS.core ? { [IDS.open]: false } : {}) } } });
    }
    // Esquinas del borde: roca del evento inerte, sin magma que dañe ítems/jugadores.
    for (const p of [{ x: 5, y: 0, z: 4 }, { x: -6, y: 0, z: -5 }, { x: 4, y: 0, z: -6 }, { x: -5, y: 0, z: 5 }])
        map.set(keyOf(p), { p, kind: "decoration", after: { type: IDS.rock, states: { [IDS.slot]: slot } } });
    return [...map.values()].sort((a, b) => a.p.y - b.p.y || a.p.x - b.p.x || a.p.z - b.p.z);
}
export function* surveyCells() {
    // Parcela plana y sólida de laboratorio: rechazo explícito de relieve no soportado.
    for (let x = -9; x <= 8; x++)
        for (let z = -9; z <= 8; z++)
            for (let y = -8; y <= 4; y++)
                yield { x, y, z };
}
