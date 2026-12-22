import { travelBlocked } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { riftOwnsSneak } from '../core/RiftActivity.js';
import { actionBar } from './ActionBar.js';
import { EquipmentSlot, GameMode, Player, system, world } from '@minecraft/server';
import { TOTEM as C, TOTEM_TEXT as T } from '../config/PrimordialTotem.js';
import { canopyBlocks, canopyImpulse } from '../equipment/PrimordialTotem.js';
import { AbilityClock, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { inCombatCone } from '../equipment/CombatPolicy.js';
import { equipmentCanAffect } from './Equipment.js';
import { isCameraActive } from './Presentation.js';
import { restoreBar } from './CooldownResync.js';
const clock = new AbilityClock(), sneaking = new Map();
const casts = new Map();
const readyShown = new WeakSet();
const now = () => clock.now(Date.now());
function offhand(p) { return p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Offhand)?.typeId === C.item; }
function mainhand(p) { return p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex)?.typeId === C.item; }
function alive(p) { return p.isValid && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0 && p.getGameMode() !== GameMode.Spectator; }
function held(c) {
    return c.offhand ? offhand(c.player) : c.player.selectedSlotIndex === c.slot && mainhand(c.player);
}
function clearSight(dimension, a, e) {
    const b = e.getHeadLocation(), d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, n = Math.hypot(d.x, d.y, d.z);
    return n < .1 || !dimension.getBlockFromRay(a, { x: d.x / n, y: d.y / n, z: d.z / n }, { maxDistance: n, includeLiquidBlocks: false, includePassableBlocks: false });
}
function optionalVisual(effect) { try {
    effect();
}
catch { /* La presentación no bloquea el rugido. */ } }
function start(p, secondary = false) {
    if (!alive(p) || isCameraActive(p) || casts.has(p.id) || (secondary ? !offhand(p) : !mainhand(p)))
        return;
    const time = now(), remaining = remainingCooldown(p.getDynamicProperty(C.key), time);
    if (remaining) {
        // Rechazo por recarga persistida: la barra refleja lo que falta, nunca la duración completa.
        restoreBar(p, C.cooldown, C.key, time);
        actionBar(p, 'result', T.cooldown(Math.ceil(remaining / 1000)));
        return;
    }
    reserveCooldown(p, C.key, time, C.cooldownMs);
    readyShown.delete(p);
    casts.set(p.id, { player: p, dimension: p.dimension.id, offhand: secondary, slot: p.selectedSlotIndex, impact: system.currentTick + C.impactTicks });
    optionalVisual(() => p.startItemCooldown(C.cooldown, Math.min(1200, Math.ceil(C.cooldownMs / 50))));
    optionalVisual(() => p.playAnimation('animation.warland_venue.totem_arm_' + (secondary ? 'leftArm' : 'rightArm'), { controller: 'warland_venue:totem_arm', stopExpression: 'q.any_animation_finished', blendOutTime: .1 }));
    optionalVisual(() => actionBar(p, 'result', T.casting));
}
function roar(p) {
    const origin = p.location, head = p.getHeadLocation(), direction = p.getViewDirection(), dimension = p.dimension;
    optionalVisual(() => dimension.playSound('warland_venue.totem_roar', origin, { volume: 1, pitch: 1 }));
    optionalVisual(() => dimension.playSound('mob.ravager.roar', origin, { volume: 1, pitch: .72 }));
    optionalVisual(() => dimension.playSound('block.amethyst_block.chime', origin, { volume: .65, pitch: .55 }));
    for (const friend of dimension.getPlayers({ location: origin, maxDistance: C.allyRange }))
        try {
            if (!alive(friend) || !clearSight(dimension, head, friend))
                continue;
            friend.addEffect('strength', C.buffTicks, { amplifier: 0, showParticles: true });
            friend.addEffect('speed', C.buffTicks, { amplifier: 0, showParticles: true });
        }
        catch { /* Un aliado no disponible no impide potenciar a los demás. */ }
    const targets = dimension.getEntities({ location: origin, maxDistance: C.range, closest: C.maxTargets, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] });
    for (const e of targets)
        try {
            if (!e.isValid || e instanceof Player)
                continue;
            const at = e.location;
            if (!inCombatCone(origin, direction, at, C.range, C.angle) || !['monster', 'warland_rift_attacker', 'warland_colossus'].some(family => e.matches({ families: [family] })) ||
                e.getComponent('minecraft:tameable')?.isTamed || e.getComponent('minecraft:tamemount')?.isTamed || !equipmentCanAffect(p, e) || !clearSight(dimension, head, e))
                continue;
            e.addEffect('slowness', C.slowTicks, { amplifier: C.slowAmplifier, showParticles: true });
            const x = at.x - origin.x, z = at.z - origin.z, n = Math.max(.01, Math.hypot(x, z));
            e.applyKnockback({ x: x / n * 1.15, z: z / n * 1.15 }, .28);
        }
        catch { /* Un receptor inválido no cancela el rugido. */ }
    // Dos frentes espaciados. La captura usa datos del lanzamiento, nunca sigue al jugador.
    const yaw = Math.atan2(direction.x, direction.z), waves = new Map();
    for (let band = 0; band < 2; band++)
        for (let step = 0; step < 4; step++) {
            const delay = 1 + band * 3 + step * 2;
            const steps = waves.get(delay) ?? [];
            steps.push(step);
            waves.set(delay, steps);
        }
    const rays = Array.from({ length: 7 }, (_, dot) => {
        const a = yaw + (dot / 6 - .5) * Math.PI / 3;
        return { x: Math.sin(a), z: Math.cos(a) };
    });
    for (const [delay, steps] of waves)
        system.runTimeout(() => {
            for (const step of steps) {
                const radius = (step + 1) * C.range / 4;
                for (const ray of rays)
                    optionalVisual(() => dimension.spawnParticle(C.particle, { x: origin.x + ray.x * radius, y: origin.y + 1, z: origin.z + ray.z * radius }));
            }
        }, delay);
}
function canopy(p) {
    if (travelBlocked(p.dimension.id) || p.isFlying || p.isGliding || p.isSwimming || p.isSneaking || p.getComponent('minecraft:riding'))
        return;
    const input = p.inputInfo.getMovementVector();
    if (Math.hypot(input.x, input.y) < .05)
        return;
    const at = p.location, d = p.dimension;
    const slowed = (y) => canopyBlocks.has(d.getBlock({ x: at.x, y, z: at.z })?.typeId ?? '');
    if (!slowed(at.y) && !slowed(at.y + 1) && (Math.floor(at.y) === Math.floor(at.y - .15) || !slowed(at.y - .15)))
        return;
    const push = canopyImpulse(input, p.getRotation().y, p.getVelocity());
    if (push)
        p.applyImpulse(push);
}
export function registerPrimordialTotemComponent(registry) {
    registry.registerCustomComponent(C.component, { onUse: e => start(e.source), onUseOn: e => { if (e.source instanceof Player)
            start(e.source); } });
}
export function registerPrimordialTotem() {
    world.afterEvents.playerLeave.subscribe(({ playerId }) => { casts.delete(playerId); sneaking.delete(playerId); });
    system.runInterval(() => {
        const tick = system.currentTick;
        for (const [id, c] of casts)
            try {
                const p = c.player;
                if (!alive(p) || p.dimension.id !== c.dimension || !held(c) || isCameraActive(p)) {
                    casts.delete(id);
                    if (p.isValid)
                        actionBar(p, 'result', T.interrupted);
                    continue;
                }
                if (tick >= c.impact) {
                    casts.delete(id);
                    try {
                        roar(p);
                    }
                    catch (error) {
                        console.warn('Totem roar', error);
                        p.sendMessage(T.error);
                    }
                }
            }
            catch (error) {
                casts.delete(id);
                console.warn('Totem cast', error);
            }
        const hudTick = tick % 20 === 0;
        for (const p of tickPlayers())
            try {
                if (!p.isValid)
                    continue;
                const equipped = offhand(p), last = sneaking.get(p.id), sneak = p.isSneaking;
                if (last !== sneak)
                    sneaking.set(p.id, sneak);
                const showHud = hudTick && !casts.has(p.id) && (equipped || mainhand(p));
                if (!equipped && !showHud) {
                    if (hudTick)
                        readyShown.delete(p);
                    continue;
                }
                if (!alive(p) || isCameraActive(p))
                    continue;
                if (equipped) {
                    if (last === false && sneak && !riftOwnsSneak(p)) {
                        const selected = p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex);
                        if (selected?.typeId !== 'warland_venue:agenda')
                            start(p, true);
                    }
                    canopy(p);
                }
                if (showHud && !casts.has(p.id)) {
                    const left = remainingCooldown(p.getDynamicProperty(C.key), now());
                    if (left)
                        actionBar(p, equipped ? 'secondary' : 'weapon', T.cooldown(Math.ceil(left / 1000)));
                    else if (!readyShown.has(p) && actionBar(p, 'result', T.ready))
                        readyShown.add(p);
                }
            }
            catch (error) {
                console.warn('Totem update', error);
            }
    }, 1);
}
