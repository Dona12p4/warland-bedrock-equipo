import { ActionBar } from "../core/ActionBar.js";
import { world, system } from "@minecraft/server";
import { BALL, BALL_ITEMS, balls, trackBall } from "./SoccerPhysics.js";
import { hasBoot, kickableBall, withinKickRange } from "./SoccerPossession.js";
import { findCenterSpotNearPlayer, markOffside, registeredKeeperArea, soccerTeamOf } from "./SoccerField.js";
import { hasActiveGloves, hasGloves } from "./GoalkeeperSystem.js";
import { isPenaltyTile } from "./SoccerAreas.js";
import { isKeeperBall, keeperBallInOriginalArea } from "./KeeperBall.js";
import { PowerBar } from "../core/PowerBar.js";
import { recordSoccerTouch } from "./SoccerTouch.js";
import { teamOf } from "../core/Teams.js";
import { soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { ChargeSession } from "../core/ChargeSession.js";
import { TurnCurve } from "../core/TurnCurve.js";
import { launchReservedItem } from "../core/ItemLaunch.js";
import { rememberSportVelocity } from "../bedrock/SportProjectileShield.js";
const BOOT = "warland:soccer_boot";
const MAX_CHARGE_TICKS = 18;
const MAX_KEEPER_CHARGE_TICKS = 20;
const CHARGE_RETRY_GRACE = 100;
const MAX_KICK_FORCE = 1.12;
const charges = new Map();
const keeperCharges = new Map();
const placementTicks = new Map();
export function soccerChargeActive(player) {
    return charges.has(player.id) || keeperCharges.has(player.id);
}
function clearCharge(id, charge) {
    charges.delete(id);
    const state = balls.get(charge.ballId);
    if (state?.chargingPlayerId === id)
        state.chargingPlayerId = null;
    try {
        if (charge.player.isValid())
            ActionBar.show(charge.player, "");
    }
    catch { }
}
function placeBall(player, style, throwTicks = MAX_KEEPER_CHARGE_TICKS, throwFromHands = hasActiveGloves(player)) {
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory)
        return false;
    const slot = player.selectedSlotIndex, held = inventory.getItem(slot);
    const expected = style === "classic" ? "warland:soccer_ball" : `warland:soccer_ball_${style}`;
    if (held?.typeId !== expected || system.currentTick < (placementTicks.get(player.id) ?? 0))
        return false;
    const view = player.getViewDirection(), p = player.location;
    const activeGloves = hasActiveGloves(player);
    const keeperThrow = throwFromHands && activeGloves;
    if ((hasGloves(player) && !activeGloves) || (isKeeperBall(held) && (!activeGloves || !keeperBallInOriginalArea(held, player)))) {
        try {
            ActionBar.show(player, "§cVuelve al área donde recogiste el balón");
        }
        catch { }
        return false;
    }
    const center = activeGloves ? null : findCenterSpotNearPlayer(player);
    const horizontal = Math.hypot(view.x, view.z);
    const yaw = horizontal < 0.0001 ? player.getRotation().y * Math.PI / 180 : 0;
    const forwardX = horizontal >= 0.0001 ? view.x / horizontal : -Math.sin(yaw);
    const forwardZ = horizontal >= 0.0001 ? view.z / horizontal : Math.cos(yaw);
    let placement = center ?? { x: p.x + forwardX * 1.2, y: p.y + 0.55, z: p.z + forwardZ * 1.2 };
    if (activeGloves && !keeperThrow) {
        const inside = registeredKeeperArea(player.dimension, placement, soccerTeamOf(player, player.dimension, placement));
        if (!(inside ?? isPenaltyTile(player.dimension, { ...placement, y: p.y })) || !keeperBallInOriginalArea(held, player, placement)) {
            // Near the boundary, put it by the keeper's feet rather than outside.
            placement = { x: p.x, y: p.y + 0.32, z: p.z };
        }
    }
    launchReservedItem(player, inventory, slot, held, remember => {
        const ball = player.dimension.spawnEntity(BALL, keeperThrow
            ? { x: p.x + view.x * 0.9, y: p.y + 1.35 + view.y * 0.4, z: p.z + view.z * 0.9 }
            : placement);
        remember(ball);
        ball.triggerEvent(`warland:set_${style}`);
        trackBall(ball);
        if (keeperThrow) {
            const state = balls.get(ball.id);
            if (state) {
                state.freeUntil = system.currentTick + 18;
                state.deflectUntil = system.currentTick + 18;
                state.shotUntil = system.currentTick + 30;
                state.lastKickerId = player.id;
                state.footImmuneUntil = system.currentTick + 18;
                state.lastTouchTeam = soccerTeamOf(player, ball.dimension, ball.location);
                state.directHandThrow = { playerId: player.id, team: soccerScoringEnabled() ? state.lastTouchTeam : teamOf(player) };
            }
            const ratio = Math.max(0.2, Math.min(1, throwTicks / MAX_KEEPER_CHARGE_TICKS));
            const power = 0.45 + 0.85 * ratio;
            ball.clearVelocity();
            ball.applyImpulse({ x: view.x * power, y: Math.max(0.13, view.y * power + 0.2), z: view.z * power });
            rememberSportVelocity(ball);
            try {
                player.playSound("random.bow", { volume: 0.55, pitch: 0.85 });
            }
            catch { }
        }
        const newState = balls.get(ball.id);
        if (newState)
            recordSoccerTouch(newState, player, keeperThrow ? "keeper_throw" : "placement");
        return ball;
    }, ball => { balls.delete(ball.id); });
    const unlockTick = system.currentTick + 20;
    placementTicks.set(player.id, unlockTick);
    system.runTimeout(() => { if (placementTicks.get(player.id) === unlockTick)
        placementTicks.delete(player.id); }, 20);
    return true;
}
function finishKeeperThrow(id, charge, ticks) {
    try {
        const item = charge.player.getComponent("minecraft:inventory")?.container?.getItem(charge.slot);
        if (!hasActiveGloves(charge.player) || (item && isKeeperBall(item) && !keeperBallInOriginalArea(item, charge.player))) {
            keeperCharges.delete(id);
            ActionBar.show(charge.player, "§cVuelve al área donde recogiste el balón");
            return;
        }
        if (!placeBall(charge.player, charge.style, ticks, charge.mode === "throw"))
            return;
        keeperCharges.delete(id);
        ActionBar.show(charge.player, charge.mode === "place" ? "§aBalón colocado" : `§a¡Saque! §f${Math.min(100, Math.round(ticks * 100 / MAX_KEEPER_CHARGE_TICKS))}%`);
    }
    catch (error) {
        if (system.currentTick >= (charge.nextErrorLog ?? 0)) {
            charge.nextErrorLog = system.currentTick + 100;
            console.warn(`[Warland Soccer] Saque pendiente: ${error}`);
        }
    }
}
function kick(charge, ticksHeld) {
    const player = charge.player, state = balls.get(charge.ballId);
    if (!hasBoot(player) || !state?.entity.isValid() || system.currentTick < state.goalPauseUntil ||
        (state.possessorId && state.possessorId !== player.id) || !withinKickRange(player, state, 3.75))
        return false;
    const ticks = Math.min(MAX_CHARGE_TICKS, Math.max(0, ticksHeld));
    const ratio = Math.min(1, Math.max(0.2, ticks / MAX_CHARGE_TICKS));
    const quick = ticks < 6;
    // A gentler curve makes ordinary shots controllable; full charge keeps its top speed.
    const speed = quick ? 0.52 : 0.52 + (MAX_KICK_FORCE - 0.52) * ratio ** 1.5;
    const view = player.getViewDirection(), flat = Math.hypot(view.x, view.z) || 1;
    const curve = charge.finalCurve ?? charge.curve?.strength(player.getRotation().y) ?? 0;
    const bend = Math.min(1, Math.abs(curve) / 1.5);
    const rawLift = (quick ? 0.025 : Math.max(0.04, Math.min(0.18, ratio * Math.max(0, view.y) * 0.45))) + (player.isSneaking ? 0.68 : 0);
    // Keep a curved driven shot above the ground-contact threshold; otherwise
    // the rolling physics immediately cancels its lift and range.
    const lift = Math.max(!quick && bend > 0 ? 0.10 : 0, rawLift * (1 - (player.isSneaking ? 0.55 : 0.4) * bend));
    const shotSpeed = speed * (player.isSneaking ? 1.18 : 1) * (1 - 0.02 * bend);
    state.entity.clearVelocity();
    state.entity.applyImpulse({ x: view.x / flat * shotSpeed, y: lift, z: view.z / flat * shotSpeed });
    rememberSportVelocity(state.entity);
    state.directHandThrow = undefined;
    state.curve = curve ? { strength: curve, ticks: 18 } : undefined;
    state.nutmeg = { shooterId: player.id, team: soccerTeamOf(player, state.entity.dimension, state.entity.location), origin: { ...player.location }, direction: { x: view.x / flat, z: view.z / flat }, chance: 0.10 + 0.55 * ratio, roll: Math.random(), until: system.currentTick + 12 };
    state.freeUntil = system.currentTick + 10;
    // Keep the kick confirmation visible if the player immediately catches up.
    state.nextControlHintTick = system.currentTick + 35;
    state.shotUntil = system.currentTick + 50;
    state.rollFastUntil = system.currentTick + 10;
    state.lastKickerId = player.id;
    state.footImmuneUntil = system.currentTick + 8;
    state.possessorId = null;
    state.chargingPlayerId = null;
    state.lastTouchTeam = soccerTeamOf(player, state.entity.dimension, state.entity.location);
    recordSoccerTouch(state, player, "kick");
    try {
        markOffside(state, player);
    }
    catch (error) {
        console.warn(`[Warland Soccer] Offside: ${error}`);
    }
    try {
        player.startItemCooldown("soccer_kick", 7);
    }
    catch { }
    try {
        state.entity.dimension.playSound("warland.sport.ball_kick", state.entity.location, { volume: 0.50 + ratio * 0.30 });
    }
    catch { }
    return true;
}
function finishKick(id, charge, ticks) {
    try {
        if (charge.finalCurve === undefined)
            charge.finalCurve = charge.curve.strength(charge.player.getRotation().y);
        if (!kick(charge, ticks))
            return false;
    }
    catch (error) {
        if (system.currentTick >= (charge.nextErrorLog ?? 0)) {
            charge.nextErrorLog = system.currentTick + 100;
            console.warn(`[Warland Soccer] Patada pendiente: ${error}`);
        }
        return false;
    }
    clearCharge(id, charge);
    try {
        ActionBar.show(charge.player, `§a¡Patada! §f${Math.min(100, Math.round(ticks * 100 / MAX_CHARGE_TICKS))}%`);
    }
    catch { }
    return true;
}
export function registerKickEvents() {
    function startKeeperCharge(source, style) {
        const old = keeperCharges.get(source.id);
        if (old && old.slot === source.selectedSlotIndex && old.style === style) {
            return;
        }
        if (system.currentTick < (placementTicks.get(source.id) ?? 0))
            return;
        const mode = source.getViewDirection().y <= -0.45 ? "place" : "throw";
        const charge = { player: source, slot: source.selectedSlotIndex, style, session: new ChargeSession(system.currentTick, MAX_KEEPER_CHARGE_TICKS), displayed: 0, mode };
        keeperCharges.set(source.id, charge);
        if (mode === "place")
            charge.session.release(system.currentTick);
        else
            try {
                ActionBar.show(source, PowerBar.render("Saque", "§b", 0, "§f0%"));
            }
            catch { }
    }
    world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
        const style = BALL_ITEMS.get(itemStack.typeId);
        if (!style)
            return;
        if (keeperCharges.has(source.id))
            return;
        if (hasGloves(source) && !hasActiveGloves(source)) {
            try {
                ActionBar.show(source, "§cEntra en tu área para colocar el balón con guantes");
            }
            catch { }
            return;
        }
        if (isKeeperBall(itemStack) && (!hasActiveGloves(source) || !keeperBallInOriginalArea(itemStack, source))) {
            try {
                ActionBar.show(source, "§cVuelve al área donde recogiste el balón");
            }
            catch { }
            return;
        }
        if (hasActiveGloves(source)) {
            if (source.getViewDirection().y <= -0.45)
                startKeeperCharge(source, style);
        }
        else if (!isKeeperBall(itemStack))
            placeBall(source, style);
    });
    world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
        const style = BALL_ITEMS.get(itemStack.typeId);
        if (style && (hasActiveGloves(source) || isKeeperBall(itemStack))) {
            if (!hasActiveGloves(source) || !keeperBallInOriginalArea(itemStack, source)) {
                try {
                    ActionBar.show(source, "§cVuelve al área donde recogiste el balón");
                }
                catch { }
                return;
            }
            startKeeperCharge(source, style);
            return;
        }
        if (itemStack.typeId !== BOOT || !hasBoot(source))
            return;
        const state = kickableBall(source, 3.0);
        if (!state) {
            try {
                ActionBar.show(source, "§eAcércate al balón y míralo para patear");
            }
            catch { }
            return;
        }
        if (system.currentTick < state.freeUntil || (state.possessorId && state.possessorId !== source.id))
            return;
        const old = charges.get(source.id);
        if (old && old.ballId === state.entity.id)
            return;
        if (old)
            clearCharge(source.id, old);
        state.chargingPlayerId = source.id;
        charges.set(source.id, { player: source, ballId: state.entity.id, slot: source.selectedSlotIndex, session: new ChargeSession(system.currentTick, MAX_CHARGE_TICKS), curve: new TurnCurve(source.getRotation().y), displayed: 0 });
        try {
            ActionBar.show(source, PowerBar.render("Patada", "§a", 0, "§f0%"));
        }
        catch { }
    });
    function finishCharge({ source, itemStack }, complete = false) {
        const keeper = keeperCharges.get(source.id);
        if (keeper && (!itemStack || BALL_ITEMS.get(itemStack.typeId) === keeper.style)) {
            const ticks = complete ? keeper.session.actionTicks(system.currentTick) : keeper.session.release(system.currentTick);
            finishKeeperThrow(source.id, keeper, ticks);
        }
        const charge = charges.get(source.id);
        if (!charge || (itemStack && itemStack.typeId !== BOOT))
            return;
        const ticks = charge.session.release(system.currentTick);
        finishKick(source.id, charge, complete ? MAX_CHARGE_TICKS : ticks);
    }
    world.afterEvents.itemReleaseUse.subscribe(event => finishCharge(event));
    world.afterEvents.itemStopUse?.subscribe(event => {
        // A missing stack also occurs on dimension changes: never infer a new
        // action from it, but allow an already-started session to finish.
        if (event.itemStack)
            finishCharge(event);
    });
    world.afterEvents.itemCompleteUse?.subscribe(event => finishCharge(event, true));
}
export function tickCharges() {
    for (const [id, charge] of keeperCharges) {
        try {
            const player = charge.player, age = charge.session.clock.elapsed(system.currentTick);
            const item = player.getComponent("minecraft:inventory")?.container?.getItem(charge.slot);
            if (!player.isValid() || player.selectedSlotIndex !== charge.slot || !hasActiveGloves(player) ||
                (item && isKeeperBall(item) && !keeperBallInOriginalArea(item, player))) {
                keeperCharges.delete(id);
                try {
                    ActionBar.show(player, "§cVuelve al área donde recogiste el balón");
                }
                catch { }
                continue;
            }
            if (charge.session.ready(system.currentTick)) {
                finishKeeperThrow(id, charge, charge.session.actionTicks(system.currentTick));
                if (age > MAX_KEEPER_CHARGE_TICKS + CHARGE_RETRY_GRACE)
                    keeperCharges.delete(id);
                continue;
            }
            const filled = PowerBar.steps(age, MAX_KEEPER_CHARGE_TICKS);
            if (filled !== charge.displayed) {
                charge.displayed = filled;
                ActionBar.show(player, PowerBar.render("Saque", "§b", filled, `§f${Math.floor(age * 100 / MAX_KEEPER_CHARGE_TICKS)}%`));
            }
        }
        catch (error) {
            keeperCharges.delete(id);
            console.warn(`[Warland Soccer] Carga de portero: ${error}`);
        }
    }
    for (const [id, charge] of charges) {
        try {
            const player = charge.player, state = balls.get(charge.ballId);
            const age = charge.session.clock.elapsed(system.currentTick);
            if (!player.isValid() || player.selectedSlotIndex !== charge.slot || !state?.entity.isValid() || system.currentTick < state.goalPauseUntil ||
                (state.possessorId && state.possessorId !== id) || !withinKickRange(player, state, 3.75)) {
                clearCharge(id, charge);
                continue;
            }
            if (!hasBoot(player)) {
                if (age > MAX_CHARGE_TICKS + CHARGE_RETRY_GRACE)
                    clearCharge(id, charge);
                continue;
            }
            if (!charge.session.ready(system.currentTick))
                charge.curve.observe(player.getRotation().y);
            if (charge.session.ready(system.currentTick)) {
                finishKick(id, charge, charge.session.actionTicks(system.currentTick));
                continue;
            }
            const filled = PowerBar.steps(age, MAX_CHARGE_TICKS);
            if (filled !== charge.displayed) {
                charge.displayed = filled;
                const mode = Math.abs(charge.curve.turn) > 5 ? "§eEfecto " : "";
                ActionBar.show(player, PowerBar.render("Patada", "§a", filled, `${mode}§f${Math.floor(age * 100 / MAX_CHARGE_TICKS)}%`));
            }
        }
        catch (error) {
            if (system.currentTick - charge.session.clock.startedAt > MAX_CHARGE_TICKS + CHARGE_RETRY_GRACE)
                clearCharge(id, charge);
            else if (system.currentTick >= (charge.nextErrorLog ?? 0)) {
                charge.nextErrorLog = system.currentTick + 100;
                console.warn(`[Warland Soccer] Carga pendiente: ${error}`);
            }
        }
    }
}
