import { actionBar } from './ActionBar.js';
import { world, system, Player } from '@minecraft/server';
import { BOW as C, BOW_TEXT as T, bowHudText } from '../config/HorizonBow.js';
import { advanceFlight, matchingArrow, shouldApplyAnchor, readGravity } from '../equipment/HorizonFlight.js';
import { AbilityClock, remainingCooldown, reserveCooldown, canPayLight } from '../equipment/Cooldowns.js';
import { writeConfirmed } from '../core/Persistence.js';
import { snapshotForgeItem } from './Forge.js';
import { canonical } from '../equipment/ForgePlan.js';
import { equipmentCanAffect } from './Equipment.js';
import { isCameraActive } from './Presentation.js';
import { tickPlayers } from './TickPlayers.js';
const candidates = new Map(), releases = new Map(), flights = new Map(), fields = new Map();
const feedback = new Map();
const clock = new AbilityClock();
let registered = false;
const now = () => clock.now(Date.now());
const held = (p) => p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex);
const copy = (p) => ({ x: p.x, y: p.y, z: p.z });
const projectile = (e) => e.getComponent('minecraft:projectile');
function notice(p, text) { feedback.set(p.id, { until: system.currentTick + 30, text }); }
function effect(d, id, p) { try {
    d.spawnParticle(id, p);
}
catch { /* Presentación no condiciona costes ni daño. */ } }
/** Solo revierte nuestro valor; no pisa una modificación posterior de otro addon. */
export function restoreHorizonGravity(e) {
    if (!e.isValid)
        return;
    const raw = e.getDynamicProperty(C.gravityKey);
    if (raw === undefined)
        return;
    const original = readGravity(raw), component = projectile(e);
    if (component && Math.abs(component.gravity - original * C.gravityFactor) < 1e-7)
        component.gravity = original;
    e.setDynamicProperty(C.gravityKey, undefined);
    e.removeTag(C.tag);
}
function releaseFlight(id) { const f = flights.get(id); if (!f)
    return; try {
    restoreHorizonGravity(f.entity);
}
catch { /* La marca persiste para entityLoad. */ } flights.delete(id); }
function ownerAvailable(p, dimension) { try {
    return p.isValid && p.dimension.id === dimension && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0 && !isCameraActive(p);
}
catch {
    return false;
} }
function occupied(owner) {
    if (fields.has(owner))
        return true;
    for (const f of flights.values())
        if (f.active && f.player.id === owner)
            return true;
    return false;
}
function payAnchor(r) {
    if (!r.active)
        return false;
    const p = r.player;
    if (occupied(p.id)) {
        notice(p, T.busy);
        return false;
    }
    try {
        if (remainingCooldown(p.getDynamicProperty(C.cooldownKey), now()) > 0)
            return false;
        const inventory = p.getComponent('minecraft:inventory')?.container, item = inventory?.getItem(r.slot);
        // El evento captura la pieza DESPUÉS del disparo. No cobrar un slot distinto tras cambiar de arma.
        if (!inventory || p.selectedSlotIndex !== r.slot || item?.typeId !== C.id || !sameReleasedPiece(r.item, item))
            return false;
        const wear = item.getComponent('minecraft:durability');
        if (!wear || !canPayLight(wear.damage, wear.maxDurability, wear.unbreakable, C.durabilityCost)) {
            notice(p, T.lowDurability);
            return false;
        }
        // Recarga confirmada ANTES del coste. Ante error no se reintenta ni reembolsa a ciegas.
        reserveCooldown(p, C.cooldownKey, now(), C.cooldownMs);
        wear.damage += C.durabilityCost;
        const expected = canonical(snapshotForgeItem(item));
        inventory.setItem(r.slot, item);
        if (canonical(snapshotForgeItem(inventory.getItem(r.slot))) !== expected)
            throw Error('Coste del arco no confirmado');
        return true;
    }
    catch (error) {
        notice(p, T.failed);
        console.warn('[Venue/arco] ' + String(error));
        return false;
    }
}
function sameReleasedPiece(a, b) {
    const x = snapshotForgeItem(a), y = snapshotForgeItem(b);
    if (!x || !y)
        return false;
    // Orden nativo de desgaste frente a itemReleaseUse puede diferir: tolerar solo el punto del disparo.
    const dx = x.metadata.durability, dy = y.metadata.durability;
    if (!dx || !dy || dy.damage < dx.damage || dy.damage - dx.damage > 1)
        return false;
    dx.damage = dy.damage;
    return canonical(x) === canonical(y);
}
function impactFlight(id, impact) {
    const f = flights.get(id);
    if (!f)
        return;
    // El blanco directo puede morir en este mismo impacto. El campo filtra a cada receptor vivo.
    if (f.active && ownerAvailable(f.player, f.dimension) && !fields.has(f.player.id)) {
        fields.set(f.player.id, { player: f.player, dimension: impact.dimension, position: copy(impact.position), affected: new Set(), until: system.currentTick + C.fieldTicks });
        effect(impact.dimension, C.field, impact.position);
    }
    releaseFlight(id);
}
function bind(r, c) {
    if (flights.size >= C.maxFlights || !ownerAvailable(r.player, r.dimension))
        return;
    // Un impacto inmediato conserva el evento, aunque el motor ya haya destruido la flecha.
    const component = c.entity.isValid ? projectile(c.entity) : undefined;
    const original = component?.gravity;
    if (!c.impact && (!component || original === undefined || !Number.isFinite(original) || original < 0))
        return;
    const f = { entity: c.entity, player: r.player, dimension: r.dimension, last: copy(c.origin), travelled: 0, born: system.currentTick, original: original ?? 0, reduced: false, active: false };
    if (!c.impact && component) {
        // Respaldar gravedad ANTES de tocar la flecha; entityLoad la restaura tras recarga/desconexión.
        writeConfirmed(c.entity, C.gravityKey, JSON.stringify({ schema: 1, original }));
        c.entity.addTag(C.tag);
        component.gravity = original * C.gravityFactor;
        f.reduced = true;
    }
    f.active = payAnchor(r);
    flights.set(c.id, f);
    if (c.impact)
        impactFlight(c.id, c.impact);
}
function observe(e) {
    try {
        if (e.typeId !== C.arrow || candidates.has(e.id) || flights.has(e.id) || candidates.size >= C.maxPending)
            return;
        // Owner puede publicarse al tick siguiente: conservar candidato, nunca inferir por jugador cercano.
        const owner = projectile(e)?.owner;
        if (owner && !(owner instanceof Player))
            return;
        candidates.set(e.id, { entity: e, id: e.id, owner: owner?.id ?? '', tick: system.currentTick, dimension: e.dimension.id, origin: copy(e.location) });
    }
    catch { /* Una entidad ya eliminada no se atribuye. */ }
}
function hit(event) {
    try {
        const id = event.projectile.id, impact = { dimension: event.dimension, position: copy(event.location), ...('getEntityHit' in event ? { target: event.getEntityHit().entity } : {}) };
        if (flights.has(id)) {
            impactFlight(id, impact);
            return;
        }
        const c = candidates.get(id);
        if (c) {
            c.impact = impact;
            c.owner = event.source?.id || c.owner;
        }
    }
    catch { /* Impacto sin atribución: comportamiento nativo. */ }
}
function update() {
    const tick = system.currentTick;
    for (const [id, c] of candidates)
        try {
            if (c.owner || !c.entity.isValid)
                continue;
            const owner = projectile(c.entity)?.owner;
            if (owner instanceof Player)
                c.owner = owner.id;
            else if (owner)
                candidates.delete(id);
        }
        catch { /* Aún no atribuible. */ }
    for (const [owner, r] of releases) {
        // Agrupar una ventana pequeña permite detectar ambigüedad y ambos órdenes de eventos.
        if (tick - r.tick < C.matchTicks)
            continue;
        releases.delete(owner);
        const id = matchingArrow(r, candidates.values());
        if (!id)
            continue;
        const c = candidates.get(id);
        candidates.delete(id);
        try {
            bind(r, c);
        }
        catch (error) {
            try {
                restoreHorizonGravity(c.entity);
            }
            catch { }
            console.warn('[Venue/arco] ' + String(error));
        }
    }
    for (const [id, c] of candidates)
        if (tick - c.tick > C.matchTicks * 2 + 1)
            candidates.delete(id);
    for (const [id, f] of flights)
        try {
            if (!f.entity.isValid || !ownerAvailable(f.player, f.dimension) || tick - f.born >= C.maxFlightTicks) {
                releaseFlight(id);
                continue;
            }
            const next = copy(f.entity.location), progress = advanceFlight(f.last, next, f.travelled);
            f.last = next;
            f.travelled = progress.travelled;
            if (f.reduced && !progress.reduced) {
                restoreHorizonGravity(f.entity);
                f.reduced = false;
            }
            if (tick % 4 === 0 && (f.reduced || f.active))
                effect(f.entity.dimension, C.trail, next);
            // Tras 40 bloques una flecha normal ya no necesita consultas por tick.
            if (!f.reduced && !f.active)
                flights.delete(id);
        }
        catch {
            releaseFlight(id);
        }
    if (tick % C.fieldStep === 0)
        for (const [id, f] of fields)
            try {
                if (tick >= f.until || !ownerAvailable(f.player, f.dimension.id)) {
                    fields.delete(id);
                    continue;
                }
                for (const e of f.dimension.getEntities({ location: f.position, maxDistance: C.fieldRadius, closest: C.maxTargets, excludeTypes: ['minecraft:item', 'minecraft:xp_orb', 'minecraft:arrow'] })) {
                    try {
                        if (f.affected.has(e.id) || !equipmentCanAffect(f.player, e) || !e.getComponent('minecraft:health'))
                            continue;
                        if (shouldApplyAnchor(e.getEffect('slowness'), C.fieldTicks)) {
                            e.addEffect('slowness', C.fieldTicks, { amplifier: C.slowAmplifier, showParticles: true });
                            f.affected.add(e.id);
                        }
                    }
                    catch { /* Un receptor descargado/inmune no cancela el campo de los demás. */ }
                }
                if (tick % 10 === 0)
                    effect(f.dimension, C.field, f.position);
            }
            catch {
                fields.delete(id);
            }
    if (tick % 10 === 0)
        for (const p of tickPlayers())
            try {
                if (held(p)?.typeId !== C.id || isCameraActive(p))
                    continue;
                const seconds = Math.ceil(remainingCooldown(p.getDynamicProperty(C.cooldownKey), now()) / 1000), message = feedback.get(p.id);
                if (message && message.until <= tick)
                    feedback.delete(p.id);
                actionBar(p, 'weapon', bowHudText(seconds, feedback.get(p.id)?.text ?? (fields.has(p.id) ? T.field : occupied(p.id) ? T.flight : undefined)));
            }
            catch {
                try {
                    actionBar(p, 'weapon', T.invalidCooldown);
                }
                catch { }
            }
}
function cancelOwner(id) { releases.delete(id); fields.delete(id); feedback.delete(id); for (const [arrow, f] of flights)
    if (f.player.id === id)
        releaseFlight(arrow); }
