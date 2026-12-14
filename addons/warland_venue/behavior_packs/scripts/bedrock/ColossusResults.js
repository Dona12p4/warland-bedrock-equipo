import { creatures } from '../core/Colossi.js';
import { writeConfirmed } from '../core/Persistence.js';
import { hasCompletedBestiary, recordColossusCompletion, readBestiaryProgress } from './BestiaryProgress.js';
const finalist = 'warland_venue:colossus_finalist';
const closed = 'warland_venue:colossus_settled';
const warn = (error) => console.warn('[Venue/bestiario] ' + String(error));
// A player's participation and a natural closure must both exist. No player IDs in the world log.
function history(store) {
    const raw = store.getDynamicProperty(closed);
    if (raw === undefined)
        return [];
    const entries = typeof raw === 'string' ? JSON.parse(raw) : null;
    if (!Array.isArray(entries) || entries.length > 64 || !entries.every(e => e && typeof e.token === 'string' && Object.hasOwn(creatures, e.kind) &&
        (e.quick === undefined || typeof e.quick === 'boolean') &&
        (e.exceptional === undefined || e.kind === 'geode_colossus' && typeof e.quick === 'boolean' && e.exceptional === true) &&
        (e.completedMs === undefined || e.quick === false && Number.isSafeInteger(e.completedMs) && e.completedMs > 0)))
        throw Error('Registro de finales incompatible');
    return entries;
}
function credit(p, result) {
    const firstRare = result.exceptional && !readBestiaryProgress(p).species[result.kind]?.exceptional;
    const fresh = recordColossusCompletion(p, result.kind, result.token, result);
    if (fresh)
        p.sendMessage('[Venue] Encuentro completado · ' + creatures[result.kind].name + '. Consulta el Bestiario al agacharte.');
    if (fresh && firstRare)
        p.sendMessage('[Bestiario] Geoda excepcional · Consulta tu lámina de maestría.');
    if (hasCompletedBestiary(p) && !p.getDynamicProperty('warland_venue:trail_notified')) {
        p.setDynamicProperty('warland_venue:trail_notified', true);
        p.sendMessage('[Venue] Estela de armadura desbloqueada · /warland_venue:vista');
    }
    p.setDynamicProperty(finalist);
}
export function recoverFinalist(store, p) {
    if (!p.isValid)
        return;
    const token = p.getDynamicProperty(finalist);
    if (!token)
        return;
    const result = history(store).find(e => e.token === token);
    if (result)
        credit(p, result);
}
export function markFinalist(store, p, token) {
    try {
        if (p.getDynamicProperty(finalist) === token)
            return;
        recoverFinalist(store, p);
        writeConfirmed(p, finalist, token);
    }
    catch (error) {
        warn(error);
    }
}
export function settleEncounter(store, { kind, token, quick, completedMs, exceptional }, players) {
    let result = { kind, token, quick, completedMs, exceptional };
    try {
        const entries = history(store);
        const existing = entries.find(e => e.token === token);
        if (existing)
            result = existing;
        else
            writeConfirmed(store, closed, JSON.stringify([result, ...entries].slice(0, 64)));
    }
    catch (error) {
        warn(error);
    }
    try {
        for (const p of players()) {
            try {
                if (p.isValid && p.getDynamicProperty(finalist) === token)
                    credit(p, result);
            }
            catch (error) {
                warn(error);
            }
        }
    }
    catch (error) {
        warn(error);
    }
}
