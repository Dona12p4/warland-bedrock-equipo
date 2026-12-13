import { system } from "@minecraft/server";
export const BALL = "warland:soccer_ball_entity";
export const BALL_ITEMS = new Map([
    ["warland:soccer_ball", "classic"], ["warland:soccer_ball_neon", "neon"], ["warland:soccer_ball_retro", "retro"]
]);
export const balls = new Map();
export function trackBall(entity) {
    if (entity.typeId === BALL && !balls.has(entity.id)) {
        balls.set(entity.id, { entity, freeUntil: 0, deflectUntil: 0, shotUntil: 0, rollFastUntil: 0, possessorId: null, goalArmed: true, goalPauseUntil: 0, previousPosition: entity.location });
    }
}
function solid(block) { return !!block && !block.isAir && !block.isLiquid; }
export function tickPhysics(state) {
    const ball = state.entity, p = ball.location, v = ball.getVelocity(), dim = ball.dimension;
    const floor = dim.getBlock({ x: Math.floor(p.x), y: Math.floor(p.y - 0.42), z: Math.floor(p.z) });
    const grounded = solid(floor);
    const speed = Math.hypot(v.x, v.z);
    if (speed > 0.08) {
        const current = { x: Math.floor(p.x), y: Math.floor(p.y + 0.35), z: Math.floor(p.z) };
        const ahead = { x: Math.floor(p.x + v.x), y: current.y, z: Math.floor(p.z + v.z) };
        if (ahead.x !== current.x || ahead.z !== current.z) {
            const obstacle = dim.getBlock(ahead);
            if (solid(obstacle) && !solid(dim.getBlock(current))) {
                state.curve = undefined;
                state.nutmeg = undefined;
                ball.clearVelocity();
                ball.applyImpulse({ x: ahead.x !== current.x ? -v.x * 0.7 : v.x * 0.7, y: Math.max(0.12, v.y * 0.7), z: ahead.z !== current.z ? -v.z * 0.7 : v.z * 0.7 });
                try {
                    dim.playSound("block.anvil.land", p, { volume: 0.25, pitch: 1.4 });
                }
                catch { }
                return { grounded, speed };
            }
        }
    }
    // A kick can start while the ball still touches the floor. Keep upward launch velocity.
    if (grounded && v.y <= 0.08) {
        if (speed < 0.05) {
            if (speed > 0) {
                ball.clearVelocity();
                ball.applyImpulse({ x: 0, y: 0, z: 0 });
            }
        }
        else {
            const friction = system.currentTick < state.rollFastUntil ? 0.975 : 0.935;
            ball.clearVelocity();
            ball.applyImpulse({ x: v.x * friction, y: 0, z: v.z * friction });
        }
    }
    return { grounded, speed };
}
/** Gentle, short-lived sideways acceleration; speed and drag stay sport-specific. */
export function tickBallCurve(state) {
    if (system.currentTick < state.goalPauseUntil) {
        state.curve = undefined;
        state.nutmeg = undefined;
        return;
    }
    const curve = state.curve;
    if (!curve)
        return;
    const ball = state.entity, v = ball.getVelocity(), speed = Math.hypot(v.x, v.z);
    if (speed < 0.15 || curve.ticks <= 0) {
        state.curve = undefined;
        return;
    }
    const lateral = 0.020 * curve.strength * (curve.ticks / 18);
    const angle = Math.max(-0.12, Math.min(0.12, lateral / speed));
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // Apply only the sideways velocity difference; leave engine gravity untouched.
    ball.applyImpulse({ x: v.x * cos - v.z * sin - v.x, y: 0, z: v.x * sin + v.z * cos - v.z });
    curve.ticks--;
}
