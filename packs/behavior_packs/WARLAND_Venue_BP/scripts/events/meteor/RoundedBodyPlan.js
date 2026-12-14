import { IDS, LIMITS } from '../../config/Constants.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { liquidKind } from '../../core/Fluids.js';
import { MODEL_CELLS } from './ShapeData.js';
import { surfaceStates } from './SurfaceMaterial.js';
import { TERRAIN_CONTAINER_SCAN, TERRAIN_SCAN, TerrainPlanError, terrainPreservationError, inspectTerrainBlock, isProtectedTerrainBlock, terrainSurveyCells } from './TerrainPlan.js';
/** MODEL_CELLS tiene un origen seis bloques por debajo del cuerpo visual asentado.
 * La raíz física acaba en el centro del evento; sus voxels usan una sola traslación +6.
 * El relieve recorta la masa, nunca apila ni estira sus columnas. */
const ROOT_OFFSET_Y = 6;
const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const HALO = [{ x: 0, y: 0, z: 0 }, ...SIDES];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const order = (a, b) => a.y - b.y || a.x - b.x || a.z - b.z;
export function roundedBodyPlan(slot, samples, environmentHint, samplePoints, fullBody = false) {
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError('incomplete', 'Falta una muestra del cuerpo redondeado o de su halo', p);
        return value;
    };
    const preserved = new Map();
    for (const p of samplePoints ?? terrainSurveyCells('body_on_surface')) {
        const value = raw(p);
        if ((value.preserve || value.type === 'minecraft:bedrock') && !isProtectedTerrainBlock(value))
            for (const d of HALO) {
                const key = keyOf(plus(p, d));
                if (!preserved.has(key))
                    preserved.set(key, { p: { ...p }, value });
            }
    }
    let centerOffsetY;
    for (let y = TERRAIN_CONTAINER_SCAN.maxY; y >= TERRAIN_CONTAINER_SCAN.minY; y--) {
        if (inspectTerrainBlock(raw({ x: 0, y, z: 0 }), 'body_on_surface') !== 'ground')
            continue;
        if (y < TERRAIN_CONTAINER_SCAN.maxY)
            centerOffsetY = y + 1;
        break;
    }
    if (centerOffsetY === undefined)
        throw new TerrainPlanError('no_ground', 'No se encontró superficie local bajo el cuerpo redondeado');
    const toSample = (p) => ({ ...p, y: p.y + centerOffsetY });
    const candidate = new Map(), contacts = new Set();
    for (const model of MODEL_CELLS) {
        const p = { ...model, y: model.y + ROOT_OFFSET_Y }, q = toSample(p);
        if (Math.abs(p.y) > TERRAIN_SCAN.maxRelativeY || q.y <= TERRAIN_CONTAINER_SCAN.minY || q.y >= TERRAIN_CONTAINER_SCAN.maxY)
            continue;
        const obstruction = preserved.get(keyOf(q));
        if (obstruction) {
            if (fullBody)
                throw terrainPreservationError(obstruction.value, obstruction.p, 'El cuerpo completo');
            continue;
        }
        if (!fullBody && inspectTerrainBlock(raw(q), 'body_on_surface') === 'ground')
            continue;
        candidate.set(keyOf(p), p);
        // Un voladizo de roca puede pertenecer a la masa; un fragmento sin contacto no.
        if (inspectTerrainBlock(raw(plus(q, { x: 0, y: -1, z: 0 })), 'body_on_surface') === 'ground')
            contacts.add(keyOf(p));
    }
    if (fullBody) {
        if (candidate.size !== MODEL_CELLS.length)
            throw new TerrainPlanError('incomplete', 'No cabe el cuerpo completo en la altura comprobada');
        contacts.clear();
        for (const p of candidate.values()) {
            const below = plus(p, { x: 0, y: -1, z: 0 });
            if (!candidate.has(keyOf(below)) && inspectTerrainBlock(raw(toSample(below)), 'body_on_surface') === 'ground')
                contacts.add(keyOf(p));
        }
    }
    const remaining = new Set(candidate.keys()), parts = [];
    for (const start of candidate.keys()) {
        if (!remaining.delete(start))
            continue;
        const queue = [candidate.get(start)], cells = [];
        let grounded = false, distance = Infinity;
        for (let cursor = 0; cursor < queue.length; cursor++) {
            const p = queue[cursor];
            cells.push(p);
            grounded ||= contacts.has(keyOf(p));
            distance = Math.min(distance, p.x * p.x + p.z * p.z);
            for (const d of SIDES) {
                const key = keyOf(plus(p, d));
                if (remaining.delete(key))
                    queue.push(candidate.get(key));
            }
        }
        parts.push({ cells, grounded, distance });
    }
    const body = parts.filter(part => part.grounded && part.cells.length >= LIMITS.coreCount)
        .sort((a, b) => a.distance - b.distance || b.cells.length - a.cells.length || order(a.cells[0], b.cells[0]))[0]?.cells;
    if (!body)
        throw new TerrainPlanError('core_space', 'El recorte no deja una masa redondeada apoyada con espacio para 24 núcleos');
    const bodyKeys = new Set(body.map(keyOf));
    const neighbors = (p) => SIDES.filter(d => bodyKeys.has(keyOf(plus(p, d)))).length;
    const score = (p) => (p.x + .5) ** 2 + (p.z + .5) ** 2 + (p.y - 4) ** 2;
    // Tres indicios de mineral en la base: cara lateral libre en el terreno final,
    // sin abrir huecos extra en el modelo ni aumentar los 24 núcleos existentes.
    const exposed = body.filter(p => SIDES.some(d => {
        if (d.y !== 0)
            return false;
        const near = plus(p, d);
        if (bodyKeys.has(keyOf(near)))
            return false;
        const value = raw(toSample(near));
        return value.type === 'minecraft:air' || liquidKind(value.type) !== undefined;
    }));
    const low = Math.min(...exposed.map(p => p.y));
    const candidates = exposed.filter(p => p.y <= low + 2).sort((a, b) => order(a, b));
    const visible = [];
    while (visible.length < 3 && candidates.length) {
        const separation = (p) => visible.length ? Math.min(...visible.map(q => (p.x - q.x) ** 2 + (p.z - q.z) ** 2)) : 0;
        candidates.sort((a, b) => separation(b) - separation(a) || order(a, b));
        visible.push(candidates.shift());
    }
    const core = new Set(visible.map(keyOf));
    for (const p of [...body].sort((a, b) => neighbors(b) - neighbors(a) || score(a) - score(b) || order(a, b))) {
        if (core.size >= LIMITS.coreCount)
            break;
        core.add(keyOf(p));
    }
    const cells = body.map(p => {
        const type = core.has(keyOf(p)) ? IDS.core : IDS.rock;
        return { p: { ...p }, kind: 'meteor', restoreOnCleanup: liquidKind(raw(toSample(p)).type) !== undefined,
            after: { type, states: { [IDS.slot]: slot, ...(type === IDS.core ? { [IDS.open]: false } : {}), ...(fullBody ? surfaceStates(p) : {}) } } };
    });
    for (const cell of cells) {
        const q = toSample(cell.p);
        if (sameBlock(raw(q), cell.after))
            continue;
        for (const d of HALO) {
            const near = plus(q, d), value = raw(near);
            if (isProtectedTerrainBlock(value))
                throw new TerrainPlanError('container', 'El cuerpo redondeado tocaría un contenedor o su soporte inmediato', near, value.type);
        }
    }
    if (cells.length > LIMITS.maxCells)
        throw new TerrainPlanError('limit', 'El cuerpo redondeado supera el límite de celdas');
    const above = inspectTerrainBlock(raw({ x: 0, y: centerOffsetY, z: 0 }), 'body_on_surface');
    return { centerOffsetY, environment: environmentHint ?? (above === 'water' || above === 'lava' ? above : 'dry'),
        cells: cells.sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z) };
}
