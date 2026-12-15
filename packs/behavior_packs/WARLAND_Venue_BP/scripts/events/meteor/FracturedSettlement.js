import { IDS } from '../../config/Constants.js';
import { keyOf } from '../../core/Types.js';
import { liquidKind } from '../../core/Fluids.js';
import { CRATER_RADIUS } from './CraterSurvey.js';
import { TerrainPlanError, isProtectedTerrainBlock, isTerrainSupport } from './TerrainPlan.js';
import { FRACTURED_CELLS } from './FracturedBodyData.js';
const HORIZONTAL = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const SIDES = [...HORIZONTAL, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const below = (p) => ({ ...p, y: p.y - 1 });
const column = (p) => `${p.x},${p.z}`;
const clone = (c) => ({ ...c, p: { ...c.p }, sourcePosition: { ...c.sourcePosition } });
const compare = (a, b) => a.x - b.x || a.z - b.z || a.y - b.y;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
export const SETTLEMENT_LIMITS = Object.freeze({ horizontalShift: 2, downwardShift: 2, overhang: 1, supportNumerator: 2, supportDenominator: 3, visibleCores: 3 });
export const settlementSupport = (b) => !!b && !isProtectedTerrainBlock(b) && !b.preserve &&
    !['minecraft:bedrock', IDS.core, IDS.rock].includes(b.type) && isTerrainSupport(b, 'body_on_surface');
function columnsOf(entries) {
    const columns = new Map();
    for (const c of entries) {
        const key = column(c.p), found = columns.get(key);
        if (found) {
            found.cells.push(c);
            if (c.p.y < found.base.p.y)
                found.base = c;
        }
        else
            columns.set(key, { base: c, cells: [c] });
    }
    return columns;
}
/** Medición de la base mínima por columna; la distancia de vuelo es cardinal,
 * no diagonal. El apoyo es terreno final observado, nunca otro bloque meteor. */
export function* settlementMeasureSteps(entries, value) {
    const columns = columnsOf(entries), supported = [];
    let work = 0;
    for (const c of columns.values()) {
        if (++work % 16 === 0)
            yield;
        if (settlementSupport(value(below(c.base.p))))
            supported.push(c.base.p);
    }
    let maxOverhang = 0;
    for (const c of columns.values()) {
        if (++work % 16 === 0)
            yield;
        maxOverhang = Math.max(maxOverhang, supported.length ? Math.min(...supported.map(p => Math.abs(p.x - c.base.p.x) + Math.abs(p.z - c.base.p.z))) : Infinity);
    }
    const remaining = new Map(entries.map(c => [keyOf(c.p), c])), queue = [];
    const first = entries[0];
    if (first) {
        remaining.delete(keyOf(first.p));
        queue.push(first);
    }
    for (let i = 0; i < queue.length; i++) {
        if (++work % 16 === 0)
            yield;
        for (const d of SIDES) {
            const key = keyOf(plus(queue[i].p, d)), next = remaining.get(key);
            if (next) {
                remaining.delete(key);
                queue.push(next);
            }
        }
    }
    const connected = entries.length > 0 && remaining.size === 0;
    return { bases: columns.size, supported: supported.length, maxOverhang, connected,
        acceptable: connected && supported.length * 3 >= columns.size * 2 && maxOverhang <= SETTLEMENT_LIMITS.overhang };
}
/** Solo se llama si la masa anterior incumple. No altera muestras ni el cráter:
 * recorta su propia corteza y conserva el índice UV original de los24 núcleos. */
export function* settleMainMassSteps(previous, value) {
    if ((yield* settlementMeasureSteps(previous, value)).acceptable)
        return previous.map(clone);
    const source = FRACTURED_CELLS.filter(c => c.part === 'masa'), shifts = [];
    for (const x of [-2, 0, 2])
        for (const z of [-2, 0, 2])
            shifts.push({ x, y: 0, z });
    shifts.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z || compare(a, b));
    let best, bestShift, work = 0;
    // El descenso solo se explora si ninguna posición superior conserva mineral y corteza.
    for (let descent = 0; descent <= SETTLEMENT_LIMITS.downwardShift && !best; descent++) {
        for (const horizontal of shifts) {
            yield;
            const shift = { ...horizontal, y: -descent }, moved = [];
            for (const cell of source) {
                if (++work % 32 === 0)
                    yield;
                const p = plus(cell.p, shift);
                if ([0, 1].some(x => [0, 1].some(z => Math.hypot(p.x + x, p.z + z) > CRATER_RADIUS)))
                    continue;
                moved.push({ ...clone(cell), p });
            }
            const columns = columnsOf(moved), grounded = new Set();
            for (const [key, c] of columns) {
                if (++work % 16 === 0)
                    yield;
                const under = below(c.base.p);
                if (settlementSupport(value(under)))
                    grounded.add(key);
                else if (settlementSupport(value(below(under)))) {
                    c.cells.push({ ...clone(c.base), p: under, core: false, supportExtension: true });
                    grounded.add(key);
                }
            }
            // Un componente de apoyos, más su primera corona: no deja islas ni repisas largas.
            const unseen = new Set(grounded);
            let largest = [];
            for (const start of grounded) {
                if (!unseen.delete(start))
                    continue;
                const component = [start];
                for (let i = 0; i < component.length; i++) {
                    if (++work % 16 === 0)
                        yield;
                    const p = columns.get(component[i]).base.p;
                    for (const d of HORIZONTAL) {
                        const k = column(plus(p, d));
                        if (unseen.delete(k))
                            component.push(k);
                    }
                }
                const weight = (keys) => keys.reduce((sum, key) => sum + columns.get(key).cells.length, 0);
                if (weight(component) > weight(largest))
                    largest = component;
            }
            if (!largest.length)
                continue;
            const kept = new Set(largest), neighbors = new Set();
            for (const key of largest)
                for (const d of HORIZONTAL) {
                    const k = column(plus(columns.get(key).base.p, d));
                    if (columns.has(k) && !kept.has(k))
                        neighbors.add(k);
                }
            const fringe = [...neighbors].sort((a, b) => columns.get(b).cells.length - columns.get(a).cells.length || compare(columns.get(a).base.p, columns.get(b).base.p));
            for (const key of fringe.slice(0, Math.floor(largest.length / 2)))
                kept.add(key);
            const candidate = [...kept].flatMap(key => columns.get(key).cells);
            // Reservar corteza junto a las tres vetas; nunca apilar todos los núcleos en un poste.
            if (candidate.filter(c => !c.supportExtension).length < 30)
                continue;
            if (!(yield* settlementMeasureSteps(candidate, value)).acceptable)
                continue;
            if (!best || candidate.length > best.length) {
                best = candidate;
                bestShift = shift;
            }
        }
    }
    if (!best || !bestShift)
        throw new TerrainPlanError('core_space', 'No cabe una masa conectada con24 núcleos, al menos2/3 de base apoyada y voladizo máximo1 dentro del ajuste observado');
    return yield* relocateCoresSteps(best, bestShift, value);
}
function* relocateCoresSteps(entries, shift, value) {
    const source = FRACTURED_CELLS.filter(c => c.part === 'masa'), cores = source.filter(c => c.core), rocks = source.filter(c => !c.core);
    const cells = entries.map(clone), map = new Map(cells.map(c => [keyOf(c.p), c]));
    let work = 0;
    // Si un núcleo cambia de sitio, su hueco anterior recibe una muestra de corteza.
    for (const c of cells) {
        if (++work % 16 === 0)
            yield;
        if (c.core) {
            const nearest = rocks.reduce((best, r) => distance(r.p, c.p) < distance(best.p, c.p) ? r : best, rocks[0]);
            c.sourcePosition = { ...nearest.sourcePosition };
        }
        c.core = false;
    }
    const occupied = new Set(), cortex = new Set();
    const free = (b) => !!b && (b.type === 'minecraft:air' || !!liquidKind(b.type));
    const exposedKeys = new Set();
    for (const c of cells) {
        if (++work % 16 === 0)
            yield;
        if (SIDES.some(d => { const p = plus(c.p, d); return !map.has(keyOf(p)) && free(value(p)); }))
            exposedKeys.add(keyOf(c.p));
    }
    const exposed = (c) => exposedKeys.has(keyOf(c.p));
    const nearest = (candidates, p) => candidates.sort((a, b) => distance(a.p, p) - distance(b.p, p) || compare(a.p, b.p))[0];
    const assigned = new Set();
    // Las tres procedencias originalmente abiertas tienen prioridad sobre otras vetas.
    const sourcePositions = new Set(source.map(c => keyOf(c.p)));
    const ranked = [...cores].sort((a, b) => Number(HORIZONTAL.some(d => !sourcePositions.has(keyOf(plus(b.p, d))))) - Number(HORIZONTAL.some(d => !sourcePositions.has(keyOf(plus(a.p, d))))) || compare(a.p, b.p));
    for (let i = 0; i < SETTLEMENT_LIMITS.visibleCores; i++) {
        yield;
        const core = ranked[i], candidates = [];
        for (const c of cells) {
            if (++work % 16 === 0)
                yield;
            if (c.supportExtension || occupied.has(keyOf(c.p)) || cortex.has(keyOf(c.p)) || !exposed(c))
                continue;
            if (SIDES.filter(d => { const n = map.get(keyOf(plus(c.p, d))); return n && !occupied.has(keyOf(n.p)); }).length >= 2)
                candidates.push(c);
        }
        const target = nearest(candidates, plus(core.p, shift));
        if (!target)
            throw new TerrainPlanError('core_space', 'La masa asentada no conserva tres vetas expuestas con corteza');
        target.core = true;
        target.sourcePosition = { ...core.sourcePosition };
        occupied.add(keyOf(target.p));
        assigned.add(core);
        for (const neighbor of SIDES.map(d => map.get(keyOf(plus(target.p, d)))).filter((c) => !!c && !occupied.has(keyOf(c.p))).slice(0, 2))
            cortex.add(keyOf(neighbor.p));
    }
    for (const core of cores) {
        yield;
        if (assigned.has(core))
            continue;
        const wanted = plus(core.p, shift), available = cells.filter(c => !c.supportExtension && !occupied.has(keyOf(c.p)) && !cortex.has(keyOf(c.p)));
        const original = available.find(c => keyOf(c.p) === keyOf(wanted));
        const target = original ?? nearest(available.filter(c => !exposed(c)), wanted) ?? nearest(available, wanted);
        if (!target)
            throw new TerrainPlanError('core_space', 'Falta corteza para recolocar los24 núcleos conservados');
        target.core = true;
        target.sourcePosition = { ...core.sourcePosition };
        occupied.add(keyOf(target.p));
    }
    return cells;
}
