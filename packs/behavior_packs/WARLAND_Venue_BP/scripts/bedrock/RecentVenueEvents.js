import { world } from '@minecraft/server';
import { creatures } from '../core/Colossi.js';
import { quarantine, writeConfirmed } from '../core/Persistence.js';
const property = 'warland_venue:recent_events';
const labels = { meteor: 'Meteorito astral', smith: 'Herrero Nómada', rift: 'Grietas del Vacío', colossi: 'Colosos errantes' };
const limit = 6;
const validToken = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
function readStarts() {
    const raw = world.getDynamicProperty(property);
    if (raw === undefined)
        return [];
    if (typeof raw !== 'string')
        throw Error('Historial de eventos incompatible');
    const state = JSON.parse(raw);
    if (state?.schema !== 1 || !Array.isArray(state.starts))
        throw Error('Historial de eventos no válido');
    // Keep unreadable envelopes untouched. Inside the supported format a
    // retired species still represents a real encounter, with a generic name.
    const recent = [];
    for (const entry of state.starts) {
        if (typeof entry?.kind !== 'string' || !Object.hasOwn(labels, entry.kind) ||
            !validToken(entry.token) || !Number.isSafeInteger(entry.at) ||
            entry.at < 0 || entry.at > 8.64e15) continue;
        const { kind, token, at } = entry;
        if (recent.some(row => row.kind === kind && row.token === token)) continue;
        const species = kind === 'colossi' && typeof entry.species === 'string' &&
            Object.hasOwn(creatures, entry.species) ? entry.species : undefined;
        recent.push({ kind, token, at, species });
        if (recent.length === limit) break;
    }
    return recent;
}
/** Called only after the caller has committed a start. The history never gates an event. */
export function recordVenueEventStart(kind, token, species) {
    try {
        if (typeof kind !== 'string' || !Object.hasOwn(labels, kind) || !validToken(token))
            return;
        const prior = readStarts();
        if (prior.some(entry => entry.kind === kind && entry.token === token))
            return;
        const entry = { kind, token, at: Date.now() };
        if (kind === 'colossi' && typeof species === 'string' && Object.hasOwn(creatures, species))
            entry.species = species;
        writeConfirmed(world, property, JSON.stringify({ schema: 1, starts: [entry, ...prior.slice(0, limit - 1)] }));
    }
    catch (error) {
        quarantine('historial', error);
    }
}
export function recentVenueEventsText() {
    try {
        const entries = readStarts();
        if (!entries.length)
            return 'Todavía no hay eventos registrados.';
        return entries.map(({ kind, at, species }) => {
            const stamp = new Date(at).toISOString().slice(0, 16).replace('T', ' ');
            return stamp + ' UTC · ' + (species ? creatures[species].name : labels[kind]);
        }).join('\n');
    }
    catch (error) {
        quarantine('historial', error);
        return 'El historial de eventos no está disponible.';
    }
}
