import { tickPlayers } from './TickPlayers.js';
import { venuePreferences } from './VenuePreferences.js';
import { actionBar } from './ActionBar.js';
import { world, system, Player, GameMode, EntityDamageCause, EntitySwingSource, EquipmentSlot, InputButton, ButtonState, MolangVariableMap } from '@minecraft/server';
import { COLOSSUS_GEAR_CONFIG as C } from '../config/ColossusGear.js';
import { passableForShadow } from '../equipment/ShadowStep.js';
import { astralDarkMultiplier, completeSuit, fistDecision, resistedImpulse, trailColor } from '../equipment/ColossusGear.js';
import { inCombatCone } from '../equipment/CombatPolicy.js';
import { AbilityClock, canPayLight, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { writeConfirmed } from '../core/Persistence.js';
import { inSmithSanctuary } from '../core/SmithVisit.js';
import { inspectTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { equipmentCanAffect } from './Equipment.js';
import { cameraLease, claimVenueCamera, followsCamera, releaseVenueCamera, showCameraExitHint } from './VenueCamera.js';
import { smithSanctuaryAnchor } from './SmithPreview.js';
const clock = new AbilityClock(), now = () => clock.now(Date.now());
const slots = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet];
const suit = (p) => {
    const eq = p.getComponent('minecraft:equippable');
    return eq && completeSuit(slots.map(slot => eq.getEquipment(slot)?.typeId));
};
const bag = (p) => p.getComponent('minecraft:inventory')?.container;
const held = (p) => bag(p)?.getItem(p.selectedSlotIndex);
const ready = (p, key) => remainingCooldown(p.getDynamicProperty(key), now()) === 0;
let venue;
function zone(d, at) {
    return inSmithSanctuary(smithSanctuaryAnchor(), { location: at, dimension: d }) ||
        venue.state.settings.exclusions.some(box => box.dimension === d.id && at.x >= box.min.x && at.x < box.max.x + 1 && at.y >= box.min.y && at.y < box.max.y + 1 && at.z >= box.min.z && at.z < box.max.z + 1);
}
function permitted(p) {
    return p.isValid && p.getGameMode() !== GameMode.Spectator && !venue.isCombatProtected(p) && !zone(p.dimension, p.location);
}
function protectedAnimal(e) {
    if (e.getComponent('minecraft:tameable')?.isTamed || e.getComponent('minecraft:tamemount')?.isTamed)
        return true;
    // Vanilla camels have is_tamed from birth; the component identifies no owner for that species.
    if (e.typeId !== 'minecraft:camel')
        return e.hasComponent('minecraft:is_tamed');
    return !!e.nameTag || e.hasComponent('minecraft:is_saddled') || !!e.getComponent('minecraft:leashable')?.isLeashed ||
        !!e.getComponent('minecraft:rideable')?.getRiders().length;
}
function eligible(p, e) {
    return e.isValid && !!e.getComponent('minecraft:health') && !protectedAnimal(e) &&
        !zone(e.dimension, e.location) && equipmentCanAffect(p, e);
}
function sameLife(p) { return p.isValid && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0; }
function particle(d, id, at, vars) { try {
    d.spawnParticle('warland_venue:' + id, at, vars);
}
catch { /* Cosmetic. */ } }
function sound(p, id, pitch = .9) { try {
    p.dimension.playSound(id, p.location, { volume: .8, pitch });
}
catch { /* Cosmetic. */ } }
function animation(p, id, controller, heldId) {
    try {
        p.playAnimation('animation.warland_venue.' + id, { controller: 'controller.animation.warland_venue.' + controller, blendOutTime: .05, ...(heldId ? { stopExpression: "!q.is_item_name_any('slot.weapon.mainhand','" + heldId + "') || q.any_animation_finished" } : {}) });
    }
    catch { /* Cosmetic. */ }
}
function ring(p, radius, id) {
    for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6, at = { x: p.location.x + radius * Math.sin(angle), y: p.location.y + .15, z: p.location.z + radius * Math.cos(angle) };
        particle(p.dimension, id, at);
    }
}
function push(e, origin, force, lift) {
    const pos = e.location, dx = pos.x - origin.x, dz = pos.z - origin.z, n = Math.hypot(dx, dz) || 1;
    e.applyKnockback({ x: force * dx / n, z: force * dz / n }, lift);
}
function targets(p, center, radius) {
    return p.dimension.getEntities({ location: center, maxDistance: radius, closest: 48, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] }).filter(e => eligible(p, e));
}
function bodyContact(e, from) {
    const { center, extent } = e.getAABB();
    const clamp = (axis) => Math.max(center[axis] - extent[axis], Math.min(from[axis], center[axis] + extent[axis]));
    return { x: clamp('x'), y: clamp('y'), z: clamp('z') };
}
function unobstructed(d, from, to) {
    const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, n = Math.hypot(x, y, z);
    return n < .05 || !d.getBlockFromRay(from, { x: x / n, y: y / n, z: z / n }, { maxDistance: n, includePassableBlocks: false, includeLiquidBlocks: false });
}
function strike(p, e, damage, origin, force, lift, effect, ticks = 0, cause = EntityDamageCause.magic) {
    // Separate scripted damage from ordinary melee events and their combo/cadence handlers.
    if (!e.applyDamage(damage, { cause, damagingEntity: p }))
        return;
    if (!e.isValid || !(e.getComponent('minecraft:health').currentValue > 0))
        return;
    push(e, origin, force, lift);
    if (effect)
        e.addEffect(effect, ticks, { amplifier: 0 });
}
function aoe(p, radius, damage, force, lift, effect, ticks = 0, cone = 0, skip, cause = EntityDamageCause.magic) {
    if (!permitted(p))
        return;
    for (const e of targets(p, p.location, radius)) {
        if (e.id === skip || cone && !inCombatCone(p.location, p.getViewDirection(), e.location, radius, cone))
            continue;
        if (unobstructed(p.dimension, p.getHeadLocation(), e.getHeadLocation()))
            strike(p, e, damage, p.location, force, lift, effect, ticks, cause);
    }
}
function soil(d, p, maxGap) {
    const x = Math.floor(p.x), z = Math.floor(p.z), first = Math.floor(p.y - .05);
    for (let y = first; y >= Math.floor(p.y - maxGap - .05) && y >= d.heightRange.min; y--) {
        const b = d.getBlock({ x, y, z });
        if (!b || b.isLiquid || b.isWaterlogged)
            return;
        if (passableForShadow(b))
            continue;
        // A slab/chest/constructed floor disqualifies this column even if dirt is underneath.
        if (Math.abs(p.y - (y + 1)) > maxGap || inspectTerrainBlock(b.typeId) !== 'ground' &&
            !['minecraft:sandstone', 'minecraft:red_sandstone', 'minecraft:grass_path', 'minecraft:pale_moss_block'].includes(b.typeId))
            return;
        return b;
    }
}
function headroom(d, x, y, z) {
    const b = d.getBlock({ x, y, z }), a = b?.above();
    return !!b && !!a && passableForShadow(b) && !b.isLiquid && passableForShadow(a) && !a.isLiquid;
}
function jawSteps(p) {
    const d = p.dimension, at = p.location;
    const angle = p.getRotation().y * Math.PI / 180, dx = -Math.sin(angle), dz = Math.cos(angle);
    let y = Math.floor(at.y);
    const marks = [];
    for (let i = 1; i <= C.staff.length; i++) {
        const x = at.x + dx * i, z = at.z + dz * i, bx = Math.floor(x), bz = Math.floor(z);
        // A single block rise or drop is legal; tall walls and gaps stop the remaining jaws.
        const next = [y, y + 1, y - 1].find(level => {
            const ground = d.getBlock({ x: bx, y: level - 1, z: bz });
            return !!ground && !passableForShadow(ground) && !ground.isWaterlogged && headroom(d, bx, level, bz);
        });
        if (next === undefined || zone(d, { x, y: next, z }))
            break;
        marks.push({ x, y: next, z });
        y = next;
    }
    return marks;
}
const casts = new Map();
function activate(p, id) {
    if (!p.isSneaking || !permitted(p) || dives.has(p.id))
        return;
    const hammer = id === C.hammer.id, cfg = hammer ? C.hammer : C.staff;
    if (id !== cfg.id || !ready(p, cfg.key))
        return;
    const slot = p.selectedSlotIndex, inventory = bag(p), item = inventory?.getItem(slot), wear = item?.getComponent('minecraft:durability');
    if (!item || item.typeId !== id || !wear || !inventory)
        return;
    if (!canPayLight(wear.damage, wear.maxDurability, wear.unbreakable, cfg.cost)) {
        actionBar(p, 'result', 'Durabilidad insuficiente para la habilidad.');
        return;
    }
    reserveCooldown(p, cfg.key, now(), cfg.cooldownMs);
    const newDamage = wear.damage + cfg.cost;
    wear.damage = newDamage;
    inventory.setItem(slot, item);
    const confirmed = inventory.getItem(slot);
    if (confirmed?.typeId !== id || confirmed.getComponent('minecraft:durability')?.damage !== newDamage)
        return;
    const dim = p.dimension.id, token = Symbol();
    casts.set(p.id, token);
    const valid = () => sameLife(p) && casts.get(p.id) === token && slot === p.selectedSlotIndex && held(p)?.typeId === id && p.dimension.id === dim && permitted(p) && !dives.has(p.id);
    p.startItemCooldown('warland_venue:' + id.slice('warland_meteor:'.length) + '_gesture', cfg.gestureTicks);
    animation(p, id.slice('warland_meteor:'.length) + '.ability', 'gear_cast', id);
    system.runTimeout(() => {
        if (!valid())
            return;
        if (hammer) {
            ring(p, C.hammer.radius, 'desplome_lascas');
            sound(p, 'random.explode', .72);
            aoe(p, C.hammer.radius, C.hammer.damage, C.hammer.push, C.hammer.lift, 'slowness', C.hammer.slow);
            return;
        }
        const hits = new Set(), marks = jawSteps(p), origin = { ...p.location };
        sound(p, 'mob.silverfish.say', .65);
        const jaw = (point) => {
            if (!valid() || zone(p.dimension, point))
                return;
            particle(p.dimension, 'chitin_jaw', { ...point, y: point.y + .04 });
            particle(p.dimension, 'latigazo_ambar', { ...point, y: point.y + .2 });
            const tip = { ...point, y: point.y + .55 };
            for (const e of targets(p, tip, C.staff.width + C.chitinCandidateMargin)) {
                if (hits.has(e.id))
                    continue;
                const contact = bodyContact(e, tip);
                if (Math.abs(contact.y - tip.y) > .7 || Math.hypot(contact.x - tip.x, contact.z - tip.z) > C.staff.width)
                    continue;
                if (!unobstructed(p.dimension, tip, contact))
                    continue;
                hits.add(e.id);
                strike(p, e, C.staff.damage, origin, C.staff.push, C.staff.lift, 'weakness', C.staff.weak);
            }
        };
        marks.forEach((m, i) => i ? system.runTimeout(() => jaw(m), i * C.staff.interval) : jaw(m));
    }, cfg.impact);
}
export function registerColossusGearComponents(r) {
    r.registerCustomComponent(C.component, { onUse: e => { if (e.itemStack)
            activate(e.source, e.itemStack.typeId); } });
}
const using = new Set(), jumpHeld = new Set(), jumpWatch = new Map();
const dives = new Map(), punches = new Map(), emerged = new Map();
function showDiveCamera(p) {
    let lease;
    try {
        lease = claimVenueCamera(p, 'dive', true, Date.now() + (C.chitin.duration + 4) * 50);
        if (!lease)
            return;
        p.camera.setCamera('minecraft:third_person');
        showCameraExitHint(p);
        return lease;
    }
    catch (error) {
        if (lease)
            releaseVenueCamera(p, lease);
        console.warn('[Venue/quitina] Cámara de inmersión: ' + String(error));
    }
}
function beginDive(p) {
    if (!sameLife(p) || using.has(p.id) || !p.isSneaking || !permitted(p) || dives.has(p.id) || suit(p) !== 'chitin' || !ready(p, C.chitin.key))
        return;
    const existing = cameraLease(p);
    if (existing && followsCamera(p, existing))
        return;
    if (p.isFlying || p.isGliding || p.isInWater || p.getComponent('minecraft:riding'))
        return;
    // Jump input can arrive just after the grounded frame. Sample the top of the column directly below.
    const at = p.location, ground = soil(p.dimension, at, .55);
    if (!ground)
        return;
    const start = now();
    // A disconnection or process restart cannot suppress the cooldown that would follow emergence.
    reserveCooldown(p, C.chitin.key, start, C.chitin.duration * 50 + C.chitin.cooldownMs);
    const dive = { p, dimension: p.dimension.id, end: system.currentTick + C.chitin.duration, last: { ...at }, clock: String(p.getDynamicProperty(C.chitin.key)), camera: showDiveCamera(p) };
    dives.set(p.id, dive);
    casts.delete(p.id);
    animation(p, 'chitin_armor.dive', 'chitin_dive');
}
function finishDive(p, attack) {
    const d = dives.get(p.id);
    if (!d)
        return;
    dives.delete(p.id);
    emerged.set(p.id, system.currentTick + 1);
    if (!p.isValid)
        return;
    // The approved rise clip ends at 0.18 s; keep the rear view through its last frame.
    if (d.camera) {
        const camera = d.camera;
        if (attack)
            system.runTimeout(() => { if (p.isValid)
                releaseVenueCamera(p, camera); }, 4);
        else
            releaseVenueCamera(p, camera);
    }
    const time = now();
    if (p.getDynamicProperty(C.chitin.key) === d.clock)
        writeConfirmed(p, C.chitin.key, JSON.stringify({ schema: 1, started: time, expires: time + C.chitin.cooldownMs }));
    animation(p, 'chitin_armor.rise', 'chitin_dive');
    if (!attack || !sameLife(p) || d.dimension !== p.dimension.id || !permitted(p) || suit(p) !== 'chitin')
        return;
    particle(p.dimension, 'emboscada_granos', p.location);
    sound(p, 'dig.sand');
    const origin = p.location, eyes = p.getHeadLocation();
    for (const e of targets(p, origin, C.chitin.radius + C.chitinCandidateMargin)) {
        const contact = bodyContact(e, origin);
        if (Math.hypot(contact.x - origin.x, contact.y - origin.y, contact.z - origin.z) > C.chitin.radius)
            continue;
        if (unobstructed(p.dimension, eyes, bodyContact(e, eyes)))
            strike(p, e, C.chitin.damage, origin, C.chitin.push, C.chitin.lift, 'blindness', C.chitin.blind);
    }
}
function diveTick(d) {
    const { p } = d;
    if (!p.isValid) {
        for (const [id, v] of dives)
            if (v === d)
                dives.delete(id);
        return;
    }
    const at = p.location;
    if (!sameLife(p) || p.dimension.id !== d.dimension || suit(p) !== 'chitin' || !permitted(p) || Math.hypot(at.x - d.last.x, at.y - d.last.y, at.z - d.last.z) > 2.6) {
        finishDive(p, false);
        return;
    }
    d.last = { ...at };
    // Account for the initiating vanilla jump without moving the player's collision capsule.
    const b = soil(p.dimension, at, 1.55);
    if (!b || p.isInWater || p.isFlying || p.isGliding || p.getComponent('minecraft:riding')) {
        finishDive(p, false);
        return;
    }
    if (system.currentTick >= d.end) {
        finishDive(p, true);
        return;
    }
    if (system.currentTick % C.chitin.trailEvery === 0) {
        const vars = new MolangVariableMap();
        vars.setColorRGB('variable.color', trailColor(b.typeId));
        particle(p.dimension, 'chitin_trail', { x: at.x, y: b.y + 1.08, z: at.z }, vars);
    }
    // Short refresh survives reloads and never removes somebody else's invisibility.
    if (!p.getEffect('invisibility'))
        p.addEffect('invisibility', 4, { amplifier: 0, showParticles: false });
}
const pending = new Map();
const attackCause = (c) => c === EntityDamageCause.entityAttack || c === EntityDamageCause.maceSmash || c === EntityDamageCause.projectile;
const nextBlessing = new Map();
function wounded(p) {
    const health = p.getComponent('minecraft:health');
    return !!health && health.currentValue > 0 && health.currentValue <= health.effectiveMax * C.astral.halfHealth;
}
function bless(p) {
    const tick = system.currentTick, next = nextBlessing.get(p.id);
    if (next === undefined) {
        nextBlessing.set(p.id, tick + C.astral.cycle);
        return;
    }
    if (tick < next)
        return;
    nextBlessing.set(p.id, tick + C.astral.cycle);
    const effect = C.astral.effects[Math.floor(Math.random() * C.astral.effects.length)];
    const prior = p.getEffect(effect);
    if (!prior || (prior.amplifier === 0 && prior.duration >= 0 && prior.duration < C.astral.effectTicks))
        p.addEffect(effect, C.astral.effectTicks, { amplifier: 0 });
}
function reset(id) { nextBlessing.delete(id); using.delete(id); jumpHeld.delete(id); jumpWatch.delete(id); casts.delete(id); dives.delete(id); punches.delete(id); pending.delete(id); emerged.delete(id); }
export function registerColossusGear(v) {
    venue = v;
    world.afterEvents.playerButtonInput.subscribe(e => {
        if (e.button !== InputButton.Jump)
            return;
        if (e.newButtonState === ButtonState.Pressed) {
            jumpHeld.add(e.player.id);
            beginDive(e.player);
        }
        else
            jumpHeld.delete(e.player.id);
    });
    world.afterEvents.itemStartUse.subscribe(e => using.add(e.source.id));
    world.afterEvents.itemStopUse.subscribe(e => using.delete(e.source.id));
    world.afterEvents.playerSwingStart.subscribe(e => {
        const p = e.player;
        if (dives.has(p.id) && [EntitySwingSource.Attack, EntitySwingSource.Mine, EntitySwingSource.None].includes(e.swingSource))
            system.run(() => { if (p.isValid)
                finishDive(p, true); });
    });
    world.beforeEvents.itemUse.subscribe(e => { if (dives.has(e.source.id))
        e.cancel = true; });
    world.beforeEvents.playerInteractWithEntity.subscribe(e => { if (dives.has(e.player.id))
        e.cancel = true; });
    world.beforeEvents.playerInteractWithBlock.subscribe(e => { if (dives.has(e.player.id))
        e.cancel = true; });
    world.beforeEvents.playerBreakBlock.subscribe(e => { if (dives.has(e.player.id))
        e.cancel = true; });
    world.beforeEvents.effectAdd.subscribe(e => { if (e.entity instanceof Player && e.effectType.replace('minecraft:', '') === 'slowness' && suit(e.entity) === 'geode')
        e.cancel = true; });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.cancel || e.damage <= 0)
            return;
        const victim = e.hurtEntity, src = e.damageSource, attacker = src.damagingEntity;
        if (victim instanceof Player) {
            const dive = dives.get(victim.id);
            if (dive && system.currentTick < dive.end && dive.dimension === victim.dimension.id && suit(victim) === 'chitin' && attackCause(src.cause) && permitted(victim)) {
                e.cancel = true;
                return;
            }
            const set = suit(victim);
            if (set === 'astral_light' && attackCause(src.cause) && wounded(victim))
                e.damage *= 1 - C.astral.lightGuard;
            if (set === 'geode' && attacker instanceof Player && attacker.id !== victim.id &&
                (src.cause === EntityDamageCause.entityAttack || src.cause === EntityDamageCause.maceSmash)) {
                e.damage *= 1 - C.geode.pvpMeleeReduction;
            }
            if (set === 'chitin' && src.cause === EntityDamageCause.projectile) {
                const shooter = attacker instanceof Player ? attacker : src.damagingProjectile?.getComponent('minecraft:projectile')?.owner;
                if (shooter instanceof Player && shooter.id !== victim.id)
                    e.damage *= 1 - C.chitin.pvpProjectileReduction;
            }
            if (set === 'chitin') {
                if (src.cause === EntityDamageCause.fall)
                    e.damage *= 1 - C.chitin.fallReduction;
                if (src.cause === EntityDamageCause.fire || src.cause === EntityDamageCause.fireTick || src.cause === EntityDamageCause.campfire || src.cause === EntityDamageCause.soulCampfire)
                    e.damage *= 1 - C.chitin.burnReduction;
            }
            if (set === 'geode' && attacker && attackCause(src.cause)) {
                const before = victim.getVelocity(), origin = attacker.location, where = victim.location;
                system.run(() => {
                    if (!sameLife(victim) || suit(victim) !== 'geode' || Math.hypot(victim.location.x - where.x, victim.location.z - where.z) > 2)
                        return;
                    const resistance = resistedImpulse(before, victim.getVelocity(), origin, where);
                    if (resistance)
                        victim.applyImpulse(resistance);
                });
            }
        }
        const melee = src.cause === EntityDamageCause.entityAttack || src.cause === EntityDamageCause.maceSmash;
        const owner = src.cause === EntityDamageCause.projectile && !(attacker instanceof Player)
            ? src.damagingProjectile?.getComponent('minecraft:projectile')?.owner : attacker;
        if (!(owner instanceof Player) || (!melee && src.cause !== EntityDamageCause.projectile && src.cause !== EntityDamageCause.magic))
            return;
        if (melee && (dives.has(owner.id) || (emerged.get(owner.id) ?? -1) >= system.currentTick)) {
            e.cancel = true;
            return;
        }
        const attackingSuit = suit(owner);
        if (attackingSuit === 'astral_dark' && permitted(owner) && eligible(owner, victim)) {
            let light = 15;
            try {
                light = owner.dimension.getLightLevel(owner.getHeadLocation());
            }
            catch { /* Unavailable light grants no darkness bonus. */ }
            e.damage *= astralDarkMultiplier(light, melee && wounded(owner));
            return;
        }
        if (!(attacker instanceof Player) || src.cause !== EntityDamageCause.entityAttack || attackingSuit !== 'geode' || held(attacker) || !permitted(attacker) || !eligible(attacker, victim))
            return;
        const move = fistDecision(punches.get(attacker.id) ?? 0, attacker.isSneaking, ready(attacker, C.geode.key));
        // Incoming damage already includes armor, enchantments and native effects. Cap the amplified
        // portion at one ordinary fist, so Strength cannot multiply the entire set bonus.
        e.damage += Math.min(1, e.damage) * (move.damage - 1);
        pending.set(attacker.id, { target: victim.id, tick: system.currentTick, finisher: move.finisher, next: move.next });
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const p = e.damageSource.damagingEntity;
        if (!(p instanceof Player) || e.damage <= 0 || e.damageSource.cause !== EntityDamageCause.entityAttack || !permitted(p))
            return;
        const victim = e.hurtEntity;
        if (held(p)?.typeId === C.hammer.id && eligible(p, victim)) {
            const dx = victim.location.x - p.location.x, dz = victim.location.z - p.location.z, n = Math.hypot(dx, dz) || 1;
            victim.applyImpulse({ x: C.hammer.meleePush * dx / n, y: 0, z: C.hammer.meleePush * dz / n });
            return;
        }
        const hit = pending.get(p.id);
        if (!hit || hit.target !== victim.id || hit.tick !== system.currentTick)
            return;
        pending.delete(p.id);
        punches.set(p.id, hit.next);
        if (!hit.finisher) {
            particle(p.dimension, 'desplome_aviso', victim.location);
            sound(p, 'dig.stone');
            return;
        }
        if (!ready(p, C.geode.key))
            return;
        reserveCooldown(p, C.geode.key, now(), C.geode.cooldownMs);
        if (victim.isValid && eligible(p, victim))
            push(victim, p.location, C.geode.push, C.geode.lift);
        ring(p, C.geode.radius / 2, 'desplome_lascas');
        sound(p, 'dig.stone', .58);
        aoe(p, C.geode.radius, C.geode.finisher, C.geode.push, C.geode.lift, undefined, 0, C.geode.cone, victim.id, EntityDamageCause.entityExplosion);
    });
    world.afterEvents.playerHotbarSelectedSlotChange.subscribe(e => { using.delete(e.player.id); casts.delete(e.player.id); punches.delete(e.player.id); });
    world.afterEvents.playerLeave.subscribe(e => reset(e.playerId));
    world.afterEvents.entityDie.subscribe(e => {
        if (!(e.deadEntity instanceof Player))
            return;
        const camera = dives.get(e.deadEntity.id)?.camera;
        if (camera)
            releaseVenueCamera(e.deadEntity, camera);
        reset(e.deadEntity.id);
    });
    world.afterEvents.playerDimensionChange.subscribe(e => { finishDive(e.player, false); reset(e.player.id); });
    system.runInterval(() => {
        for (const [id, p] of jumpWatch) {
            if (!p.isValid) {
                reset(id);
                continue;
            }
            if (!p.isJumping) {
                jumpHeld.delete(id);
                continue;
            }
            if (!jumpHeld.has(id)) {
                jumpHeld.add(id);
                beginDive(p);
            }
        }
        for (const d of dives.values())
            try {
                diveTick(d);
            }
            catch (error) {
                // Unloaded terrain or a stale handle must never extend immunity or block the other players' cleanup.
                if (d.p.isValid)
                    finishDive(d.p, false);
                console.warn('[Venue/equipo de colosos] Inmersión interrumpida: ' + String(error));
            }
        if (system.currentTick % 5 !== 0)
            return;
        for (const p of tickPlayers()) {
            const set = suit(p);
            if (set && system.currentTick % 10 === 0 && p.isSprinting && p.isOnGround) {
                try {
                    const prefs = venuePreferences(p);
                    if (prefs.trail && prefs.particles && !p.getEffect('invisibility')) {
                        const at = p.location;
                        p.spawnParticle('warland_venue:estela_' + set, { ...at, y: at.y + .12 });
                    }
                }
                catch { /* Personal, cosmetic only. */ }
            }
            if (set === 'astral_light' && sameLife(p) && p.getGameMode() !== GameMode.Spectator)
                bless(p);
            else
                nextBlessing.delete(p.id);
            if (set === 'chitin')
                jumpWatch.set(p.id, p);
            else {
                jumpWatch.delete(p.id);
                jumpHeld.delete(p.id);
            }
            if (set === 'geode') {
                if (p.getEffect('slowness'))
                    p.removeEffect('slowness');
            }
            else
                punches.delete(p.id);
            if (set === 'chitin' && Math.hypot(p.getVelocity().x, p.getVelocity().z) > .015) {
                const speed = p.getEffect('speed');
                if (!speed || (speed.amplifier === 0 && speed.duration <= 5))
                    p.addEffect('speed', 8, { amplifier: 0, showParticles: false });
            }
            const id = held(p)?.typeId, cfg = id === C.hammer.id ? C.hammer : id === C.staff.id ? C.staff : undefined;
            if (cfg && permitted(p)) {
                const left = Math.ceil(remainingCooldown(p.getDynamicProperty(cfg.key), now()) / 1000);
                actionBar(p, 'weapon', (cfg === C.hammer ? 'Onda Sísmica' : 'Erupción de Mandíbulas') + ' · ' + (left ? left + ' s' : '§aLista§r · Agacharse + Usar'));
            }
        }
    }, 1);
}
