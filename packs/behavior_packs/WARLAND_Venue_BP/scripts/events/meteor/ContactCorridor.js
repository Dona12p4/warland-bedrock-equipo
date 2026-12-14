import { keyOf } from '../../core/Types.js';
import { PRESENTATION_V3 } from '../../config/PresentationV3.js';
import { CONTACT_PIVOT, CONTACT_POSES, CONTACT_PRISMS } from './ContactGeometryData.js';
import { ROOT_FRAMES } from './TrajectoryData.js';
import { impactTick, sceneWarmupTicks, visualFrame, visualPositionForEvent } from './PresentationPlan.js';
import { TerrainPlanError } from './TerrainPlan.js';
// Margen conservador del clip/propiedad cliente: nunca una caja de toda la esfera.
// Se aplica a cada prisma <=1 bloque. El apoyo Y<0 queda fuera del corredor.
export const CONTACT_SWEEP_MARGIN = .5;
const HALO = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
const prismCenters = CONTACT_PRISMS.map(p => ({
    x: (p[0] + p[3]) / 2 - CONTACT_PIVOT[0], y: (p[1] + p[4]) / 2 - CONTACT_PIVOT[1], z: (p[2] + p[5]) / 2 - CONTACT_PIVOT[2],
    ex: (p[3] - p[0]) / 2, ey: (p[4] - p[1]) / 2, ez: (p[5] - p[2]) / 2,
}));
function poseBoxes(variant, elapsed) {
    const pose = CONTACT_POSES[Math.min(CONTACT_POSES.length - 1, visualFrame(variant, elapsed))];
    const rad = Math.PI / 180, sx = Math.sin(pose[3] * rad), cx = Math.cos(pose[3] * rad), sy = Math.sin(pose[4] * rad), cy = Math.cos(pose[4] * rad), sz = Math.sin(pose[5] * rad), cz = Math.cos(pose[5] * rad);
    // Bedrock: rotar X, luego Y, luego Z; escala local antes de la rotación.
    const m = [cz * cy * pose[6], (cz * sy * sx - sz * cx) * pose[7], (cz * sy * cx + sz * sx) * pose[8],
        sz * cy * pose[6], (sz * sy * sx + cz * cx) * pose[7], (sz * sy * cx - cz * sx) * pose[8],
        -sy * pose[6], cy * sx * pose[7], cy * cx * pose[8]];
    const root = visualPositionForEvent({ ...variant, center: { x: 0, y: 0, z: 0 } }, elapsed);
    const ox = root.x + CONTACT_PIVOT[0] + pose[0], oy = root.y + CONTACT_PIVOT[1] + pose[1], oz = root.z + CONTACT_PIVOT[2] + pose[2];
    return prismCenters.map(p => {
        const x = m[0] * p.x + m[1] * p.y + m[2] * p.z + ox, y = m[3] * p.x + m[4] * p.y + m[5] * p.z + oy, z = m[6] * p.x + m[7] * p.y + m[8] * p.z + oz;
        const ex = Math.abs(m[0]) * p.ex + Math.abs(m[1]) * p.ey + Math.abs(m[2]) * p.ez, ey = Math.abs(m[3]) * p.ex + Math.abs(m[4]) * p.ey + Math.abs(m[5]) * p.ez, ez = Math.abs(m[6]) * p.ex + Math.abs(m[7]) * p.ey + Math.abs(m[8]) * p.ez;
        return { min: { x: x - ex, y: y - ey, z: z - ez }, max: { x: x + ex, y: y + ey, z: z + ez } };
    });
}
// Empaquetado entero evita crear strings por cada intersección de ~400 prismas.
// Incluye halo Y=-1; la trayectoria aceptada queda en X/Z[-63,62], Y[-1,510].
const encode = (x, y, z) => ((x + 64) * 128 + z + 64) * 512 + y + 1;
const decode = (key) => {
    const y = key % 512 - 1, column = Math.floor(key / 512);
    return { x: Math.floor(column / 128) - 64, y, z: column % 128 - 64 };
};
let cached;
/** Unión acotada del modelo exportado trasladado y rotado. No hace consultas al mundo.
 * El adaptador certifica aire con topmost y lee únicamente los sólidos potenciales.
 * Reutiliza una sola variante, sin caché acumulativa por evento. */
