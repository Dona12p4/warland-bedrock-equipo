import { normalizeSurfaceStates } from '../events/meteor/SurfaceMaterial.js';
import { OFFICIAL_METEOR_SETTINGS } from '../config/Settings.js';
export const initialState = () => ({ schema: 1, serial: 0,
    settings: { enabled: false, reduced: false, diagnostics: false, camera: true, ...OFFICIAL_METEOR_SETTINGS, exclusions: [] } });
export const keyOf = (p) => `${p.x},${p.y},${p.z}`;
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export function sameBlock(a, b) {
    if (a.type !== b.type || (a.waterlogged ?? false) !== (b.waterlogged ?? false))
        return false;
    const left = normalizeSurfaceStates(a.type, a.states), right = normalizeSurfaceStates(b.type, b.states), keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(k => left[k] === right[k]);
}
