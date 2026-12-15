import { world } from '@minecraft/server';
import { actionBar } from './ActionBar.js';
import { quarantine } from '../core/Persistence.js';
import { parseZephyrDiagnostic } from '../core/ZephyrGlide.js';
const KEY = 'warland_venue:zephyr_diagnostic';
export const names = { normal: 'normal', clasico: 'clásico', sin_pose: 'sin pose' };
// Se lee una vez y se mantiene en memoria; solo el menú lo cambia.
let cached;
export function setZephyrDiagnostic(mode) { world.setDynamicProperty(KEY, mode === 'normal' ? undefined : mode); cached = mode; }
export function zephyrDiagnostic() {
    if (cached)
        return cached;
    let raw;
    try {
        raw = world.getDynamicProperty(KEY);
    }
    catch (error) {
        quarantine('capa/diagnóstico', error);
    }
    cached = parseZephyrDiagnostic(raw);
    if (raw !== undefined && raw !== cached)
        quarantine('capa/diagnóstico', Error('Valor desconocido: ' + String(raw)));
    return cached;
}
// Solo informativo (1 = GameDirectors; el mock de pruebas no exporta el enum): escribir el modo exige requireVenueOperator.
const isOperator = (p) => { try {
    return p.commandPermissionLevel >= 1;
}
catch {
    return false;
} };
export function announceZephyrDiagnostic(p) {
    const mode = zephyrDiagnostic();
    if (mode !== 'normal' && isOperator(p))
        actionBar(p, 'weapon', '[Diagnóstico capa: ' + names[mode] + ']');
}
