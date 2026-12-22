import { actionBar } from './ActionBar.js';
import { travelBlocked, blockedTravelHint } from './MobilityPolicy.js';
import { tickPlayers } from './TickPlayers.js';
import { world, system, Player, EntityDamageCause, EntitySwingSource } from '@minecraft/server';
import { SHADOW as C, SHADOW_TEXT as T, shadowHudText, shadowHeading, sweptCells, passableForShadow, shadowMotion, shadowGroundBoost, shadowPhase } from '../equipment/ShadowStep.js';
import { AbilityClock, readCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { AttackCooldown } from '../equipment/AttackCooldown.js';
import { isCameraActive } from './Presentation.js';
const dashes = new Map(), queued = new Set(), pressed = new Map();
const feedback = new Map(), attacks = new AttackCooldown(), clock = new AbilityClock();
let registered = false;
const now = () => clock.now(Date.now());
const copy = (p) => ({ x: p.x, y: p.y, z: p.z });
const held = (p) => p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex);
function notice(p, text) { feedback.set(p.id, { until: system.currentTick + 30, text }); }
function available(p, dimension, slot) {
    try {
        return p.isValid && !travelBlocked(dimension) && p.dimension.id === dimension && p.selectedSlotIndex === slot && held(p)?.typeId === C.id &&
            (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0 && !isCameraActive(p) && !p.getComponent('minecraft:riding');
    }
    catch {
        return false;
    }
}
export function shadowPathClear(p, delta) {
    // No acelerar hacia un obstáculo del corredor. El motor resuelve la colisión
    // real de la inercia existente; este módulo nunca teletransporta al jugador.
    try {
        return sweptCells(p.getAABB(), delta).every(cell => passableForShadow(p.dimension.getBlock(cell)));
    }
    catch {
        return false;
    }
}
export function readShadowGroundBoost(p) {
    try {
        return shadowGroundBoost({ onGround: p.isOnGround, inWater: p.isInWater, flying: !!p.isFlying, gliding: !!p.isGliding,
            blocks: p.getAllBlocksStandingOn().slice(0, 17).map(block => block.typeId) });
    }
    catch {
        return false;
    }
}
function particle(p) { try {
    p.dimension.spawnParticle(C.particle, { x: p.location.x, y: p.location.y + .75, z: p.location.z });
}
catch { /* Efecto finito opcional. */ } }
function activate(p, slot, dimension) {
    if (p.isValid && p.getComponent('minecraft:riding')) {
        notice(p, T.riding);
        return;
    }
    if (!available(p, dimension, slot) || (!dashes.has(p.id) && dashes.size >= C.maxActive))
        return;
    const time = now(), phase = shadowPhase(readCooldown(p.getDynamicProperty(C.cooldownKey)), time);
    if (phase.phase === 'cooldown')
        return;
    const direction = shadowHeading(p.getRotation().y);
    if (!direction) {
        notice(p, T.blocked);
        return;
    }
    const previousHeading = phase.phase === 'active' ? dashes.get(p.id)?.direction : undefined;
    const origin = copy(p.location), boost = readShadowGroundBoost(p), motion = shadowMotion(origin, origin, direction, 0, 0, p.getVelocity(), boost, previousHeading);
    if (motion.kind === 'stop') {
        notice(p, T.interrupted);
        return;
    }
    if (!shadowPathClear(p, motion.lookahead)) {
        notice(p, T.blocked);
        return;
    }
    // Guardar el vencimiento antes de cualquier desplazamiento/efecto. No se
    // vuelve a reservar al reaparecer y no hay reembolso especulativo al cortar.
    if (phase.phase === 'ready')
        reserveCooldown(p, C.cooldownKey, time, C.windowMs + C.cooldownMs);
    const effect = p.getEffect('invisibility');
    if (!effect || effect.duration < C.invisibleTicks)
        p.addEffect('invisibility', C.invisibleTicks, { amplifier: effect?.amplifier ?? 0, showParticles: false });
    dashes.set(p.id, { player: p, dimension, slot, origin, last: copy(origin), direction, travelled: 0, ticks: 0, lastImpulse: 0, stalled: 0, lastVertical: p.getVelocity().y, coastOnly: !boost, previousHeading });
    notice(p, T.active);
}
function startNative(p, item) {
    if (!attacks.claimNativeStart(p.id, system.currentTick))
        return;
    try {
        item.getComponent('minecraft:cooldown')?.startCooldown(p);
    }
    catch { /* El guard de daño permanece. */ }
}
function cancel(id) { attacks.clearAim(id); dashes.delete(id); queued.delete(id); pressed.delete(id); feedback.delete(id); }
function update() {
    const tick = system.currentTick;
    attacks.prune(tick);
    for (const [id, d] of dashes)
        try {
            const p = d.player;
            if (!available(p, d.dimension, d.slot) || d.ticks >= C.dashTicks) {
                dashes.delete(id);
                continue;
            }
            const current = copy(p.location), velocity = p.getVelocity();
            // Un TP ajeno o un empuje grande cancela; nunca perseguir un origen remoto.
            const distance = Math.hypot(current.x - d.last.x, current.z - d.last.z);
            if (distance > 1.25 || (d.ticks > 0 && Math.abs(current.y - d.last.y - d.lastVertical) > 2)) {
                dashes.delete(id);
                notice(p, T.interrupted);
                continue;
            }
            d.travelled += distance;
            d.last = current;
            d.lastVertical = velocity.y;
            d.stalled = d.lastImpulse > .001 && distance < .001 ? d.stalled + 1 : 0;
            if (d.stalled >= 2) {
                dashes.delete(id);
                notice(p, T.blocked);
                continue;
            }
            d.coastOnly = d.coastOnly || !readShadowGroundBoost(p);
            const motion = shadowMotion(d.origin, current, d.direction, d.travelled, d.ticks, velocity, !d.coastOnly, d.previousHeading);
            if (motion.kind === 'stop') {
                dashes.delete(id);
                if (motion.reason === 'external')
                    notice(p, T.interrupted);
                continue;
            }
            if (!shadowPathClear(p, motion.lookahead)) {
                dashes.delete(id);
                notice(p, T.blocked);
                continue;
            }
            // Como PracticeDash de Sports, sumar un impulso horizontal nativo. Nunca
            // escribir posición/rotación/velocidad ni añadir fuerza vertical. Retirar
            // gradualmente el aporte deja la desaceleración y las colisiones al motor.
            d.lastImpulse = Math.hypot(motion.impulse.x, motion.impulse.z);
            if (d.lastImpulse > .001)
                p.applyImpulse(motion.impulse);
            d.ticks++;
            if ([2, 4, 6, 8].includes(d.ticks))
                particle(p);
            if (d.travelled >= C.distance - .001 || d.ticks >= C.dashTicks)
                dashes.delete(id);
        }
        catch (error) {
            dashes.delete(id);
            if (d.player.isValid)
                notice(d.player, T.failed);
            // Una advertencia por intento, nunca un bucle silencioso ni un reintento que duplique efectos.
            console.warn('[Venue/dagas] Movimiento interrumpido: ' + String(error));
        }
    if (tick % 5 !== 0)
        return;
    for (const p of tickPlayers())
        try {
            const item = held(p);
            if (item?.typeId !== C.id || travelBlocked(p.dimension.id)) {
                pressed.delete(p.id);
                feedback.delete(p.id);
                continue;
            }
            if (pressed.has(p.id) && pressed.get(p.id) !== p.selectedSlotIndex)
                pressed.delete(p.id);
            if (isCameraActive(p))
                continue;
            const result = feedback.get(p.id);
            if (result && result.until <= tick)
                feedback.delete(p.id);
            const phase = shadowPhase(readCooldown(p.getDynamicProperty(C.cooldownKey)), now());
            const hint = feedback.get(p.id)?.text;
            actionBar(p, 'weapon', phase.phase === 'active' ? `${hint && hint !== T.active ? hint : '§5Paso Umbrío · usa para repetir'} · ${phase.seconds} s` : shadowHudText(phase.seconds, feedback.get(p.id)?.text));
        }
        catch {
            try {
                actionBar(p, 'weapon', T.failed);
            }
            catch { }
        }
}
export function registerShadowDaggersComponents(registry) {
    // Mantiene el ciclo nativo usar/soltar, sin botón interactivo personalizado.
    registry.registerCustomComponent(C.component, { onUse: () => { } });
}
export function registerShadowDaggers() {
    if (registered)
        return;
    registered = true;
    world.beforeEvents.itemUse.subscribe(e => {
        if (e.cancel || e.itemStack.typeId !== C.id)
            return;
        const p = e.source;
        if (travelBlocked(p.dimension.id)) {
            e.cancel = true;
            system.run(() => blockedTravelHint(p));
            return;
        }
        if (queued.has(p.id) || pressed.has(p.id))
            return;
        const slot = p.selectedSlotIndex, dimension = p.dimension.id;
        pressed.set(p.id, slot);
        queued.add(p.id);
        system.run(() => { try {
            if (queued.has(p.id))
                activate(p, slot, dimension);
        }
        catch (error) {
            if (p.isValid)
                notice(p, T.failed);
            console.warn('[Venue/dagas] ' + String(error));
        }
        finally {
            queued.delete(p.id);
        } });
    });
    world.afterEvents.itemStopUse.subscribe(e => pressed.delete(e.source.id));
    world.afterEvents.playerSwingStart.subscribe(e => {
        if (![EntitySwingSource.Attack, EntitySwingSource.None, EntitySwingSource.Mine].includes(e.swingSource))
            return;
        const p = e.player, item = e.heldItemStack;
        if (!p.isValid || item?.typeId !== C.id)
            return;
        try {
            const cooldown = item.getComponent('minecraft:cooldown');
            if (!cooldown)
                return;
            const aimed = e.swingSource === EntitySwingSource.Attack;
            const started = attacks.trySwing(p.id, system.currentTick, cooldown.cooldownTicks, aimed ? p.selectedSlotIndex : undefined);
            if (started && !aimed)
                startNative(p, item);
        }
        catch { }
    });
    world.beforeEvents.entityHurt.subscribe(e => {
        const p = e.damageSource.damagingEntity;
        if (e.cancel || e.damage <= 0 || !(p instanceof Player) || e.damageSource.cause !== EntityDamageCause.entityAttack)
            return;
        let ours = false;
        try {
            const item = held(p);
            if (item?.typeId !== C.id)
                return;
            ours = true;
            const cooldown = item.getComponent('minecraft:cooldown');
            if (!cooldown || !attacks.tryAttack(p.id, system.currentTick, cooldown.cooldownTicks, p.selectedSlotIndex))
                e.cancel = true;
        }
        catch {
            if (ours)
                e.cancel = true;
        }
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const p = e.damageSource.damagingEntity;
        if (e.damage <= 0 || !(p instanceof Player) || e.damageSource.cause !== EntityDamageCause.entityAttack)
            return;
        try {
            const item = held(p);
            if (item?.typeId === C.id)
                startNative(p, item);
        }
        catch { }
        // Sin daño añadido ni pasiva de escudo: esta requiere la prueba de bloqueo.
    });
    world.afterEvents.playerDimensionChange.subscribe(({ player }) => {
        // Detiene el movimiento sin reiniciar el reloj de ataque ni tocar el inventario.
        dashes.delete(player.id);
        queued.delete(player.id);
        pressed.delete(player.id);
        feedback.delete(player.id);
    });
    world.afterEvents.playerLeave.subscribe(e => cancel(e.playerId));
    world.afterEvents.entityDie.subscribe(e => { if (e.deadEntity instanceof Player)
        cancel(e.deadEntity.id); });
    system.runInterval(update, 1);
}
