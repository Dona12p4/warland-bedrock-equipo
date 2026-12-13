import { ultimateByFieldEnabled, ultimateModeGeneration } from "./UltimateMode.js";
import { canReceivePull, contactTeam, fieldDiscCaught, fieldDiscPickedUp, fieldThrowAllowed, groundPullAvailable, livePull, rememberUltimateGroundPull, tickFieldReceptions, ultimateThrowContext } from "./UltimateFieldPlay.js";
import { DISC_POSSESSION, hasDiscSpace } from "./DiscHolder.js";
import { establishFieldPivot } from "./UltimateFieldPivot.js";
import { ultimateNotice } from "./UltimateFieldData.js";
import { ActionBar } from "../core/ActionBar.js";
import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import { onFlyingCatch, onDiscPickedUp, onDiscLanded, tickPendingScores } from "./Scoring.js";
import { teamOf } from "../core/Teams.js";
import { PowerBar } from "../core/PowerBar.js";
import { ChargeSession } from "../core/ChargeSession.js";
import { TurnCurve } from "../core/TurnCurve.js";
import { launchReservedItem } from "../core/ItemLaunch.js";
import { isDiscGround, isDiscWall, landingSurface } from "./DiscTerrain.js";
import { clearUltimatePivot, establishUltimatePivot, ultimateTravelBlocked } from "./UltimateMovement.js";
import { inUltimateMatch } from "./UltimateMatch.js";
import { findDiscPlayerContact } from "./DiscPlayerContact.js";
import { nearbyTestDummies } from "../bedrock/TestDummyTools.js";
import { detachNearbyHooks, rememberSportVelocity } from "../bedrock/SportProjectileShield.js";
const ITEM = "warland:frisbee";
const PROJECTILE = "warland:frisbee_projectile";
const COLORS = new Map([[ITEM, "blue"], ["warland:frisbee_red", "red"], ["warland:frisbee_white", "white"], ["warland:frisbee_gold", "gold"]]);
const MAX_CHARGE_TICKS = 20;
const CHARGE_RETRY_GRACE = 100;
const COOLDOWN_CATEGORY = "frisbee";
const COOLDOWN_TICKS = 12;
const PICKUP_LOCK_TICKS = 15;
const FIELD_DROP = "warland:ultimate_field_drop_v1";
const charges = new Map();
const flights = new Map();
const playerPickupCooldown = new Map();
const shownHelp = new Set();
// An initialized, empty entity slot means this disc has already been transferred.
const STOCKED = "warland:disc_container_initialized_v1";
const emptySources = new Map();
function showCooldown(player) {
    try {
        player.startItemCooldown(COOLDOWN_CATEGORY, COOLDOWN_TICKS);
    }
    catch { }
}
export function discChargeActive(player) {
    return charges.has(player.id);
}
function afterDiscDelivery(player, possession, activatePivot = true) {
    charges.delete(player.id);
    try {
        ActionBar.show(player, "");
    }
    catch { }
    const unlockTick = system.currentTick + PICKUP_LOCK_TICKS;
    playerPickupCooldown.set(player.id, unlockTick);
    system.runTimeout(() => {
        if (playerPickupCooldown.get(player.id) === unlockTick)
            playerPickupCooldown.delete(player.id);
    }, PICKUP_LOCK_TICKS);
    if (activatePivot) {
        if (possession)
            establishFieldPivot(player, possession);
        else
            establishUltimatePivot(player);
    }
    showCooldown(player);
}
function giveDisc(player, color = "blue") {
    const id = color === "blue" ? ITEM : `warland:frisbee_${color}`;
    const stack = new ItemStack(id, 1);
    const inventory = player.getComponent("minecraft:inventory")?.container;
    const leftover = inventory?.addItem(stack);
    if (!inventory || leftover)
        player.dimension.spawnItem(leftover ?? stack, player.location);
    const delivered = !!inventory && !leftover;
    afterDiscDelivery(player, undefined, delivered);
    return delivered;
}
function removeEmptySource(source) {
    const id = source.id;
    try {
        if (source.isValid())
            source.remove();
        emptySources.delete(id);
    }
    catch {
        if (source.isValid())
            emptySources.set(id, source);
        else
            emptySources.delete(id);
    }
}
function alreadyTransferred(source) {
    if (source.getDynamicProperty(STOCKED) !== true)
        return false;
    const stock = source.getComponent("minecraft:inventory")?.container;
    if (!stock)
        throw Error("Inventario del disco no disponible");
    if (stock.getItem(0))
        return false;
    removeEmptySource(source);
    return true;
}
function receiveFieldDisc(source, player, color, token, delivered) {
    try {
        const inventory = player.getComponent("minecraft:inventory")?.container;
        const stock = source.getComponent("minecraft:inventory")?.container;
        if (!inventory || !stock || alreadyTransferred(source))
            return;
        let slot = 0;
        while (slot < inventory.size && inventory.getItem(slot))
            slot++;
        if (slot === inventory.size)
            return;
        // Initialize at most once, including retries of a partially completed initialization.
        let item = stock.getItem(0);
        if (!item) {
            item = new ItemStack(color === "blue" ? ITEM : `warland:frisbee_${color}`, 1);
            item.setDynamicProperty(DISC_POSSESSION, token);
            stock.setItem(0, item);
        }
        const possession = item.getDynamicProperty(DISC_POSSESSION);
        if (typeof possession !== "string")
            throw Error("Disco sin identificador");
        if (source.getDynamicProperty(STOCKED) !== true) {
            source.setDynamicProperty(STOCKED, true);
            if (source.getDynamicProperty(STOCKED) !== true)
                return;
        }
        // Bedrock moves the existing item. Even if the call throws after moving it,
        // a reload sees an initialized empty source and can never issue another copy.
        try {
            stock.moveItem(0, slot, inventory);
        }
        catch {
            if (stock.getItem(0))
                return;
        }
        removeEmptySource(source);
        afterDiscDelivery(player, possession);
        delivered(possession);
    }
    catch {
        try {
            player.sendMessage("§eNo se pudo confirmar la entrega. Comprueba tu inventario.");
        }
        catch { }
    }
}
world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
    const color = COLORS.get(itemStack.typeId);
    if (!color)
        return;
    if (system.currentTick < (playerPickupCooldown.get(source.id) ?? 0))
        return;
    if (ultimateTravelBlocked(source)) {
        try {
            ActionBar.show(source, "§cVuelve al pivote para lanzar");
        }
        catch { }
        return;
    }
    playerPickupCooldown.delete(source.id);
    const active = charges.get(source.id);
    if (active && active.generation === ultimateModeGeneration() && active.color === color && active.slot === source.selectedSlotIndex)
        return;
    const yaw = source.getRotation().y;
    charges.set(source.id, { player: source, color, slot: source.selectedSlotIndex, generation: ultimateModeGeneration(), session: new ChargeSession(system.currentTick, MAX_CHARGE_TICKS), curve: new TurnCurve(yaw), displayed: 0 });
    if (!shownHelp.has(source.id)) {
        shownHelp.add(source.id);
        try {
            source.sendMessage("§bUltimate: §fMantén usar para cargar (clic derecho o pantalla); agáchate para un martillo y gira la cámara para curvar. Atrapa un pase en la zona de penalti para anotar.");
        }
        catch { }
    }
    try {
        ActionBar.show(source, PowerBar.render("Potencia", "§b", 0, "§f0%"));
    }
    catch { }
});
world.beforeEvents.itemUse.subscribe(event => {
    if (COLORS.has(event.itemStack.typeId) && system.currentTick < (playerPickupCooldown.get(event.source.id) ?? 0))
        event.cancel = true;
});
world.afterEvents.itemReleaseUse.subscribe(({ source, itemStack }) => {
    const charge = charges.get(source.id);
    if (!charge || (itemStack && COLORS.get(itemStack.typeId) !== charge.color))
        return;
    if (system.currentTick < (playerPickupCooldown.get(source.id) ?? 0)) {
        charges.delete(source.id);
        return;
    }
    const elapsed = charge.session.release(system.currentTick);
    tryLaunchCharge(charge, elapsed);
});
function tryLaunchCharge(charge, elapsed) {
    if (charge.generation !== ultimateModeGeneration()) {
        charges.delete(charge.player.id);
        return true;
    }
    if (ultimateTravelBlocked(charge.player)) {
        charges.delete(charge.player.id);
        try {
            ActionBar.show(charge.player, "§cVuelve al pivote para lanzar");
        }
        catch { }
        return true; // The attempt was handled; do not retry or consume the disc.
    }
    if (ultimateByFieldEnabled() && !fieldThrowAllowed(charge.player)) {
        charges.delete(charge.player.id);
        return true;
    }
    try {
        if (!launch(charge.player, elapsed, charge, charge.color))
            return false;
    }
    catch (error) {
        if (system.currentTick >= (charge.nextErrorLog ?? 0)) {
            charge.nextErrorLog = system.currentTick + 100;
            console.warn(`[Warland Ultimate] Lanzamiento pendiente: ${error}`);
        }
        return false;
    }
    charges.delete(charge.player.id);
    if (ultimateByFieldEnabled() || inUltimateMatch(charge.player))
        clearUltimatePivot(charge.player);
    showCooldown(charge.player);
    try {
        ActionBar.show(charge.player, `§a¡Lanzado! §f${Math.min(100, Math.round(elapsed * 100 / MAX_CHARGE_TICKS))}% §7Corre para recibir el pase`);
    }
    catch { }
    return true;
}
function launch(player, chargeTicks, charge, color) {
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory)
        return false;
    const slot = charge?.slot ?? player.selectedSlotIndex;
    if (player.selectedSlotIndex !== slot)
        return false;
    const held = inventory?.getItem(slot) ?? player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
    const expectedItem = color === "blue" ? ITEM : `warland:frisbee_${color}`;
    if (held?.typeId !== expectedItem)
        return false;
    const view = player.getViewDirection();
    const head = player.getHeadLocation();
    const origin = player.location;
    const launchedAt = { x: head.x + view.x * 0.8, y: head.y + view.y * 0.8, z: head.z + view.z * 0.8 };
    const sneaking = player.isSneaking;
    const ratio = Math.max(0.2, Math.min(1, chargeTicks / MAX_CHARGE_TICKS));
    const power = 1.45 * ratio;
    let official;
    if (ultimateByFieldEnabled()) {
        try {
            official = ultimateThrowContext(player);
        }
        catch {
            try {
                player.sendMessage("§eUltimate: no se verificó el partido. Lanzamiento de práctica.");
            }
            catch { }
        }
    }
    const generation = ultimateModeGeneration();
    const projectile = launchReservedItem(player, inventory, slot, held, remember => {
        const entity = player.dimension.spawnEntity(PROJECTILE, launchedAt);
        remember(entity);
        entity.triggerEvent(`warland:set_${color}`);
        entity.clearVelocity();
        const vertical = Math.min(view.y * power + (sneaking ? 0.72 : 0), sneaking ? 1.08 : 0.86);
        entity.applyImpulse({ x: view.x * power, y: vertical, z: view.z * power });
        return entity;
    });
    const curve = charge.curve.strength(player.getRotation().y);
    const horizontal = Math.hypot(view.x, view.z) || 1;
    const right = { x: -view.z / horizontal, z: view.x / horizontal };
    flights.set(projectile.id, { entity: projectile, generation, official, resolveTeam: official ? actor => contactTeam(actor, official) : undefined, owner: player.id, team: official?.thrower.team ?? teamOf(player), color, ticks: 0, curve, right, hammer: sneaking, bounced: false,
        origin: { x: origin.x, y: origin.y, z: origin.z }, previous: launchedAt, deflected: false });
    if (official?.pull)
        ultimateNotice(official, `§b${player.name} saca. Recibe ${official.pull === "red" ? "Azul" : "Rojo"}.`);
    rememberSportVelocity(projectile);
    try {
        player.dimension.playSound("warland.sport.disc_throw", launchedAt, { volume: 0.55 + ratio * 0.25 });
    }
    catch { }
    return true;
}
world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
    if (itemStack?.typeId && COLORS.has(itemStack.typeId)) {
        const charge = charges.get(source.id);
        if (charge && COLORS.get(itemStack.typeId) === charge.color) {
            const elapsed = charge.session.release(system.currentTick);
            tryLaunchCharge(charge, elapsed);
        }
    }
});
world.afterEvents.itemCompleteUse?.subscribe(({ source, itemStack }) => {
    const charge = charges.get(source.id);
    if (!charge || COLORS.get(itemStack?.typeId) !== charge.color)
        return;
    tryLaunchCharge(charge, charge.session.actionTicks(system.currentTick));
});
system.runInterval(() => {
    for (const [id, source] of emptySources) {
        if (source.isValid())
            removeEmptySource(source);
        else
            emptySources.delete(id);
    }
    for (const [id, charge] of charges) {
        try {
            if (!charge.player.isValid() || charge.generation !== ultimateModeGeneration()) {
                charges.delete(id);
                continue;
            }
            if (ultimateTravelBlocked(charge.player)) {
                charges.delete(id);
                ActionBar.show(charge.player, "§cVuelve al pivote para lanzar");
                continue;
            }
            const age = charge.session.clock.elapsed(system.currentTick);
            if (charge.session.ready(system.currentTick)) {
                if (!tryLaunchCharge(charge, charge.session.actionTicks(system.currentTick)) && age > MAX_CHARGE_TICKS + CHARGE_RETRY_GRACE) {
                    charges.delete(id);
                    ActionBar.show(charge.player, "§cNo se pudo lanzar; vuelve a intentar");
                }
                continue;
            }
            const held = age % 2 === 0 ? charge.player.getComponent("minecraft:inventory")?.container?.getItem(charge.slot) : undefined;
            if (age % 2 === 0 && (charge.player.selectedSlotIndex !== charge.slot || (held && COLORS.get(held.typeId) !== charge.color))) {
                charges.delete(id);
                ActionBar.show(charge.player, "");
                continue;
            }
            charge.curve.observe(charge.player.getRotation().y);
            const filled = PowerBar.steps(age, MAX_CHARGE_TICKS);
            if (filled !== charge.displayed) {
                charge.displayed = filled;
                const mode = charge.player.isSneaking ? "§dMartillo" : Math.abs(charge.curve.turn) > 5 ? "§eCurva" : "§bRecto";
                ActionBar.show(charge.player, PowerBar.render("Potencia", "§b", filled, `${mode} §f${Math.floor(age * 100 / MAX_CHARGE_TICKS)}%`));
            }
        }
        catch {
            charges.delete(id);
        }
    }
    for (const [id, flight] of flights) {
        const disc = flight.entity;
        try {
            if (!disc.isValid()) {
                flights.delete(id);
                continue;
            }
            if (alreadyTransferred(disc)) {
                flights.delete(id);
                continue;
            }
            if (flight.generation !== ultimateModeGeneration()) {
                delete flight.official;
                delete flight.resolveTeam;
                flight.team = null;
            }
            detachNearbyHooks(disc);
            flight.ticks++;
            const p = disc.location;
            let v = disc.getVelocity();
            const dim = disc.dimension;
            const previous = flight.previous;
            const midpoint = { x: (previous.x + p.x) / 2, y: (previous.y + p.y) / 2, z: (previous.z + p.z) / 2 };
            const radius = Math.hypot(p.x - previous.x, p.y - previous.y, p.z - previous.z) / 2 + 2.8;
            const pull = flight.official;
            const reserved = !!pull?.pull && livePull(pull);
            const pullReceiver = pull?.pull ? (player) => reserved && canReceivePull(pull, player) && hasDiscSpace(player) : undefined;
            const contact = findDiscPlayerContact(previous, p, dim.getPlayers({ location: midpoint, maxDistance: radius }), { ...flight, pullReceiver }, nearbyTestDummies(dim, midpoint, radius));
            flight.previous = { x: p.x, y: p.y, z: p.z };
            if (contact?.kind === "catch" && contact.dummy) {
                // Keep the original entity: it falls and uses the existing ground-pickup path.
                disc.teleport(contact.point);
                disc.clearVelocity();
                flight.previous = contact.point;
                flight.bounced = true;
                flight.deflected = true;
                flight.hammer = false;
                flight.ignoredPlayer = contact.player.id;
                flight.ignoreUntil = flight.ticks + 40;
                try {
                    world.getAllPlayers().find(player => player.id === flight.owner)?.sendMessage("§ePrueba con dummy: recepción simulada; el disco caerá sin sumar puntos.");
                }
                catch { }
                continue;
            }
            if (contact?.kind === "catch") {
                const receiver = contact.player;
                const completed = (possession, delivered = true) => {
                    flights.delete(id);
                    try {
                        ActionBar.show(receiver, "§a¡Recepción! §fPasa a un compañero");
                    }
                    catch { }
                    let pointFeedback = false;
                    if (flight.generation === ultimateModeGeneration()) {
                        if (possession && ultimateByFieldEnabled()) {
                            pointFeedback = fieldDiscCaught(flight.official, receiver, true, flight.deflected || !flight.official?.pull && flight.bounced, possession, receiver.isOnGround === false);
                        }
                        else if (!possession)
                            pointFeedback = onFlyingCatch(flight, receiver);
                    }
                    if (delivered && !pointFeedback) {
                        try {
                            receiver.playSound("warland.preview.catch", { volume: 0.7 });
                        }
                        catch { }
                    }
                };
                if (ultimateByFieldEnabled()) {
                    if (hasDiscSpace(receiver)) {
                        const possession = `flight:${id}:${flight.official?.operation ?? flight.generation}`;
                        receiveFieldDisc(disc, receiver, flight.color, possession, completed);
                        continue;
                    }
                }
                else {
                    disc.remove();
                    const delivered = giveDisc(receiver, flight.color);
                    completed(undefined, delivered);
                    continue;
                }
            }
            if (contact?.kind === "block") {
                // Resolve at the contact point so a fast disc does not appear beyond the defender.
                const dx = contact.point.x - contact.player.location.x, dz = contact.point.z - contact.player.location.z;
                const normalLength = Math.hypot(dx, dz);
                const incomingLength = Math.hypot(v.x, v.z) || 1;
                let nx = normalLength > 0.01 ? dx / normalLength : -v.x / incomingLength;
                let nz = normalLength > 0.01 ? dz / normalLength : -v.z / incomingLength;
                if (nx * v.x + nz * v.z >= 0) {
                    nx = -v.x / incomingLength;
                    nz = -v.z / incomingLength;
                }
                const force = Math.max(0.2, Math.min(0.65, incomingLength * 0.5));
                disc.teleport(contact.point);
                disc.clearVelocity();
                disc.applyImpulse({ x: nx * force, y: 0.1, z: nz * force });
                flight.previous = contact.point;
                flight.deflected = true;
                flight.hammer = false;
                flight.ignoredPlayer = contact.player.id;
                flight.ignoreUntil = flight.ticks + 10;
                if (!contact.dummy) {
                    try {
                        ActionBar.show(contact.player, "§b¡Bloqueo! §fEl disco sigue en juego");
                    }
                    catch { }
                    try {
                        contact.player.playSound("warland.preview.deflection", { volume: 0.7 });
                    }
                    catch { }
                }
                else {
                    try {
                        world.getAllPlayers().find(player => player.id === flight.owner)?.sendMessage("§ePrueba con dummy: bloqueo del disco.");
                    }
                    catch { }
                }
                continue;
            }
            // Probe ahead to detect solid walls before Bedrock's small entity hitbox clips through them.
            if (!flight.bounced && flight.ticks > 2 && Math.hypot(v.x, v.y, v.z) > 0.05) {
                const ahead = { x: p.x + v.x * 1.35, y: p.y + v.y * 1.35, z: p.z + v.z * 1.35 };
                const block = dim.getBlock({ x: Math.floor(ahead.x), y: Math.floor(ahead.y), z: Math.floor(ahead.z) });
                if (isDiscWall(block) && !isDiscGround(dim.getBlock({ x: Math.floor(ahead.x), y: Math.floor(p.y - 0.2), z: Math.floor(ahead.z) }))) {
                    v = { x: -v.x * 0.4, y: 0, z: -v.z * 0.4 };
                    flight.bounced = true;
                    flight.hammer = false;
                }
            }
            // Pick up on the floor; after a wall bounce, gravity settles the disc first.
            // Only land when the disc is close to the top of the block, not merely
            // when a block is somewhere below a still-airborne horizontal throw.
            const surfaceY = landingSurface(dim, p);
            if (surfaceY !== null && v.y <= 0.07 && flight.ticks > 4) {
                if (flight.landing === undefined)
                    flight.landing = 8;
            }
            if (flight.landing !== undefined && surfaceY === null)
                delete flight.landing;
            if (flight.landing !== undefined && surfaceY !== null) {
                if (--flight.landing > 0) {
                    disc.clearVelocity();
                    disc.applyImpulse({ x: v.x * 0.82, y: 0, z: v.z * 0.82 });
                    continue;
                }
                const groundY = surfaceY + 0.02;
                const dropped = dim.spawnEntity("warland:frisbee_dropped", { x: p.x, y: groundY, z: p.z });
                try {
                    dropped.triggerEvent(`warland:set_${flight.color}`);
                    disc.remove();
                }
                catch (error) {
                    if (disc.isValid()) {
                        dropped.remove();
                        throw error;
                    }
                }
                flights.delete(id);
                if (flight.generation !== ultimateModeGeneration() || ultimateByFieldEnabled()) {
                    try {
                        dropped.setDynamicProperty(FIELD_DROP, true);
                    }
                    catch { }
                }
                if (ultimateByFieldEnabled())
                    rememberUltimateGroundPull(dropped.id, flight.official, flight.deflected);
                onDiscLanded(flight, dim, { x: p.x, y: groundY, z: p.z });
                continue;
            }
            if (!flight.bounced && !flight.deflected) {
                const drag = flight.hammer ? 0.985 : 0.992;
                const lateral = flight.ticks <= 15 ? 0.018 * flight.curve : 0;
                const decayTicks = Math.max(0, flight.ticks - 25);
                const slowDown = Math.max(0, 0.45 - Math.hypot(v.x, v.z));
                const gravity = Math.min(0.105, 0.006 + decayTicks * 0.003 + slowDown * 0.025);
                v = { x: v.x * drag + flight.right.x * lateral, y: Math.max(-0.95, v.y * drag - gravity), z: v.z * drag + flight.right.z * lateral };
            }
            else {
                v = { x: v.x * 0.96, y: v.y - 0.045, z: v.z * 0.96 };
            }
            disc.clearVelocity();
            disc.applyImpulse(v);
            if (flight.ticks > 400) {
                disc.remove();
                flights.delete(id);
            }
        }
        catch (error) {
            // A transient block/API failure must not leave a valid disc unmanaged.
            try {
                if (!disc.isValid())
                    flights.delete(id);
                else if (system.currentTick >= (flight.nextErrorLog ?? 0)) {
                    flight.nextErrorLog = system.currentTick + 200;
                    console.warn(`[Warland Ultimate] Disc ${id}: ${error}`);
                }
            }
            catch {
                flights.delete(id);
            }
        }
        finally {
            rememberSportVelocity(disc);
        }
    }
    tickPendingScores();
    if (ultimateByFieldEnabled())
        tickFieldReceptions();
}, 1);
world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    if (target.typeId !== "warland:frisbee_dropped" || !target.isValid())
        return;
    const variant = target.getComponent("minecraft:variant")?.value ?? 0;
    const colors = ["blue", "red", "white", "gold"];
    const id = target.id, byField = ultimateByFieldEnabled();
    try {
        if (alreadyTransferred(target))
            return;
    }
    catch {
        return;
    }
    if (byField) {
        try {
            if (!groundPullAvailable(player, id))
                return;
            if (!hasDiscSpace(player)) {
                player.sendMessage("§eLibera una ranura para recoger el disco.");
                return;
            }
        }
        catch {
            player.sendMessage("§eNo se pudo verificar el disco de saque. Inténtalo de nuevo.");
            return;
        }
        const possession = `ground:${id}:${system.currentTick}`;
        const generation = ultimateModeGeneration();
        receiveFieldDisc(target, player, colors[variant] ?? "blue", possession, receivedToken => {
            if (generation === ultimateModeGeneration() && ultimateByFieldEnabled())
                fieldDiscPickedUp(player, id, true, receivedToken);
            try {
                player.playSound("random.pop", { volume: 0.6 });
            }
            catch { }
        });
        return;
    }
    let fromField = false;
    try {
        fromField = target.getDynamicProperty?.(FIELD_DROP) === true;
    }
    catch { }
    target.remove();
    giveDisc(player, colors[variant] ?? "blue");
    if (!fromField)
        onDiscPickedUp(player);
    try {
        player.playSound("random.pop", { volume: 0.6 });
    }
    catch { }
});
