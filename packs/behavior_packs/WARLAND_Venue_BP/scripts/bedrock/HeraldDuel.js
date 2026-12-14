import { colossusImpactDamage } from '../core/ColossusAbilities.js';
import { facingRaisedShield } from './RaisedShield.js';
import { system, world, EntityDamageCause, GameMode } from '@minecraft/server';
import { VOID_RIFT_CONFIG } from '../core/RiftLayout.js';
import { HERALD_HIT, HERALD_ATTACKS, HERALD_POSTS, RECOVERY_TICKS, chooseHeraldAttack, heraldConnects, heraldDamageReceived, heraldRosterPeak } from '../core/HeraldDuel.js';
const signal = 'warland_venue:duel_attack';
const rosterKey = 'warland_venue:herald_peak_defenders';
// The damage event is synchronous. Adjust only the remaining damage from the
// committed swing. Armour, immunity and buffs are evaluated by Bedrock first.
let strike;
export function balanceHeraldHit(e) {
    if (!e.cancel && e.damage > 0 && e.hurtEntity.typeId === 'warland_venue:rift_herald') {
        const peak = e.hurtEntity.getDynamicProperty(rosterKey);
        const { cause, damagingEntity } = e.damageSource;
        const removal = !damagingEntity && (cause === EntityDamageCause.override || cause === EntityDamageCause.none ||
            cause === EntityDamageCause.selfDestruct || cause === EntityDamageCause.void);
        if (!removal && typeof peak === 'number' && peak > 1)
            e.damage = heraldDamageReceived(e.damage, peak);
    }
    if (!strike || e.cancel || e.hurtEntity.id !== strike.target || e.damage <= 0)
        return;
    if (strike.peaceful ? e.damageSource.cause !== EntityDamageCause.contact :
        e.damageSource.cause !== EntityDamageCause.entityAttack || e.damageSource.damagingEntity?.id !== strike.boss)
        return;
    e.damage = colossusImpactDamage(e.damage, HERALD_HIT.ceiling);
}
function hitDefender(target, boss) {
    const peaceful = world.getDifficulty() === 'Peaceful';
    if (peaceful && facingRaisedShield(target, boss.location))
        return;
    strike = { target: target.id, boss: boss.id, peaceful };
    try {
        target.applyDamage(HERALD_HIT.power, peaceful ? { cause: EntityDamageCause.contact } : { cause: EntityDamageCause.entityAttack, damagingEntity: boss });
    }
    finally {
        strike = undefined;
    }
}
let active;
let timer;
export function stopHeraldDuel(id) {
    if (active?.id !== id)
        return;
    if (active.boss.isValid)
        active.boss.setProperty(signal, 0);
    active = undefined;
    if (timer !== undefined) {
        system.clearRun(timer);
        timer = undefined;
    }
}
// Refreshed by the session, including after journal recovery. A fresh telegraph
// is mandatory after resuming; an attack interrupted before contact never fires.
export function followHerald(boss, core, players, id) {
    const now = system.currentTick;
    // The session supplies only players inside the arena. Observers in Creative
    // can inspect the fight without scaling it; leaving never weakens it again.
    const previous = boss.getDynamicProperty(rosterKey);
    const present = players.filter(p => {
        if (!p.isValid || p.typeId !== 'minecraft:player')
            return false;
        const mode = p.getGameMode();
        return mode === GameMode.Survival || mode === GameMode.Adventure;
    }).length;
    const peak = heraldRosterPeak(previous, present);
    if (peak > 1 && previous !== peak)
        boss.setDynamicProperty(rosterKey, peak);
    if (active?.boss.id === boss.id && active.id === id) {
        active.players = players;
        active.updated = now;
        return;
    }
    if (active)
        stopHeraldDuel(active.id);
    boss.setProperty(signal, 0);
    active = { boss, core, players, id, updated: now, post: 0, previous: 0, ready: now + 20 };
    timer = system.runInterval(() => { if (active)
        tick(active); }, 1);
}
const range = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function canIntercept(p, boss) {
    if (!p.isValid || p.typeId !== 'minecraft:player' || p.dimension.id !== boss.dimension.id)
        return false;
    const mode = p.getGameMode();
    const y = p.location.y - boss.location.y;
    return (mode === GameMode.Survival || mode === GameMode.Adventure) && y >= -1.5 && y <= 3 &&
        range(p.location, boss.location) <= HERALD_ATTACKS[3].reach;
}
function visible(boss, target) {
    const a = boss.location, b = target.location;
    const from = { x: a.x, y: a.y + 1.8, z: a.z }, to = { x: b.x, y: b.y + (target.typeId === 'minecraft:player' ? 1 : 0), z: b.z };
    const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, d = Math.hypot(x, y, z);
    return d < .1 || !boss.dimension.getBlockFromRay(from, { x: x / d, y: y / d, z: z / d }, { maxDistance: d, includePassableBlocks: false });
}
function face(boss, dir) {
    boss.setRotation({ x: 0, y: -Math.atan2(dir.x, dir.z) * 180 / Math.PI });
}
function tick(d) {
    const { boss, core } = d, now = system.currentTick;
    if (!boss.isValid || !core.isValid || now - d.updated > 15) {
        stopHeraldDuel(d.id);
        return;
    }
    if (!boss.getProperty('warland_venue:combat_ready'))
        return;
    const at = boss.location;
    if (d.stroke) {
        const s = d.stroke, move = HERALD_ATTACKS[s.kind];
        if (!s.struck && now - s.start >= move.contact) {
            s.struck = true;
            const targets = s.targetId === core.id ? [core] : d.players.filter(p => (s.kind === 2 || p.id === s.targetId) && canIntercept(p, boss));
            for (const target of targets) {
                if (!heraldConnects(s.kind, at, s.facing, target.location) || !visible(boss, target))
                    continue;
                if (target === core)
                    core.applyDamage(VOID_RIFT_CONFIG.waves.heraldCoreDamage, { cause: EntityDamageCause.entityAttack, damagingEntity: boss });
                else
                    hitDefender(target, boss);
            }
        }
        if (now - s.start >= move.end) {
            boss.setProperty(signal, 0);
            delete d.stroke;
            d.post = 1 - d.post;
            d.ready = now + RECOVERY_TICKS;
        }
        return;
    }
    const [dx, dz] = HERALD_POSTS[d.post];
    const post = { x: core.location.x + dx, z: core.location.z + dz };
    const distance = range(at, post);
    if (distance > .45) {
        const dir = { x: (post.x - at.x) / distance, z: (post.z - at.z) / distance };
        // Small, velocity-limited impulses let Bedrock resolve the actual floor
        // and block collisions; there is no teleport or client-only displacement.
        const velocity = boss.getVelocity(), speed = Math.min(.17, distance * .32);
        const clamp = (v) => Math.max(-.095, Math.min(.095, v));
        boss.applyImpulse({ x: clamp(dir.x * speed - velocity.x), y: 0, z: clamp(dir.z * speed - velocity.z) });
        face(boss, dir);
        return;
    }
    if (now < d.ready)
        return;
    const near = d.players.filter(p => canIntercept(p, boss) && visible(boss, p));
    let target = core;
    for (const p of near)
        if (target === core || range(at, p.location) < range(at, target.location))
            target = p;
    const len = range(at, target.location);
    const kind = chooseHeraldAttack(len, d.previous);
    if (len > HERALD_ATTACKS[kind].reach || !visible(boss, target))
        return;
    const facing = len > .01 ? { x: (target.location.x - at.x) / len, z: (target.location.z - at.z) / len } : { x: 0, z: 1 };
    face(boss, facing);
    boss.setProperty(signal, kind);
    d.previous = kind;
    d.stroke = { kind, start: now, facing, targetId: target.id, struck: false };
}
