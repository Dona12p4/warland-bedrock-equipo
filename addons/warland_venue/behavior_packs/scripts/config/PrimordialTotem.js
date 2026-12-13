export const TOTEM = {
    item: 'warland_meteor:primordial_totem', component: 'warland_venue:primordial_totem',
    cooldown: 'warland_venue:totem_roar', key: 'warland_venue:cd_totem_roar',
    cooldownMs: 18000, impactTicks: 15, range: 8, angle: 60, allyRange: 6,
    slowTicks: 100, slowAmplifier: 3, buffTicks: 100, maxTargets: 24,
    signal: 'animation.warland_venue.totem_signal', particle: 'warland_venue:totem_roar',
};
export const TOTEM_TEXT = {
    ready: '§a[Rugido listo · Usar / mano secundaria: Agacharse]',
    casting: '§a[Preparando Rugido de la Espesura]',
    interrupted: '§7[Rugido interrumpido · se conserva la recarga]',
    error: '[Venue] El tótem no pudo completar el rugido. Avisa al administrador.',
    cooldown: (seconds) => `§a[Rugido: ${seconds}s]`,
};
