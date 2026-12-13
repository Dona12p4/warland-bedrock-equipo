import { soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { ActionBar } from "../core/ActionBar.js";
import { EquipmentSlot, system } from "@minecraft/server";
import { balls } from "./SoccerPhysics.js";
import { hasActiveGloves } from "./GoalkeeperSystem.js";
import { checkOffside, soccerTeamOf } from "./SoccerField.js";
import { recordSoccerTouch } from "./SoccerTouch.js";
const BOOT = "warland:soccer_boot";
export function hasBoot(player) {
    try {
        return player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand)?.typeId === BOOT;
    }
    catch {
        return false;
    }
}
export function withinKickRange(player, state, range) {
    const p = state.entity.location, q = player.location;
    return state.entity.dimension.id === player.dimension.id &&
        (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 <= range * range;
}
export function kickableBall(player, range) {
    let found, best = range * range;
    const q = player.location, view = player.getViewDirection();
    const length = Math.hypot(view.x, view.z) || 1;
    for (const state of balls.values()) {
        const ball = state.entity;
        if (!ball.isValid() || ball.dimension.id !== player.dimension.id)
            continue;
        const p = ball.location;
        const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
        const flat = Math.hypot(p.x - q.x, p.z - q.z);
        const facing = flat < 0.55 || ((p.x - q.x) * view.x + (p.z - q.z) * view.z) / (flat * length) >= 0.3;
        if (d < best && facing) {
            found = state;
            best = d;
        }
    }
    return found;
}
export function tickPossession(state, players, grounded, speed) {
    if (!grounded || speed >= 0.22 || system.currentTick < state.freeUntil) {
        state.possessorId = null;
        state.challenge = undefined;
        return;
    }
    const ball = state.entity, p = ball.location;
    const candidates = [];
    for (const player of players) {
        if (!hasBoot(player) || hasActiveGloves(player))
            continue;
        const q = player.location;
        if (p.y - q.y < -0.2 || p.y - q.y > 0.9)
            continue;
        const distance = Math.hypot(q.x - p.x, q.z - p.z);
        if (distance <= 1.4)
            candidates.push({ player, distance });
    }
    // Tie-break by id, independent of the order returned by the engine.
    candidates.sort((a, b) => a.distance - b.distance || a.player.id.localeCompare(b.player.id));
    const owner = candidates.find(candidate => candidate.player.id === state.possessorId);
    let field = owner?.player;
    if (!owner) {
        field = candidates.find(candidate => candidate.distance <= 1.2)?.player;
        state.challenge = undefined;
    }
    else {
        const ownerTeam = soccerTeamOf(owner.player, ball.dimension, p);
        const challenger = candidates.find(candidate => {
            if (candidate.player.id === owner.player.id || candidate.distance > 1.0 || candidate.distance + 0.18 >= owner.distance)
                return false;
            const otherTeam = soccerTeamOf(candidate.player, ball.dimension, p);
            return !ownerTeam || !otherTeam || ownerTeam !== otherTeam;
        });
        if (!challenger)
            state.challenge = undefined;
        else {
            const challenge = state.challenge;
            if (!challenge || challenge.ownerId !== owner.player.id || challenge.playerId !== challenger.player.id || challenge.lastTick !== system.currentTick - 1) {
                state.challenge = { ownerId: owner.player.id, playerId: challenger.player.id, since: system.currentTick, lastTick: system.currentTick };
            }
            else {
                challenge.lastTick = system.currentTick;
                if (system.currentTick - challenge.since >= 4) {
                    field = challenger.player;
                    state.challenge = undefined;
                }
            }
        }
    }
    if (!field) {
        state.possessorId = null;
        return;
    }
    state.curve = undefined;
    state.nutmeg = undefined;
    if (state.possessorId !== field.id) {
        const contested = !!owner && owner.player.id !== field.id;
        if (checkOffside(state, field))
            return;
        if (!soccerScoringEnabled() && state.directHandThrow?.playerId !== field.id)
            state.directHandThrow = undefined;
        state.offside = null;
        state.possessorId = field.id;
        state.lastTouchTeam = soccerTeamOf(field, ball.dimension, p);
        recordSoccerTouch(state, field, "dribble");
        state.nextDribbleTick = system.currentTick;
        if (contested && !state.chargingPlayerId) {
            try {
                ActionBar.showControl(field, ball.id, "§a¡Recuperaste el balón!");
                state.nextControlHintTick = system.currentTick + 35;
            }
            catch { }
        }
    }
    // The ball can sit below the first-person view while still under control.
    // Refresh sparingly, and never cover an active kick's power bar.
    if (!state.chargingPlayerId && system.currentTick >= (state.nextControlHintTick ?? 0)) {
        try {
            ActionBar.showControl(field, ball.id, "§aBalón bajo control");
            state.nextControlHintTick = system.currentTick + 35;
        }
        catch { }
    }
    if (system.currentTick < (state.nextDribbleTick ?? 0))
        return;
    const movement = field.getVelocity(), playerSpeed = Math.hypot(movement.x, movement.z);
    if (playerSpeed < 0.035)
        return; // Looking around or standing still cannot pull the ball.
    const fx = movement.x / playerSpeed, fz = movement.z / playerSpeed;
    const dx = p.x - field.location.x, dz = p.z - field.location.z;
    const ahead = dx * fx + dz * fz;
    if (ahead < -0.1 || Math.hypot(dx, dz) > 1.25)
        return;
    const current = ball.getVelocity();
    const forwardSpeed = current.x * fx + current.z * fz;
    const wanted = Math.min(0.18, 0.035 + playerSpeed * 0.95);
    const push = Math.min(0.065, Math.max(0, wanted - forwardSpeed));
    if (push < 0.005)
        return; // Never brake or pull a ball that is already travelling ahead.
    ball.applyImpulse({ x: fx * push, y: 0, z: fz * push });
    recordSoccerTouch(state, field, "dribble");
    state.nextDribbleTick = system.currentTick + 4;
    state.lastKickerId = field.id;
    state.footImmuneUntil = system.currentTick + 5;
}
export function tickHeaders(state, players) {
    if (system.currentTick < state.deflectUntil)
        return;
    const ball = state.entity, p = ball.location;
    for (const player of players) {
        if (hasActiveGloves(player))
            continue;
        const height = p.y - player.location.y;
        if (height <= 1.15 || height >= 2.2 || player.getVelocity().y <= 0.08)
            continue;
        const dx = p.x - player.location.x, dz = p.z - player.location.z;
        if (dx * dx + dz * dz > 1.05 * 1.05)
            continue;
        const look = player.getViewDirection();
        if (look.y <= 0.1)
            continue;
        if (dx * look.x + dz * look.z < -0.2)
            continue;
        if (checkOffside(state, player))
            return;
        if (!soccerScoringEnabled() && state.directHandThrow?.playerId !== player.id)
            state.directHandThrow = undefined;
        state.offside = null;
        ball.clearVelocity();
        ball.applyImpulse({ x: look.x * 0.9, y: 0.33, z: look.z * 0.9 });
        state.deflectUntil = system.currentTick + 10;
        state.freeUntil = system.currentTick + 8;
        state.shotUntil = system.currentTick + 30;
        state.possessorId = null;
        state.lastTouchTeam = soccerTeamOf(player, ball.dimension, p);
        recordSoccerTouch(state, player, "header");
        return;
    }
}
