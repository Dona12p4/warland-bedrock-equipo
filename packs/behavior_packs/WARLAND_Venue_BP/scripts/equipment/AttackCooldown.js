/** Cadencia del ataque por jugador, independiente del objetivo y del slot.
 * La duración se lee del componente generado: no se duplica la constante del arma.
 * Un intento rechazado no prolonga la espera. Solo se conserva memoria hasta vencer.
 */
export class AttackCooldown {
    attacks = new Map();
    valid(tick, durationTicks) {
        return Number.isSafeInteger(tick) && Number.isSafeInteger(durationTicks) && durationTicks > 0;
    }
    /** Movimiento incluso sin impacto. El swing posterior al daño del mismo tick
     * pertenece a la misma reserva: no extiende el plazo ni concede otro golpe. */
    trySwing(player, tick, durationTicks, aimedSlot) {
        if (!this.valid(tick, durationTicks))
            return false;
        const a = this.attacks.get(player);
        if (a && tick < a.until) {
            if (a.start === tick && a.hit && !a.swing)
                a.swing = true;
            return false;
        }
        this.attacks.set(player, { start: tick, until: tick + durationTicks, hit: false, swing: true, native: false, aimedSlot });
        return true;
    }
    tryAttack(player, tick, durationTicks, slot) {
        if (!this.valid(tick, durationTicks))
            return false;
        const a = this.attacks.get(player);
        if (a && tick < a.until) {
            // El contacto nativo puede llegar después del gesto dirigido. Recontar desde
            // el contacto mantiene la separación íntegra entre dos daños principales.
            const late = a.aimedSlot !== undefined && a.aimedSlot === slot && tick > a.start && tick - a.start <= 2;
            if (a.swing && !a.hit && (tick === a.start || late)) {
                a.hit = true;
                a.until = tick + durationTicks;
                return true;
            }
            return false;
        }
        this.attacks.set(player, { start: tick, until: tick + durationTicks, hit: true, swing: false, native: false });
        return true;
    }
    /** El aviso nativo se inicia una vez por reserva, venga primero swing o daño. */
    claimNativeStart(player, tick) {
        const a = this.attacks.get(player);
        if (!a || a.native || tick >= a.until)
            return false;
        a.native = true;
        return true;
    }
    clearAim(player) { const a = this.attacks.get(player); if (a)
        a.aimedSlot = undefined; }
    prune(tick) {
        for (const [player, a] of this.attacks)
            if (tick >= a.until)
                this.attacks.delete(player);
    }
}
