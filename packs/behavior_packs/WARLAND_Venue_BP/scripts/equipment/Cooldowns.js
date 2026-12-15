import { writeConfirmed } from '../core/Persistence.js';
export function readCooldown(raw) {
    if (raw === undefined)
        return;
    if (typeof raw !== 'string')
        throw Error('Recarga incompatible');
    const v = JSON.parse(raw);
    if (!v || v.schema !== 1 || !Number.isSafeInteger(v.started) || !Number.isSafeInteger(v.expires) || v.started < 0 || v.expires < v.started || v.expires - v.started > 60000)
        throw Error('Recarga corrupta');
    return v;
}
export function remainingCooldown(raw, now) {
    const c = readCooldown(raw);
    if (!c)
        return 0;
    if (!Number.isSafeInteger(now) || now < 0)
        throw Error('Reloj inválido');
    return Math.max(0, c.expires - now);
}
export function reserveCooldown(store, key, now, duration) {
    if (remainingCooldown(store.getDynamicProperty(key), now) > 0)
        throw Error('Recarga activa');
    restartCooldown(store, key, now, duration);
}
export function restartCooldown(store, key, now, duration) {
    if (!Number.isSafeInteger(now) || !Number.isSafeInteger(duration) || duration <= 0 || duration > 60000)
        throw Error('Recarga inválida');
    writeConfirmed(store, key, JSON.stringify({ schema: 1, started: now, expires: now + duration }));
}
/** El reloj no retrocede dentro de una sesión. No corrige adelantos del host. */
export class AbilityClock {
    last = 0;
    now(wall) { if (!Number.isSafeInteger(wall) || wall < 0)
        throw Error('Reloj inválido'); return this.last = Math.max(this.last, wall); }
}
export function canPayLight(damage, max, unbreakable, cost = 12) {
    return !unbreakable && Number.isInteger(damage) && Number.isInteger(max) && damage >= 0 && max - damage > cost;
}
