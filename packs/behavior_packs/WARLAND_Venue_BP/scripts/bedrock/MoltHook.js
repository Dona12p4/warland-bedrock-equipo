import { showEquipmentHint } from './EquipmentHud.js';
import { travelBlocked, blockedTravelHint } from './MobilityPolicy.js';
import { wearMobilityItem } from './MobilityWear.js';
import { Direction, EntityDamageCause, GameMode, Player, system, world } from '@minecraft/server';
import { MOLT_HOOK as C, hookAtLedge, hookDestination, hookDistance, hookExtension, hookPace, hookPull, hookReach, hookTiming, tetherPose } from '../equipment/MoltHook.js';
import { AbilityClock, remainingCooldown, reserveCooldown } from '../equipment/Cooldowns.js';
import { readRiftRank } from '../core/RiftEnchantments.js';
import { isCameraActive } from './Presentation.js';
const FACES = {
    Up: { x: 0, y: 1, z: 0 }, Down: { x: 0, y: -1, z: 0 }, North: { x: 0, y: 0, z: -1 },
    South: { x: 0, y: 0, z: 1 }, West: { x: -1, y: 0, z: 0 }, East: { x: 1, y: 0, z: 0 },
};
const rayOptions = { includePassableBlocks: false, includeLiquidBlocks: false };
const notes = {
    aim: (range) => `§7Gancho de muda · apunta a un bloque sólido a 2–${range} bloques.`,
    lost: '§7Gancho de muda · anclaje perdido.',
    blocked: '§7Gancho de muda · camino bloqueado.',
    interrupted: '§7Gancho de muda · disparo interrumpido.',
    busy: '§7Gancho de muda · espera un momento.',
};
const casts = new Map();
const clock = new AbilityClock();
/** El BDS devuelve 0 en vez de 1 cuando la coordenada de la cara positiva cae
 * exactamente en el límite entero; las superficies intermedias conservan su fracción. */
