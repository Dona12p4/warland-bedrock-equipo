import { system, world } from '@minecraft/server';
import { resyncTicks } from '../equipment/CooldownResync.js';
import { TOTEM } from '../config/PrimordialTotem.js';
/**
 * Categoría vanilla de barra larga -> propiedad persistida que manda de verdad.
 * Excluidas a propósito: categorías de ataque (spear, void_scythe_attack,
 * shadow_daggers_attack: <=1,15 s, sin relación con la recarga de habilidad) y
 * relojes de animación (zephyr_motion, molt_hook_reel*, *_gesture), que no son recargas.
 */
export const COOLDOWN_BARS = [
    { category: TOTEM.cooldown, key: TOTEM.key },
];
/** Reaplica la barra con el tiempo RESTANTE; nunca pisa una barra igual o mayor ya activa. */
export function restoreBar(p, category, key, now = Date.now()) {
    try {
        if (!p.isValid)
            return false;
        const ticks = resyncTicks(p.getDynamicProperty(key), now);
        if (ticks <= 0 || p.getItemCooldown(category) >= ticks)
            return false;
        p.startItemCooldown(category, ticks);
        return true;
    }
    catch {
        return false;
    }
}
export function resyncCooldownBars(p) { for (const b of COOLDOWN_BARS)
    restoreBar(p, b.category, b.key); }
export function registerCooldownResync() {
    // Tras reconectar la barra vanilla nace vacía; se reconstruye desde la propiedad persistida.
    world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
        if (initialSpawn)
            system.runTimeout(() => resyncCooldownBars(player), 2);
    });
    world.afterEvents.playerDimensionChange.subscribe(({ player }) => { system.runTimeout(() => resyncCooldownBars(player), 2); });
}
