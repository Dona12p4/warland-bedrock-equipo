import { IDS, LIMITS } from '../../config/Constants.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { liquidKind } from '../../core/Fluids.js';
import { surfaceStates } from './SurfaceMaterial.js';
import { TERRAIN_CONTAINER_SCAN, TerrainPlanError, inspectTerrainBlock, isTerrainSupport, isProtectedTerrainBlock, terrainPreservationError } from './TerrainPlan.js';
import { crystalRimPlanSteps } from './CrystalRimPlan.js';
import { canopySurveyCellsSteps, canopyPlanSteps } from './CanopyPlan.js';
import { finishContactSceneSteps, observedLiquidTargetsSteps } from './ImpactScenePlan.js';
import { CRATER_RADIUS, craterSurveyCells } from './CraterSurvey.js';
import { adaptiveCraterPlanSteps } from './AdaptiveCraterPlan.js';
import { terrainPolicySteps } from './FracturedWork.js';
import { FRACTURED_CELLS } from './FracturedBodyData.js';
import { settleMainMassSteps, settlementMeasureSteps } from './FracturedSettlement.js';
export const ADAPTATION_LIMITS = Object.freeze({ baseExtension: 1, fragmentMinShift: -3, fragmentMaxShift: 3, fragmentRelocationXZ: 2 });
const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const HALO = [{ x: 0, y: 0, z: 0 }, ...SIDES];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const down = (p) => ({ ...p, y: p.y - 1 });
const order = (a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z;
const copy = (value) => ({ ...value, states: { ...value.states } });
const clone = (c) => ({ ...c, p: { ...c.p }, sourcePosition: { ...c.sourcePosition } });
const columnBases = (entries) => {
    const columns = new Map();
    for (const c of entries) {
        const key = `${c.p.x},${c.p.z}`;
        if (!columns.has(key) || columns.get(key).p.y > c.p.y)
            columns.set(key, c);
    }
    return [...columns.values()];
};
const read = (samples, p) => {
    const value = samples.get(keyOf(p));
    if (!value)
        throw new TerrainPlanError('incomplete', 'Falta una muestra R8; no se presume aire', p);
    return value;
};
const usable = (value) => !isProtectedTerrainBlock(value) && !value.preserve && value.type !== 'minecraft:bedrock' && isTerrainSupport(value, 'body_on_surface');
const surface = (samples, x, z) => {
    for (let y = TERRAIN_CONTAINER_SCAN.maxY; y >= TERRAIN_CONTAINER_SCAN.minY; y--) {
        const value = read(samples, { x, y, z });
        if (inspectTerrainBlock(value, 'body_on_surface') === 'ground')
            return y < TERRAIN_CONTAINER_SCAN.maxY ? y + 1 : undefined;
    }
};
/** Conserva el cuerpo anterior si ya asienta. En pendientes fuertes recorta y
 * recoloca únicamente la masa; no cambia el centro del evento ni rellena suelo.
 * Las piezas laterales se trasladan enteras en Y, con extensión acotada. */
export function* fracturedBodyPlanSteps(slot, samples, environmentHint) {
    const centerOffsetY = surface(samples, 0, 0);
    if (centerOffsetY === undefined)
        throw new TerrainPlanError('no_ground', 'No se encontró apoyo central R8');
    const absolute = (p) => ({ ...p, y: p.y + centerOffsetY });
    const extend = function* (entries) {
        const extended = entries.map(clone);
        for (const base of columnBases(entries)) {
            yield;
            const q = absolute(down(base.p));
            if (usable(read(samples, q)))
                continue;
            const below = down(q);
            if (usable(read(samples, below)))
                extended.push({ ...clone(base), p: down(base.p), core: false, supportExtension: true });
        }
        return extended;
    };
    let placements = yield* extend(FRACTURED_CELLS.filter(c => c.part === 'masa'));
    placements = yield* settleMainMassSteps(placements, p => samples.get(keyOf(absolute(p))));
    const mainPositions = new Set(placements.map(c => keyOf(c.p)));
    const fragmentReports = [];
    for (const part of ['fragmento_1', 'fragmento_2', 'fragmento_3']) {
        yield;
        const source = FRACTURED_CELLS.filter(c => c.part === part), bases = columnBases(source);
        const floors = bases.map(c => surface(samples, c.p.x, c.p.z));
        const shift = floors.every(y => y !== undefined) ? Math.max(...floors) - centerOffsetY : undefined;
        if (shift === undefined || shift < ADAPTATION_LIMITS.fragmentMinShift || shift > ADAPTATION_LIMITS.fragmentMaxShift) {
            fragmentReports.push({ part, status: 'omitted_before_corridor', reason: 'El apoyo sale de la adaptación acotada', shift });
            continue;
        }
        const fragment = yield* extend(source.map(c => ({ ...clone(c), p: { ...c.p, y: c.p.y + shift } })));
        if (fragment.some(c => HALO.some(d => mainPositions.has(keyOf(plus(c.p, d)))))) {
            fragmentReports.push({ part, status: 'omitted_before_corridor', reason: 'La masa asentada ocupa el destino o la separación del fragmento', shift });
            continue;
        }
        const supported = columnBases(fragment).every(c => usable(read(samples, absolute(down(c.p)))));
        if (!supported) {
            fragmentReports.push({ part, status: 'omitted_before_corridor', reason: 'Desnivel de apoyo mayor que una celda', shift });
            continue;
        }
        placements.push(...fragment);
        fragmentReports.push({ part, status: 'candidate', shift, cells: fragment.length });
    }
    const positions = new Set();
    const cells = [];
    for (const c of placements) {
        yield;
        const p = c.p, q = absolute(p), key = keyOf(p);
        if (positions.has(key))
            throw new TerrainPlanError('overlap', 'Solapamiento interno R8', p);
        positions.add(key);
        if (Math.abs(p.y) > 12 || q.y <= TERRAIN_CONTAINER_SCAN.minY || q.y >= TERRAIN_CONTAINER_SCAN.maxY)
            throw new TerrainPlanError('relief', 'El cuerpo R8 sale de la altura comprobada', q);
        for (const d of HALO) {
            const near = plus(q, d), value = read(samples, near);
            if (isProtectedTerrainBlock(value))
                throw new TerrainPlanError('container', 'El cuerpo R8 tocaría un contenedor o su soporte inmediato', near, value.type);
            if (value.preserve || value.type === 'minecraft:bedrock')
                throw terrainPreservationError(value, near, 'El cuerpo R8');
        }
        const type = c.core ? IDS.core : IDS.rock;
        cells.push({ p: { ...p }, kind: 'meteor', restoreOnCleanup: !!liquidKind(read(samples, q).type),
            after: { type, states: { [IDS.slot]: slot, ...(c.core ? { [IDS.open]: false } : {}), ...surfaceStates(c.sourcePosition), [IDS.readable]: true } } });
    }
    if (cells.filter(c => c.after.type === IDS.core).length !== 24)
        throw new TerrainPlanError('core_space', 'R8 debe conservar exactamente 24 núcleos');
    const medium = liquidKind(read(samples, { x: 0, y: centerOffsetY, z: 0 }).type);
    const substrates = new Map();
    let work = 0;
    for (const c of placements) {
        substrates.set(keyOf(c.p), copy(read(samples, absolute(c.p))));
        if (++work % 32 === 0)
            yield;
    }
    return { centerOffsetY, environment: environmentHint ?? medium ?? 'dry', cells: cells.sort(order),
        study: { placements, fragments: fragmentReports,
            // Antes de que body sobrescriba cuts: necesario si luego se omite un fragmento.
            substrates } };
}
/** Primera etapa. extra son muestras reales pendientes, no inferencias de aire. */
export function* prepareFracturedSceneSteps(slot, samples, environmentHint) {
    const working = yield* terrainPolicySteps(samples, true);
    let study;
    const factory = function* (slot, samples, hint) {
        const body = yield* fracturedBodyPlanSteps(slot, samples, hint);
        study = body.study;
        return body;
    };
    const draft = yield* adaptiveCraterPlanSteps(slot, working, environmentHint, true, true, factory);
    if (!study)
        throw new TerrainPlanError('incomplete', 'Falta la procedencia del cuerpo fracturado');
    yield;
    const terrain = { ...yield* crystalRimPlanSteps(draft, working), study };
    yield;
    return { terrain, extra: yield* canopySurveyCellsSteps(terrain.cells, working, terrain.centerOffsetY, true) };
}
function* reachableFloorsSteps(value, offset) {
    let work = 0;
    const columns = new Map();
    for (const p of craterSurveyCells()) {
        columns.set(`${p.x},${p.z}`, { x: p.x, z: p.z });
        if (++work % 32 === 0)
            yield;
    }
    const free = (b) => !!b && (b.type === 'minecraft:air' || inspectTerrainBlock(b, 'legacy') === 'plant' && b.type !== 'minecraft:snow_layer');
    const stand = (p) => free(value(p)) && free(value({ ...p, y: p.y + 1 })) && usable(value(down(p)) ?? { type: 'minecraft:air', states: {} });
    const nodes = new Map(), reachable = new Set(), queue = [];
    for (const [key, { x, z }] of columns) {
        for (let y = TERRAIN_CONTAINER_SCAN.maxY - 1 - offset; y > TERRAIN_CONTAINER_SCAN.minY - offset; y--) {
            if (++work % 8 === 0)
                yield;
            if (!stand({ x, y, z }))
                continue;
            nodes.set(key, { x, y, z });
            if (Math.hypot(x + .5, z + .5) >= CRATER_RADIUS) {
                reachable.add(key);
                queue.push(key);
            }
            break;
        }
    }
    for (let i = 0; i < queue.length; i++) {
        const p = nodes.get(queue[i]);
        if (++work % 8 === 0)
            yield;
        for (const d of SIDES.filter(d => d.y === 0)) {
            const key = `${p.x + d.x},${p.z + d.z}`, next = nodes.get(key);
            if (next && !reachable.has(key) && Math.abs(p.y - next.y) <= 1) {
                reachable.add(key);
                queue.push(key);
            }
        }
    }
    return { nodes, reachable, stand };
}
function* relocateFragmentSteps(part, slot, scene, placements, working) {
    const offset = scene.centerOffsetY, absolute = (p) => ({ ...p, y: p.y + offset });
    const final = new Map(scene.cells.map(c => [keyOf(c.p), c]));
    const original = (p) => working.get(keyOf(absolute(p)));
    const value = (p) => final.get(keyOf(p))?.after ?? original(p);
    // No explorar todas las salidas si ningún candidato supera apoyo/volumen/halo.
    // El mundo proyectado es inmutable durante la búsqueda: reutilizar la primera lectura.
    let beforeRoutes;
    const shifts = [];
    for (let dx = -ADAPTATION_LIMITS.fragmentRelocationXZ; dx <= ADAPTATION_LIMITS.fragmentRelocationXZ; dx++)
        for (let dz = -ADAPTATION_LIMITS.fragmentRelocationXZ; dz <= ADAPTATION_LIMITS.fragmentRelocationXZ; dz++)
            shifts.push({ dx, dz });
    shifts.sort((a, b) => a.dx * a.dx + a.dz * a.dz - b.dx * b.dx - b.dz * b.dz || a.dx - b.dx || a.dz - b.dz);
    const source = FRACTURED_CELLS.filter(c => c.part === part), existing = new Set(placements.map(c => keyOf(c.p)));
    let attempts = 0;
    for (const { dx, dz } of shifts) {
        attempts++;
        yield;
        let candidate = source.map(c => ({ ...clone(c), p: { ...c.p, x: c.p.x + dx, z: c.p.z + dz } }));
        if (candidate.some(c => [0, 1].some(x => [0, 1].some(z => Math.hypot(c.p.x + x, c.p.z + z) > CRATER_RADIUS))))
            continue;
        const bases = columnBases(candidate), floors = bases.map(c => {
            for (let y = Math.min(ADAPTATION_LIMITS.fragmentMaxShift, TERRAIN_CONTAINER_SCAN.maxY - offset); y >= ADAPTATION_LIMITS.fragmentMinShift; y--) {
                const p = { ...c.p, y };
                if (usable(value(down(p)) ?? { type: 'minecraft:air', states: {} }) && !existing.has(keyOf(down(p))))
                    return y;
            }
        });
        if (floors.some(y => y === undefined))
            continue;
        const shift = Math.max(...floors);
        candidate = candidate.map(c => ({ ...c, p: { ...c.p, y: c.p.y + shift } }));
        for (const base of columnBases(candidate)) {
            const below = down(base.p);
            if (usable(value(below) ?? { type: 'minecraft:air', states: {} }) && !existing.has(keyOf(below)))
                continue;
            if (usable(value(down(below)) ?? { type: 'minecraft:air', states: {} }) && !existing.has(keyOf(down(below))))
                candidate.push({ ...clone(base), p: below, core: false, supportExtension: true });
        }
        if (columnBases(candidate).some(c => !usable(value(down(c.p)) ?? { type: 'minecraft:air', states: {} }) || existing.has(keyOf(down(c.p)))))
            continue;
        let safe = true;
        for (const c of candidate) {
            yield;
            const current = value(c.p);
            if (Math.abs(c.p.y) > 12 || !current || current.type !== 'minecraft:air' && !liquidKind(current.type) || HALO.some(d => existing.has(keyOf(plus(c.p, d))))) {
                safe = false;
                break;
            }
            for (const d of HALO) {
                const near = original(plus(c.p, d));
                if (!near || isProtectedTerrainBlock(near) || near.preserve || near.type === 'minecraft:bedrock') {
                    safe = false;
                    break;
                }
            }
            if (!safe)
                break;
        }
        if (!safe)
            continue;
        const cells = candidate.map(c => {
            const before = original(c.p), substrate = value(c.p);
            const restoreOnCleanup = !!liquidKind(before.type);
            // Si ya había líquido, restaurar exactamente before es la única política.
            // cleanupTarget solo describe el líquido sobre un lecho sólido excavado.
            return { p: { ...c.p }, kind: 'meteor', restoreOnCleanup,
                ...(!restoreOnCleanup && liquidKind(substrate.type) ? { cleanupTarget: copy(substrate) } : {}),
                after: { type: IDS.rock, states: { [IDS.slot]: slot, ...surfaceStates(c.sourcePosition), [IDS.readable]: true } } };
        });
        const overlay = new Map(cells.map(c => [keyOf(c.p), c.after]));
        beforeRoutes ??= yield* reachableFloorsSteps(value, offset);
        const afterRoutes = yield* reachableFloorsSteps(p => overlay.get(keyOf(p)) ?? value(p), offset);
        let blocksExit = false, checked = 0;
        for (const key of beforeRoutes.reachable) {
            if (++checked % 16 === 0)
                yield;
            const p = beforeRoutes.nodes.get(key);
            if (afterRoutes.stand(p) && (!afterRoutes.reachable.has(key) || afterRoutes.nodes.get(key)?.y !== p.y)) {
                blocksExit = true;
                break;
            }
        }
        if (blocksExit)
            continue;
        for (const cell of cells)
            final.set(keyOf(cell.p), cell);
        return { scene: { ...scene, cells: [...final.values()] }, placements: candidate,
            report: { part, status: 'relocated_after_corridor', dx, dz, shift, cells: cells.length, attempts } };
    }
    return { report: { part, status: 'omitted_after_relocation', reason: 'Sin apoyo y salida seguros en25desplazamientosXZ, sin nueva excavación', attempts } };
}
/** Composición posterior a copa/corredor. Nunca deja apoyos que el propio corredor
 * borrará. Omitir una pieza restaura su destino de cráter, no su terreno original. */
export function* finishFracturedSceneSteps(prepared, samples, corridor) {
    const working = yield* terrainPolicySteps(samples, true);
    yield;
    const extra = yield* canopyPlanSteps(prepared.terrain.cells, working, prepared.terrain.centerOffsetY, true);
    const liquids = yield* observedLiquidTargetsSteps(working), body = [];
    let work = 0;
    for (const cell of prepared.terrain.cells) {
        if (++work % 32 === 0)
            yield;
        const p = { ...cell.p, y: cell.p.y + prepared.terrain.centerOffsetY };
        const medium = cell.kind === 'meteor' && !cell.cleanupTarget ? liquids.get(keyOf(p)) : undefined;
        // La masa ancha también sustituye lecho bajo cortes periféricos menos profundos.
        // Su despeje y retirada deben conservar el líquido observado, sin inundar columnas secas.
        body.push(medium ? { ...cell, cleanupTarget: copy(medium) } : cell);
    }
    let base = { ...prepared.terrain, cells: [...body, ...extra] };
    let scene = yield* finishContactSceneSteps(base, working, corridor, false, liquids);
    const { centerOffsetY } = scene, absolute = (p) => ({ ...p, y: p.y + centerOffsetY });
    const final = new Map(scene.cells.map(c => [keyOf(c.p), c]));
    const value = (p) => final.get(keyOf(p))?.after ?? read(working, absolute(p));
    const rejected = new Set(), reports = [];
    for (const report of base.study.fragments) {
        yield;
        if (report.status !== 'candidate') {
            reports.push({ ...report });
            continue;
        }
        const part = base.study.placements.filter(c => c.part === report.part);
        const missing = columnBases(part).filter(c => !usable(value(down(c.p))));
        if (missing.length) {
            rejected.add(report.part);
            reports.push({ ...report, status: 'omitted_after_corridor',
                reason: 'El mundo final proyectado no conserva todos sus apoyos', unsupported: missing.map(c => down(c.p)) });
        }
        else
            reports.push({ ...report, status: 'kept' });
    }
    if (rejected.size) {
        const cells = new Map(base.cells.map(c => [keyOf(c.p), c]));
        for (const c of base.study.placements.filter(c => rejected.has(c.part))) {
            const key = keyOf(c.p), substrate = base.study.substrates.get(key), before = read(working, absolute(c.p));
            cells.delete(key);
            if (!sameBlock(before, substrate))
                cells.set(key, { p: { ...c.p }, kind: 'excavate', after: copy(substrate), restoreOnCleanup: false });
        }
        base = { ...base, cells: [...cells.values()] };
        scene = yield* finishContactSceneSteps(base, working, corridor, false, liquids);
    }
    const placements = base.study.placements.filter(c => !rejected.has(c.part));
    for (let i = 0; i < reports.length; i++) {
        if (reports[i].status === 'kept')
            continue;
        const previous = reports[i];
        const slot = Number(scene.cells.find(c => c.after.type === IDS.core).after.states[IDS.slot]);
        const relocated = yield* relocateFragmentSteps(previous.part, slot, scene, placements, working);
        reports[i] = { ...relocated.report, previous };
        if (relocated.scene) {
            scene = relocated.scene;
            placements.push(...relocated.placements);
        }
    }
    const own = scene.cells.filter(c => c.kind === 'meteor');
    if (own.filter(c => c.after.type === IDS.core).length !== 24)
        throw new TerrainPlanError('core_space', 'La composición R8 perdió núcleos');
    if (scene.cells.length > LIMITS.maxCells)
        throw new TerrainPlanError('limit', 'R8 supera el límite existente de destinos');
    const finalValues = new Map(scene.cells.map(c => [keyOf(c.p), c.after]));
    const settlement = yield* settlementMeasureSteps(placements.filter(c => c.part === 'masa'), p => finalValues.get(keyOf(p)) ?? read(working, absolute(p)));
    if (!settlement.acceptable)
        throw new TerrainPlanError('no_ground', 'El despeje deja la masa con menos de2/3 de base apoyada o voladizo mayor que1');
    // Solo destinos. El adaptador añade before y calcula el orden una vez.
    return { centerOffsetY: scene.centerOffsetY, environment: scene.environment, cells: scene.cells.sort(order), ...(scene.fallback ? { fallback: scene.fallback } : {}) };
}
