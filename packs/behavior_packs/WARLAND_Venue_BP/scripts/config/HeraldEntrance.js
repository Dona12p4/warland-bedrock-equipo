// Tiempo del encuentro en ticks de simulación; el exportador RP lee esta misma secuencia.
export const HERALD_ENTRANCE = {
    firstContact: 12, scrape: 30, breach: 38, end: 68,
    landingFromGate: 2.15, clock: 'warland_venue:entrance_tick',
};
// El caballero empuja la hoja, la mantiene dentro y recoge el peso al salir.
// Se aplica sólo a la raíz de entrada; el punto final coincide con la caja física.
export function heraldEntryPush(seconds) {
    const smooth = (v) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
    return .90 * smooth((seconds - .40) / .40) * (1 - smooth((seconds - 1.55) / .95));
}
