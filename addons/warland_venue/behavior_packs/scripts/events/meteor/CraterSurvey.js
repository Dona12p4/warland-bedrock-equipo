import { MODEL_CELLS } from './ShapeData.js';
import { TERRAIN_CONTAINER_SCAN } from './TerrainPlan.js';
export const CRATER_RADIUS = 7;
const footprint = new Map();
const add = (x, z) => { footprint.set(`${x},${z}`, { x, z }); };
for (let x = -CRATER_RADIUS; x < CRATER_RADIUS; x++)
    for (let z = -CRATER_RADIUS; z < CRATER_RADIUS; z++)
        if (Math.hypot(x + .5, z + .5) < CRATER_RADIUS)
            add(x, z);
// La huella del modelo permanece explícita aunque el R3 actual cabe dentro del disco.
for (const p of MODEL_CELLS)
    add(p.x, p.z);
for (const { x, z } of [...footprint.values()]) {
    add(x + 1, z);
    add(x - 1, z);
    add(x, z + 1);
    add(x, z - 1);
}
const columns = [...footprint.values()].sort((a, b) => a.x - b.x || a.z - b.z);
/** Solo omite columnas que el cráter, el cuerpo y su halo cardinal no pueden tocar.
 * Mantiene toda la altura real: no infiere aire, líquidos ni inventarios ausentes.
 */
export function* craterSurveyCells() {
    for (const { x, z } of columns)
        for (let y = TERRAIN_CONTAINER_SCAN.maxY; y >= TERRAIN_CONTAINER_SCAN.minY; y--)
            yield { x, y, z };
}
