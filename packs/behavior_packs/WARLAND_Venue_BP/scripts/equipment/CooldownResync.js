import { remainingCooldown } from './Cooldowns.js';
/** Tope de la barra vanilla en ticks: ninguna recarga persistida supera 60 s, pero la barra visual no pasa de 60 s. */
export const MAX_RESYNC_TICKS = 1200;
/** Ticks de barra visual que faltan según la propiedad persistida. Vencida, ausente o corrupta: 0 (no restaura nada). */
export function resyncTicks(raw, now) {
    try {
        const ms = remainingCooldown(raw, now);
        return ms > 0 ? Math.min(MAX_RESYNC_TICKS, Math.ceil(ms / 50)) : 0;
    }
    catch {
        return 0;
    }
}
