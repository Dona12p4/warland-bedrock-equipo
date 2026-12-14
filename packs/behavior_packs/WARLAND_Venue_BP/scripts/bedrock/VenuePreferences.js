const key = 'warland_venue:display_options_v1';
const bits = { cinematics: 1, ambient: 2, music: 4, particles: 8, trail: 16, beacon: 32 };
export function venuePreferences(p) {
    const flags = Number(p.getDynamicProperty(key) ?? 0);
    return { cinematics: !(flags & bits.cinematics), ambient: !(flags & bits.ambient), music: !(flags & bits.music),
        particles: !(flags & bits.particles), trail: !!(flags & bits.trail), beacon: !(flags & bits.beacon) };
}
export function togglePreference(p, option) {
    const flags = Number(p.getDynamicProperty(key) ?? 0) ^ bits[option];
    p.setDynamicProperty(key, flags || undefined);
    return venuePreferences(p)[option];
}
