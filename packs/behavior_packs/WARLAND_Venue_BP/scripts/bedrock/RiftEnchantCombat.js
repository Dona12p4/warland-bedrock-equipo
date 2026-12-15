import { world, system, Player, EquipmentSlot, EntityDamageCause as Cause } from '@minecraft/server';
import { readRiftRank } from '../core/RiftEnchantments.js';
import { AbilityClock, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { matchingArrow } from '../equipment/HorizonFlight.js';
import { BOW } from '../config/HorizonBow.js';
import { equipmentCanAffect } from './Equipment.js';
const siphonClock = 'warland_venue:cd_astral_siphon', aegisClock = 'warland_venue:cd_counter_aegis';
const chargeKey = 'warland_venue:aegis_charge', arrowKey = 'warland_venue:siphon_shot';
const clock = new AbilityClock();
const now = () => clock.now(Date.now());
const isBow = (id) => id === 'minecraft:bow' || id === BOW.id;
const mainhand = (p) => p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Mainhand);
function owner(s) {
    return s.damagingEntity ?? (s.damagingProjectile?.isValid ? s.damagingProjectile.getComponent('minecraft:projectile')?.owner : undefined);
}
function hostile(e) {
    const family = e.getComponent('minecraft:type_family');
    return !!family && ['monster', 'warland_rift_attacker', 'warland_colossus'].some(f => family.hasTypeFamily(f));
}
function protectedPet(e) {
    return e.getComponent('minecraft:tameable')?.isTamed || e.getComponent('minecraft:tamemount')?.isTamed;
}
function siphon(p, level) {
    if (!p.isValid)
        return;
    const hp = p.getComponent('minecraft:health'), time = now();
    if (!hp || hp.currentValue <= 0 || hp.currentValue >= hp.effectiveMax || remainingCooldown(p.getDynamicProperty(siphonClock), time) > 0)
        return;
    reserveCooldown(p, siphonClock, time, 4000);
    hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + level));
}
const releases = new Map(), arrows = new Map();
const earlyKills = new Map(); // Dead target confirmed before spawn/release pairing.
let pending = false;
function readShot(e, p) {
    if (!e?.isValid)
        return;
    const raw = e.getDynamicProperty(arrowKey);
    return raw === p.id + '|1' ? 1 : raw === p.id + '|2' ? 2 : undefined;
}
function reconcile() {
    pending = false;
    const tick = system.currentTick;
    for (const [id, a] of arrows)
        try {
            if (a.owner || !a.entity.isValid)
                continue;
            const owner = a.entity.getComponent('minecraft:projectile')?.owner;
            if (owner instanceof Player)
                a.owner = owner.id;
            else if (owner) {
                arrows.delete(id);
                earlyKills.delete(id);
            }
        }
        catch { /* La flecha puede descargarse mientras se resuelve su propietario. */ }
    for (const [id, r] of releases) {
        if (tick - r.tick < BOW.matchTicks)
            continue;
        releases.delete(id);
        const key = matchingArrow(r, arrows.values());
        if (!key)
            continue;
        const a = arrows.get(key);
        const killer = earlyKills.get(key);
        earlyKills.delete(key);
        arrows.delete(key);
        try {
            if (a.entity.isValid)
                a.entity.setDynamicProperty(arrowKey, id + '|' + r.level);
        }
        catch { /* No marcar una flecha que salió del mundo. */ }
        try {
            if (killer?.id === id)
                siphon(killer, r.level);
        }
        catch (error) {
            console.warn('[Venue/Sifón astral] ' + String(error));
        }
    }
    for (const [id, a] of arrows)
        if (tick - a.tick > BOW.matchTicks * 2 + 1) {
            arrows.delete(id);
            earlyKills.delete(id);
        }
    if (releases.size || arrows.size)
        schedule();
}
function schedule() { if (!pending) {
    pending = true;
    system.run(reconcile);
} }
const blows = new Map();
let blowsTick = -1;
const recentAttackers = new Map();
function counter(p, source, level) {
    const nearby = p.dimension.getEntities({ location: p.location, maxDistance: 3, closest: 48, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] });
    const attackers = recentAttackers.get(p.id);
    for (const target of nearby) {
        if (!target.isValid || !target.getComponent('minecraft:health') || !equipmentCanAffect(p, target) || protectedPet(target))
            continue;
        if (target.id !== source.id && !hostile(target) && (attackers?.get(target.id) ?? -1) < system.currentTick)
            continue;
        const dx = target.location.x - p.location.x, dz = target.location.z - p.location.z, n = Math.hypot(dx, dz);
        // Thorns identifies return damage: it cannot charge another chest or proc weapon siphon.
        target.applyDamage(level + 1, { cause: Cause.thorns, damagingEntity: p });
        if (target.isValid && n > .001)
            target.applyKnockback({ x: .7 * dx / n, z: .7 * dz / n }, .23);
    }
    recentAttackers.delete(p.id);
}
function charge(p, src) {
    if (![Cause.entityAttack, Cause.projectile, Cause.magic, Cause.maceSmash, Cause.entityExplosion, Cause.sonicBoom, Cause.ramAttack, Cause.charging].includes(src.cause))
        return;
    const gear = p.getComponent('minecraft:equippable'), chest = gear?.getEquipment(EquipmentSlot.Chest), level = readRiftRank(chest, 'counter_aegis');
    if (!gear || !chest || !level)
        return;
    const attacker = owner(src), time = now();
    if (!attacker?.isValid || !equipmentCanAffect(p, attacker) || protectedPet(attacker) || remainingCooldown(p.getDynamicProperty(aegisClock), time) > 0)
        return;
    if (attacker instanceof Player || !hostile(attacker)) {
        const recent = recentAttackers.get(p.id) ?? new Map();
        for (const [id, expires] of recent)
            if (expires < system.currentTick)
                recent.delete(id);
        recent.set(attacker.id, system.currentTick + 200);
        recentAttackers.set(p.id, recent);
    }
    const old = chest.getDynamicProperty(chargeKey);
    const count = typeof old === 'number' && Number.isInteger(old) && old >= 0 && old <= 4 ? old : 0;
    if (count === 4)
        reserveCooldown(p, aegisClock, time, 10000);
    chest.setDynamicProperty(chargeKey, count === 4 ? undefined : count + 1);
    if (!gear.setEquipment(EquipmentSlot.Chest, chest))
        return;
    if (count === 3)
        p.playSound('chime.amethyst_block', { pitch: 1.5, volume: .85 });
    if (count !== 4)
        return;
    const absorption = p.getEffect('absorption'), duration = level === 1 ? 80 : 120;
    if (!absorption || (absorption.amplifier === 0 && absorption.duration >= 0 && absorption.duration < duration))
        p.addEffect('absorption', duration, { amplifier: 0, showParticles: true });
    counter(p, attacker, level);
}
let registered = false;
export function registerRiftEnchantCombat() {
    if (registered)
        return;
    registered = true;
    world.afterEvents.itemReleaseUse.subscribe(({ source, itemStack }) => {
        if (!itemStack || !isBow(itemStack.typeId))
            return;
        const level = readRiftRank(itemStack, 'astral_siphon');
        if (!level) {
            releases.delete(source.id);
            return;
        }
        releases.set(source.id, { owner: source.id, origin: source.getHeadLocation(), dimension: source.dimension.id, tick: system.currentTick, level });
        schedule();
    });
    world.afterEvents.entitySpawn.subscribe(({ entity }) => {
        if (!entity.isValid || entity.typeId !== BOW.arrow || arrows.size >= BOW.maxPending)
            return;
        const p = entity.getComponent('minecraft:projectile')?.owner;
        if (p && !(p instanceof Player))
            return;
        arrows.set(entity.id, { id: entity.id, entity, owner: p?.id ?? '', tick: system.currentTick, origin: entity.location, dimension: entity.dimension.id });
        schedule();
    });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (blowsTick !== system.currentTick) {
            blows.clear();
            blowsTick = system.currentTick;
        }
        const victim = e.hurtEntity;
        blows.delete(victim.id);
        if (e.cancel || e.damage <= 0)
            return;
        const src = e.damageSource;
        if (src.cause !== Cause.entityAttack && src.cause !== Cause.projectile && (src.cause !== Cause.magic || src.damagingProjectile))
            return;
        const p = owner(src);
        if (!(p instanceof Player))
            return;
        if (src.cause === Cause.projectile) {
            const a = src.damagingProjectile;
            if (a?.typeId !== BOW.arrow)
                return;
            const level = readShot(a, p), near = arrows.get(a.id);
            if ((!near && !level) || (!(victim instanceof Player) && !hostile(victim)) || protectedPet(victim) || !equipmentCanAffect(p, victim))
                return;
            if (near && !near.owner)
                near.owner = p.id;
            blows.set(victim.id, { player: p, cause: src.cause, level, arrowId: a.id });
        }
        else {
            const item = mainhand(p);
            // Exclude return damage, armor effects, thrown potions and indirect fire.
            const weaponMagic = src.cause === Cause.magic && !src.damagingProjectile &&
                (item?.typeId === 'warland_meteor:telluric_hammer' || item?.typeId === 'warland_meteor:chitin_staff');
            if (src.cause !== Cause.entityAttack && !weaponMagic)
                return;
            const level = readRiftRank(item, 'astral_siphon');
            if (level && item && !isBow(item.typeId) && (victim instanceof Player || hostile(victim)) && !protectedPet(victim) && equipmentCanAffect(p, victim))
                blows.set(victim.id, { player: p, cause: src.cause, level });
        }
    });
    world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
        const hit = blows.get(deadEntity.id);
        blows.delete(deadEntity.id);
        recentAttackers.delete(deadEntity.id);
        if (!hit || blowsTick !== system.currentTick || damageSource.cause !== hit.cause || owner(damageSource)?.id !== hit.player.id)
            return;
        if (hit.level)
            siphon(hit.player, hit.level);
        else if (hit.arrowId && arrows.has(hit.arrowId))
            earlyKills.set(hit.arrowId, hit.player);
    });
    world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource, damage }) => {
        if (damage > 0 && hurtEntity instanceof Player && hurtEntity.isValid && (hurtEntity.getComponent('minecraft:health')?.currentValue ?? 0) > 0)
            charge(hurtEntity, damageSource);
    });
    world.afterEvents.playerLeave.subscribe(({ playerId }) => { recentAttackers.delete(playerId); releases.delete(playerId); });
}
