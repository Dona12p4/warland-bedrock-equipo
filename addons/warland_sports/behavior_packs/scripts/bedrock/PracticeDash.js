import { ButtonState, GameMode, InputButton, system, world } from "@minecraft/server";
import { ActionBar } from "../core/ActionBar.js";
import { practiceDashField } from "./DashEligibility.js";
const doubleTapTicks = 8;
const recoveryTicks = 46;
const horizontalImpulse = 0.39;
const jumpers = new Map();
const recovering = new Map();
function refresh(player) {
    jumpers.set(player.id, { player, lastGround: -Infinity, sampledGround: false });
}
function canJump(player) {
    const mode = player.getGameMode();
    return (mode === GameMode.survival || mode === GameMode.adventure)
        && !player.isFlying && !player.isGliding && !player.isInWater && !player.isSwimming
        && !player.isClimbing && !player.getComponent("minecraft:riding");
}
function finish(jumper, gesture) {
    const player = jumper.player;
    jumper.gesture = undefined;
    if (gesture.dimension !== player.dimension.id || !canJump(player))
        return;
    const pitch = practiceDashField(player);
    if (!pitch || pitch.x !== gesture.pitch.x || pitch.z !== gesture.pitch.z) {
        ActionBar.show(player, "Dash · necesitas espacio en la cancha y estar sin posesión.");
        return;
    }
    // Use yaw so looking straight up or down still gives a horizontal heading.
    const yaw = player.getRotation().y * Math.PI / 180;
    const dx = -Math.sin(yaw), dz = Math.cos(yaw);
    const { x, z } = player.location;
    const velocity = player.getVelocity();
    // Reserve space for the extra travel and the player's ongoing horizontal motion.
    const targetX = x + 4 * dx + 12 * velocity.x;
    const targetZ = z + 4 * dz + 12 * velocity.z;
    if (Math.max(Math.abs(x - pitch.x), Math.abs(targetX - pitch.x)) > pitch.halfX - 0.3 ||
        Math.max(Math.abs(z - pitch.z), Math.abs(targetZ - pitch.z)) > pitch.halfZ - 0.3) {
        ActionBar.show(player, "Dash · apunta hacia el interior de la cancha.");
        return;
    }
    player.applyImpulse({ x: horizontalImpulse * dx, y: 0, z: horizontalImpulse * dz });
    startRecovery(jumper);
}
function startRecovery(jumper) {
    const id = jumper.player.id;
    const until = system.currentTick + recoveryTicks;
    recovering.set(id, until);
    function update() {
        if (recovering.get(id) !== until)
            return;
        const remaining = until - system.currentTick;
        if (remaining <= 0)
            recovering.delete(id);
        else {
            // First display 2.3 s, then change on the whole seconds before the deadline.
            const nextWholeSecond = Math.ceil(remaining / 20) - 1;
            system.runTimeout(update, remaining - nextWholeSecond * 20);
        }
        // Discard notifications from a previous player session.
        if (jumpers.get(id) !== jumper || !jumper.player.isValid())
            return;
        const seconds = (remaining / 20).toString().replace(".", ",");
        ActionBar.showIfIdle(jumper.player, remaining > 0 ? `Dash · ${seconds} s` : "Dash listo");
    }
    update();
}
world.afterEvents.playerButtonInput.subscribe(({ player, button, newButtonState }) => {
    if (button !== InputButton.Jump)
        return;
    const jumper = jumpers.get(player.id);
    if (!jumper)
        return;
    try {
        const tick = system.currentTick;
        const gesture = jumper.gesture;
        if (newButtonState === ButtonState.Released) {
            if (gesture)
                gesture.released = true;
            return;
        }
        if (tick < (recovering.get(player.id) ?? 0))
            return;
        if (gesture && tick - gesture.firstTick <= doubleTapTicks) {
            if (!gesture.released || gesture.secondTick !== undefined)
                return;
            gesture.secondTick = tick;
            if (!player.isOnGround && (gesture.rose || player.getVelocity().y > 0))
                finish(jumper, gesture);
            return;
        }
        jumper.gesture = undefined;
        if (tick - jumper.lastGround > 2 || !canJump(player))
            return;
        if (!player.isOnGround && player.getVelocity().y <= 0)
            return;
        const pitch = practiceDashField(player);
        if (!pitch)
            return;
        jumper.gesture = {
            firstTick: tick, dimension: player.dimension.id, pitch,
            released: false, airborne: !player.isOnGround, rose: !player.isOnGround
        };
    }
    catch {
        jumper.gesture = undefined;
    }
}, { buttons: [InputButton.Jump] });
// Input and position updates need not arrive in the same tick. Keep a recent grounded
// sample for every player before the first touch arrives.
system.runInterval(() => {
    const tick = system.currentTick;
    for (const [id, jumper] of jumpers) {
        try {
            const player = jumper.player;
            if (!player.isValid()) {
                jumpers.delete(id);
                continue;
            }
            const grounded = player.isOnGround;
            if (grounded && jumper.sampledGround)
                jumper.lastGround = tick;
            jumper.sampledGround = grounded;
            const gesture = jumper.gesture;
            if (!gesture)
                continue;
            if ((grounded && gesture.airborne) || tick - gesture.firstTick > doubleTapTicks + 2 ||
                (gesture.secondTick !== undefined && tick - gesture.secondTick > 2)) {
                jumper.gesture = undefined;
                continue;
            }
            if (!grounded) {
                gesture.airborne = true;
                if (player.getVelocity().y > 0)
                    gesture.rose = true;
                if (gesture.secondTick !== undefined && gesture.rose)
                    finish(jumper, gesture);
            }
        }
        catch {
            jumper.gesture = undefined;
            jumper.lastGround = -Infinity;
            jumper.sampledGround = false;
        }
    }
}, 1);
world.afterEvents.playerSpawn.subscribe(({ player }) => refresh(player));
world.afterEvents.playerDimensionChange.subscribe(({ player }) => refresh(player));
world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    jumpers.delete(playerId);
    ActionBar.forgetPlayer(playerId);
});
system.run(() => { for (const player of world.getAllPlayers())
    refresh(player); });
