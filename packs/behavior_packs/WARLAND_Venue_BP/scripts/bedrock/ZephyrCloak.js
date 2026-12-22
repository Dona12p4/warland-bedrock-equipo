import { travelBlocked } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { cameraLease, usesReducedCameraMotion } from './VenueCamera.js';
import { actionBar } from './ActionBar.js';
import { wearMobilityItem } from './MobilityWear.js';
import { observeGlideVelocity, glideCeiling, glideImpulse, glideSupport, brakeImpulse, creativeFlightIntent, creativeBurstDecision, creativeAutoOpen } from '../core/ZephyrGlide.js';
import { ButtonState, EntityDamageCause, EquipmentSlot, GameMode, InputButton, ItemStack, Player, system, world } from '@minecraft/server';
import { ZEPHYR as Z, ZEPHYR_MARK } from '../config/Zephyr.js';
import { isZephyrWing, readRiftRank } from '../core/RiftEnchantments.js';
import { remainingCooldown, reserveCooldown, restartCooldown } from '../equipment/Cooldowns.js';
import { zephyrDiagnostic, announceZephyrDiagnostic } from './ZephyrDiagnostic.js';
import { flightMark } from './FlightTrace.js';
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
        f = { jumpInput: 'idle', nextWear: 0, open: false, creative: false, fall: 0, slow: false, slowAt: 0, slowUntil: 0, lastBrake: -100, fxUntil: 0, lastGlide: -100, burstUntil: 0, visual: 'stop', posed: false, hud: '', lastFlyingTick: -100, lastJumpTick: -100, graceOpen: false };
        flights.set(p.id, f);
    }
    return f;
}
function signal(p, f, name) {
    const changed = f.visual !== name;
    if (changed || (name === 'glide' && system.currentTick % 10 === 0)) {
        p.startItemCooldown('warland_venue:zephyr_motion', name === 'burst' ? Z.burstTicks + 32 : name === 'stop' ? 1 : 28);
    }
    if (!changed)
        return;
    const held = "q.is_on_ground || !q.is_item_name_any('slot.armor.chest','warland_meteor:zephyr_cloak')";
    // Stop y frenazo son clips de un solo disparo: terminan solos (o al tocar suelo / quitar la capa).
    const stop = name === 'stop' ? 'q.any_animation_finished' : name === 'brake' ? 'q.any_animation_finished || ' + held : held;
    p.playAnimation('animation.warland_venue.zephyr_signal_' + name, { controller: 'controller.animation.warland_venue.zephyr_signal',
        blendOutTime: .18, stopExpression: stop });
    if (zephyrDiagnostic() !== 'sin_pose' && (!f.creative || f.posed)) {
        p.playAnimation('animation.warland_venue.zephyr_pose_' + name, { controller: 'controller.animation.warland_venue.zephyr_pose',
            blendOutTime: .18, stopExpression: stop });
        f.posed = name !== 'stop';
    }
    f.visual = name;
}
// Efecto visual de un solo disparo (frenazo): la señal sale ya y vuelve a planeo al terminar el clip.
function effect(p, f, name, tick) {
    f.fx = name;
    f.fxUntil = tick + Z.brakeVisualTicks;
    if (tick >= f.burstUntil)
        signal(p, f, name);
}
function airborneAllowed(p, mode) {
    // En el End no se abre, planea ni da ráfaga; el bucle lo cierra con apoyo apagado y señal 'stop'.
    return !travelBlocked(p.dimension.id) && !p.isGliding && !p.isSwimming && !p.isInWater && !p.isClimbing && !p.getComponent('minecraft:riding') && mode !== GameMode.Spectator;
}
function openGlide(p, f) {
    f.ceiling = Math.min(f.ceiling ?? p.location.y, p.location.y);
    f.motion = undefined;
    f.open = true;
    signal(p, f, 'glide');
    announceZephyrDiagnostic(p);
}
function tap(p, f, slot, canFold = true) {
    if (!f.open) {
        openGlide(p, f);
        return;
    }
    const rank = readRiftRank(slot, 'zephyr_burst'), now = Date.now();
    if (p.getDynamicProperty(spent)) {
        if (!rank || typeof p.getDynamicProperty(bonus) !== 'number') {
            if (canFold)
                fold(p, f);
            return;
        }
        p.setDynamicProperty(bonus);
        restartCooldown(p, cooldown, now, Z.cooldownMs[rank]);
    }
    else {
        if (remainingCooldown(p.getDynamicProperty(cooldown), now) > 0) {
            if (canFold)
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
// Caída lenta vanilla de corta duración, renovada. Solo es nuestra la que aplicamos nosotros (slowUntil) y
// cuya duración restante no excede la prevista (+3 de margen); cualquier otra es ajena y jamás se toca.
function support(p, f, on) {
    if (!on && !f.slow)
        return; // Solo se retira lo que añadió la capa: sin addEffect/removeEffect inútiles.
    try {
        const tick = system.currentTick, current = p.getEffect('slow_falling');
        const ours = !!current && f.slow && current.duration <= f.slowUntil - tick + 3;
        if (on) {
            if (current && !ours) {
                f.slow = false;
                return;
            }
            if (ours && tick - f.slowAt < Z.slowRefresh)
                return;
            p.addEffect('slow_falling', Z.slowTicks, { amplifier: 0, showParticles: false });
            f.slow = true;
            f.slowAt = tick;
            f.slowUntil = tick + Z.slowTicks;
            flightMark(p.id, { act: ['slow+'] });
        }
        else if (f.slow) {
            f.slow = false;
            if (ours) {
                p.removeEffect('slow_falling');
                flightMark(p.id, { act: ['slow-'] });
            }
        }
    }
    catch {
        f.slow = false;
    }
}
function fold(p, f) {
    if (f.open || f.slow)
        flightMark(p.id, { act: ['fold'] });
    support(p, f, false);
    f.open = false;
    f.burstUntil = 0;
    f.lastGlide = -100;
    f.lastBrake = -100;
    f.pendingBurstAt = undefined;
    f.fxUntil = 0;
    signal(p, f, 'stop');
}
function flightMode(p, f, creative) {
    if (f.creative === creative)
        return;
    f.creative = creative;
    f.jumpInput = 'idle';
    f.fall = 0;
    f.ceiling = undefined;
    f.motion = undefined;
    fold(p, f);
}
export function registerZephyrCloak(canConvert) {
    world.afterEvents.playerButtonInput.subscribe(({ player: p, button, newButtonState }) => {
        if (button !== InputButton.Jump)
            return;
        const mode = p.getGameMode(), creative = mode === GameMode.Creative;
        const slot = chest(p);
        if (!slot?.hasItem() || slot.typeId !== Z.cloak || !airborneAllowed(p, mode))
            return;
        const f = state(p);
        flightMode(p, f, creative);
        if (creative) {
            const now = system.currentTick;
            if (p.isFlying)
                f.lastFlyingTick = now;
            if (newButtonState === ButtonState.Pressed) {
                const repeated = now - f.lastJumpTick < Z.creativeJumpGraceTicks;
                f.lastJumpTick = now;
                // Segundo toque dentro de la ventana (o vuelo): quiere volar; se cancela la ráfaga y se pliega.
                if (repeated || p.isFlying) {
                    f.pendingBurstAt = undefined;
                    f.graceOpen = false;
                    if (!p.isFlying)
                        fold(p, f);
                    return;
                }
                f.graceOpen = f.open;
                if (!f.open || cameraLease(p))
                    return;
                f.pendingBurstAt = now; // Primer toque con la capa abierta: ráfaga pendiente.
                return;
            }
            return;
        }
        if (p.isFlying)
            return;
        if (newButtonState === ButtonState.Released) {
            f.jumpInput = p.isOnGround ? 'idle' : 'ready';
            return;
        }
        if (cameraLease(p))
            return; // Saltar durante una toma pertenece a la salida de cámara.
        // The takeoff press can arrive after Bedrock already reports airborne.
        const deliberateTap = !p.isOnGround && f.jumpInput === 'ready';
        f.jumpInput = 'held';
        if (!deliberateTap)
            return;
        tap(p, f, slot);
    });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (!(e.hurtEntity instanceof Player) || e.cancel || e.damageSource.cause !== EntityDamageCause.fall)
            return;
        const p = e.hurtEntity, f = flights.get(p.id), slot = chest(p);
        if (f && !travelBlocked(p.dimension.id) && p.getGameMode() !== GameMode.Creative && !p.isFlying && system.currentTick - f.lastGlide <= 2 && slot?.hasItem() && slot.typeId === Z.cloak)
            e.cancel = true;
    });
    const forget = (id) => { flights.delete(id); conversionErrors.delete(id); };
    world.afterEvents.playerLeave.subscribe(e => forget(e.playerId));
    world.afterEvents.playerDimensionChange.subscribe(e => { const f = flights.get(e.player.id); if (f) {
        support(e.player, f, false);
        signal(e.player, f, 'stop');
    } forget(e.player.id); });
    world.afterEvents.entityDie.subscribe(e => { const f = flights.get(e.deadEntity.id); if (f && e.deadEntity instanceof Player)
        support(e.deadEntity, f, false); forget(e.deadEntity.id); });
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
            const mode = p.getGameMode(), creative = mode === GameMode.Creative;
            if (!slot?.hasItem() || slot.typeId !== Z.cloak || !airborneAllowed(p, mode)) {
                const f = flights.get(p.id);
                if (f) {
                    support(p, f, false);
                    signal(p, f, 'stop');
                    flights.delete(p.id);
                }
                continue;
            }
            const f = state(p);
            flightMode(p, f, creative);
            // Un Saltar soltado en pocos ticks es un toque (ráfaga legítima); mantenido más allá es intención de vuelo.
            const inTap = f.pendingBurstAt !== undefined && tick - f.pendingBurstAt <= Z.creativeTapTicks;
            const jumpHeld = creative && !inTap && p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed;
            if (creative) {
                if (p.isFlying)
                    f.lastFlyingTick = tick;
                if (jumpHeld)
                    f.lastJumpTick = tick;
            }
            const intent = creativeFlightIntent({ creative, flying: p.isFlying, jumpHeld, tick, lastFlyingTick: f.lastFlyingTick, lastJumpTick: f.lastJumpTick });
            flightMark(p.id, { open: f.open, pending: f.pendingBurstAt, intent: intent ?? (creative && (p.isOnGround || cameraLease(p)) ? 'suelo' : '') });
            if (p.isFlying || (creative && (intent === 'held' || intent === 'flightGrace' || p.isOnGround || cameraLease(p)))) {
                f.jumpInput = 'idle';
                f.fall = 0;
                f.ceiling = undefined;
                f.motion = undefined;
                fold(p, f);
                continue;
            }
            if (intent === 'jumpGrace') {
                f.fall = 0;
                // Con la capa abierta al pulsar y ráfaga armada: pausa y espera. Si no, el jugador intenta volar: plegar todo.
                if (!(f.graceOpen && f.pendingBurstAt !== undefined)) {
                    f.pendingBurstAt = undefined;
                    fold(p, f);
                }
                continue;
            }
            // Creativo: abre sola tras caer (sin vuelo creativo) unos ticks seguidos.
            if (creative && !f.open) {
                f.fall = p.isFalling ? f.fall + 1 : 0;
                if (creativeAutoOpen(f.fall, intent)) {
                    f.fall = 0;
                    openGlide(p, f);
                }
            }
            if (f.pendingBurstAt !== undefined) {
                const d = creativeBurstDecision({ armedAt: f.pendingBurstAt, tick, flying: p.isFlying, sawFlying: f.lastFlyingTick >= f.pendingBurstAt, secondTap: false, open: f.open });
                if (d === 'cancel')
                    f.pendingBurstAt = undefined;
                else if (d === 'fire') {
                    f.pendingBurstAt = undefined;
                    flightMark(p.id, { act: ['tap'] });
                    tap(p, f, slot, false);
                }
            }
            if (p.isOnGround)
                f.jumpInput = 'idle';
            // Walking off a ledge has no takeoff press to release.
            else if (!creative && f.jumpInput === 'idle' && p.isFalling && p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Released)
                f.jumpInput = 'ready';
            if (p.isOnGround) {
                support(p, f, false);
                f.open = false;
                f.ceiling = undefined;
                f.motion = undefined;
                f.burstUntil = 0;
                f.lastBrake = -100;
                f.fxUntil = 0;
            }
            if (f.open) {
                if (tick >= f.nextWear && !creative) {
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
                if (!previous || tick % 20 === 0)
                    f.reduced = usesReducedCameraMotion(p);
                const look = p.getViewDirection(), classic = zephyrDiagnostic() === 'clasico';
                f.steering = glideImpulse(v, look, rank, f.ceiling - pos.y, launching, previous, f.reduced, !classic);
                p.applyImpulse(f.steering);
                flightMark(p.id, { act: ['planeo y=' + f.steering.y.toFixed(3)] });
                if (!classic) {
                    const sup = glideSupport({ open: true, launching, lookY: look.y, onGround: p.isOnGround });
                    support(p, f, sup === 'slow');
                    // Velocidad vertical notificada (la del tick): el promedio de observeGlideVelocity va retrasado y tras un reposo daría y~0 (sin freno, lado seguro).
                    const brake = brakeImpulse({ support: sup, vy: velocity.y, tick, lastBrake: f.lastBrake, creative });
                    if (brake > 0) {
                        flightMark(p.id, { act: ['freno y=' + brake.toFixed(3)] });
                        p.applyImpulse({ x: 0, y: brake, z: 0 });
                        f.lastBrake = tick;
                        // Solo un freno real se ve; los de mantenimiento son silenciosos.
                        if (brake >= Z.brakeVisualMin)
                            effect(p, f, 'brake', tick);
                    }
                }
                f.lastGlide = tick;
                if (tick % 8 === 0)
                    p.dimension.spawnParticle('warland_venue:zephyr_wind', p.location);
            }
            signal(p, f, tick < f.burstUntil ? 'burst' : f.open && f.fx && tick < f.fxUntil ? f.fx : f.open ? 'glide' : 'stop');
            if (!creative && tick % 5 === 0) {
                const seconds = Math.ceil(remainingCooldown(p.getDynamicProperty(cooldown), Date.now()) / 1000);
                const extra = !p.isOnGround && typeof p.getDynamicProperty(bonus) === 'number' && readRiftRank(slot, 'zephyr_burst') > 0;
                const msg = extra ? 'Segunda ráfaga disponible' : seconds ? 'Ráfaga ascendente · ' + seconds + ' s' : p.getDynamicProperty(spent) ? 'Ráfaga · aterriza para recargar' : 'Ráfaga disponible';
                if (msg !== f.hud && (seconds || extra || f.hud))
                    actionBar(p, 'weapon', msg);
                f.hud = msg;
            }
        }
    }, 1);
}
