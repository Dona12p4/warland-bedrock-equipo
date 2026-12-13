/** Primera pareja: valores aprobados y geometría de laboratorio del plan. */
export const ASTRAL_MELEE_DAMAGE = { spear: 9, scythe: 11, daggers: 10 };
export const EQUIPMENT = {
    spear: 'warland_meteor:astral_spear', scythe: 'warland_meteor:void_scythe',
    instance: 'warland_venue:weapon_instance',
    pulse: { key: 'warland_venue:cd_astral_pulse', ms: 12000, radius: 4, angle: 90, maxTargets: 8, durability: 12, push: 1.2, lift: 1, slowFallTicks: 30 },
    cut: { key: 'warland_venue:cd_void_cut', ms: 14000, hp: 4, drainSteps: 4, drainIntervalTicks: 4, imbueMs: 5000, witherTicks: 60 },
    sweep: { radius: 3, angle: 120, maxSecondary: 2, damage: ASTRAL_MELEE_DAMAGE.scythe / 2 },
    maxCandidates: 16,
};
/** Identificadores estables de presentación; no influyen en las reglas de combate. */
export const EQUIPMENT_FX = { pulse: 'warland_venue:astral_pulse', lift: 'warland_venue:astral_lift', charge: 'warland_venue:void_cut', drain: 'warland_venue:void_drain', ready: 'warland_venue:void_ready', wither: 'warland_venue:void_wither_hit', sweep: 'warland_venue:void_sweep_hit' };
export const EQUIPMENT_UI = { resultMs: 1200, refreshTicks: 20 };
export const EQUIPMENT_TEXT = {
    lowHealth: '[Venue] Necesitas más de 2 corazones para activar Corte de Marchitamiento.',
    lowDurability: '[Venue] El arma no tiene durabilidad suficiente para esta habilidad.',
    failed: '[Venue] La habilidad no pudo completarse. Conserva la recarga; avisa al administrador.',
    blocked: '[Venue] No puedes activar el arma durante la cámara del meteorito.',
    unsupported: '[Venue] Esta pieza no permite confirmar el coste de durabilidad.',
    pulseReady: '§b[Pulso listo: Agacharse + Usar]', cutReady: '§5[Corte listo: Usar · coste 2 corazones]',
    drainInterrupted: '[Venue] Drenaje interrumpido: sin carga. Se mantienen la recarga y la vida ya consumida.',
    drainUnsafe: '[Venue] Drenaje detenido por falta de vida: sin carga. Se mantiene la recarga.',
    chargeExpired: '§7[Corte: carga agotada]',
    witherApplied: '§5[Marchitamiento aplicado: 3s]',
    witherMissed: '§7[Corte consumido: sin Marchitamiento]',
};
export function imbuedText(seconds) { return `§d[Corte imbuido: ${seconds}s · golpea un objetivo]`; }
export function drainingText(paid) { return `§c[Drenando vida: ${paid / 2}/${EQUIPMENT.cut.hp / 2} corazones]`; }
export function pulseResultText(targets) { return `§b[Pulso: ${targets} ${targets === 1 ? 'objetivo' : 'objetivos'} · coste 12 durabilidad]`; }
export function cooldownText(spear, seconds) {
    return `${spear ? '§b[Pulso Gravitatorio' : '§5[Corte de Marchitamiento'}: ${seconds}s]`;
}
/** Dos líneas solo mientras hay estado y recarga: ningún aviso oculta el reloj. */
export function equipmentHudText(spear, seconds, status) {
    const countdown = seconds > 0 ? cooldownText(spear, seconds) : undefined;
    return [status, countdown].filter(Boolean).join('\n') || (spear ? EQUIPMENT_TEXT.pulseReady : EQUIPMENT_TEXT.cutReady);
}
/** Reacción alternativa, solo cuando el coste se resta directamente de vida roja. */
export const SACRIFICE_REACTION = { animation: 'animation.warland_venue.sacrifice_reaction', controller: 'warland_venue:sacrifice_reaction', sound: 'game.player.hurt', shakeIntensity: .08, shakeSeconds: .12 };
