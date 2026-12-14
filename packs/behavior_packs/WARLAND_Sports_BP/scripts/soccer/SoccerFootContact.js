import { soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { ActionBar } from "../core/ActionBar.js";
import { system, world } from "@minecraft/server";
import { checkOffside, soccerTeamOf } from "./SoccerField.js";
import { recordSoccerTouch, restoreNutmegTouch } from "./SoccerTouch.js";
import { dummyReceiverEnabled } from "../bedrock/TestDummyTools.js";
/** Detect a low ball crossing a player's feet, even between two ticks. */
export function tickFootContact(state, players, from, dummies = [], beforeContact) {
    const ball = state.entity, to = ball.location, currentVelocity = ball.getVelocity();
    // The engine may already have stopped the ball against a player's collision box.
    const previous = state.previousVelocity;
    const velocity = Math.hypot(currentVelocity.x, currentVelocity.z) < 0.18 && previous
        ? previous : currentVelocity;
    const speed = Math.hypot(velocity.x, velocity.z);
    if (speed < 0.18)
        return false;
    const dx = to.x - from.x, dz = to.z - from.z, length = dx * dx + dz * dz;
    const candidates = [...players.map(player => ({ player, dummy: false })), ...dummies.map(player => ({ player, dummy: true }))];
    for (const { player, dummy } of candidates) {
        if (player.id === state.lastKickerId && system.currentTick < (state.footImmuneUntil ?? 0))
            continue;
        const q = player.location;
        const t = length > 0.0001 ? Math.max(0, Math.min(1, ((q.x - from.x) * dx + (q.z - from.z) * dz) / length)) : 1;
        const contact = { x: from.x + dx * t, y: from.y + (to.y - from.y) * t, z: from.z + dz * t };
        const height = contact.y - q.y, rx = contact.x - q.x, rz = contact.z - q.z;
        const distance = Math.hypot(rx, rz);
        if (height < 0 || height > 0.65 || distance > 0.6)
            continue;
        if (velocity.x * rx + velocity.z * rz >= 0 && !(t > 0.01 && t < 0.99))
            continue;
        if (beforeContact?.(contact))
            return true;
        if (dummy && dummyReceiverEnabled(player) && soccerTeamOf(player, ball.dimension, q) === (state.lastTouchTeam ?? null)) {
            recordSoccerTouch(state, player, "dummy");
            ball.teleport(contact);
            ball.clearVelocity();
            state.nutmeg = undefined;
            state.curve = undefined;
            state.possessorId = null;
            state.freeUntil = system.currentTick + 5;
            try {
                world.getAllPlayers().find(p => p.id === state.lastKickerId)?.sendMessage("§ePrueba con dummy: balón detenido para recogerlo.");
            }
            catch { }
            return true;
        }
        if (!dummy && checkOffside(state, player))
            return true;
        const attempt = state.nutmeg, team = soccerTeamOf(player, ball.dimension, q);
        if (attempt && system.currentTick < attempt.until && attempt.shooterId !== player.id &&
            (!attempt.team || !team || attempt.team !== team) && attempt.roll < attempt.chance) {
            const sx = q.x - attempt.origin.x, sz = q.z - attempt.origin.z;
            const forward = sx * attempt.direction.x + sz * attempt.direction.z;
            const sideways = Math.abs(sx * attempt.direction.z - sz * attempt.direction.x);
            const lateral = Math.abs(rx * velocity.z - rz * velocity.x) / speed;
            if (forward > 0 && forward <= 3 && sideways <= 0.85 && lateral <= 0.3) {
                const target = { x: q.x + velocity.x / speed * 0.85, y: to.y, z: q.z + velocity.z / speed * 0.85 };
                const block = ball.dimension.getBlock({ x: Math.floor(target.x), y: Math.floor(target.y + 0.3), z: Math.floor(target.z) });
                const middle = ball.dimension.getBlock({ x: Math.floor((to.x + target.x) / 2), y: Math.floor(target.y + 0.3), z: Math.floor((to.z + target.z) / 2) });
                if (block && middle && (block.isAir || block.isLiquid) && (middle.isAir || middle.isLiquid)) {
                    restoreNutmegTouch(state, player);
                    ball.teleport(target);
                    ball.clearVelocity();
                    ball.applyImpulse({ x: velocity.x * 0.85, y: Math.max(0, velocity.y), z: velocity.z * 0.85 });
                    state.nutmeg = undefined;
                    state.freeUntil = system.currentTick + 5;
                    state.possessorId = null;
                    try {
                        if (dummy)
                            players.find(p => p.id === attempt.shooterId)?.sendMessage("§ePrueba con dummy: ¡caño!");
                        else
                            ActionBar.show(player, "§e¡Caño!");
                    }
                    catch { }
                    return false; // Continue goal and boundary checks across the complete movement.
                }
            }
        }
        state.nutmeg = undefined;
        state.curve = undefined;
        if (!soccerScoringEnabled() && !dummy && state.directHandThrow?.playerId !== player.id)
            state.directHandThrow = undefined;
        recordSoccerTouch(state, player, dummy ? "dummy" : "foot");
        if (!dummy) {
            state.offside = null;
            state.lastTouchTeam = soccerTeamOf(player, ball.dimension, q);
        }
        const nx = distance > 0.08 ? rx / distance : -velocity.x / speed;
        const nz = distance > 0.08 ? rz / distance : -velocity.z / speed;
        if (Math.hypot(to.x - contact.x, to.z - contact.z) > 0.3)
            ball.teleport(contact);
        ball.clearVelocity();
        ball.applyImpulse({ x: nx * Math.min(0.65, speed * 0.5), y: 0.05, z: nz * Math.min(0.65, speed * 0.5) });
        state.freeUntil = system.currentTick + 5;
        state.possessorId = null;
        return true;
    }
    return false;
}
