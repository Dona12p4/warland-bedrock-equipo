import { LIMITS } from '../../config/Constants.js';
import { preserveTerrainData, terrainPreservationReason } from '../../config/TerrainSafety.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { drainPlan } from './FracturedWork.js';
import { TerrainPlanError, inspectTerrainBlock, isProtectedTerrainBlock, isTerrainSupport } from './TerrainPlan.js';
export const CANOPY_BOUNDS = { radius: 2, rise: 8, maxXZ: 10, minY: -12, maxY: 20 };
const SPECIES = new Set(['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak']);
const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const HALO = [{ x: 0, y: 0, z: 0 }, ...SIDES];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const order = (a, b) => b.y - a.y || a.x - b.x || a.z - b.z;
const kept = (value, fluidHandoff = false) => isProtectedTerrainBlock(value) ||
    (fluidHandoff ? terrainPreservationReason(value, true) !== undefined : !!value.preserve || preserveTerrainData(value.type, value.states));
/** Es una clasificación material, no prueba de origen: un log colocado no guarda autoría.
 * Solo hojas no persistentes sirven de evidencia para retirar troncos adicionales conectados. */
function tree(value, fluidHandoff = false) {
    if (kept(value, fluidHandoff))
        return;
    const type = value.type.slice(10);
    if (!value.type.startsWith('minecraft:'))
        return;
    const modern = /^(.*)_(leaves|log)$/.exec(type);
    let species, kind;
    if (modern && SPECIES.has(modern[1])) {
        species = modern[1];
        kind = modern[2] === 'leaves' ? 'leaf' : 'log';
    }
    else if (type === 'leaves' || type === 'leaves2') {
        const old = value.states[type === 'leaves' ? 'old_leaf_type' : 'new_leaf_type'];
        if (typeof old === 'string' && SPECIES.has(old)) {
            species = old;
            kind = 'leaf';
        }
    }
    else if (type === 'log' || type === 'log2') {
        const old = value.states[type === 'log' ? 'old_log_type' : 'new_log_type'];
        if (typeof old === 'string' && SPECIES.has(old)) {
            species = old;
            kind = 'log';
        }
    }
    if (!species || !kind || kind === 'leaf' && value.states.persistent_bit !== false)
        return;
    return { species, kind };
}
function* regionSteps(plan, samples, offset, fluidHandoff = false) {
    let work = 0;
    const points = new Map(), seeds = new Set(), existing = new Set();
    for (const cell of plan) {
        if (++work % 16 === 0)
            yield;
        const p = { ...cell.p, y: cell.p.y + offset }, key = keyOf(p), before = samples.get(key);
        existing.add(key);
        if (!before)
            throw new TerrainPlanError('incomplete', 'Falta la muestra del árbol cortado', p);
        if (!tree(before, fluidHandoff) || sameBlock(before, cell.after))
            continue;
        seeds.add(key);
        for (let dx = -CANOPY_BOUNDS.radius; dx <= CANOPY_BOUNDS.radius; dx++)
            for (let dz = -CANOPY_BOUNDS.radius; dz <= CANOPY_BOUNDS.radius; dz++) {
                if (dx * dx + dz * dz > CANOPY_BOUNDS.radius ** 2)
                    continue;
                for (let dy = 0; dy <= CANOPY_BOUNDS.rise; dy++) {
                    if (++work % 16 === 0)
                        yield;
                    const q = { x: p.x + dx, y: p.y + dy, z: p.z + dz }, relativeY = q.y - offset;
                    if (Math.abs(q.x) > CANOPY_BOUNDS.maxXZ || Math.abs(q.z) > CANOPY_BOUNDS.maxXZ || relativeY < CANOPY_BOUNDS.minY || relativeY > CANOPY_BOUNDS.maxY)
                        continue;
                    points.set(keyOf(q), q);
                }
            }
    }
    return { points, seeds, existing };
}
/** Solo lecturas aún ausentes; el adaptador aplica su presupuesto normal por tick.
 * El halo puede alcanzar X/Z±11,Y21, pero ningún destino supera CANOPY_BOUNDS. */
export function canopySurveyCells(plan, samples, offset, fluidHandoff = false) {
    return drainPlan(canopySurveyCellsSteps(plan, samples, offset, fluidHandoff));
}
export function* canopySurveyCellsSteps(plan, samples, offset, fluidHandoff = false) {
    let work = 0;
    const extra = new Map();
    const region = yield* regionSteps(plan, samples, offset, fluidHandoff);
    for (const p of region.points.values())
        for (const d of HALO) {
            if (++work % 32 === 0)
                yield;
            const q = plus(p, d), key = keyOf(q);
            if (!samples.has(key))
                extra.set(key, q);
        }
    return [...extra.values()].sort(order);
}
/** Devuelve solo destinos extra; before siempre se obtiene de las muestras originales.
 * No amplía recursivamente el barrido: las copas fuera de +8/radio2 se conservan. */
export function canopyPlan(plan, samples, offset, fluidHandoff = false) {
    return drainPlan(canopyPlanSteps(plan, samples, offset, fluidHandoff));
}
export function* canopyPlanSteps(plan, samples, offset, fluidHandoff = false) {
    let work = 0;
    const { points, seeds, existing } = yield* regionSteps(plan, samples, offset, fluidHandoff);
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError('incomplete', 'Falta una muestra de copa o de su halo', p);
        return value;
    };
    const candidates = new Map();
    for (const [key, p] of points) {
        yield;
        const kind = tree(raw(p), fluidHandoff);
        if (!kind)
            continue;
        let safe = true;
        for (const d of HALO) {
            const value = raw(plus(p, d));
            if (kept(value, fluidHandoff)) {
                safe = false;
                break;
            }
            // No desmontar vegetación incrustada en una construcción ni soltar arena de encima.
            if (!tree(value, fluidHandoff) && inspectTerrainBlock(value, 'body_on_surface') === 'plant' && isTerrainSupport(value, 'body_on_surface')) {
                safe = false;
                break;
            }
            if (d.y === 1 && ['minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel'].includes(value.type)) {
                safe = false;
                break;
            }
        }
        if (safe)
            candidates.set(key, { p, tree: kind });
    }
    const remaining = new Set(candidates.keys()), extra = [];
    for (const start of candidates.keys()) {
        if (++work % 16 === 0)
            yield;
        if (!remaining.delete(start))
            continue;
        const first = candidates.get(start), queue = [first], part = [];
        let anchored = false, hasLeaf = false;
        for (let cursor = 0; cursor < queue.length; cursor++) {
            if (++work % 16 === 0)
                yield;
            const node = queue[cursor], key = keyOf(node.p);
            part.push(node);
            anchored ||= seeds.has(key);
            hasLeaf ||= node.tree.kind === 'leaf';
            for (const d of SIDES) {
                const key = keyOf(plus(node.p, d)), next = candidates.get(key);
                if (next?.tree.species === first.tree.species && remaining.delete(key))
                    queue.push(next);
            }
        }
        if (!anchored || !hasLeaf)
            continue;
        for (const { p } of part)
            if (!existing.has(keyOf(p)))
                extra.push({ p: { ...p, y: p.y - offset }, kind: 'excavate',
                    after: { type: 'minecraft:air', states: {} }, restoreOnCleanup: false });
    }
    if (plan.length + extra.length > LIMITS.maxCells)
        throw new TerrainPlanError('limit', 'La copa supera el límite de celdas del evento');
    return extra.sort((a, b) => order(a.p, b.p));
}
