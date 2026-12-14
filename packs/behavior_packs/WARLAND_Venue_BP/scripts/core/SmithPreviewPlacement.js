import { SMITH_PREVIEW as C } from '../config/SmithPreview.js';
import { firmStructureGround, singleCover, structureGround } from './StructureTerrain.js';
import { SMITH_CAMP_BLOCKS } from '../config/SmithCampPlan.js';
const tallPlants = new Set(['minecraft:tall_grass', 'minecraft:large_fern']);
const usedColumns = new Set(SMITH_CAMP_BLOCKS.map(c => c.x + ',' + c.z));
export const campReplaceable = (id) => singleCover.has(id);
export const trimmableCampGround = (id) => firmStructureGround(id) && id !== 'minecraft:bedrock';
export const smithMarginTypes = [...singleCover, ...structureGround, ...tallPlants];
export function smithOutsideExclusions(x, z, exclusions) {
    return !exclusions.some(a => ['overworld', 'minecraft:overworld'].includes(a.dimension) && x + 16 >= a.min.x && x - 16 <= a.max.x && z + 16 >= a.min.z && z - 16 <= a.max.z);
}
function horizontal(direction) {
    const length = Math.hypot(direction.x, direction.z);
    return length > .01 ? { dx: direction.x / length, dz: direction.z / length } : { dx: 0, dz: 1 };
}
export function previewAnchor(position, direction) {
    const { dx, dz } = horizontal(direction);
    return { x: Math.floor(position.x + dx * C.distance) + .5, y: Math.floor(position.y), z: Math.floor(position.z + dz * C.distance) + .5 };
}
/** The indicated spot first, then the closest clearings in the same forward sector. */
export function manualSmithSites(position, direction) {
    const { dx, dz } = horizontal(direction);
    const first = previewAnchor(position, direction);
    const sites = [];
    for (const forward of [0, 4, 8])
        for (const side of [0, -4, 4]) {
            sites.push({ x: Math.floor(first.x + forward * dx - side * dz), y: first.y, z: Math.floor(first.z + forward * dz + side * dx) });
        }
    return sites;
}
/** Inspect the surface near the requested elevation without scanning or clearing a column. */
export function smithSurface(point, read) {
    for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        const p = { ...point, y: point.y + dy };
        try {
            const ground = read({ ...p, y: p.y - 1 });
            if (!ground || ground.isLiquid || !firmStructureGround(ground.typeId))
                continue;
            const block = read(p);
            if (block && (campReplaceable(block.typeId) || tallPlants.has(block.typeId)))
                return p;
        }
        catch { /* Y or chunk unavailable for this candidate. */ }
    }
}
/** Survey before writing. Each altered floor or displaced single plant goes into the camp journal. */
export function surveySmithCamp(anchor, read) {
    const changes = [];
    try {
        for (let x = -C.radius; x <= C.radius; x++)
            for (let z = -C.radius; z <= C.radius; z++) {
                const p = { x: Math.floor(anchor.x) + x, y: anchor.y - 1, z: Math.floor(anchor.z) + z }, ground = read(p);
                if (!ground)
                    return 'Chunk no disponible.';
                if (!firmStructureGround(ground.typeId) || ground.isLiquid) {
                    const below = campReplaceable(ground.typeId) && read({ ...p, y: p.y - 1 });
                    if (!below || !firmStructureGround(below.typeId) || below.isLiquid)
                        return 'Suelo irregular o no apto en ' + [p.x, p.y, p.z].join(', ') + ' (' + ground.typeId + ').';
                    changes.push({ p, type: 'minecraft:dirt' });
                }
                let raised = false;
                for (let y = 0; y < C.clearHeight; y++) {
                    const at = { ...p, y: anchor.y + y }, b = read(at);
                    if (!b)
                        return 'Chunk no disponible.';
                    if (y === 0 && trimmableCampGround(b.typeId) && firmStructureGround(ground.typeId)) {
                        changes.push({ p: at, type: 'minecraft:air' });
                        raised = true;
                        continue;
                    }
                    if (raised && y === 1 && campReplaceable(b.typeId) && !b.isAir) {
                        // Remove the plant first; on rollback its support returns before the plant.
                        changes.splice(changes.length - 1, 0, { p: at, type: 'minecraft:air' });
                    }
                    if (!campReplaceable(b.typeId) && !(tallPlants.has(b.typeId) && !raised && !usedColumns.has(x + ',' + z)))
                        return 'Bloque ocupado en ' + [at.x, at.y, at.z].join(', ') + ' (' + b.typeId + ').';
                }
            }
    }
    catch {
        return 'Chunk o altura no disponible.';
    }
    return changes;
}
export function smithSiteIssue(anchor, read) {
    const result = surveySmithCamp(anchor, read);
    return typeof result === 'string' ? result : undefined;
}
export function clearPreviewSite(anchor, read) {
    return smithSiteIssue(anchor, read) === undefined;
}
