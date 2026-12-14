export const ZEPHYR_MARK = 'warland_venue:zephyr_wings';
export const ELYTRA = 'minecraft:elytra';
export const ZEPHYR = {
    owl: 'warland_meteor:golden_owl', cloak: 'warland_meteor:zephyr_cloak', feather: 'warland_meteor:zephyr_feather',
    mountains: ['jagged_peaks', 'frozen_peaks', 'grove', 'snowy_slopes', 'stony_peaks', 'meadow'].map(b => 'minecraft:' + b),
    health: 2200, minimumAltitude: 110, minutes: 18, attackInterval: 140, diveInterval: 360,
    pose: 'warland_venue:owl_pose', poses: ['reposo', 'despegue', 'planeo', 'aterrizaje', 'vortice', 'picado', 'andanada', 'estatua', 'presa'],
    talons: { radius: 4.2, verticalTolerance: 1.25, escapeDrift: 1.35, height: 6, liftTicks: 22, duelHeight: 10, duelLiftTicks: 26, safeTicks: 115, impact: 42 },
    launchSpeed: 1.24, burstTicks: 32,
    cooldownMs: [12000, 10000, 8000], cruise: [.64, .69, .74], glideLimit: 1.05, glideSink: [.095, .085, .075], burstHeight: 8,
    attacks: { vortice: { power: 19, cap: 12 }, picado: { power: 21.5, cap: 18 }, andanada: { power: 20, cap: 11 } },
};
