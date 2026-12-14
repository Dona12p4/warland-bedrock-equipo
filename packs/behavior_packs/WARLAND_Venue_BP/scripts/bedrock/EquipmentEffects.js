import { MolangVariableMap } from '@minecraft/server';
import { EQUIPMENT_FX as F, SACRIFICE_REACTION as R } from '../config/Equipment.js';
/** Presentación aislada: un fallo de partículas nunca altera costes, daño ni recargas. */
function emit(e, id, at, direction) {
    try {
        if (!e.isValid)
            return;
        const vars = new MolangVariableMap();
        if (direction) {
            const n = Math.hypot(direction.x, direction.z) || 1;
            vars.setVector3('variable.venue_forward', { x: direction.x / n, y: 0, z: direction.z / n });
        }
        e.dimension.spawnParticle(id, at, vars);
    }
    catch { /* Cosmético; no propagar al flujo de combate. */ }
}
export function pulseCast(p) {
    try {
        const at = p.location;
        emit(p, F.pulse, { x: at.x, y: at.y + .8, z: at.z }, p.getViewDirection());
    }
    catch { }
}
export function targetEffect(e, kind) {
    try {
        const at = e.location;
        emit(e, F[kind], { x: at.x, y: at.y + .6, z: at.z });
    }
    catch { }
}
function handEffect(p, id) {
    // Señal delante y algo a la derecha/baja: no ocupa la mira ni pretende
    // localizar el hueso del arma (la API no da el agarre renderizado del cliente).
    try {
        const h = p.getHeadLocation(), d = p.getViewDirection(), n = Math.hypot(d.x, d.z) || 1;
        emit(p, id, { x: h.x + d.x * .8 - d.z / n * .25, y: h.y - .55 + d.y * .8, z: h.z + d.z * .8 + d.x / n * .25 });
    }
    catch { }
}
export function chargeEffect(p, ready = false) { handEffect(p, ready ? F.ready : F.charge); }
export function drainEffect(p) { handEffect(p, F.drain); }
/** Alternativa sin daño: no consume Absorción ni modifica el RP del jugador.
 * Cada canal es independiente; su fallo nunca repite o revierte un pago. */
export function sacrificeReaction(p) {
    try {
        p.playAnimation(R.animation, { controller: R.controller, blendOutTime: .02 });
    }
    catch { }
    try {
        p.playSound(R.sound, { volume: .45, pitch: 1 });
    }
    catch { }
    try {
        p.runCommand(`camerashake add @s ${R.shakeIntensity} ${R.shakeSeconds} rotational`);
    }
    catch { }
}
