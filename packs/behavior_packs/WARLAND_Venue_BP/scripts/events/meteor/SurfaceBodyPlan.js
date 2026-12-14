import { IDS, LIMITS } from "../../config/Constants.js";
import { keyOf, sameBlock } from "../../core/Types.js";
import { liquidKind } from "../../core/Fluids.js";
import { MODEL_CELLS } from "./ShapeData.js";
import { TERRAIN_CONTAINER_SCAN, TERRAIN_SCAN, TerrainPlanError, inspectTerrainBlock, isProtectedTerrainBlock, terrainSurveyCells } from "./TerrainPlan.js";
/** 0.1.7: el perfil del cuerpo sigue el suelo; el suelo nunca sigue un cráter prefabricado.
 * Cada columna conserva el número de voxels del R3 completo, sin recortes de rampas.
 * No se rellenan huecos hasta un lecho remoto ni se conectan precipicios con torres.
 */
const profile = new Map();
for (const p of MODEL_CELLS) {
    const key = `${p.x},${p.z}`, column = profile.get(key) ?? { x: p.x, z: p.z, height: 0 };
    column.height++;
    profile.set(key, column);
}
const SIDES = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const HALO = [{ x: 0, y: 0, z: 0 }, ...SIDES];
const plus = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
const stableOrder = (a, b) => a.y - b.y || a.x - b.x || a.z - b.z;
export function surfaceBodyPlan(slot, samples, environmentHint, samplePoints) {
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError("incomplete", "Falta una muestra del cuerpo o de su halo", p);
        return value;
    };
    const preserved = new Set();
    // El cráter aporta su región completa con halo; la ruta 0.1.7 conserva el rectángulo.
    for (const p of samplePoints ?? terrainSurveyCells("body_on_surface")) {
        const value = raw(p);
        if (value.preserve && !isProtectedTerrainBlock(value))
            for (const d of HALO)
                preserved.add(keyOf(plus(p, d)));
    }
    const surfaces = new Map();
    const surface = (x, z) => {
        const key = `${x},${z}`;
        if (surfaces.has(key))
            return surfaces.get(key);
        for (let y = TERRAIN_CONTAINER_SCAN.maxY; y >= TERRAIN_CONTAINER_SCAN.minY; y--) {
            if (inspectTerrainBlock(raw({ x, y, z }), "body_on_surface") !== "ground")
                continue;
            // El borde superior no demuestra que exista espacio por encima de esa columna.
            const found = y === TERRAIN_CONTAINER_SCAN.maxY ? undefined : y + 1;
            surfaces.set(key, found);
            return found;
        }
        surfaces.set(key, undefined);
        return undefined;
    };
    const centerOffsetY = surface(0, 0);
    if (centerOffsetY === undefined)
        throw new TerrainPlanError("no_ground", "No se encontró superficie local bajo el centro");
    const toSample = (p) => ({ ...p, y: p.y + centerOffsetY });
    const candidate = new Map(), contacts = new Set(), bases = new Map();
    for (const column of profile.values()) {
        const floor = surface(column.x, column.z);
        if (floor === undefined)
            continue;
        const base = floor - centerOffsetY;
        bases.set(`${column.x},${column.z}`, base);
        for (let level = 0; level < column.height; level++) {
            const p = { x: column.x, y: base + level, z: column.z }, q = toSample(p);
            // No desbordar el journal ni su halo; recortar una columna no añade volumen a otras.
            if (Math.abs(p.y) > TERRAIN_SCAN.maxRelativeY || q.y <= TERRAIN_CONTAINER_SCAN.minY || q.y >= TERRAIN_CONTAINER_SCAN.maxY)
                continue;
            if (preserved.has(keyOf(q)))
                continue;
            const before = raw(q);
            if (inspectTerrainBlock(before, "body_on_surface") === "ground")
                continue;
            candidate.set(keyOf(p), p);
            if (level === 0)
                contacts.add(keyOf(p));
        }
    }
    // Evitar fragmentos flotantes o una segunda masa separada al otro lado de un acantilado.
    const remaining = new Set(candidate.keys()), components = [];
    for (const start of candidate.keys()) {
        if (!remaining.delete(start))
            continue;
        const queue = [candidate.get(start)], cells = [];
        let grounded = false, distance = Infinity;
        for (let cursor = 0; cursor < queue.length; cursor++) {
            const p = queue[cursor], key = keyOf(p);
            cells.push(p);
            grounded ||= contacts.has(key);
            // SurfaceProbe fijó la columna (0,0); una mitad mayor al pie del risco no la sustituye.
            distance = Math.min(distance, p.x * p.x + p.z * p.z);
            for (const d of SIDES) {
                const key = keyOf(plus(p, d));
                if (remaining.delete(key))
                    queue.push(candidate.get(key));
            }
        }
        components.push({ cells, grounded, distance });
    }
    const nearest = Math.min(...components.filter(part => part.grounded).map(part => part.distance));
    const body = components.filter(part => part.grounded && part.distance === nearest && part.cells.length >= LIMITS.coreCount)
        .sort((a, b) => a.distance - b.distance || b.cells.length - a.cells.length || stableOrder(a.cells[0], b.cells[0]))[0]?.cells;
    if (!body)
        throw new TerrainPlanError("core_space", "El relieve y los bloques conservados no dejan una masa apoyada con espacio para 24 núcleos");
    const bodyKeys = new Set(body.map(keyOf));
    const neighbors = (p) => SIDES.filter(d => bodyKeys.has(keyOf(plus(p, d)))).length;
    const score = (p) => {
        const column = profile.get(`${p.x},${p.z}`), middle = bases.get(`${p.x},${p.z}`) + (column.height - 1) / 2;
        return (p.x + .5) ** 2 + (p.z + .5) ** 2 + (p.y - middle) ** 2;
    };
    // Preferir mineral enterrado dentro de la masa; no aparece mineral extra al recortarla.
    const core = new Set([...body].sort((a, b) => neighbors(b) - neighbors(a) || score(a) - score(b) || stableOrder(a, b))
        .slice(0, LIMITS.coreCount).map(keyOf));
    const cells = body.map(p => {
        const type = core.has(keyOf(p)) ? IDS.core : IDS.rock;
        // Contrato persistido por celda: tras sealed, los obstáculos sustituidos no reaparecen.
        // El rollback aún usa before; los líquidos sí se restituyen para no dejar una cubeta de aire.
        const restoreOnCleanup = liquidKind(raw(toSample(p)).type) !== undefined;
        return { p: { ...p }, kind: "meteor", restoreOnCleanup, after: { type, states: { [IDS.slot]: slot, ...(type === IDS.core ? { [IDS.open]: false } : {}) } } };
    });
    for (const cell of cells) {
        const q = toSample(cell.p);
        if (sameBlock(raw(q), cell.after))
            continue;
        for (const d of HALO) {
            const near = plus(q, d), value = raw(near);
            if (isProtectedTerrainBlock(value))
                throw new TerrainPlanError("container", "El cuerpo tocaría un contenedor o su soporte inmediato", near, value.type);
        }
    }
    if (cells.length > LIMITS.maxCells)
        throw new TerrainPlanError("limit", "El cuerpo supera el límite de celdas del evento");
    const above = inspectTerrainBlock(raw({ x: 0, y: centerOffsetY, z: 0 }), "body_on_surface");
    return { centerOffsetY, environment: environmentHint ?? (above === "water" || above === "lava" ? above : "dry"),
        cells: cells.sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z) };
}
