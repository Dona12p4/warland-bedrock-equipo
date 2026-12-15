import { plantWater } from '../core/AquaticPlants.js';
import { inspectTerrainBlock, isTerrainSupport } from '../events/meteor/TerrainPlan.js';
const probes = new WeakMap();
export class SurfaceProbeError extends Error {
}
/** Solo lectura y con presupuesto compartido: encuentra suelo real incluso bajo un océano. */
export function probeSurface(e, port) {
    let probe = probes.get(e);
    if (!probe) {
        const top = port.topmost(e.dimension, e.center);
        if (!top)
            throw new SurfaceProbeError('No se encontró superficie ni lecho en la columna.');
        probe = { p: { ...top.p }, value: top.value };
        probes.set(e, probe);
    }
    const range = port.dimension(e.dimension).heightRange;
    const policy = e.terrainPolicy ?? 'legacy';
    while (port.budget.remaining > 0) {
        const value = probe.value ?? port.read(e.dimension, probe.p);
        probe.value = undefined;
        const kind = e.aquaticPlants && plantWater(value) ? 'water' : inspectTerrainBlock(value, policy);
        if (kind === 'water' || kind === 'lava') {
            if (probe.fluid && probe.fluid !== kind && policy === 'legacy')
                throw new SurfaceProbeError('La columna mezcla agua y lava; no se altera.');
            probe.fluid ??= kind;
            probe.surface ??= probe.p.y + 1;
        }
        else if (policy !== 'legacy' ? kind === 'ground' : isTerrainSupport(value)) {
            probes.delete(e);
            return { center: { x: e.center.x, y: probe.p.y + 1, z: e.center.z }, environment: probe.fluid ?? 'dry', fluidSurfaceY: probe.surface };
        }
        else if (kind !== 'air' && kind !== 'plant')
            throw new SurfaceProbeError(`Superficie protegida o no admitida: ${value.type} en ${probe.p.x},${probe.p.y},${probe.p.z}.`);
        probe.p.y--;
        if (probe.p.y < range.min + (policy !== 'legacy' ? 13 : 12))
            throw new SurfaceProbeError('No hay espacio bajo el lecho para comprobar el meteorito.');
    }
    return undefined;
}
