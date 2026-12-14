import { showEquipmentHint } from './EquipmentHud.js';
import { travelBlocked } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { wearMobilityItem } from './MobilityWear.js';
import { observeGlideVelocity, glideCeiling, glideImpulse } from '../core/ZephyrGlide.js';
import { ButtonState, EntityDamageCause, EquipmentSlot, GameMode, InputButton, ItemStack, Player, system, world } from '@minecraft/server';
import { ZEPHYR as Z, ZEPHYR_MARK } from '../config/Zephyr.js';
import { isZephyrWing, readRiftRank } from '../core/RiftEnchantments.js';
import { remainingCooldown, reserveCooldown, restartCooldown } from '../equipment/Cooldowns.js';
import { copyEquipmentData } from './EquipmentConversion.js';
const cooldown = 'warland_venue:zephyr_ready', spent = 'warland_venue:zephyr_needs_ground', bonus = 'warland_venue:zephyr_extra_after';
const flights = new Map();
const conversionErrors = new Set();
const chest = (p) => p.getComponent('minecraft:equippable')?.getEquipmentSlot(EquipmentSlot.Chest);
export function restoreZephyr(item) {
    if (!isZephyrWing(item) || item.amount !== 1)
        throw Error('Se necesitan las alas marcadas del búho.');
    const result = copyEquipmentData(item, new ItemStack(Z.cloak), 'keepDamage');
    result.setDynamicProperty(ZEPHYR_MARK);
    return result;
}
function state(p) {
    let f = flights.get(p.id);
    if (!f) {
        f = { jumpInput: 'idle', nextWear: 0, open: false, creativeTaps: [], lastGlide: -100, burstUntil: 0, visual: 'stop', hud: '' };
        flights.set(p.id, f);
    }
    return f;
}
function signal(p, f, name) {
    const changed = f.visual !== name;
    if (changed || (name === 'glide' && system.currentTick % 10 === 0)) {
        p.startItemCooldown('warland_venue:zephyr_motion', name === 'burst' ? Z.burstTicks + 32 : name === 'glide' ? 28 : 1);
    }
    if (!changed)
        return;
    const stop = name === 'stop' ? 'q.any_animation_finished' : "q.is_on_ground || !q.is_item_name_any('slot.armor.chest','warland_meteor:zephyr_cloak')";
    for (const layer of ['signal', 'pose']) {
        p.playAnimation('animation.warland_venue.zephyr_' + layer + '_' + name, { controller: 'controller.animation.warland_venue.zephyr_' + layer,
            blendOutTime: .18, stopExpression: stop });
    }
    f.visual = name;
}
function airborneAllowed(p) {
    return !travelBlocked(p.dimension.id) && !p.isGliding && !p.isSwimming && !p.isInWater && !p.isClimbing && !p.getComponent('minecraft:riding') && p.getGameMode() !== GameMode.Spectator;
}
function tap(p, f, slot) {
    if (!f.open) {
        f.ceiling = Math.min(f.ceiling ?? p.location.y, p.location.y);
        f.motion = undefined;
        f.open = true;
        signal(p, f, 'glide');
        return;
    }
    const rank = readRiftRank(slot, 'zephyr_burst'), now = Date.now();
    if (p.getDynamicProperty(spent)) {
        if (!rank || typeof p.getDynamicProperty(bonus) !== 'number') {
            fold(p, f);
            return;
        }
        p.setDynamicProperty(bonus);
        restartCooldown(p, cooldown, now, Z.cooldownMs[rank]);
    }
    else {
        if (remainingCooldown(p.getDynamicProperty(cooldown), now) > 0) {
            fold(p, f);
            return;
        }
        reserveCooldown(p, cooldown, now, Z.cooldownMs[rank]);
        p.setDynamicProperty(spent, true);
        if (rank)
            p.setDynamicProperty(bonus, now);
    }
    p.applyImpulse({ x: 0, y: Math.max(0, Z.launchSpeed - p.getVelocity().y), z: 0 });
    f.ceiling = p.location.y + Z.burstHeight;
    f.motion = undefined;
    f.burstUntil = system.currentTick + Z.burstTicks;
    signal(p, f, 'burst');
    const at = p.location;
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        p.dimension.spawnParticle('warland_venue:zephyr_wind', { x: at.x + .45 * Math.cos(a), y: at.y + .06, z: at.z + .45 * Math.sin(a) });
    }
    p.playSound('mob.phantom.flap', { pitch: 1.18, volume: .65 });
}
function fold(p, f) {
    f.open = false;
    f.burstUntil = 0;
    f.lastGlide = -100;
    signal(p, f, 'stop');
}
export function registerZephyrCloak(canConvert) {
    world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => {
        if (button !== InputButton.Jump || p.isFlying)
            return;
        const slot = chest(p);
        if (!slot?.hasItem() || slot.typeId !== Z.cloak || !airborneAllowed(p))
            return;
        const f = state(p);
        if (newButtonState === ButtonState.Released) {
            f.jumpInput = p.isOnGround ? 'idle' : 'ready';
            return;
        }
        // The takeoff press can arrive after Bedrock already reports airborne.
        const deliberateTap = !p.isOnGround && f.jumpInput === 'ready';
        f.jumpInput = 'held';
        if (!deliberateTap)
            return;
        if (p.getGameMode() === GameMode.Creative)
            f.creativeTaps.push(system.currentTick + 3);
        else
            tap(p, f, slot);
    });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (!(e.hurtEntity instanceof Player) || e.cancel || e.damageSource.cause !== EntityDamageCause.fall)
            return;
        const p = e.hurtEntity, f = flights.get(p.id), slot = chest(p);
        if (f && !travelBlocked(p.dimension.id) && !p.isFlying && system.currentTick - f.lastGlide <= 2 && slot?.hasItem() && slot.typeId === Z.cloak)
            e.cancel = true;
    });
    const forget = (id) => { flights.delete(id); conversionErrors.delete(id); };
    world.afterEvents.playerLeave.subscribe(e => forget(e.playerId));
    world.afterEvents.playerDimensionChange.subscribe(e => { const f = flights.get(e.player.id); if (f)
        signal(e.player, f, 'stop'); forget(e.player.id); });
    world.afterEvents.entityDie.subscribe(e => forget(e.deadEntity.id));
    system.runInterval(() => {
        const tick = system.currentTick;
        for (const p of tickPlayers()) {
            if (p.isOnGround && p.getDynamicProperty(spent)) {
                p.setDynamicProperty(bonus);
                p.setDynamicProperty(spent);
            }
            const slot = chest(p);
            if (slot?.hasItem() && isZephyrWing(slot) && (p.isOnGround || travelBlocked(p.dimension.id))) {
                if (!conversionErrors.has(p.id) && canConvert(p)) {
                    try {
                        slot.setItem(restoreZephyr(slot.getItem()));
                    }
                    catch (error) {
                        conversionErrors.add(p.id);
                        console.warn('[Venue/capa] ' + String(error));
                        p.sendMessage('No se pudo preparar la capa para el planeo. Desequípala para volver a intentarlo.');
                    }
                }
            }
            else
                conversionErrors.delete(p.id);
            if (!slot?.hasItem() || slot.typeId !== Z.cloak || !airborneAllowed(p)) {
                const f = flights.get(p.id);
                if (f) {
                    signal(p, f, 'stop');
                    flights.delete(p.id);
                }
                continue;
            }
            const f = state(p);
            if (p.isOnGround || p.isFlying)
                f.jumpInput = 'idle';
            // Walking off a ledge has no takeoff press to release.
            else if (f.jumpInput === 'idle' && p.isFalling && p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Released)
                f.jumpInput = 'ready';
            if (p.isFlying) {
                f.open = false;
                f.ceiling = undefined;
                f.motion = undefined;
                f.burstUntil = 0;
                f.lastGlide = -100;
                f.creativeTaps.length = 0;
                signal(p, f, 'glide');
                continue;
            }
            if (p.isOnGround || p.getGameMode() !== GameMode.Creative)
                f.creativeTaps.length = 0;
            while (f.creativeTaps.length && f.creativeTaps[0] <= tick) {
                f.creativeTaps.shift();
                tap(p, f, slot);
            }
            if (p.isOnGround) {
                f.open = false;
                f.ceiling = undefined;
                f.motion = undefined;
                f.burstUntil = 0;
            }
            if (f.open) {
                if (tick >= f.nextWear && p.getGameMode() !== GameMode.Creative) {
                    f.nextWear = tick + 20;
                    const worn = slot.getItem();
                    if (worn && wearMobilityItem(slot, worn)) {
                        fold(p, f);
                        p.playSound('random.break');
                        continue;
                    }
                }
                const pos = p.location, velocity = p.getVelocity(), rank = readRiftRank(slot, 'zephyr_current');
                f.motion = observeGlideVelocity(f.motion, pos, velocity);
                const v = f.motion.velocity;
                const launching = f.burstUntil > 0 && tick < f.burstUntil - Z.burstTicks + 12;
                const ceiling = f.ceiling ?? pos.y;
                f.ceiling = launching ? ceiling - Z.glideSink[rank] : glideCeiling(ceiling, pos.y, rank);
                const previous = f.motion.before ? f.steering : undefined;
                f.steering = glideImpulse(v, p.getViewDirection(), rank, f.ceiling - pos.y, launching, previous);
                p.applyImpulse(f.steering);
                f.lastGlide = tick;
                if (tick % 8 === 0)
                    p.dimension.spawnParticle('warland_venue:zephyr_wind', p.location);
            }
            signal(p, f, tick < f.burstUntil ? 'burst' : f.open ? 'glide' : 'stop');
            if (tick % 5 === 0) {
                const seconds = Math.ceil(remainingCooldown(p.getDynamicProperty(cooldown), Date.now()) / 1000);
                const extra = !p.isOnGround && typeof p.getDynamicProperty(bonus) === 'number' && readRiftRank(slot, 'zephyr_burst') > 0;
                const msg = extra ? 'Segunda ráfaga disponible' : seconds ? 'Ráfaga ascendente · ' + seconds + ' s' : p.getDynamicProperty(spent) ? 'Ráfaga · aterriza para recargar' : 'Ráfaga disponible';
                if (msg !== f.hud && (seconds || extra || f.hud))
                    showEquipmentHint(p, msg);
                f.hud = msg;
            }
        }
    }, 1);
}
