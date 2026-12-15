import { actionBar } from './ActionBar.js';
import { world, system, Player, GameMode, EntityDamageCause, EntitySwingSource } from '@minecraft/server';
import { EQUIPMENT as C, EQUIPMENT_TEXT as T, EQUIPMENT_UI as UI, equipmentHudText, imbuedText, drainingText, pulseResultText } from '../config/Equipment.js';
import { canAffectTarget, inCombatCone } from '../equipment/CombatPolicy.js';
import { AbilityClock, canPayLight, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { AttackCooldown } from '../equipment/AttackCooldown.js';
import { isCameraActive } from './Presentation.js';
import { pulseCast, targetEffect, chargeEffect, drainEffect, sacrificeReaction } from './EquipmentEffects.js';
import { tickPlayers } from './TickPlayers.js';
const clock = new AbilityClock();
const imbues = new Map();
const drains = new Map();
const queued = new Set(), uses = new Map(), secondary = new Set();
const attacks = new AttackCooldown(), secondaryAdmissions = new Set();
const displays = new Map(), notices = new Map();
const hudWrites = new Map();
const feedbacks = new Map();
let registered = false, sequence = 0, presentationStep = 0;
let serverProtects = () => false;
const now = () => clock.now(Date.now());
const weapon = (id) => id === C.spear || id === C.scythe;
function held(p) { return p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex); }
function warn(p, text) { const t = now(); if (t - (notices.get(p.id) ?? 0) < 1500)
    return; notices.set(p.id, t); p.sendMessage(text); }
export function equipmentCanAffect(p, e) {
    try {
        const player = e instanceof Player;
        const mode = player ? e.getGameMode() : undefined;
        const invulnerable = mode === GameMode.Creative || mode === GameMode.Spectator;
        return canAffectTarget({ valid: p.isValid && e.isValid, self: p.id === e.id, sameDimension: p.dimension.id === e.dimension.id,
            protected: isCameraActive(p) || (player && (isCameraActive(e) || world.gameRules.pvp === false || invulnerable)) || serverProtects(p, e) }).allowed;
    }
    catch {
        return false;
    }
}
function visible(dimension, from, e) {
    try {
        const to = e.getHeadLocation(), d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, length = Math.hypot(d.x, d.y, d.z);
        if (length < .01)
            return true;
        const hit = dimension.getBlockFromRay(from, { x: d.x / length, y: d.y / length, z: d.z / length }, { maxDistance: length, includeLiquidBlocks: false, includePassableBlocks: false });
        return !hit;
    }
    catch {
        return false;
    }
}
function targets(p, radius, angle, exclude) {
    const origin = p.location, head = p.getHeadLocation(), direction = p.getViewDirection(), dimension = p.dimension;
    const candidates = [];
    for (const e of dimension.getEntities({ location: origin, maxDistance: radius, closest: C.maxCandidates, excludeTypes: ['minecraft:item', 'minecraft:xp_orb'] }))
        try {
            if (!e.isValid || e.id === exclude)
                continue;
            const at = e.location;
            if (inCombatCone(origin, direction, at, radius, angle) && equipmentCanAffect(p, e) && visible(dimension, head, e))
                candidates.push({ entity: e, distance: Math.hypot(at.x - origin.x, at.y - origin.y, at.z - origin.z) });
        }
        catch { /* Una entidad descargada no cancela la selección. */ }
    return candidates.sort((a, b) => a.distance - b.distance || a.entity.id.localeCompare(b.entity.id)).map(c => c.entity);
}
function sound(p, id, pitch) { try {
    p.playSound(id, { volume: .4, pitch });
}
catch { /* Presentación opcional. */ } }
function startNativeScytheCooldown(p, item) {
    if (!attacks.claimNativeStart(p.id, system.currentTick))
        return;
    try {
        item.getComponent('minecraft:cooldown')?.startCooldown(p);
    }
    catch { /* El guard sigue vigente. */ }
}
// Los equipos Sports persisten fuera de la cancha: una etiqueta no es un partido.
// Este HUD solo escribe al sostener nuestras armas; no modifica etiquetas ajenas.
function ownsHud(p) { return !isCameraActive(p); }
function secondsLeft(p, type, time) {
    const key = type === C.spear ? C.pulse.key : C.cut.key;
    return Math.ceil(remainingCooldown(p.getDynamicProperty(key), time) / 1000);
}
function writeHud(p, item, time, left, piece) {
    const charge = imbues.get(p.id), drain = drains.get(p.id), result = feedbacks.get(p.id);
    const status = result?.type === item.typeId && result.until > time ? result.text :
        drain && drain.piece === piece ? drainingText(drain.paid) :
            charge && charge.piece === piece && charge.expires > time ? imbuedText(Math.ceil((charge.expires - time) / 1000)) : undefined;
    const text = equipmentHudText(item.typeId === C.spear, left, status);
    const changed = displays.get(p.id) !== text;
    if (changed || system.currentTick - (hudWrites.get(p.id) ?? -Infinity) >= UI.refreshTicks) {
        if (!actionBar(p, status ? 'result' : 'weapon', text))
            return false;
        displays.set(p.id, text);
        hudWrites.set(p.id, system.currentTick);
    }
    return changed;
}
function showHud(p) {
    try {
        const item = held(p);
        if (!item || !weapon(item.typeId) || !ownsHud(p))
            return false;
        const time = now();
        return writeHud(p, item, time, secondsLeft(p, item.typeId, time), item.getDynamicProperty(C.instance));
    }
    catch {
        return false;
    }
}
function feedback(p, type, text) {
    feedbacks.set(p.id, { type, text, until: now() + UI.resultMs });
    showHud(p);
}
/** Cuatro pagos confirmados. Una interrupción nunca concede carga parcial ni
 * reembolsa vida contra daños ajenos. Un callback antiguo no continúa otro drenaje. */
