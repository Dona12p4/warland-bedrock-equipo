import { SURFACE_CELLS, SURFACE_STATE_IDS } from './SurfaceData.js';
const [A, B, C] = SURFACE_STATE_IDS;
const positions = new Map(SURFACE_CELLS.map((p, i) => [`${p.x},${p.y},${p.z}`, i + 1]));
const own = (type) => type === 'warland_meteor:rock' || type === 'warland_meteor:core';
/** p es una coordenada del cuerpo R3 (Y0..8), antes del desplazamiento del terreno. */
export function surfaceStates(p) {
    const index = positions.get(`${p.x},${p.y},${p.z}`);
    if (index === undefined)
        throw new Error('La celda no pertenece a la superficie persistente del meteorito');
    return { [A]: index % 16, [B]: Math.floor(index / 16) % 7, [C]: Math.floor(index / 112) };
}
export function applySurfaceMaterial(p, type, states) {
    return own(type) ? { ...states, ...surfaceStates(p) } : { ...states };
}
/** Bedrock añade defaults al leer bloques viejos. Omitir sólo el triple cero visual
 * conserva su igualdad con diarios antiguos, sin confundir otra superficie ni IDs. */
export function normalizeSurfaceStates(type, states) {
    if (!own(type))
        return { ...states };
    const readable = 'warland_meteor:readable';
    if (states[readable] === false) {
        const clean = { ...states };
        delete clean[readable];
        return normalizeSurfaceStates(type, clean);
    }
    if (SURFACE_STATE_IDS.every(k => states[k] === undefined || states[k] === 0)) {
        const result = { ...states };
        for (const k of SURFACE_STATE_IDS)
            delete result[k];
        return result;
    }
    return { [A]: 0, [B]: 0, [C]: 0, ...states };
}