export function registerHorizonBow() {
    if (registered)
        return;
    registered = true;
    world.afterEvents.entitySpawn.subscribe(({ entity }) => observe(entity));
    world.afterEvents.itemReleaseUse.subscribe(({ source, itemStack }) => {
        if (itemStack?.typeId !== C.id || !ownerAvailable(source, source.dimension.id) || releases.size >= C.maxPending)
            return;
        releases.set(source.id, { player: source, owner: source.id, tick: system.currentTick, dimension: source.dimension.id, origin: copy(source.getHeadLocation()), slot: source.selectedSlotIndex, item: itemStack.clone(), active: source.isSneaking });
    });
    world.afterEvents.projectileHitBlock.subscribe(hit);
    world.afterEvents.projectileHitEntity.subscribe(hit);
    world.afterEvents.playerLeave.subscribe(({ playerId }) => cancelOwner(playerId));
    world.afterEvents.entityDie.subscribe(({ deadEntity }) => { if (deadEntity instanceof Player)
        cancelOwner(deadEntity.id); });
    world.afterEvents.entityLoad.subscribe(({ entity }) => { if (entity.typeId === C.arrow)
        try {
            restoreHorizonGravity(entity);
        }
        catch (error) {
            console.warn('[Venue/arco recuperación] ' + String(error));
        } });
    // Recuperar solo nuestras flechas cargadas; sin escanear flechas vanilla del mundo.
    for (const name of ['overworld', 'nether', 'the_end'])
        try {
            for (const e of world.getDimension(name).getEntities({ type: C.arrow, tags: [C.tag] }))
                restoreHorizonGravity(e);
        }
        catch { }
    system.runInterval(update, 1);
}
