import { BOW } from '../config/HorizonBow.js';
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function advanceFlight(previous, next, travelled) {
    const d = distance(previous, next), total = travelled + d;
    if (!Number.isFinite(total) || travelled < 0)
        throw Error('Trayectoria inválida');
    return { travelled: total, reduced: total < BOW.lowGravityDistance };
}
/** Propietario nativo obligatorio y coincidencia única. Nunca adivina por proximidad sola. */
export function matchingArrow(release, candidates) {
    let match;
    for (const c of candidates) {
        if (c.owner === release.owner && c.dimension === release.dimension && Math.abs(c.tick - release.tick) <= BOW.matchTicks && distance(c.origin, release.origin) <= 4) {
            if (match !== undefined)
                return;
            match = c.id;
        }
    }
    return match;
}
/** No rebajar ni acumular efectos ajenos. Duración finita, nunca quitar un efecto del motor. */
export function shouldApplyAnchor(existing, lease) {
    return !existing || (existing.amplifier < BOW.slowAmplifier || (existing.amplifier === BOW.slowAmplifier && existing.duration >= 0 && existing.duration < lease));
}
export function readGravity(raw) {
    if (raw === undefined)
        return;
    if (typeof raw !== 'string')
        throw Error('Gravedad incompatible');
    const v = JSON.parse(raw);
    if (v?.schema !== 1 || !Number.isFinite(v.original) || v.original < 0)
        throw Error('Gravedad incompatible');
    return v.original;
}
