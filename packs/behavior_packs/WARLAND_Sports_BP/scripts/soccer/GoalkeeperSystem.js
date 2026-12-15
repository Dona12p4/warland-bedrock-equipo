import { soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { ActionBar } from "../core/ActionBar.js";
import { EquipmentSlot, ItemStack, system } from "@minecraft/server";
import { inPenaltyArea, ballTouchesPenaltyArea } from "./SoccerAreas.js";
import { registeredKeeperArea, soccerTeamOf } from "./SoccerField.js";
import { recordSoccerTouch } from "./SoccerTouch.js";
import { markKeeperBall } from "./KeeperBall.js";
const GLOVES = "warland:goalkeeper_gloves";
const BALL_RADIUS = 0.3;
const CORE_REACH = 0.82;
const DIVE_REACH = 1.48;
export function hasGloves(player) {
    try {
        return player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Offhand)?.typeId === GLOVES;
    }
    catch {
        return false;
    }
}
export function hasActiveGloves(player) {
    if (!hasGloves(player))
        return false;
    const registered = registeredKeeperArea(player.dimension, player.location, soccerTeamOf(player));
    return registered === null ? inPenaltyArea(player) : registered;
}
function contactAlongPath(from, to, keeper) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const lengthSquared = dx * dx + dz * dz;
    const t = lengthSquared > 0.0001
        ? Math.max(0, Math.min(1, ((keeper.x - from.x) * dx + (keeper.z - from.z) * dz) / lengthSquared)) : 1;
    return { x: from.x + dx * t, y: from.y + (to.y - from.y) * t, z: from.z + dz * t, t };
}
function saveDirection(player, contact, velocity, height) {
    const q = player.location, look = player.getViewDirection();
    const length = Math.hypot(look.x, look.z) || 1;
    const forward = { x: look.x / length, z: look.z / length };
    const right = { x: -forward.z, z: forward.x };
    const lateral = (contact.x - q.x) * right.x + (contact.z - q.z) * right.z;
    const incomingSide = velocity.x * right.x + velocity.z * right.z;
    const side = Math.sign(Math.abs(lateral) > 0.08 ? lateral : incomingSide) || 1;
    const low = height < 0.6;
    return {
        x: forward.x * (low ? 0.34 : 0.54) + right.x * side * (low ? 0.28 : 0.72),
        y: low ? 0.12 : height > 1.8 ? 0.65 : 0.27,
        z: forward.z * (low ? 0.34 : 0.54) + right.z * side * (low ? 0.28 : 0.72)
    };
}
function catchBall(ball, player) {
    const style = ["classic", "neon", "retro"][ball.getComponent("minecraft:variant")?.value ?? 0] ?? "classic";
    const stack = markKeeperBall(new ItemStack(style === "classic" ? "warland:soccer_ball" : `warland:soccer_ball_${style}`, 1), player);
    const inventory = player.getComponent("minecraft:inventory")?.container;
    const leftover = inventory?.addItem(stack);
    if (!inventory || leftover)
        ball.dimension.spawnItem(leftover ?? stack, player.location);
    ball.remove();
    try {
        ActionBar.show(player, "§a¡Atajada! §fUsa el balón en la mano para sacar");
    }
    catch { }
    if (inventory && !leftover) {
        try {
            player.dimension.playSound("warland.preview.catch", player.location, { volume: 0.7 });
        }
        catch { }
    }
}
// Returns "caught", "parried", or null; only balls moving toward the keeper can be saved.
export function tickGoalkeeper(state, players, speed, previousPosition = state.entity.location, beforeContact) {
    if (system.currentTick < state.deflectUntil || system.currentTick >= state.shotUntil)
        return null;
    const ball = state.entity, current = ball.location, velocity = ball.getVelocity();
    const totalSpeed = Math.hypot(velocity.x, velocity.y, velocity.z);
    if (totalSpeed < 0.28 || speed < 0.12 && Math.abs(velocity.y) < 0.28)
        return null;
    let candidate;
    for (const player of players) {
        if (!hasActiveGloves(player))
            continue;
        const q = player.location;
        const contact = contactAlongPath(previousPosition, current, q);
        const dx = contact.x - q.x, dz = contact.z - q.z;
        const distance = Math.hypot(dx, dz);
        const height = contact.y - q.y;
        if (height < 0.08 || height > 2.42 || distance > DIVE_REACH + BALL_RADIUS)
            continue;
        if (!ballTouchesPenaltyArea(ball.dimension, contact))
            continue;
        const look = player.getViewDirection(), lookLength = Math.hypot(look.x, look.z) || 1;
        const faceX = distance < 0.2 ? previousPosition.x - q.x : dx;
        const faceZ = distance < 0.2 ? previousPosition.z - q.z : dz;
        const front = (faceX * look.x + faceZ * look.z) / lookLength;
        const movingToward = velocity.x * dx + velocity.z * dz < -0.02 || (contact.t > 0.01 && contact.t < 0.99);
        // A shot passing through the body is contact; distant or retreating balls are not.
        if (!movingToward && distance > 0.44)
            continue;
        if (front < -0.16)
            continue;
        const diving = player.isSneaking;
        const jumping = player.getVelocity().y > 0.08;
        const reach = height < 0.6 ? (diving ? 1.04 : 0.68)
            : height > 1.8 ? (jumping ? 1.15 : 0.55)
                : diving && height <= 1.25 ? DIVE_REACH : CORE_REACH;
        if (distance > reach + BALL_RADIUS * 0.35)
            continue;
        if (height > 1.8 && !jumping && distance > 0.55)
            continue;
        if (!candidate || distance < candidate.distance)
            candidate = { player, contact, distance, height };
    }
    if (!candidate)
        return null;
    const { player, contact, height } = candidate;
    if (beforeContact?.(contact))
        return "goal";
    if (!soccerScoringEnabled() && state.directHandThrow?.playerId !== player.id)
        state.directHandThrow = undefined;
    state.curve = undefined;
    state.nutmeg = undefined;
    const cleanCatch = height >= 0.6 && height <= 1.8 && totalSpeed < 1.12 && candidate.distance <= (player.isSneaking ? 1.08 : 0.72);
    if (cleanCatch) {
        catchBall(ball, player);
        return "caught";
    }
    // Put a fast ball back at its actual contact point before reflecting it.
    if (Math.hypot(current.x - contact.x, current.z - contact.z) > 0.45)
        ball.teleport({ x: contact.x, y: contact.y, z: contact.z });
    ball.clearVelocity();
    ball.applyImpulse(saveDirection(player, contact, velocity, height));
    state.freeUntil = system.currentTick + 10;
    state.deflectUntil = system.currentTick + 12;
    state.possessorId = null;
    state.offside = null;
    state.lastTouchTeam = soccerTeamOf(player, ball.dimension, contact);
    recordSoccerTouch(state, player, "keeper");
    try {
        ActionBar.show(player, "§b¡Desvío! §fEl balón sigue en juego");
    }
    catch { }
    try {
        ball.dimension.playSound("warland.preview.deflection", contact, { volume: 0.65 });
    }
    catch { }
    return "parried";
}
