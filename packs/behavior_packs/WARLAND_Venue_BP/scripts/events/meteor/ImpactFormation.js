import { MODEL_CELLS } from './ShapeData.js';
import { ROOT_FRAMES } from './TrajectoryData.js';
import { impactTick, sceneWarmupTicks, visualPositionForEvent } from './PresentationPlan.js';
import { keyOf } from '../../core/Types.js';
export const FORMATION_CAMERA_SETTLE_TICKS = 80;
export const formationCameraReleaseTick = (variant) => impactTick(variant) + FORMATION_CAMERA_SETTLE_TICKS;
// ShapeData guarda voxels tras hundir la raíz R3 seis bloques. Su geometría local
// conserva Y0..9; la posición física ya incorpora visualOffsetY, sin sumarlo otra vez.
const modelOriginY = -ROOT_FRAMES[ROOT_FRAMES.length - 1].p.y;
export const FORMATION_BODY_BOUNDS = Object.freeze({
    min: Object.freeze({ x: Math.min(...MODEL_CELLS.map(p => p.x)), y: Math.min(...MODEL_CELLS.map(p => p.y)) + modelOriginY, z: Math.min(...MODEL_CELLS.map(p => p.z)) }),
    max: Object.freeze({ x: Math.max(...MODEL_CELLS.map(p => p.x)) + 1, y: Math.max(...MODEL_CELLS.map(p => p.y)) + modelOriginY + 1, z: Math.max(...MODEL_CELLS.map(p => p.z)) + 1 }),
});
let cached;
function steps(variant) {
    const key = [variant.impactV3, variant.fallHeight, variant.sceneWarmupTicks, variant.visualOffsetY, variant.obliqueEntry].join('/');
    if (cached?.key === key)
        return cached.steps;
    const e = { ...variant, center: { x: 0, y: 0, z: 0 } }, result = [{ tick: 0, position: visualPositionForEvent(e, 0) }];
    for (let tick = sceneWarmupTicks(variant) + 1; tick <= impactTick(variant); tick++)
        result.push({ tick, position: visualPositionForEvent(e, tick) });
    cached = { key, steps: result }; // Una sola variante en caché; no crece con los eventos del mundo.
    return result;
}
/** Intersección de la caja derivada del cuerpo durante un segmento de traslación.
 * El volumen es una aproximación de la silueta rotada, nunca permiso para ampliar la huella.
 */
function crosses(p, from, to) {
    let enter = 0, leave = 1;
    for (const axis of ['x', 'y', 'z']) {
        const min = from[axis] + FORMATION_BODY_BOUNDS.min[axis], max = from[axis] + FORMATION_BODY_BOUNDS.max[axis], velocity = to[axis] - from[axis];
        if (velocity === 0) {
            if (max < p[axis] || min > p[axis] + 1)
                return false;
            continue;
        }
        const first = (p[axis] - max) / velocity, last = (p[axis] + 1 - min) / velocity;
        enter = Math.max(enter, Math.min(first, last));
        leave = Math.min(leave, Math.max(first, last));
        if (enter > leave)
            return false;
    }
    return enter <= leave;
}
/** Celda relativa al centro; lo que el cuerpo no cruza se habilita al contacto final. */
export function formationContactTick(cell, variant) {
    const trajectory = steps(variant);
    let prior = trajectory[0].position;
    for (const step of trajectory) {
        if (crosses(cell.p, prior, step.position))
            return step.tick;
        prior = step.position;
    }
    return impactTick(variant);
}
/** Ordenar solo antes de guardar el plan; cada coordenada conserva un único destino final. */
export function formationOrder(plan, variant) {
    const entries = plan.map((cell, index) => ({ cell, index, tick: formationContactTick(cell, variant) }));
    const columns = new Map();
    for (const entry of entries) {
        const key = `${entry.cell.p.x},${entry.cell.p.z}`, column = columns.get(key) ?? [];
        column.push(entry);
        columns.set(key, column);
    }
    // Un borde del cuerpo puede rozar abajo antes de cruzar arriba. Nunca retirar
    // ese apoyo primero: el cursor secuencial esperará también al gate superior.
    for (const column of columns.values()) {
        column.sort((a, b) => b.cell.p.y - a.cell.p.y);
        let latest = 0;
        for (const entry of column) {
            latest = Math.max(latest, entry.tick);
            entry.tick = latest;
        }
    }
    return entries
        .sort((a, b) => a.tick - b.tick || b.cell.p.y - a.cell.p.y || a.cell.p.x - b.cell.p.x || a.cell.p.z - b.cell.p.z || a.index - b.index)
        .map(entry => entry.cell);
}
/** Ruta de contacto: primero todo lo que el actor cruza y su masa final; luego
 * borde/copa que queda fuera. Se ejecuta una sola vez, antes de persistir el plan.
 * Cada gate indica el cursor confirmado necesario ANTES de mostrar ese tick. */
export function contactFormationOrder(plan, corridor) {
    const contacts = new Map(corridor.cells.map(cell => [keyOf(cell.p), cell.tick]));
    const entries = plan.map((cell, index) => ({ cell, index, tick: contacts.get(keyOf(cell.p)) ?? corridor.impactTick,
        critical: cell.kind === 'meteor' || contacts.has(keyOf(cell.p)) }));
    const columns = new Map();
    for (const entry of entries) {
        const key = `${entry.cell.p.x},${entry.cell.p.z}`, column = columns.get(key) ?? [];
        column.push(entry);
        columns.set(key, column);
    }
    for (const column of columns.values()) {
        column.sort((a, b) => a.cell.p.y - b.cell.p.y);
        let needed = Infinity;
        // Para despejar una celda baja, retirar primero las celdas superiores que
        // también forman parte del plan. Adelantar su gate evita bloquearse esperando
        // un tick futuro; no añade ningún destino ni toca arena fuera del plan.
        for (const entry of column) {
            if (entry.critical)
                needed = Math.min(needed, entry.tick);
            if (needed !== Infinity) {
                entry.critical = true;
                entry.tick = Math.min(entry.tick, needed);
            }
        }
    }
    const critical = entries.filter(e => e.critical).sort((a, b) => a.tick - b.tick || b.cell.p.y - a.cell.p.y || a.cell.p.x - b.cell.p.x || a.cell.p.z - b.cell.p.z || a.index - b.index);
    const exterior = entries.filter(e => !e.critical).sort((a, b) => b.cell.p.y - a.cell.p.y || a.cell.p.x - b.cell.p.x || a.cell.p.z - b.cell.p.z || a.index - b.index);
    const gates = [];
    for (let i = 0; i < critical.length; i++) {
        const tick = critical[i].tick, last = gates[gates.length - 1];
        if (last?.tick === tick)
            last.end = i + 1;
        else
            gates.push({ tick, end: i + 1 });
    }
    return { cells: [...critical, ...exterior].map(e => e.cell), contactPlan: { bodyEnd: critical.length, gates } };
}
