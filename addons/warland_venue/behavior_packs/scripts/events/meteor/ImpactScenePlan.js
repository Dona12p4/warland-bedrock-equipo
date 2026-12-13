import { plantWater } from '../../core/AquaticPlants.js';
import { TerrainPlanError, terrainSamplesForPolicy, terrainPreservationError, isProtectedTerrainBlock } from './TerrainPlan.js';
import { LIMITS } from '../../config/Constants.js';
import { keyOf, sameBlock } from '../../core/Types.js';
import { liquidKind } from '../../core/Fluids.js';
import { adaptiveCraterPlan } from './AdaptiveCraterPlan.js';
import { crystalRimPlan } from './CrystalRimPlan.js';
import { canopySurveyCells, canopyPlan } from './CanopyPlan.js';
import { drainPlan, terrainPolicySteps } from './FracturedWork.js';
/** Dos etapas puras: primero el terreno ya leído; después solo la copa que falta inspeccionar. */
export function prepareImpactScene(slot, samples, hint, fullBody = false, fluidHandoff = false) {
    const working = terrainSamplesForPolicy(samples, fluidHandoff);
    const terrain = crystalRimPlan(adaptiveCraterPlan(slot, working, hint, true, fullBody), working);
    return { terrain, extra: canopySurveyCells(terrain.cells, working, terrain.centerOffsetY, fluidHandoff) };
}
export function finishImpactScene(terrain, samples, fluidHandoff = false) {
    return { ...terrain, cells: [...terrain.cells, ...canopyPlan(terrain.cells, terrainSamplesForPolicy(samples, fluidHandoff), terrain.centerOffsetY, fluidHandoff)] };
}
const HALO = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
/** Coordenadas del ancla original. Medio observado por continuidad de columna;
 * los huecos de muestras y el aire interrumpen la propagación. No consulta entorno global. */
export function* observedLiquidTargetsSteps(samples) {
    let work = 0;
    // Propagar el medio por tramos consecutivos de la propia columna, sin aire.
    // Una cascada suspendida no convierte un obstáculo seco más abajo en líquido.
    const liquidColumns = new Map(), liquids = new Map();
    for (const [key, value] of samples) {
        if (++work % 32 === 0)
            yield;
        const [x, y, z] = key.split(',').map(Number), column = `${x},${z}`, list = liquidColumns.get(column) ?? [];
        list.push({ y, value });
        liquidColumns.set(column, list);
    }
    for (const [key, list] of liquidColumns) {
        const [x, z] = key.split(',').map(Number);
        let previous = Infinity, medium;
        for (const { y, value } of list.sort((a, b) => b.y - a.y)) {
            if (++work % 32 === 0)
                yield;
            if (y !== previous - 1 || value.type === 'minecraft:air')
                medium = undefined;
            if (liquidKind(value.type))
                medium = { type: value.type, states: { ...value.states } };
            else if (plantWater(value)) {
                medium = plantWater(value);
                liquids.set(keyOf({ x, y, z }), medium);
            }
            else if (medium)
                liquids.set(keyOf({ x, y, z }), medium);
            previous = y;
        }
    }
    return liquids;
}
/** Última composición, después de finishImpactScene: cada coordenada tiene un único
 * before original y destino final. Cuerpo > corredor > resto del cráter/copa.
 * El corredor despeja terreno sobre la base; no excava bajo ella ni drena líquidos. */
export function finishContactScene(terrain, samples, corridor, fluidHandoff = false) {
    return drainPlan(finishContactSceneSteps(terrain, samples, corridor, fluidHandoff));
}
export function* finishContactSceneSteps(terrain, samples, corridor, fluidHandoff = false, liquidTargets) {
    let work = 0;
    samples = yield* terrainPolicySteps(samples, fluidHandoff);
    const cells = new Map();
    for (const cell of terrain.cells) {
        cells.set(keyOf(cell.p), cell);
        if (++work % 32 === 0)
            yield;
    }
    const raw = (p) => {
        const q = { ...p, y: p.y + terrain.centerOffsetY }, value = samples.get(keyOf(q));
        if (!value)
            throw new TerrainPlanError('incomplete', 'Falta una muestra del corredor o de su halo', q);
        return value;
    };
    const liquids = liquidTargets ?? (yield* observedLiquidTargetsSteps(samples));
    for (const { p } of corridor.cells) {
        if (++work % 32 === 0)
            yield;
        const key = keyOf(p), before = raw(p), existing = cells.get(key);
        if (isProtectedTerrainBlock(before))
            throw new TerrainPlanError('container', 'La trayectoria tocaría un contenedor', p, before.type);
        if (before.preserve || before.type === 'minecraft:bedrock')
            throw terrainPreservationError(before, p, 'La trayectoria');
        if (existing?.kind === 'meteor')
            continue;
        if (before.type === 'minecraft:air' || liquidKind(before.type)) {
            // No colocar un borde cosmético dentro de la silueta atravesada.
            cells.delete(key);
            continue;
        }
        for (const d of HALO) {
            const near = { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, value = raw(near);
            if (isProtectedTerrainBlock(value))
                throw new TerrainPlanError('container', 'El despeje tocaría un contenedor o su soporte inmediato', near, value.type);
            if (value.preserve || value.type === 'minecraft:bedrock')
                throw terrainPreservationError(value, near, 'El despeje o su soporte inmediato');
        }
        const after = liquids.get(keyOf({ ...p, y: p.y + terrain.centerOffsetY })) ?? { type: 'minecraft:air', states: {} };
        if (sameBlock(before, after)) {
            cells.delete(key);
            continue;
        }
        cells.set(key, { p: { ...p }, kind: 'excavate', after: { type: after.type, states: { ...after.states } }, restoreOnCleanup: false });
        if (cells.size > LIMITS.maxCells)
            throw new TerrainPlanError('limit', 'El despeje de contacto supera el límite de celdas del evento');
    }
    return { ...terrain, cells: [...cells.values()].sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z) };
}
