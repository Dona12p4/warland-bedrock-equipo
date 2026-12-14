import { showEquipmentHint } from './EquipmentHud.js';
import { travelBlocked } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { EquipmentSlot, GameMode, Player, system, world } from '@minecraft/server';
import { TOTEM as C, TOTEM_TEXT as T } from '../config/PrimordialTotem.js';
import { canopyBlocks, canopyImpulse } from '../equipment/PrimordialTotem.js';
import { AbilityClock, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { inCombatCone } from '../equipment/CombatPolicy.js';
import { equipmentCanAffect } from './Equipment.js';
import { isCameraActive } from './Presentation.js';
const clock = new AbilityClock(), sneaking = new Map();
const casts = new Map();
const now = () => clock.now(Date.now());
function offhand(p) { return p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Offhand)?.typeId === C.item; }
function mainhand(p) { return p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex)?.typeId === C.item; }
function alive(p) { return p.isValid && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0 && p.getGameMode() !== GameMode.Spectator; }
function held(c) {
    return c.offhand ? offhand(c.player) : c.player.selectedSlotIndex === c.slot && mainhand(c.player);
}
function clearSight(p, e) {
    const a = p.getHeadLocation(), b = e.getHeadLocation(), d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, n = Math.hypot(d.x, d.y, d.z);
    return n < .1 || !p.dimension.getBlockFromRay(a, { x: d.x / n, y: d.y / n, z: d.z / n }, { maxDistance: n, includeLiquidBlocks: false, includePassableBlocks: false });
}
function start(p, secondary = false) {
    if (!alive(p) || isCameraActive(p) || casts.has(p.id) || (secondary ? !offhand(p) : !mainhand(p)))
        return;
    const time = now(), remaining = remainingCooldown(p.getDynamicProperty(C.key), time);
    if (remaining) {
        showEquipmentHint(p, T.cooldown(Math.ceil(remaining / 1000)));
        return;
    }
    reserveCooldown(p, C.key, time, C.cooldownMs);
    casts.set(p.id, { player: p, dimension: p.dimension.id, offhand: secondary, slot: p.selectedSlotIndex, impact: system.currentTick + C.impactTicks });
    p.startItemCooldown(C.cooldown, C.cooldownMs / 50);
    p.playAnimation(C.signal, { controller: 'warland_venue:totem_signal', blendOutTime: .1, stopExpression: 'q.any_animation_finished' });
    p.playAnimation('animation.warland_venue.totem_arm_' + (secondary ? 'leftArm' : 'rightArm'), { controller: 'warland_venue:totem_arm', stopExpression: 'q.any_animation_finished', blendOutTime: .1 });
    showEquipmentHint(p, T.casting);
}
function roar(p) {
    const origin = p.location, direction = p.getViewDirection(), dimension = p.dimension;
    dimension.playSound('warland_venue.totem_roar', origin, { volume: 1, pitch: 1 });
    dimension.playSound('mob.ravager.roar', origin, { volume: 1, pitch: .72 });
    dimension.playSound('block.amethyst_block.chime', origin, { volume: .65, pitch: .55 });
    for (const friend of dimension.getPlayers({ location: origin, maxDistance: C.allyRange })) {
        if (!alive(friend) || !clearSight(p, friend))
            continue;
        friend.addEffect('strength', C.buffTicks, { amplifier: 0, showParticles: true });
        friend.addEffect('speed', C.buffTicks, { amplifier: 0, showParticles: true });
    }
    const targets = dimension.getEntities({ location: origin, maxDistance: C.range, closest: C.maxTargets, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] });
    for (const e of targets) {
        if (e instanceof Player || !['monster', 'warland_rift_attacker', 'warland_colossus'].some(family => e.matches({ families: [family] })) || e.getComponent('minecraft:tameable')?.isTamed || !equipmentCanAffect(p, e) ||
            !inCombatCone(origin, direction, e.location, C.range, C.angle) || !clearSight(p, e))
            continue;
        e.addEffect('slowness', C.slowTicks, { amplifier: C.slowAmplifier, showParticles: true });
        const x = e.location.x - origin.x, z = e.location.z - origin.z, n = Math.max(.01, Math.hypot(x, z));
        e.applyKnockback({ x: x / n * 1.15, z: z / n * 1.15 }, .28);
    }
    // Tres frentes espaciados. La captura usa datos del lanzamiento, nunca sigue al jugador.
    const yaw = Math.atan2(direction.x, direction.z);
    for (let band = 0; band < 3; band++)
        for (let step = 0; step < 5; step++) {
            system.runTimeout(() => {
                const radius = .6 + (step + 1) * 1.48;
                for (let dot = 0; dot < 9; dot++) {
                    const a = yaw + (dot / 8 - .5) * Math.PI / 3;
                    try {
                        dimension.spawnParticle(C.particle, { x: origin.x + Math.sin(a) * radius, y: origin.y + 1, z: origin.z + Math.cos(a) * radius });
                    }
                    catch { /* Chunk descargado. */ }
                }
            }, 1 + band * 3 + step * 2);
        }
}
function canopy(p) {
    if (travelBlocked(p.dimension.id) || p.isFlying || p.isGliding || p.isSwimming || p.isSneaking || p.getComponent('minecraft:riding'))
        return;
    const at = p.location, d = p.dimension;
    const cells = [d.getBlock(at), d.getBlock({ ...at, y: at.y + 1 }), d.getBlock({ ...at, y: at.y - .15 })];
    if (!cells.some(b => b && canopyBlocks.has(b.typeId)))
        return;
    const push = canopyImpulse(p.inputInfo.getMovementVector(), p.getRotation().y, p.getVelocity());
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
        for (const [id, c] of casts) {
            const p = c.player;
            if (!alive(p) || p.dimension.id !== c.dimension || !held(c) || isCameraActive(p)) {
                casts.delete(id);
                if (p.isValid)
                    showEquipmentHint(p, T.interrupted);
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
        for (const p of tickPlayers()) {
            const equipped = offhand(p), last = sneaking.get(p.id);
            sneaking.set(p.id, p.isSneaking);
            const hud = tick % 20 === 0 && !casts.has(p.id);
            if (!equipped && (!hud || !mainhand(p))) continue;
            if (!alive(p) || isCameraActive(p))
                continue;
            try {
                if (equipped) {
                    if (last === false && p.isSneaking)
                        start(p, true);
                    canopy(p);
                }
                if (hud) {
                    const left = remainingCooldown(p.getDynamicProperty(C.key), now());
                    showEquipmentHint(p, left ? T.cooldown(Math.ceil(left / 1000)) : T.ready);
                }
            }
            catch (error) {
                console.warn('Totem update', error);
            }
        }
    }, 1);
}
