import { isStadiumEditProtected, blocksStadiumPlacement } from "../bedrock/StadiumManualProtection.js";
import { ActionBar } from "../core/ActionBar.js";
import { world, system, ItemStack, BlockTypes, EquipmentSlot } from "@minecraft/server";
import { BALL, balls, trackBall, tickPhysics, tickBallCurve } from "./SoccerPhysics.js";
import { tickGoalkeeper, hasActiveGloves, hasGloves } from "./GoalkeeperSystem.js";
import { ballTouchesPenaltyArea } from "./SoccerAreas.js";
import { markKeeperBall } from "./KeeperBall.js";
import { tickHeaders, tickPossession } from "./SoccerPossession.js";
import { tickFootContact } from "./SoccerFootContact.js";
import { nearbyTestDummies } from "../bedrock/TestDummyTools.js";
import { detachNearbyHooks, rememberSportVelocity } from "../bedrock/SportProjectileShield.js";
import { invalidateUncertainContact, recordSoccerTouch } from "./SoccerTouch.js";
import { soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { registerKickEvents, tickCharges } from "./SoccerKickEngine.js";
import { tickCenterSpot, tickGoalLine, soccerGoalSegmentEnd, tickOutOfBounds, callContactFoul, isBallInsideField, isProtectedPitchBlock } from "./SoccerField.js";
import "./KeeperStatus.js";
world.afterEvents.entitySpawn.subscribe(({ entity }) => trackBall(entity));
system.runTimeout(() => {
    for (const id of ["overworld", "nether", "the_end"]) {
        try {
            for (const ball of world.getDimension(id).getEntities({ type: BALL }))
                trackBall(ball);
        }
        catch { }
    }
}, 20);
// Recover entities after a script reload or an isolated transient API error.
system.runInterval(() => {
    for (const id of ["overworld", "nether", "the_end"]) {
        try {
            for (const ball of world.getDimension(id).getEntities({ type: BALL }))
                trackBall(ball);
        }
        catch { }
    }
}, 100);
registerKickEvents();
world.beforeEvents.playerBreakBlock.subscribe(event => {
    if (isStadiumEditProtected(event.dimension, event.block.location) ||
        (!event.player.hasTag("warland_field_editor") && isProtectedPitchBlock(event.dimension, event.block.location)))
        event.cancel = true;
});
// The stable 1.18 API has no cancellable player-place event. Intercept the
// block interaction before placement, without replacing blocks or consuming items.
world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    if (blocksStadiumPlacement(event)) {
        event.cancel = true;
        return;
    }
    if (!event.itemStack || event.player.hasTag("warland_field_editor"))
        return;
    const itemId = event.itemStack.typeId;
    let blockItem = false;
    try {
        blockItem = BlockTypes.get(itemId) !== undefined;
    }
    catch { /* Unknown item. */ }
    // Some placeable items use a different identifier from their placed block.
    if (!blockItem && !/^minecraft:(?:.*_sign|.*_hanging_sign|.*_bed|.*_door|.*_banner|water_bucket|lava_bucket)$/.test(itemId))
        return;
    const offsets = {
        Down: [0, -1, 0], Up: [0, 1, 0], North: [0, 0, -1],
        South: [0, 0, 1], West: [-1, 0, 0], East: [1, 0, 0]
    };
    const offset = offsets[event.blockFace];
    if (!offset)
        return;
    const p = event.block.location, dim = event.block.dimension;
    const adjacent = { x: p.x + offset[0], y: p.y + offset[1], z: p.z + offset[2] };
    // Check the clicked position too: replaceable blocks may be placed into it.
    if (isProtectedPitchBlock(dim, p) || isProtectedPitchBlock(dim, adjacent))
        event.cancel = true;
});
// API 1.18 has no cancellable entity-hurt event; resistance prevents normal PvP damage.
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        try {
            if (isProtectedPitchBlock(player.dimension, player.location)) {
                const effect = player.getEffect("resistance");
                if (!effect || effect.amplifier < 4 || (effect.amplifier === 4 && effect.duration <= 12)) {
                    player.addEffect("resistance", 25, { amplifier: 4, showParticles: false });
                }
            }
        }
        catch { /* Player or chunk may have unloaded. */ }
    }
}, 1);
// Use/interact with an empty main hand to collect an eligible ball.
function recoverBall(player, target) {
    if (target.typeId !== BALL || !target.isValid())
        return;
    const held = player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
    if (held)
        return;
    const inField = isBallInsideField(target.dimension, target.location) !== false;
    if (inField) {
        const p = player.location, b = target.location;
        const nearby = (p.x - b.x) ** 2 + (p.y - b.y) ** 2 + (p.z - b.z) ** 2 <= 2 ** 2;
        const active = nearby && hasActiveGloves(player);
        if (!nearby || !active || !ballTouchesPenaltyArea(target.dimension, b)) {
            const message = !nearby ? "§eAcércate al balón para recogerlo" : !hasGloves(player)
                ? "§eEquipa los guantes en la mano secundaria" : !active
                ? "§eEntra en el área de portería para recoger el balón" : "§eEl balón debe estar en el área de portería";
            try {
                ActionBar.show(player, message);
            }
            catch { }
            return;
        }
    }
    const style = ["classic", "neon", "retro"][target.getComponent("minecraft:variant")?.value ?? 0] ?? "classic";
    const item = new ItemStack(style === "classic" ? "warland:soccer_ball" : `warland:soccer_ball_${style}`, 1);
    if (inField)
        markKeeperBall(item, player);
    const ballId = target.id;
    target.remove();
    balls.delete(ballId);
    const inventory = player.getComponent("minecraft:inventory")?.container;
    const leftover = inventory?.addItem(item);
    if (!inventory || leftover)
        player.dimension.spawnItem(leftover ?? item, player.location);
    try {
        player.playSound("random.pop", { volume: 0.7 });
        ActionBar.show(player, "§aBalón recogido");
    }
    catch { }
}
world.afterEvents.entityHitEntity.subscribe(({ damagingEntity, hitEntity }) => {
    if (damagingEntity.typeId !== "minecraft:player")
        return;
    if (hitEntity.typeId === BALL) {
        recoverBall(damagingEntity, hitEntity);
        return;
    }
    if (hitEntity.typeId === "minecraft:player")
        callContactFoul(damagingEntity, hitEntity, balls);
});
world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
    recoverBall(player, target);
});
system.runInterval(() => {
    tickCharges();
    for (const [id, state] of balls) {
        try {
            if (!state.entity.isValid()) {
                balls.delete(id);
                continue;
            }
            detachNearbyHooks(state.entity);
            const incoming = state.entity.getVelocity();
            const { grounded, speed } = tickPhysics(state);
            tickBallCurve(state);
            const previous = state.previousPosition ?? state.entity.location;
            const strict = soccerScoringEnabled();
            let players;
            try {
                players = state.entity.dimension.getPlayers({ location: state.entity.location, maxDistance: 4.5 });
            }
            catch (error) {
                if (!strict)
                    throw error;
                recordSoccerTouch(state, undefined, "unknown");
                tickGoalLine(state);
                continue;
            }
            let dummies;
            if (strict) {
                const position = state.entity.location;
                const midpoint = { x: (previous.x + position.x) / 2, y: (previous.y + position.y) / 2, z: (previous.z + position.z) / 2 };
                const radius = Math.hypot(position.x - previous.x, position.y - previous.y, position.z - previous.z) / 2 + 1.5;
                try {
                    dummies = nearbyTestDummies(state.entity.dimension, midpoint, radius);
                    const entities = [...state.entity.dimension.getPlayers({ location: midpoint, maxDistance: radius }), ...state.entity.dimension.getEntities({ location: midpoint, maxDistance: radius })];
                    const unique = new Map(entities.filter(entity => entity.id !== state.entity.id).map(entity => [entity.id, entity]));
                    invalidateUncertainContact(state, [...unique.values()], soccerGoalSegmentEnd(state), incoming);
                }
                catch {
                    recordSoccerTouch(state, undefined, "unknown");
                    tickGoalLine(state);
                    continue;
                }
            }
            let decided = false;
            const beforeContact = strict ? (point) => decided = tickGoalLine(state, point) : undefined;
            const save = tickGoalkeeper(state, players, speed, previous, beforeContact);
            if (save === "goal")
                continue;
            if (save === "caught") {
                balls.delete(id);
                continue;
            }
            if (save === "parried") {
                if (strict)
                    tickGoalLine(state);
                else
                    state.previousPosition = state.entity.location;
                state.previousVelocity = state.entity.getVelocity();
                continue;
            }
            if (!dummies) {
                const position = state.entity.location;
                const midpoint = { x: (previous.x + position.x) / 2, y: (previous.y + position.y) / 2, z: (previous.z + position.z) / 2 };
                const radius = Math.hypot(position.x - previous.x, position.y - previous.y, position.z - previous.z) / 2 + 1.5;
                dummies = nearbyTestDummies(state.entity.dimension, midpoint, radius);
            }
            if (tickFootContact(state, players, previous, dummies, beforeContact)) {
                if (strict && !decided)
                    tickGoalLine(state);
                if (!strict)
                    state.previousPosition = state.entity.location;
                state.previousVelocity = state.entity.getVelocity();
                continue;
            }
            if (tickGoalLine(state) && strict)
                continue;
            tickOutOfBounds(state);
            tickCenterSpot(state, grounded, speed);
            if (system.currentTick < state.goalPauseUntil)
                continue;
            tickHeaders(state, players);
            tickPossession(state, players, grounded, speed);
            state.previousVelocity = state.entity.getVelocity();
        }
        catch (error) {
            // A loaded ball must not permanently lose its physics and controls.
            if (!state.entity.isValid())
                balls.delete(id);
            else if (system.currentTick >= (state.nextErrorLog ?? 0)) {
                state.nextErrorLog = system.currentTick + 200;
                console.warn(`[Warland Soccer] Ball ${id}: ${error}`);
            }
        }
        finally {
            rememberSportVelocity(state.entity);
        }
    }
    let onlinePlayers;
    ActionBar.clearLostControls(balls, playerId => (onlinePlayers ?? (onlinePlayers = world.getAllPlayers())).find(player => player.id === playerId));
}, 1);
