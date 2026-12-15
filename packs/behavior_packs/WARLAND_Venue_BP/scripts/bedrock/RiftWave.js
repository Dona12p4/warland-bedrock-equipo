import { actionBar } from './ActionBar.js';
import { balanceHeraldHit, followHerald, stopHeraldDuel } from './HeraldDuel.js';
import { startHeraldEntrance, stopHeraldEntrance } from './HeraldEntrance.js';
import { HERALD_ENTRANCE } from '../config/HeraldEntrance.js';
import { world } from '@minecraft/server';
import { RIFT_HERALD_GATE_Z } from '../config/RiftFootprint.js';
import { offset, withinRepairRadius, VOID_RIFT_CONFIG } from '../core/RiftLayout.js';
const tuning = VOID_RIFT_CONFIG.waves;
export const RIFT_WAVE = {
    core: 'warland_venue:ancient_crystal',
    stalker: 'warland_venue:rift_stalker',
    archer: 'warland_venue:rift_archer',
    invoker: 'warland_venue:rift_invoker',
    ravager: 'warland_venue:rift_ravager',
    brute: 'warland_venue:rift_brute',
    herald: 'warland_venue:rift_herald',
    maxHealth: 500,
    preparationSeconds: 60,
    defenseSeconds: tuning.firstSeconds,
    meleeCoreDamage: 14,
    rangedCoreDamage: 10,
};
const roundRanges = { all: [1, 4], both: [1, 2], first: [1, 1], second: [2, 2], third: [3, 3], fourth: [4, 4], firstThree: [1, 3] };
export function createRiftWave(mode = 'all') {
    const [round, lastRound] = roundRanges[mode];
    return { phase: 'waiting', round, lastRound, nextAt: 0, elapsedMs: 0, lastUpdate: 0, spawned: 0 };
}
// Disappearing from a query is not a kill. Only accept the death of this encounter's boss.
export function recordHeraldDeath(s, deadId) {
    if (s.phase !== 'defending' || s.round !== 4 || s.heraldId !== deadId || s.heraldKilled)
        return false;
    s.heraldKilled = true;
    return true;
}
export function enterRiftWave(s, now = Date.now()) {
    if (s.phase !== 'waiting')
        return;
    s.phase = 'preparing';
    s.nextAt = now + RIFT_WAVE.preparationSeconds * 1000;
}
export function startRiftWave(s, now = Date.now()) {
    if (s.phase !== 'preparing')
        return;
    s.phase = 'defending';
    s.lastUpdate = now;
    s.elapsedMs = 0;
}
const tagFor = (id) => 'warland_venue.rift.' + id;
const memberKey = 'warland_venue:rift_owner';
const laneOffsets = [[-6, -9], [6, 7], [-6, 5], [6, -9]];
const isAttacker = (id) => id === RIFT_WAVE.stalker || id === RIFT_WAVE.archer || id === RIFT_WAVE.invoker || id === RIFT_WAVE.ravager || id === RIFT_WAVE.brute || id === RIFT_WAVE.herald;
export function isWaveEnemy(target, id) {
    return isAttacker(target.typeId) && target.getDynamicProperty(memberKey) === id;
}
export function registerRiftWave() {
    world.beforeEvents.entityHurt.subscribe(e => {
        balanceHeraldHit(e);
        if (e.cancel || e.hurtEntity.typeId !== RIFT_WAVE.core)
            return;
        const token = e.hurtEntity.getDynamicProperty(memberKey);
        const source = e.damageSource;
        const projectile = source.damagingProjectile;
        const attacker = source.damagingEntity ?? (projectile?.isValid ? projectile.getComponent('minecraft:projectile')?.owner : undefined);
        if (!token || !attacker || !isAttacker(attacker.typeId) || attacker.getDynamicProperty(memberKey) !== token) {
            e.cancel = true;
            return;
        }
        switch (attacker.typeId) {
            case RIFT_WAVE.ravager:
                e.damage = tuning.ravagerCoreDamage;
                break;
            case RIFT_WAVE.herald:
                e.damage = tuning.heraldCoreDamage;
                break;
            case RIFT_WAVE.brute:
                e.damage = tuning.bruteCoreDamage;
                break;
            case RIFT_WAVE.archer:
                e.damage = RIFT_WAVE.rangedCoreDamage;
                break;
            default: e.damage = RIFT_WAVE.meleeCoreDamage;
        }
    });
}
function spawnOwned(d, id, slot, kind, where) {
    const mob = d.spawnEntity(kind, where);
    try {
        mob.addTag(tagFor(id));
        mob.addTag(slot);
        mob.setDynamicProperty(memberKey, id);
    }
    catch (error) {
        if (mob.isValid)
            mob.remove();
        throw error;
    }
    return mob;
}
export function clearRiftWave(d, center, id, keepCore = false) {
    stopHeraldEntrance(id);
    stopHeraldDuel(id);
    // Incluye únicamente las flechas que todavía pertenecen a estos atacantes.
    for (const arrow of d.getEntities({ type: 'minecraft:arrow', location: center, maxDistance: 38 })) {
        const owner = arrow.getComponent('minecraft:projectile')?.owner;
        if (owner?.isValid && owner.getDynamicProperty(memberKey) === id)
            arrow.remove();
    }
    for (const actor of d.getEntities({ tags: [tagFor(id)], location: center, maxDistance: 48 })) {
        if (!keepCore || actor.typeId !== RIFT_WAVE.core)
            actor.remove();
    }
}
function tell(audience, text) {
    for (const player of audience)
        if (player.isValid)
            actionBar(player, 'defense', text);
}
const enemyNames = {
    [RIFT_WAVE.stalker]: 'Acechador umbrío', [RIFT_WAVE.archer]: 'Tirador umbrío',
    [RIFT_WAVE.invoker]: 'Invocador menor', [RIFT_WAVE.brute]: 'Bruto de obsidiana',
    [RIFT_WAVE.ravager]: 'Devastador de obsidiana',
};
function enterHerald(d, center, id, members, s) {
    let boss = members.find(m => m.typeId === RIFT_WAVE.herald);
    if (!boss) {
        boss = spawnOwned(d, id, 'warland_venue.rift_herald', RIFT_WAVE.herald, offset(center, .5, .05, RIFT_HERALD_GATE_Z + HERALD_ENTRANCE.landingFromGate));
        members.push(boss);
        startHeraldEntrance(d, center, id, boss);
    }
    boss.setRotation({ x: 0, y: 0 });
    boss.nameTag = 'Heraldo del Eclipse';
    s.heraldId = boss.id;
}
function reinforce(d, center, id, members, s, round, players) {
    const extra = Math.min(players, tuning.maxScalingPlayers) - 1;
    const [base, step] = tuning.cadence[round];
    if (s.lastGroupMs !== undefined && s.elapsedMs - s.lastGroupMs < (base - step * extra) * 1000)
        return;
    const alive = members.filter(m => m.isValid && isAttacker(m.typeId));
    const cap = tuning.liveLimit[round] + 3 * extra;
    if (round === 2) {
        for (const [side, x] of [['west', -9], ['east', 9]]) {
            const slot = 'warland_venue.rift_perch_' + side;
            if (alive.length >= cap || alive.some(e => e.hasTag(slot)))
                continue;
            const archer = spawnOwned(d, id, slot, RIFT_WAVE.archer, { x: center.x + x + .5, y: center.y + 5.55, z: center.z - 1.5 });
            archer.triggerEvent('warland_venue:hold_perch');
            archer.nameTag = 'Tirador del Vacío';
            alive.push(archer);
        }
    }
    for (let i = 0; i < tuning.floorGroupSize[round] + extra && alive.length < cap; i++) {
        const slot = 'warland_venue.rift_batch_' + round + '_' + s.spawned + '_' + i;
        if (alive.some(e => e.hasTag(slot)))
            continue;
        let kind;
        if (round === 1)
            kind = i % 3 === 2 ? RIFT_WAVE.archer : RIFT_WAVE.stalker;
        else if (round === 2)
            kind = i === 0 ? RIFT_WAVE.invoker : RIFT_WAVE.stalker;
        else if (round === 4)
            kind = RIFT_WAVE.stalker;
        else
            kind = i === 0 && !alive.some(e => e.typeId === RIFT_WAVE.ravager) ? RIFT_WAVE.ravager : RIFT_WAVE.brute;
        const index = s.spawned + i;
        const [x, z] = laneOffsets[index % laneOffsets.length];
        const mob = spawnOwned(d, id, slot, kind, { x: center.x + x + .5, y: center.y + .05, z: center.z + z + .5 + (i >= laneOffsets.length ? 2 : 0) });
        mob.nameTag = enemyNames[kind];
        alive.push(mob);
        members.push(mob);
    }
    // Un solo relevo por intervalo simulado, incluso si cambia el tamaño del grupo.
    s.spawned++;
    s.lastGroupMs = s.elapsedMs;
}
function castDarkness(members, audience) {
    const casters = members.filter(e => e.isValid && e.typeId === RIFT_WAVE.invoker);
    const casting = new Set();
    for (const p of audience) {
        if (!p.isValid)
            continue;
        const existing = p.getEffect('darkness');
        if (existing && (existing.amplifier > 0 || existing.duration >= tuning.darknessTicks))
            continue;
        const nearby = casters.filter(e => Math.hypot(e.location.x - p.location.x, e.location.y - p.location.y, e.location.z - p.location.z) <= tuning.darknessRadius);
        if (!nearby.length)
            continue;
        p.addEffect('darkness', tuning.darknessTicks, { amplifier: 0, showParticles: true });
        for (const invoker of nearby)
            casting.add(invoker);
    }
    for (const invoker of casting)
        invoker.triggerEvent('warland_venue:show_cast');
}
// Each defender channels independently against one shared allowance. Sampling health
// catches arrows; cancelled damage and projectiles that missed do not interrupt.
function repairCore(s, health, at, players) {
    const config = tuning.repair;
    const hp = health.currentValue, spent = s.repairSpent ?? 0;
    if (hp >= RIFT_WAVE.maxHealth || spent >= config.budgetHp) {
        delete s.channel;
        return '';
    }
    const near = players.filter(p => p.isValid && p.isSneaking &&
        withinRepairRadius(p.location, at));
    if (!near.length) {
        delete s.channel;
        return '';
    }
    const previous = s.channel;
    const interrupted = previous !== undefined && hp < previous.hp;
    const starts = Object.create(null);
    let ready = 0;
    let soonest = config.channelMs;
    for (const p of near) {
        // The older single-healer journal has no starts map. Begin a fresh pulse.
        const start = (!interrupted ? previous?.starts?.[p.id] : undefined) ?? s.elapsedMs;
        const remaining = config.channelMs - (s.elapsedMs - start);
        if (remaining <= 0) {
            ready++;
            starts[p.id] = s.elapsedMs;
        }
        else {
            starts[p.id] = start;
            soonest = Math.min(soonest, remaining);
        }
    }
    s.channel = { starts, hp };
    if (interrupted)
        return ' · Reparación interrumpida';
    if (!ready)
        return soonest === config.channelMs ? ' · Reparando…' : ` · Reparando ${Math.ceil(soonest / 1000)} s`;
    const gain = Math.min(config.pulseHp * ready, config.budgetHp - spent, RIFT_WAVE.maxHealth - hp);
    if (!health.setCurrentValue(hp + gain))
        return '';
    s.channel.hp = health.currentValue;
    const restored = s.channel.hp - hp;
    s.repairSpent = spent + restored;
    return ` · +${restored} PV${s.repairSpent >= config.budgetHp ? ' · Reparación agotada' : ''}`;
}
export function tickRiftWave(s, d, center, id, audience, now = Date.now()) {
    if (s.phase === 'victory' || s.phase === 'defeat')
        return s.phase;
    // Las etiquetas permiten adoptar un spawn realizado justo antes de guardar su id.
    const members = d.getEntities({ tags: [tagFor(id)], location: center, maxDistance: 48 });
    let core = members.find(a => a.typeId === RIFT_WAVE.core);
    if (!core) {
        if (s.coreId) {
            s.phase = 'defeat';
            return 'defeat';
        }
        core = spawnOwned(d, id, 'warland_venue.rift_core', RIFT_WAVE.core, { x: center.x, y: center.y + 2.5, z: center.z - 1 });
    }
    s.coreId = core.id;
    const health = core.getComponent('minecraft:health');
    if (!health)
        throw Error('El cristal de la grieta carece de componente de salud.');
    if (health.currentValue <= 0) {
        s.phase = 'defeat';
        return 'defeat';
    }
    if (s.phase === 'waiting')
        return;
    if (s.phase === 'preparing') {
        if (now < s.nextAt) {
            tell(audience, `Defensa en ${Math.ceil((s.nextAt - now) / 1000)} s · Toca el cristal para adelantarla`);
            return;
        }
        startRiftWave(s, now);
    }
    // Solo cuenta el tiempo simulado: una recarga larga no gana la oleada ni acumula tandas de golpe.
    const delta = Math.min(1500, Math.max(0, now - s.lastUpdate));
    s.lastUpdate = now;
    if (!audience.length) {
        stopHeraldDuel(id);
        delete s.channel;
        return;
    }
    let previous = s.elapsedMs;
    s.elapsedMs += delta;
    let round = s.round ?? 1;
    const durations = { 1: tuning.firstSeconds, 2: tuning.secondSeconds, 3: tuning.thirdSeconds, 4: tuning.fourthSeconds };
    if (s.elapsedMs >= durations[round] * 1000 || (round === 4 && s.heraldKilled)) {
        const before = health.currentValue;
        const target = round === 3 ? RIFT_WAVE.maxHealth : Math.min(RIFT_WAVE.maxHealth, before + tuning.repair.completionHp);
        if (target > before && health.setCurrentValue(target)) {
            const restored = health.currentValue - before;
            for (const player of audience)
                if (player.isValid)
                    player.sendMessage(`[Grieta] Oleada ${round} completada · Cristal +${restored} PV (${health.currentValue}/${RIFT_WAVE.maxHealth}).`);
        }
        if (round >= (s.lastRound ?? 1)) {
            stopHeraldDuel(id);
            s.phase = 'victory';
            return 'victory';
        }
        clearRiftWave(d, center, id, true);
        members.length = 0;
        delete s.channel;
        delete s.repairSpent;
        round = round === 1 ? 2 : round === 2 ? 3 : 4;
        s.round = round;
        s.elapsedMs = 0;
        s.spawned = 0;
        delete s.lastGroupMs;
        previous = 0;
        if (round < 4) {
            const message = round === 2 ? 'Oleada 2 · Tiradores en los flancos e invocadores en la arena.' :
                'Oleada 3 · Rompedores de Obsidiana. ¡Proteged el cristal de los devastadores y brutos!';
            for (const p of audience)
                if (p.isValid)
                    p.sendMessage('[Grieta] ' + message);
        }
    }
    if (round === 4 && !s.heraldId) {
        enterHerald(d, center, id, members, s);
        for (const p of audience)
            if (p.isValid)
                p.sendMessage(`[Grieta] Oleada 4 · Heraldo del Eclipse. Derrótalo o protege el cristal durante ${tuning.fourthSeconds} s.`);
    }
    let entering = false;
    if (round === 4) {
        const boss = members.find(m => m.id === s.heraldId && m.isValid);
        if (boss) {
            entering = !boss.getProperty('warland_venue:combat_ready');
            followHerald(boss, core, audience, id);
        }
        else
            stopHeraldDuel(id);
    }
    if (!entering)
        reinforce(d, center, id, members, s, round, audience.length);
    const interval = tuning.darknessPulseSeconds * 1000;
    if (round === 2 && Math.floor(s.elapsedMs / interval) > Math.floor(previous / interval))
        castDarkness(members, audience);
    const repair = repairCore(s, health, core.location, audience);
    const label = { 1: 'Acechadores umbríos', 2: 'Oleada 2 · Incursores y tiradores', 3: 'Oleada 3 · Rompedores de Obsidiana', 4: 'Oleada 4 · Heraldo del Eclipse' }[round];
    tell(audience, `${label} · ${Math.ceil(durations[round] - s.elapsedMs / 1000)} s · Cristal ${Math.ceil(health.currentValue)}/${RIFT_WAVE.maxHealth}${repair}`);
}
