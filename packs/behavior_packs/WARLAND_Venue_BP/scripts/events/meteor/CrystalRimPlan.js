import { LIMITS } from '../../config/Constants.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { CRATER_RADIUS } from './CraterSurvey.js';
import { TERRAIN_SCAN, isProtectedTerrainBlock } from './TerrainPlan.js';
import { drainPlan } from './FracturedWork.js';
export const CRYSTAL_RIM_MAX_CELLS = 24;
// Solo sustratos corrientes: no transformar depósitos de mineral ni bloques con datos.
const SUBSTRATES = new Set(['stone', 'granite', 'diorite', 'andesite', 'deepslate', 'tuff', 'dirt', 'coarse_dirt',
    'rooted_dirt', 'dirt_with_roots', 'grass_block', 'podzol', 'mycelium', 'sand', 'red_sand', 'gravel', 'clay',
    'mud', 'packed_mud', 'sandstone', 'red_sandstone', 'calcite', 'dripstone_block', 'moss_block', 'smooth_basalt']
    .map(type => `minecraft:${type}`));
const HALO = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const hash = (p) => (Math.imul(p.x, 73856093) ^ Math.imul(p.z, 19349663) ^ Math.imul(p.y, 83492791)) >>> 0;
/** Cosmética sobre pisos ya excavados: ninguna nueva profundidad, relleno o recompensa.
 * samples usa el ancla del sondeo; result/cells usan el centro corregido del cráter.
 * El adaptador conserva before real para rollback. Tras sealed estas piezas son permanentes.
 */
export function crystalRimPlan(result, samples) {
    return drainPlan(crystalRimPlanSteps(result, samples));
}
export function* crystalRimPlanSteps(result, samples) {
    const cells = new Map(result.cells.map(cell => [keyOf(cell.p), cell]));
    const raw = (p) => samples.get(keyOf({ ...p, y: p.y + result.centerOffsetY }));
    const final = (p) => cells.get(keyOf(p))?.after ?? raw(p);
    const body = result.cells.filter(cell => cell.kind === 'meteor').map(cell => cell.p);
    const candidates = new Map();
    for (const cut of result.cells) {
        yield;
        if (cut.kind !== 'excavate' || cut.after.type !== 'minecraft:air')
            continue;
        const p = { ...cut.p, y: cut.p.y - 1 }, key = keyOf(p), before = raw(p);
        if (Math.abs(p.y) > TERRAIN_SCAN.maxRelativeY || cells.has(key) || !before || before.support === false || !SUBSTRATES.has(before.type))
            continue;
        if (Math.hypot(p.x + .5, p.z + .5) >= CRATER_RADIUS)
            continue;
        const distance = Math.min(...body.map(q => Math.max(Math.abs(p.x - q.x), Math.abs(p.z - q.z))));
        if (distance < 1 || distance > 2)
            continue;
        // Dos celdas de aire real/proyectado permiten leer el borde sin tapar salidas.
        if ([1, 2].some(y => final(plus(p, { x: 0, y, z: 0 }))?.type !== 'minecraft:air'))
            continue;
        if (HALO.some(d => { const value = raw(plus(p, d)); return !value || isProtectedTerrainBlock(value) || value.preserve || value.type === 'minecraft:bedrock'; }))
            continue;
        const after = { type: hash(p) % 3 === 0 ? 'minecraft:basalt' : 'minecraft:deepslate', states: { pillar_axis: 'y' } };
        if (!sameBlock(before, after))
            candidates.set(key, { p, kind: 'decoration', after, restoreOnCleanup: false });
    }
    const count = Math.max(0, Math.min(CRYSTAL_RIM_MAX_CELLS, LIMITS.maxCells - result.cells.length));
    const rim = [...candidates.values()].sort((a, b) => hash(a.p) - hash(b.p) || a.p.x - b.p.x || a.p.z - b.p.z).slice(0, count);
    return { ...result, cells: [...result.cells, ...rim].sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z) };
}