function drainStep(p, drain) {
    if (drains.get(drain.playerId) !== drain)
        return;
    try {
        if (!p.isValid) {
            drains.delete(drain.playerId);
            return;
        }
        const item = held(p), health = p.getComponent('minecraft:health');
        if (p.selectedSlotIndex !== drain.slot || item?.typeId !== C.scythe || item.getDynamicProperty(C.instance) !== drain.piece || isCameraActive(p)) {
            drains.delete(p.id);
            warn(p, T.drainInterrupted);
            return;
        }
        const step = C.cut.hp / C.cut.drainSteps;
        if (!health || health.currentValue <= step) {
            drains.delete(p.id);
            warn(p, T.drainUnsafe);
            return;
        }
        // Absorción no paga el sacrificio: conservar corazones dorados y efecto.
        // Creativo conserva el cargo anterior, sin forzar daño nativo invulnerable.
        const cosmetic = !!p.getEffect('absorption') || p.getGameMode() === GameMode.Creative;
        const expected = health.currentValue - step;
        if (cosmetic)
            health.setCurrentValue(expected);
        // Sin atacante: estos eventos no originan el barrido. Nunca cobrar otra vez
        // tras rechazo/cancelación del motor o un cambio de salud inesperado.
        else if (!p.applyDamage(step, { cause: EntityDamageCause.override }))
            throw Error('Sacrificio rechazado por el motor');
        if (health.currentValue !== expected)
            throw Error('Paso de sacrificio no confirmado');
        if (cosmetic)
            sacrificeReaction(p);
        drain.paid += step;
        drain.steps++;
        drainEffect(p);
        showHud(p);
        if (drain.steps === C.cut.drainSteps) {
            if (drain.paid !== C.cut.hp)
                throw Error('Sacrificio incompleto');
            drains.delete(p.id);
            imbues.set(p.id, { piece: drain.piece, expires: now() + C.cut.imbueMs });
            showHud(p);
            chargeEffect(p);
            sound(p, 'beacon.activate', .65);
        }
        else
            system.runTimeout(() => drainStep(p, drain), C.cut.drainIntervalTicks);
    }
    catch (error) {
        drains.delete(drain.playerId);
        if (p.isValid)
            warn(p, T.failed);
        console.warn('[Venue armas] ' + String(error));
    }
}
function activate(p, type, slot) {
    if (!p.isValid || p.selectedSlotIndex !== slot)
        return;
    const item = held(p), camera = isCameraActive(p);
    if (item?.typeId !== type || camera) {
        if (camera)
            warn(p, T.blocked);
        return;
    }
    const pending = drains.get(p.id);
    if (type === C.scythe && pending) {
        showHud(p);
        return;
    }
    const pulse = type === C.spear;
    if (pulse && !p.isSneaking)
        return;
    const cfg = pulse ? C.pulse : C.cut, t = now(), left = remainingCooldown(p.getDynamicProperty(cfg.key), t);
    if (left) {
        showHud(p);
        return;
    }
    const container = p.getComponent('minecraft:inventory').container;
    if (pulse) {
        const durability = item.getComponent('minecraft:durability');
        if (!durability || durability.unbreakable) {
            warn(p, T.unsupported);
            return;
        }
        if (!canPayLight(durability.damage, durability.maxDurability, durability.unbreakable)) {
            warn(p, T.lowDurability);
            return;
        }
        const chosen = targets(p, C.pulse.radius, C.pulse.angle).slice(0, C.pulse.maxTargets);
        // Reservar antes del cargo: un fallo posterior no habilita otra activa gratis.
        reserveCooldown(p, C.pulse.key, t, C.pulse.ms);
        durability.damage += C.pulse.durability;
        container.setItem(slot, item);
        const read = container.getItem(slot);
        if (read?.typeId !== type || read.getComponent('minecraft:durability')?.damage !== durability.damage)
            throw Error('Coste no confirmado');
        let reached = 0;
        const origin = p.location, head = p.getHeadLocation(), direction = p.getViewDirection(), dimension = p.dimension;
        for (const e of chosen)
            try {
                if (!equipmentCanAffect(p, e))
                    continue;
                const at = e.location;
                if (!inCombatCone(origin, direction, at, C.pulse.radius, C.pulse.angle) || !visible(dimension, head, e))
                    continue;
                const dx = at.x - origin.x, dz = at.z - origin.z, length = Math.hypot(dx, dz) || 1;
                e.applyKnockback({ x: dx / length * C.pulse.push, z: dz / length * C.pulse.push }, C.pulse.lift);
                reached++;
                if (e.addEffect('slow_falling', C.pulse.slowFallTicks, { amplifier: 0, showParticles: true }))
                    targetEffect(e, 'lift');
            }
            catch { /* Objetivo descargado; no repetir el cargo. */ }
        pulseCast(p);
        sound(p, 'beacon.activate', 1.5);
        feedback(p, type, pulseResultText(reached));
    }
    else {
        const health = p.getComponent('minecraft:health');
        if (!health || health.currentValue <= C.cut.hp) {
            warn(p, T.lowHealth);
            return;
        }
        let piece = item.getDynamicProperty(C.instance);
        if (typeof piece !== 'string' || !piece) {
            piece = `${t}:${p.id}:${++sequence}`;
            item.setDynamicProperty(C.instance, piece);
            container.setItem(slot, item);
        }
        if (container.getItem(slot)?.getDynamicProperty(C.instance) !== piece)
            throw Error('Identidad no confirmada');
        reserveCooldown(p, C.cut.key, t, C.cut.ms);
        const drain = { playerId: p.id, piece: piece, slot, paid: 0, steps: 0 };
        drains.set(p.id, drain);
        feedbacks.delete(p.id);
        showHud(p);
        system.runTimeout(() => drainStep(p, drain), C.cut.drainIntervalTicks);
    }
}
/** Daño secundario tiene contexto explícito: nunca origina otro barrido. */
function onScytheHit(p, principal, item) {
    if (!equipmentCanAffect(p, principal))
        return;
    const charge = imbues.get(p.id);
    if (charge && charge.expires > now() && item.getDynamicProperty(C.instance) === charge.piece) {
        imbues.delete(p.id);
        let applied = false;
        try {
            if (principal.addEffect('wither', C.cut.witherTicks, { amplifier: 1, showParticles: true })) {
                applied = true;
                targetEffect(principal, 'wither');
                sound(p, 'beacon.deactivate', .8);
            }
        }
        catch { /* Principal muerto/descargado: el barrido independiente continúa. */ }
        feedback(p, C.scythe, applied ? T.witherApplied : T.witherMissed);
    }
    for (const e of targets(p, C.sweep.radius, C.sweep.angle, principal.id).slice(0, C.sweep.maxSecondary)) {
        if (!equipmentCanAffect(p, e))
            continue;
        const key = p.id + ':' + e.id;
        secondary.add(key);
        secondaryAdmissions.add(key);
        try {
            if (e.applyDamage(C.sweep.damage, { cause: EntityDamageCause.entityAttack, damagingEntity: p }))
                targetEffect(e, 'sweep');
        }
        catch { /* Un blanco descargado no cancela el resto del barrido. */ }
        finally {
            secondaryAdmissions.delete(key);
            system.run(() => secondary.delete(key));
        }
    }
}
// Consulta de solo lectura para complementos superiores: golpe secundario de la Guadaña en curso.
export const isScytheSecondary = (player, target) => secondary.has(player.id + ':' + target.id);
export function registerEquipmentComponents(registry) {
    registry.registerCustomComponent('warland_venue:scythe_use', { onUse: () => { } });
}
export function registerEquipment(protection = () => false) {
    serverProtects = protection;
    if (registered)
        return;
    registered = true;
    world.beforeEvents.itemUse.subscribe(e => {
        if (e.cancel)
            return;
        const type = e.itemStack.typeId;
        if (type !== C.scythe && !(type === C.spear && e.source.isSneaking))
            return;
        // La Guadaña no tiene acción vanilla que anular: conservar el ciclo de uso/soltado.
        // La Lanza sí debe cancelar el cinético al activar el pulso.
        e.cancel = type === C.spear;
        const p = e.source, tick = system.currentTick, previous = uses.get(p.id);
        uses.set(p.id, tick);
        if (queued.has(p.id) || (previous !== undefined && tick - previous <= 5))
            return;
        const slot = p.selectedSlotIndex;
        queued.add(p.id);
        system.run(() => { try {
            activate(p, type, slot);
        }
        catch (error) {
            if (p.isValid)
                warn(p, T.failed);
            console.warn('[Venue armas] ' + String(error));
        }
        finally {
            queued.delete(p.id);
        } });
    });
    world.afterEvents.itemStopUse.subscribe(e => uses.delete(e.source.id));
    world.afterEvents.playerSwingStart.subscribe(e => {
        // None cubre movimiento sin objetivo clasificado; Mine es el intento de
        // golpe contra bloques. Interact/UseItem/Drop/Build/Event no son ataques.
        if (![EntitySwingSource.Attack, EntitySwingSource.None, EntitySwingSource.Mine].includes(e.swingSource))
            return;
        const item = e.heldItemStack, p = e.player;
        if (item?.typeId !== C.scythe || !p.isValid)
            return;
        try {
            const cooldown = item.getComponent('minecraft:cooldown');
            if (!cooldown)
                return;
            const aimed = e.swingSource === EntitySwingSource.Attack;
            const started = attacks.trySwing(p.id, system.currentTick, cooldown.cooldownTicks, aimed ? p.selectedSlotIndex : undefined);
            if (started && !aimed)
                startNativeScytheCooldown(p, item);
        }
        catch { /* La ruta de daño conserva el guard de la versión anterior. */ }
    });
    // Guard del intervalo corto. No filtra especies, mascotas ni jugadores; no cambia
    // daño/hitbox. Reservar antes del daño también cierra dos impactos en el mismo tick.
    world.beforeEvents.entityHurt.subscribe(e => {
        const p = e.damageSource.damagingEntity;
        if (e.cancel || e.damage <= 0 || !(p instanceof Player) || e.damageSource.cause !== EntityDamageCause.entityAttack)
            return;
        // Permiso de un solo consumo, solo durante applyDamage del secundario propio.
        if (secondaryAdmissions.delete(p.id + ':' + e.hurtEntity.id))
            return;
        try {
            const item = held(p);
            if (item?.typeId !== C.scythe)
                return;
            const cooldown = item.getComponent('minecraft:cooldown');
            if (!cooldown || !attacks.tryAttack(p.id, system.currentTick, cooldown.cooldownTicks, p.selectedSlotIndex))
                e.cancel = true;
        }
        catch {
            e.cancel = true;
        }
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const p = e.damageSource.damagingEntity;
        if (!(p instanceof Player) || e.damageSource.cause !== EntityDamageCause.entityAttack || e.damage <= 0 || secondary.has(p.id + ':' + e.hurtEntity.id))
            return;
        try {
            const item = held(p);
            if (item?.typeId !== C.scythe)
                return;
            // Respaldo si el daño llega antes que playerSwingStart. Nunca reinicia la
            // categoría si el movimiento ya la inició, ni prolonga el plazo por spam.
            startNativeScytheCooldown(p, item);
            onScytheHit(p, e.hurtEntity, item);
        }
        catch (error) {
            console.warn('[Venue armas] ' + String(error));
        }
    });
    world.afterEvents.playerLeave.subscribe(e => { attacks.clearAim(e.playerId); for (const map of [imbues, drains, uses, displays, hudWrites, notices, feedbacks])
        map.delete(e.playerId); queued.delete(e.playerId); });
    world.afterEvents.entityDie.subscribe(e => { if (e.deadEntity instanceof Player) {
        imbues.delete(e.deadEntity.id);
        drains.delete(e.deadEntity.id);
        feedbacks.delete(e.deadEntity.id);
    } });
    system.runInterval(() => {
        presentationStep++;
        attacks.prune(system.currentTick);
        const time = now(), expired = new Map();
        for (const [id, charge] of imbues)
            if (charge.expires <= time) {
                expired.set(id, charge.piece);
                imbues.delete(id);
            }
        for (const [id, result] of feedbacks)
            if (result.until <= time)
                feedbacks.delete(id);
        for (const p of tickPlayers())
            try {
                const item = held(p);
                if (!item || !weapon(item.typeId) || !ownsHud(p)) {
                    displays.delete(p.id);
                    hudWrites.delete(p.id);
                    feedbacks.delete(p.id);
                    continue;
                }
                if (feedbacks.get(p.id)?.type !== item.typeId)
                    feedbacks.delete(p.id);
                const piece = item.getDynamicProperty(C.instance);
                if (expired.has(p.id) && expired.get(p.id) === piece)
                    feedbacks.set(p.id, { type: C.scythe, text: T.chargeExpired, until: time + UI.resultMs });
                const spear = item.typeId === C.spear, left = secondsLeft(p, item.typeId, time);
                const charge = imbues.get(p.id), imbued = charge && piece === charge.piece;
                if (imbued && presentationStep % 2 === 0)
                    chargeEffect(p, true);
                const result = feedbacks.get(p.id);
                const previous = displays.has(p.id);
                if (writeHud(p, item, time, left, piece) && previous && left === 0 && !imbued && !result)
                    sound(p, 'random.orb', spear ? 1.5 : .8);
            }
            catch { /* Datos corruptos no conceden habilidades; no spam de HUD. */ }
    }, 5);
}
