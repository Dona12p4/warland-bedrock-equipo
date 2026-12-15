import { travelBlocked } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { EquipmentSlot, GameMode, Player, EntityDamageCause, ItemStack, system, world } from '@minecraft/server';
import { AbilityClock, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
export const KINETIC = {
    enchantment: 'warland_venue:kinetic_leap', cooldown: 'warland_venue:cd_kinetic_leap',
    effect: 'jump_boost', effectTicks: 8, amplifiers: [1, 2], fallAllowance: [2.5, 3.5], cooldownMs: 5000,
};
const testName = '§bBotas de prueba · Impulso Cinético II';
const testLore = '§7Salto mejorado III · Recarga 5 s';
const oldTestLore = '§7Altura 3,5 bloques · Recarga 5 s';
function updateWornTestBoots(p) {
    const feet = p.getComponent('minecraft:equippable')?.getEquipmentSlot(EquipmentSlot.Feet);
    if (!feet?.hasItem() || feet.typeId !== 'minecraft:leather_boots' || feet.nameTag !== testName ||
        feet.getDynamicProperty(KINETIC.enchantment) !== 2)
        return;
    const lore = feet.getRawLore();
    if (!lore.some(line => line.text === oldTestLore) || lore.some(line => line.text?.startsWith('WV-IP:')))
        return;
    const plain = feet.getLore();
    feet.setLore(lore.map((line, i) => line.text === oldTestLore ? testLore : line.text === plain[i] ? line.text : line));
}
export function landingDamage(damage, start, peak, landing, height) {
    const fall = Math.max(0, peak - landing);
    const covered = Math.min(height, Math.max(0, peak - start));
    const ordinary = Math.max(0, Math.ceil(fall - .01) - 3);
    const excess = Math.max(0, Math.ceil(fall - covered - .01) - 3);
    return ordinary > 0 ? damage * excess / ordinary : 0;
}
export function registerKineticLeap() {
    const armed = new Map(), flights = new Map(), clock = new AbilityClock();
    // A potion/beacon supplied while the boots are armed owns its own lifetime.
    // Including lower amplifiers here avoids removing effects hidden underneath a stronger boost.
    const writing = new Set();
    world.beforeEvents.effectAdd.subscribe(e => {
        if ((e.effectType === 'minecraft:jump_boost' || e.effectType === KINETIC.effect) && !writing.has(e.entity.id))
            armed.delete(e.entity.id);
    });
    function forget(id) { armed.delete(id); flights.delete(id); }
    function release(p, lease) {
        armed.delete(p.id);
        const effect = p.getEffect(KINETIC.effect);
        if (effect && effect.amplifier === KINETIC.amplifiers[lease.level - 1] && effect.duration <= lease.expiresTick - system.currentTick + 1)
            p.removeEffect(KINETIC.effect);
    }
    world.afterEvents.playerLeave.subscribe(e => forget(e.playerId));
    world.afterEvents.playerDimensionChange.subscribe(({ player }) => {
        const lease = armed.get(player.id);
        if (lease && travelBlocked(player.dimension.id))
            release(player, lease);
        forget(player.id);
    });
    world.afterEvents.entityDie.subscribe(e => { if (e.deadEntity instanceof Player)
        forget(e.deadEntity.id); });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.cancel || e.damage <= 0 || e.damageSource.cause !== EntityDamageCause.fall || !(e.hurtEntity instanceof Player))
            return;
        const p = e.hurtEntity, f = flights.get(p.id);
        if (!f || f.dimension !== p.dimension.id)
            return;
        flights.delete(p.id);
        if (Math.abs(p.location.y - f.last) > 4)
            return;
        const damage = landingDamage(e.damage, f.start, f.peak, p.location.y, f.height);
        if (damage === 0)
            e.cancel = true;
        else
            e.damage = damage;
    });
    system.runInterval(() => {
        const tick = system.currentTick;
        for (const p of tickPlayers())
            try {
                if (!p.isValid)
                    continue;
                if (tick % 20 === 0)
                    updateWornTestBoots(p);
                const id = p.id, lease = armed.get(id), flight = flights.get(id);
                if (!lease && !flight && (!p.isSprinting || p.isSneaking || !p.isOnGround))
                    continue;
                if (travelBlocked(p.dimension.id) || p.isFlying || p.isGliding || p.isClimbing || p.isInWater || p.getComponent('minecraft:riding') ||
                    p.getGameMode() === GameMode.Spectator) {
                    if (lease)
                        release(p, lease);
                    forget(id);
                    continue;
                }
                const y = p.location.y, dimension = p.dimension.id;
                if (flight) {
                    if (dimension !== flight.dimension || Math.abs(y - flight.last) > 4 || flight.touched !== undefined && tick > flight.touched) {
                        flights.delete(id);
                    }
                    else {
                        flight.peak = Math.max(flight.peak, y);
                        flight.last = y;
                        if (p.isOnGround)
                            flight.touched ??= tick;
                    }
                }
                if (!p.isOnGround) {
                    if (!lease)
                        continue;
                    // The vanilla jump has already launched. Only account for it; never write velocity or position.
                    const rise = y - lease.floor;
                    const speed = p.getVelocity().y;
                    const nativeLaunch = .42 + .1 * (KINETIC.amplifiers[lease.level - 1] + 1);
                    const hasJumpInput = p.isJumping || Math.abs(speed - nativeLaunch) < .015;
                    if (lease.dimension === dimension && rise > 0 && rise <= nativeLaunch + .03 && hasJumpInput) {
                        const now = clock.now(Date.now());
                        if (remainingCooldown(p.getDynamicProperty(KINETIC.cooldown), now) === 0) {
                            reserveCooldown(p, KINETIC.cooldown, now, KINETIC.cooldownMs);
                            flights.set(id, { dimension, start: lease.floor, peak: y, last: y, height: KINETIC.fallAllowance[lease.level - 1] });
                        }
                    }
                    release(p, lease);
                    continue;
                }
                if (!p.isSprinting || p.isSneaking) {
                    if (lease)
                        release(p, lease);
                    continue;
                }
                const boots = p.getComponent('minecraft:equippable')?.getEquipment(EquipmentSlot.Feet);
                const level = boots?.getDynamicProperty(KINETIC.enchantment);
                if (!boots?.typeId.endsWith('_boots') || (level !== 1 && level !== 2) ||
                    remainingCooldown(p.getDynamicProperty(KINETIC.cooldown), clock.now(Date.now())) > 0) {
                    if (lease)
                        release(p, lease);
                    continue;
                }
                if (lease && lease.level !== level)
                    release(p, lease);
                const effect = p.getEffect(KINETIC.effect), own = armed.get(id);
                const amp = KINETIC.amplifiers[level - 1];
                if (effect && (!own || effect.amplifier !== amp || effect.duration > own.expiresTick - tick + 1)) {
                    armed.delete(id);
                    continue;
                }
                if (effect && own && effect.duration > 3) {
                    own.floor = y;
                    continue;
                }
                writing.add(id);
                try {
                    if (p.addEffect(KINETIC.effect, KINETIC.effectTicks, { amplifier: amp, showParticles: false }))
                        armed.set(id, { dimension, floor: y, level, expiresTick: tick + KINETIC.effectTicks });
                }
                finally {
                    writing.delete(id);
                }
            }
            catch { /* La actualización de un jugador no detiene las demás; el efecto vence solo. */ }
    }, 1);
}
/** Botas desechables del ensayo. El jugador las equipa por su cuenta. */
export function giveKineticTestBoots(player) {
    const bag = player.getComponent('minecraft:inventory')?.container;
    if (!bag || bag.emptySlotsCount < 1)
        throw Error('Deja una ranura libre para recibir las botas de prueba.');
    const boots = new ItemStack('minecraft:leather_boots');
    boots.nameTag = testName;
    boots.setDynamicProperty(KINETIC.enchantment, 2);
    boots.setLore(['§7Esprinta y salta desde suelo firme.', testLore]);
    if (bag.addItem(boots))
        throw Error('No se pudieron entregar las botas de prueba.');
    player.sendMessage('Botas de Impulso Cinético II en tu inventario. Equípalas y salta mientras esprintas.');
}
