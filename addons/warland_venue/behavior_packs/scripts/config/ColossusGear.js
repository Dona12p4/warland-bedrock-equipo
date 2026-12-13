export const COLOSSUS_GEAR_CONFIG = {
    component: 'warland_venue:colossus_gear_use',
    // Query padding for medium/large mobs; the narrow phase uses the real attack radius.
    chitinCandidateMargin: 3,
    hammer: { id: 'warland_meteor:telluric_hammer', key: 'warland_venue:telluric_wave', base: 11, maxDurability: 2031,
        cooldownMs: 12000, cost: 10, damage: 5, radius: 5, impact: 23, gestureTicks: 48, slow: 40, push: .76, lift: .36, meleePush: .14 },
    staff: { id: 'warland_meteor:chitin_staff', key: 'warland_venue:chitin_jaws', base: 10, maxDurability: 1561,
        cooldownMs: 10000, cost: 8, damage: 6, length: 8, width: 1.05, impact: 27, gestureTicks: 57, interval: 2, weak: 60, push: .12, lift: .42 },
    astral: { halfHealth: .5, lightGuard: .15, darkWound: .20, darknessMax: .30, cycle: 1500, effectTicks: 300,
        effects: ['strength', 'resistance', 'absorption', 'saturation', 'night_vision', 'slow_falling'] },
    geode: { key: 'warland_venue:geode_finisher', cooldownMs: 6000, punch: 6, finisher: 7, radius: 3.5, cone: 100,
        push: .68, lift: .30, knockbackReduction: .65, pvpMeleeReduction: .15 },
    chitin: { key: 'warland_venue:chitin_emerge', cooldownMs: 16000, duration: 50, radius: 3, damage: 6,
        blind: 30, pvpProjectileReduction: .20, burnReduction: .35, fallReduction: .35, push: .52, lift: .40, trailEvery: 3 },
};
const pct = (value) => Math.round(100 * value) + ' %';
export const armorText = {
    astral_light: [
        ['Conjunto de Luz · requiere 4 piezas', 'Light set · requires 4 pieces'],
        ['A media vida o menos: −15 % de daño', 'At half health or less: −15% damage'],
        ['de golpes y proyectiles recibidos', 'from incoming melee hits and projectiles'],
        ['Cada 75 s: un efecto al azar durante 15 s', 'Every 75s: a random effect for 15s'],
        ['Fuerza, Resistencia, Absorción, Saturación,', 'Strength, Resistance, Absorption, Saturation,'],
        ['Visión nocturna o Caída lenta · nivel I', 'Night Vision or Slow Falling · level I'],
    ],
    astral_dark: [
        ['Conjunto de Oscuridad · requiere 4 piezas', 'Dark set · requires 4 pieces'],
        ['A media vida o menos: +20 % de daño melee', 'At half health or less: +20% melee damage'],
        ['Tu luz local potencia ataques y proyectiles:', 'Local darkness empowers attacks and projectiles:'],
        ['+2 % por nivel de luz por debajo de 15', '+2% per light level below 15'],
        ['Hasta +30 % en oscuridad total', 'Up to +30% in total darkness'],
        ['En cuerpo a cuerpo suman hasta +50 %', 'Both melee bonuses add up to +50%'],
    ],
    geode: [
        ['Conjunto de Geoda · requiere 4 piezas', 'Geode set · requires 4 pieces'],
        [`−${pct(COLOSSUS_GEAR_CONFIG.geode.pvpMeleeReduction)} daño cuerpo a cuerpo en PvP`, `−${pct(COLOSSUS_GEAR_CONFIG.geode.pvpMeleeReduction)} melee damage taken in PvP`],
        [`−${pct(COLOSSUS_GEAR_CONFIG.geode.knockbackReduction)} empuje horizontal de golpes`, `−${pct(COLOSSUS_GEAR_CONFIG.geode.knockbackReduction)} horizontal hit knockback`],
        ['Inmunidad a Lentitud', 'Slowness immunity'],
        ['Puños reforzados · tercer golpe en cono', 'Stronger fists · third punch hits in a cone'],
        ['Agáchate y golpea para adelantar el remate', 'Sneak and punch to trigger the finisher early'],
    ],
    chitin: [
        ['Conjunto de Quitina · requiere 4 piezas', 'Chitin set · requires 4 pieces'],
        [`−${pct(COLOSSUS_GEAR_CONFIG.chitin.pvpProjectileReduction)} daño de proyectiles en PvP`, `−${pct(COLOSSUS_GEAR_CONFIG.chitin.pvpProjectileReduction)} projectile damage taken in PvP`],
        [`−${pct(COLOSSUS_GEAR_CONFIG.chitin.burnReduction)} daño por fuego (excepto lava)`, `−${pct(COLOSSUS_GEAR_CONFIG.chitin.burnReduction)} fire damage (except lava)`],
        [`−${pct(COLOSSUS_GEAR_CONFIG.chitin.fallReduction)} daño por caída · Velocidad I al moverte`, `−${pct(COLOSSUS_GEAR_CONFIG.chitin.fallReduction)} fall damage · Speed I while moving`],
        ['Agáchate y salta para excavar en suelo blando', 'Sneak and jump to burrow in soft ground'],
        ['Al emerger golpeas, empujas y ciegas', 'Emerge to hit, push and blind nearby targets'],
    ],
};
export const armorTextKey = (set, line) => `warland_venue.armor.${set}.${line}`;