export function contactCorridor(variant) {
    const height = variant.fallHeight ?? PRESENTATION_V3.startHeight, warmup = sceneWarmupTicks(variant);
    if (!Number.isFinite(height) || height < 48 || height > 384 || !Number.isInteger(warmup) || warmup < 0 || warmup > 40)
        throw new TerrainPlanError('corridor_bounds', 'La trayectoria de contacto supera los límites admitidos');
    const key = [variant.impactV3, height, warmup, variant.visualOffsetY ?? 0, variant.obliqueEntry].join('/');
    if (cached?.key === key)
        return cached.corridor;
    const hit = impactTick(variant), last = hit + ROOT_FRAMES[ROOT_FRAMES.length - 1].tick - 32;
    const cells = new Map();
    let previous = poseBoxes(variant, 0);
    const addSegment = (current, tick) => {
        for (let i = 0; i < current.length; i++) {
            const a = previous[i], b = current[i], padding = CONTACT_SWEEP_MARGIN;
            const min = { x: Math.floor(Math.min(a.min.x, b.min.x) - padding), y: Math.max(0, Math.floor(Math.min(a.min.y, b.min.y) - padding)), z: Math.floor(Math.min(a.min.z, b.min.z) - padding) };
            const max = { x: Math.ceil(Math.max(a.max.x, b.max.x) + padding) - 1, y: Math.ceil(Math.max(a.max.y, b.max.y) + padding) - 1, z: Math.ceil(Math.max(a.max.z, b.max.z) + padding) - 1 };
            if (min.x < -63 || max.x > 62 || min.z < -63 || max.z > 62 || max.y > 509)
                throw new TerrainPlanError('corridor_bounds', 'El modelo sale de la reserva de contacto');
            for (let x = min.x; x <= max.x; x++)
                for (let z = min.z; z <= max.z; z++)
                    for (let y = min.y; y <= max.y; y++) {
                        const code = encode(x, y, z);
                        if (!cells.has(code))
                            cells.set(code, Math.min(tick, hit));
                    }
        }
        previous = current;
    };
    addSegment(previous, 0);
    for (let tick = warmup + 1; tick <= last; tick++)
        addSegment(poseBoxes(variant, tick), tick);
    const points = [...cells].map(([code, tick]) => ({ p: decode(code), tick }))
        .sort((a, b) => a.tick - b.tick || b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z);
    const columnMap = new Map();
    for (const { p } of points)
        for (const d of HALO) {
            const x = p.x + d.x, z = p.z + d.z, code = (x + 64) * 128 + z + 64, ys = columnMap.get(code) ?? new Set();
            ys.add(p.y + d.y);
            columnMap.set(code, ys);
        }
    const columns = [...columnMap].map(([code, ys]) => ({ x: Math.floor(code / 128) - 64, z: code % 128 - 64, ys: [...ys].sort((a, b) => b - a) }))
        .sort((a, b) => a.x - b.x || a.z - b.z);
    const min = { x: Infinity, y: Infinity, z: Infinity }, max = { x: -Infinity, y: -Infinity, z: -Infinity };
    for (const { p } of points)
        for (const axis of ['x', 'y', 'z']) {
            min[axis] = Math.min(min[axis], p[axis]);
            max[axis] = Math.max(max[axis], p[axis]);
        }
    const corridor = { cells: points, columns, bounds: { min, max }, impactTick: hit };
    cached = { key, corridor };
    return corridor;
}
/** Solo faltantes; salida en coordenadas del anchor ORIGINAL, no del centro final.
 * La ausencia de muestras nunca se interpreta como aire. */
export function corridorSurveyColumns(corridor, samples, centerOffsetY) {
    if (!Number.isInteger(centerOffsetY))
        throw new TerrainPlanError('corridor_bounds', 'El centro de contacto no está alineado a bloques');
    return corridor.columns.map(({ x, z, ys }) => ({ x, z, ys: ys.map(y => y + centerOffsetY).filter(y => !samples.has(keyOf({ x, y, z }))) })).filter(c => c.ys.length);
}
