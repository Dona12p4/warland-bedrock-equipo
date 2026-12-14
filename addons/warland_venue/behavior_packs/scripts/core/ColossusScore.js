export const scoreTiming = {
    entry: 28, ambient: 22, exit: 27, alert: 96, fury: 112,
    hear: 42, watch: 36, listeners: 8, poll: 8, quiet: 26,
};
export const scoreSpecies = {
    geode_colossus: { sound: 'geode', particle: 'coloso_dorado', radius: 2.5, height: .22 },
    astral_centipede: { sound: 'centipede', particle: 'latigazo_ambar', radius: 2.8, height: .25 },
    coastal_crab: { sound: 'coast', particle: 'coast_foam', radius: 2.4, height: .35 },
    golden_owl: { sound: 'owl', particle: 'zephyr_wind', radius: 2.8, height: 1.3 },
    gorilla: { sound: 'gorilla', particle: 'gorilla_carga', radius: 2.2, height: .36 },
};
export function colossusScoreSound(kind, moment) {
    return 'warland_venue.colossus_' + scoreSpecies[kind].sound + '_' + moment;
}
export const scoreTempo = { geode_colossus: 92, astral_centipede: 116, coastal_crab: 108, golden_owl: 100, gorilla: 120 };
export function musicTicks(kind) { return Math.ceil(32 * 60 * 20 / scoreTempo[kind]); }
export function colossusScoreTrack(track, kind) {
    return 'warland_venue.colossus_score_' + scoreSpecies[kind].sound + '_' + track;
}
