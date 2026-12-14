import { LIMITS } from '../../config/Constants.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { liquidKind } from '../../core/Fluids.js';
import { CRATER_RADIUS, craterSurveyCells } from './CraterSurvey.js';
import { surfaceBodyPlan } from './SurfaceBodyPlan.js';
import { roundedBodyPlan } from './RoundedBodyPlan.js';
import { TERRAIN_CONTAINER_SCAN, TERRAIN_SCAN, TerrainPlanError, terrainPreservationError, inspectTerrainBlock, isTerrainSupport, isProtectedTerrainBlock } from './TerrainPlan.js';
import { copyMapSteps, drainPlan } from './FracturedWork.js';
export const CRATER_MAX_DEPTH = 3;
const AIR = { type: 'minecraft:air', states: {} };
const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const HORIZONTAL = SIDES.filter(d => d.y === 0), HALO = [{ x: 0, y: 0, z: 0 }, ...SIDES];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const columnKey = (x, z) => `${x},${z}`;
const radius = (x, z) => Math.hypot(x + .5, z + .5);
const copy = (value) => ({ type: value.type, states: { ...value.states } });
const gravity = (type) => ['minecraft:sand', 'minecraft:red_sand', 'minecraft:gravel'].includes(type);
export function adaptiveCraterPlan(slot, samples, environmentHint, rounded = false, fullBody = false) {
    return drainPlan(adaptiveCraterPlanSteps(slot, samples, environmentHint, rounded, fullBody));
}
/** Misma implementación y orden del legado; el consumidor nuevo cede entre tramos. */
export function* adaptiveCraterPlanSteps(slot, samples, environmentHint, rounded = false, fullBody = false, bodyFactory) {
    let work = 0;
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError('incomplete', 'Falta una muestra del cráter o de su halo', p);
        return value;
    };
    const columns = new Map(), preserved = new Set();
    for (const p of craterSurveyCells()) {
        if (++work % 32 === 0)
            yield;
        const value = raw(p), key = columnKey(p.x, p.z);
        if (!columns.has(key))
            columns.set(key, { x: p.x, z: p.z });
        if ((value.preserve || value.type === 'minecraft:bedrock') && !isProtectedTerrainBlock(value))
            for (const d of HALO)
                preserved.add(keyOf(plus(p, d)));
    }
    for (const c of columns.values()) {
        yield;
        for (let y = TERRAIN_CONTAINER_SCAN.maxY; y >= TERRAIN_CONTAINER_SCAN.minY; y--) {
            if (inspectTerrainBlock(raw({ x: c.x, y, z: c.z }), 'body_on_surface') !== 'ground')
                continue;
            if (y < TERRAIN_CONTAINER_SCAN.maxY)
                c.surface = y + 1;
            break;
        }
        if (c.surface === undefined)
            continue;
        for (let y = c.surface; y <= TERRAIN_CONTAINER_SCAN.maxY; y++) {
            const value = raw({ x: c.x, y, z: c.z }), kind = liquidKind(value.type);
            if (!kind)
                continue;
            c.medium ??= copy(value);
            if (liquidKind(c.medium.type) === kind)
                c.wetTop = y + 1;
        }
    }
    const center = columns.get('0,0');
    if (center?.surface === undefined)
        throw new TerrainPlanError('no_ground', 'No se encontró la superficie central del cráter');
    // SurfaceProbe ya fija el suelo central; no desplazarlo hacia una nueva estructura alta.
    const originalCenter = center.surface;
    const depths = new Map();
    for (const [key, c] of columns) {
        yield;
        if (c.surface === undefined || radius(c.x, c.z) >= CRATER_RADIUS) {
            depths.set(key, 0);
            continue;
        }
        let depth = Math.min(CRATER_MAX_DEPTH, Math.max(0, Math.ceil((CRATER_RADIUS - radius(c.x, c.z)) * .6)));
        while (depth > 0) {
            const floor = c.surface - depth, below = { x: c.x, y: floor - 1, z: c.z };
            if (below.y < TERRAIN_CONTAINER_SCAN.minY) {
                depth--;
                continue;
            }
            // Una cueva o una capa con datos recorta el hueco; no se rellena ni deja un techo colgante.
            let safe = inspectTerrainBlock(raw(below), 'body_on_surface') === 'ground';
            for (let y = floor; safe && y < c.surface; y++)
                if (preserved.has(keyOf({ x: c.x, y, z: c.z })))
                    safe = false;
            if (safe)
                break;
            depth--;
        }
        depths.set(key, depth);
    }
    const makeDraft = function* () {
        const expectedOffset = originalCenter - (depths.get('0,0') ?? 0), cap = Math.min(TERRAIN_CONTAINER_SCAN.maxY - 1, expectedOffset + TERRAIN_SCAN.maxRelativeY);
        const cuts = new Map(), usedDepths = new Map(depths);
        const cut = (p, target) => {
            if (preserved.has(keyOf(p)) || p.y - expectedOffset < -TERRAIN_SCAN.maxRelativeY || p.y > cap)
                return;
            const before = raw(p);
            if (sameBlock(before, target) || liquidKind(before.type))
                return;
            cuts.set(keyOf(p), { p: { ...p }, kind: 'excavate', after: copy(target), restoreOnCleanup: false });
        };
        for (const [key, c] of columns) {
            yield;
            if (c.surface === undefined || radius(c.x, c.z) >= CRATER_RADIUS)
                continue;
            const depth = depths.get(key) ?? 0, floor = c.surface - depth;
            for (let y = floor; y < c.surface; y++)
                cut({ x: c.x, y, z: c.z }, c.medium ?? AIR);
            // Vegetación y obstáculos sobre la huella, dentro de la altura realmente observada.
            for (let y = c.surface; y <= cap; y++) {
                const p = { x: c.x, y, z: c.z }, before = raw(p), kind = inspectTerrainBlock(before, 'body_on_surface');
                if (kind === 'air' || kind === 'ground' || liquidKind(before.type))
                    continue;
                cut(p, c.medium && y < (c.wetTop ?? -Infinity) ? c.medium : AIR);
            }
        }
        // No quitar apoyo a arena/grava que queda fuera de las celdas; conservar esa columna.
        const blocked = new Set();
        for (const cell of cuts.values()) {
            if (++work % 32 === 0)
                yield;
            const above = plus(cell.p, { x: 0, y: 1, z: 0 }), value = cuts.get(keyOf(above))?.after ?? raw(above);
            if (gravity(value.type) && !isTerrainSupport(cell.after, 'body_on_surface'))
                blocked.add(columnKey(cell.p.x, cell.p.z));
        }
        for (const [key, cell] of cuts)
            if (blocked.has(columnKey(cell.p.x, cell.p.z)))
                cuts.delete(key);
        for (const key of blocked)
            usedDepths.set(key, 0);
        const virtual = yield* copyMapSteps(samples);
        for (const [key, value] of samples) {
            if (++work % 32 === 0)
                yield;
            if (value.type === 'minecraft:bedrock')
                virtual.set(key, { ...value, preserve: true });
        }
        for (const cell of cuts.values())
            virtual.set(keyOf(cell.p), cell.after);
        const body = bodyFactory ? yield* bodyFactory(slot, virtual, environmentHint) : rounded ? roundedBodyPlan(slot, virtual, environmentHint, craterSurveyCells(), fullBody) : surfaceBodyPlan(slot, virtual, environmentHint, craterSurveyCells());
        if (body.centerOffsetY > originalCenter || body.centerOffsetY < originalCenter - CRATER_MAX_DEPTH)
            throw new TerrainPlanError('center_shift', 'La adaptación supera el descenso central permitido');
        const final = new Map(cuts);
        for (const cell of body.cells) {
            if (++work % 16 === 0)
                yield;
            const p = { ...cell.p, y: cell.p.y + body.centerOffsetY }, terrain = cuts.get(keyOf(p));
            const before = raw(p), cleanupTarget = terrain && liquidKind(terrain.after.type) ? copy(terrain.after) : undefined;
            final.set(keyOf(p), { ...cell, p, restoreOnCleanup: liquidKind(before.type) !== undefined,
                ...(cleanupTarget ? { cleanupTarget } : {}) });
        }
        const resultCells = [];
        for (const cell of final.values()) {
            if (++work % 32 === 0)
                yield;
            if (!sameBlock(raw(cell.p), cell.after))
                resultCells.push({ ...cell, p: { ...cell.p, y: cell.p.y - body.centerOffsetY } });
        }
        const result = { ...body, cells: resultCells };
        return { result, final, depths: usedDepths };
    };
    const unsafePits = function* (draft) {
        const value = (p) => draft.final.get(keyOf(p))?.after ?? raw(p);
        const free = (block) => block.type === 'minecraft:air' ||
            inspectTerrainBlock(block, 'legacy') === 'plant' && block.type !== 'minecraft:snow_layer';
        const nodes = new Map(), reachable = new Set(), queue = [];
        for (const [key, c] of columns) {
            yield;
            if (c.medium)
                continue; // Columna inundada: conserva continuidad líquida, no exige una escalera bajo agua/lava.
            for (let y = TERRAIN_CONTAINER_SCAN.maxY - 1; y > TERRAIN_CONTAINER_SCAN.minY; y--) {
                const p = { x: c.x, y, z: c.z };
                if (!free(value(p)) || !free(value(plus(p, { x: 0, y: 1, z: 0 }))) || !isTerrainSupport(value(plus(p, { x: 0, y: -1, z: 0 })), 'body_on_surface'))
                    continue;
                nodes.set(key, y);
                if (radius(c.x, c.z) >= CRATER_RADIUS) {
                    reachable.add(key);
                    queue.push(key);
                }
                break;
            }
        }
        for (let cursor = 0; cursor < queue.length; cursor++) {
            if (++work % 16 === 0)
                yield;
            const key = queue[cursor], c = columns.get(key), y = nodes.get(key);
            for (const d of HORIZONTAL) {
                const next = columnKey(c.x + d.x, c.z + d.z), height = nodes.get(next);
                if (height !== undefined && !reachable.has(next) && Math.abs(height - y) <= 1) {
                    reachable.add(next);
                    queue.push(next);
                }
            }
        }
        const unsafe = [];
        for (const [key, depth] of draft.depths) {
            if (++work % 16 === 0)
                yield;
            const c = columns.get(key);
            if (!depth || c.medium || c.surface === undefined)
                continue;
            const floor = c.surface - depth, p = { x: c.x, y: floor, z: c.z };
            // Solo nuevos huecos expuestos. La cima del meteorito no obliga a tallar rutas en el suelo.
            if (floor <= TERRAIN_CONTAINER_SCAN.minY || floor + 1 > TERRAIN_CONTAINER_SCAN.maxY)
                continue;
            if (free(value(p)) && free(value(plus(p, { x: 0, y: 1, z: 0 }))) && !reachable.has(key))
                unsafe.push(key);
        }
        return unsafe;
    };
    let draft = yield* makeDraft();
    for (let pass = 0; pass < 3; pass++) {
        const unsafe = yield* unsafePits(draft);
        if (!unsafe.length)
            break;
        if (pass === 2) {
            for (const [key, c] of columns)
                if (!c.medium)
                    depths.set(key, 0);
        }
        else
            for (const key of unsafe)
                depths.set(key, (depths.get(key) ?? 0) > 1 ? 1 : 0);
        draft = yield* makeDraft();
    }
    if (draft.result.cells.length > LIMITS.maxCells)
        throw new TerrainPlanError('limit', 'El cráter supera el límite de celdas del evento');
    for (const cell of draft.result.cells) {
        yield;
        if (Math.abs(cell.p.y) > TERRAIN_SCAN.maxRelativeY)
            throw new TerrainPlanError('relief', 'El cráter sale de la altura comprobada', cell.p);
        const p = { ...cell.p, y: cell.p.y + draft.result.centerOffsetY };
        for (const d of HALO) {
            const near = plus(p, d), current = raw(near);
            if (isProtectedTerrainBlock(current))
                throw new TerrainPlanError('container', 'El cráter tocaría un contenedor o su soporte inmediato', near, current.type);
            if (current.preserve || current.type === 'minecraft:bedrock')
                throw terrainPreservationError(current, near, 'El cráter');
        }
    }
    draft.result.cells.sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z);
    return draft.result;
}