export function hookHitPoint(hit) {
    const { block, face, faceLocation } = hit;
    const offset = (v, positive) => positive && v === 0 ? 1 : v;
    return { x: block.x + offset(faceLocation.x, face === Direction.East),
        y: block.y + offset(faceLocation.y, face === Direction.Up), z: block.z + offset(faceLocation.z, face === Direction.South) };
}
const sameCell = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
function holdingCast(p, c) {
    if (p.selectedSlotIndex !== c.slot)
        return false;
    const item = p.getComponent('minecraft:inventory')?.container?.getItem(c.slot);
    return c.lastCast ? !item : item?.typeId === C.item;
}
const gesture = (reel) => C.gestureCooldown + (reel ? '_' + reel : '');
function wrist(p) {
    const head = p.getHeadLocation(), f = p.getViewDirection(), yaw = p.getRotation().y * Math.PI / 180;
    // El servidor no expone el hueso de la mano del cliente. Mantener el origen
    // por delante y a la derecha; el otro extremo sí usa la cara impactada exacta.
    return { x: head.x + f.x * .60 - Math.cos(yaw) * .27, y: head.y + f.y * .60 - .30, z: head.z + f.z * .60 - Math.sin(yaw) * .27 };
}
function routeFailure(c) {
    const p = c.player, d = p.dimension, b = d.getBlock(c.cell);
    if (!b || !b.matches(c.type, c.states))
        return notes.lost;
    const head = p.getHeadLocation(), distance = hookDistance(head, c.anchor);
    if (distance > c.range + 2)
        return notes.lost;
    if (distance < .30)
        return;
    const dir = { x: (c.anchor.x - head.x) / distance, y: (c.anchor.y - head.y) / distance, z: (c.anchor.z - head.z) / distance };
    // 26.70's stable ray can truncate a fractional budget. The saved block
    // owns the anchor; the ray only determines whether the rope crosses a wall.
    const hit = d.getBlockFromRay(head, dir, { ...rayOptions, maxDistance: Math.ceil(distance) + 1 });
    if (hit && !sameCell(hit.block.location, c.cell) && hookDistance(head, hookHitPoint(hit)) < distance - .06) {
        // En el último metro el canto superior de la misma columna puede ocultar la cara
        // inferior original a la cuerda; la colisión del jugador sigue siendo nativa.
        const b = hit.block, lip = c.landing.lip;
        if (lip && distance < 3.6 && b.x === c.cell.x && b.z === c.cell.z && b.y > c.cell.y && b.y < lip.y)
            return;
        return notes.blocked;
    }
}
function removeTip(c) {
    if (c.tip?.isValid)
        c.tip.remove();
    c.tip = undefined;
}
function end(id, text) {
    const c = casts.get(id);
    if (!c)
        return;
    casts.delete(id);
    try {
        removeTip(c);
    }
    finally {
        const p = c.player;
        if (p.isValid) {
            p.startItemCooldown(gesture(c.reel), 0);
            if (text)
                showEquipmentHint(p, text);
        }
    }
}
// Un corredor de 0,62 de ancho y 1,82 de altura. Las trazas comprueban
// la colisión real de hojas, losas y escaleras sin rechazar por material.
function clearColumn(d, center, ceiling) {
    for (const [x, z] of [[-.31, -.31], [-.31, .31], [.31, -.31], [.31, .31], [0, 0]]) {
        const base = { x: center.x + x, y: center.y, z: center.z + z };
        const hit = d.getBlockFromRay(base, { x: 0, y: 1, z: 0 }, { ...rayOptions, maxDistance: Math.ceil(ceiling - base.y) + 1 });
        if (hit && hookHitPoint(hit).y < ceiling)
            return false;
    }
    return true;
}
export function hookLanding(d, hit, feet) {
    const point = hookHitPoint(hit), normal = FACES[hit.face], b = hit.block;
    const fallback = hookDestination(point, normal);
    // Buscar una repisa hasta dos bloques por encima de la cara golpeada. Una
    // plataforma flotante ajena no sirve de apoyo para el bloque enganchado.
    let highest = b.y;
    for (let y = b.y + 1; y <= b.y + 2; y++) {
        const next = d.getBlock({ x: b.x, y, z: b.z });
        if (!next || next.isAir || next.isLiquid)
            break;
        highest = y;
    }
    const center = { x: b.x + .5, y: highest + 1.01, z: b.z + .5 };
    const ray = d.getBlockFromRay(center, { x: 0, y: -1, z: 0 }, { ...rayOptions, maxDistance: 4 });
    if (!ray || ray.face !== Direction.Up || ray.block.y < b.y || ray.block.y > highest)
        return fallback;
    const top = hookHitPoint(ray), space = { ...top, y: top.y + .02 };
    const roomy = clearColumn(d, space, top.y + 2.38);
    if (!roomy && !clearColumn(d, space, top.y + 1.97))
        return fallback;
    if (hit.face === Direction.Up)
        return hookDestination(point, normal, top);
    const sides = hit.face === Direction.Down ? [FACES.West, FACES.East, FACES.North, FACES.South] : [normal];
    const edges = sides.map(n => ({ x: center.x + n.x * 1.13, y: hit.face === Direction.Down ? point.y - 2.14 : point.y + .06, z: center.z + n.z * 1.13 }))
        .sort((a, b) => hookDistance(a, feet) - hookDistance(b, feet));
    for (const edge of edges) {
        if (roomy && clearColumn(d, edge, top.y + 2.38))
            return hookDestination(point, normal, top, edge);
        if (clearColumn(d, edge, top.y + 1.97))
            return hookDestination(point, normal, top, edge, true);
    }
    return fallback;
}
function aim(p, range) {
    const hit = p.getBlockFromViewDirection({ ...rayOptions, maxDistance: range });
    if (!hit || hit.block.isLiquid || hit.block.isAir)
        return;
    const point = hookHitPoint(hit), dist = hookDistance(p.getHeadLocation(), point);
    if (dist < C.minRange || dist > range)
        return;
    return { floorCatch: hit.face === Direction.Up && p.location.y > point.y + .5, anchor: point, cell: hit.block.location, type: hit.block.typeId, states: hit.block.permutation.getAllStates(), landing: hookLanding(p.dimension, hit, p.location) };
}
function start(p) {
    if (!p.isValid || casts.has(p.id) || p.getGameMode() === GameMode.Spectator || p.getComponent('minecraft:riding') || isCameraActive(p))
        return;
    const slot = p.getComponent('minecraft:inventory')?.container?.getSlot(p.selectedSlotIndex);
    const item = slot?.getItem();
    if (!slot || item?.typeId !== C.item)
        return;
    if (travelBlocked(p.dimension.id)) {
        blockedTravelHint(p);
        return;
    }
    const now = clock.now(Date.now());
    if (remainingCooldown(p.getDynamicProperty(C.reuseKey), now) > 0)
        return;
    if (casts.size >= C.maxActive) {
        showEquipmentHint(p, notes.busy);
        return;
    }
    const range = hookReach(readRiftRank(item, 'hook_reach')), reel = readRiftRank(item, 'hook_reel'), timing = hookTiming(reel);
    let target;
    try {
        target = aim(p, range);
    }
    catch { /* Un chunk descargado o el límite del mundo pueden interrumpir el sondeo. */ }
    if (!target) {
        showEquipmentHint(p, notes.aim(range));
        return;
    }
    const lastCast = p.getGameMode() !== GameMode.Creative && wearMobilityItem(slot, item);
    if (lastCast)
        p.playSound('random.break');
    reserveCooldown(p, C.reuseKey, now, timing.end * 50);
    p.startItemCooldown(gesture(reel), timing.end);
    casts.set(p.id, { player: p, dimension: p.dimension.id, lastCast, slot: p.selectedSlotIndex, started: system.currentTick, ...target, last: p.location,
        range, reel, timing, pace: hookPace(p.location, target.landing, timing), checkedLedge: false, clearedUnder: false, clearedLip: false, pulled: false, stalled: 0 });
    // La animación del attachable también dispone del reloj del cooldown local.
    try {
        p.playAnimation('animation.warland_venue.molt_hook.cast' + (reel ? '_' + reel : ''), { controller: 'controller.animation.warland_venue.molt_hook_cast',
            stopExpression: "!q.is_item_name_any('slot.weapon.mainhand','warland_venue:molt_hook') || q.any_animation_finished", blendOutTime: .05 });
    }
    catch (error) {
        console.warn('[Venue/gancho] Animación: ' + String(error));
    }
    try {
        p.dimension.playSound('warland_venue.coastal_molt_hook_cast', p.location, { volume: .8, pitch: C.end / timing.end });
    }
    catch (error) {
        console.warn('[Venue/gancho] Sonido: ' + String(error));
    }
}
function drawTether(c, age) {
    const pose = tetherPose(wrist(c.player), c.anchor, hookExtension(age, c.timing));
    if (!pose) {
        removeTip(c);
        return;
    }
    const tip = c.tip;
    if (!tip) {
        c.tip = c.player.dimension.spawnEntity(C.tip, pose.position);
    }
    else if (tip.isValid) {
        if (hookDistance(tip.location, pose.position) > .002)
            tip.teleport(pose.position);
    }
    else {
        throw Error('Punta de gancho no disponible');
    }
    c.tip.setRotation({ x: 0, y: pose.yaw });
    c.tip.setProperty('warland_venue:fiber_length', pose.length);
    c.tip.setProperty('warland_venue:fiber_pitch', pose.pitch);
}
function update(id, c) {
    const p = c.player, age = system.currentTick - c.started, t = c.timing;
    if (!p.isValid || p.dimension.id !== c.dimension || !holdingCast(p, c) || p.getGameMode() === GameMode.Spectator ||
        p.getComponent('minecraft:riding') || isCameraActive(p) || age >= t.end) {
        end(id);
        return;
    }
    const pos = p.location, moved = hookDistance(pos, c.last);
    if (moved > Math.max(2.4, c.pace + .85)) {
        // A player already falling at terminal velocity can travel over 2.4 blocks in a tick.
        const descendingToAnchor = c.floorCatch && moved <= 4.5 && pos.y < c.last.y &&
            Math.hypot(pos.x - c.last.x, pos.z - c.last.z) < 1.2 && pos.y >= c.anchor.y - .4;
        if (!descendingToAnchor) {
            end(id, notes.lost);
            return;
        }
    }
    c.last = pos;
    if (age < t.retrieve && age % 2 === 0) {
        const failure = routeFailure(c);
        if (failure) {
            end(id, failure);
            return;
        }
    }
    if (age >= t.fire && age <= t.seated && (age <= t.latch || age >= t.retrieve || age % 2 === 0))
        drawTether(c, age);
    if (age < t.pull || age >= t.stopPull || c.pulled)
        return;
    c.stalled = age > t.pull + 3 && moved < .018 ? c.stalled + 1 : 0;
    if (c.stalled >= 6) {
        end(id, notes.blocked);
        return;
    }
    if (!c.checkedLedge && hookAtLedge(pos, c.landing, c.clearedUnder)) {
        const top = { ...c.landing.end, y: c.landing.end.y - .12 };
        const support = p.dimension.getBlockFromRay({ ...top, y: top.y + .36 }, { x: 0, y: -1, z: 0 }, { ...rayOptions, maxDistance: 1 });
        if (!support || support.face !== Direction.Up || Math.abs(hookHitPoint(support).y - top.y) > .06 ||
            !clearColumn(p.dimension, { ...top, y: top.y + .02 }, top.y + (c.landing.low ? 1.97 : 2.38))) {
            end(id, notes.blocked);
            return;
        }
        c.checkedLedge = true;
    }
    const motion = hookPull(pos, p.getVelocity(), c.landing, c.clearedLip, p.isOnGround, c.pace, c.clearedUnder);
    c.clearedUnder = motion.clearedUnder;
    c.clearedLip = motion.clearedLip;
    if (motion.impulse)
        p.applyImpulse(motion.impulse);
    else
        c.pulled = true;
}
export function registerMoltHookComponent(registry) {
    registry.registerCustomComponent(C.item, { onUse: e => start(e.source), onUseOn: e => { if (e.source instanceof Player)
            start(e.source); } });
}
function retireUnownedTip(entity) {
    if (entity.isValid && entity.typeId === C.tip && ![...casts.values()].some(c => c.tip?.id === entity.id))
        entity.remove();
}
export function registerMoltHook() {
    // Las tracciones pertenecen sólo a esta sesión. Recuperar también puntas en chunks
    // que aún no se habían cargado durante worldLoad. El temporizador BP cubre cierres abruptos.
    world.afterEvents.entityLoad.subscribe(({ entity }) => {
        if (entity.typeId === C.tip)
            system.run(() => retireUnownedTip(entity));
    });
    for (const id of ['overworld', 'nether', 'the_end']) {
        for (const tip of world.getDimension(id).getEntities({ type: C.tip }))
            retireUnownedTip(tip);
    }
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.cancel || e.damageSource.cause !== EntityDamageCause.fall || !(e.hurtEntity instanceof Player))
            return;
        const p = e.hurtEntity, c = casts.get(p.id);
        if (!c?.floorCatch || p.dimension.id !== c.dimension || !holdingCast(p, c) || system.currentTick - c.started >= c.timing.retrieve)
            return;
        const feet = p.location;
        if (Math.abs(feet.x - (c.cell.x + .5)) > .85 || Math.abs(feet.z - (c.cell.z + .5)) > .85 ||
            feet.y < c.anchor.y - .4 || feet.y > c.anchor.y + 2)
            return;
        if (routeFailure(c))
            return;
        c.floorCatch = false;
        e.cancel = true;
    });
    world.afterEvents.playerLeave.subscribe(e => end(e.playerId));
    world.afterEvents.playerDimensionChange.subscribe(e => end(e.player.id));
    world.afterEvents.entityDie.subscribe(e => { if (e.deadEntity instanceof Player)
        end(e.deadEntity.id); });
    world.afterEvents.playerHotbarSelectedSlotChange.subscribe(e => {
        const cast = casts.get(e.player.id);
        if (cast && cast.slot !== e.newSlotSelected)
            end(e.player.id);
    });
    system.runInterval(() => {
        for (const [id, c] of casts) {
            try {
                update(id, c);
            }
            catch (error) {
                end(id, notes.interrupted);
                console.warn('[Venue/gancho] ' + String(error));
            }
        }
    }, 1);
}
