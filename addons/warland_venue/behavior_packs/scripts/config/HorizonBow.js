/** Arco de Horizonte: contrato aprobado; límites de trabajo independientes del TPS. */
export const BOW = {
    id: 'warland_meteor:horizon_bow', arrow: 'minecraft:arrow',
    cooldownKey: 'warland_venue:cd_horizon_anchor', gravityKey: 'warland_venue:horizon_gravity', tag: 'warland_venue:horizon_arrow',
    gravityFactor: .25, lowGravityDistance: 40, cooldownMs: 14000, durabilityCost: 12,
    fieldRadius: 4, slowAmplifier: 2, fieldTicks: 60, fieldStep: 5, maxTargets: 16,
    matchTicks: 2, maxPending: 64, maxFlights: 128, maxFlightTicks: 600,
    trail: 'warland_venue:horizon_trail', field: 'warland_venue:horizon_anchor',
};
export const BOW_TEXT = {
    ready: '§b[Anclaje listo: Agacharse + Disparar · coste 12 durabilidad]',
    flight: '§b[Anclaje en vuelo]', field: '§b[Campo de Anclaje: Lentitud III]',
    lowDurability: '§7[Anclaje: durabilidad insuficiente · disparo normal]',
    busy: '§7[Anclaje ocupado · disparo normal]',
    failed: '§c[Anclaje no confirmado · avisa al administrador]',
    invalidCooldown: '§c[Anclaje: recarga incompatible · avisa al administrador]',
};
export function bowHudText(seconds, status) {
    return [status, seconds > 0 ? `§b[Disparo de Anclaje: ${seconds}s]` : undefined].filter(Boolean).join('\n') || BOW_TEXT.ready;
}
