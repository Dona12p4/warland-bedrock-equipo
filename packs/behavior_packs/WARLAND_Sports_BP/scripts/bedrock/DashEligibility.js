import { soccerFieldAvailability, soccerFieldContext } from "../soccer/FieldRegistry.js";
import { hasActiveGloves, hasGloves } from "../soccer/GoalkeeperSystem.js";
import { isKeeperBall } from "../soccer/KeeperBall.js";
import { soccerChargeActive } from "../soccer/SoccerKickEngine.js";
import { BALL_ITEMS, balls } from "../soccer/SoccerPhysics.js";
import { hasAnyDisc } from "../ultimate/DiscHolder.js";
import { ultimateDimensions } from "../ultimate/UltimateFieldData.js";
import { discChargeActive } from "../ultimate/UltimateModule.js";
import { forbiddenItem } from "./PitchProtection.js";
/** Called on a dash gesture, never from the regular movement tick. */
export function practiceDashField(player) {
    try {
        const { dimension, location } = player;
        const context = soccerFieldContext(dimension, location);
        if (context.kind !== "field" || soccerFieldAvailability(dimension, context.field) !== "available")
            return;
        const field = context.field;
        const size = ultimateDimensions(dimension, field);
        if (!size)
            return;
        const pitch = { x: field.x + 0.5, z: field.z + 0.5, halfX: size.length + 0.5, halfZ: size.width + 0.5 };
        if (Math.abs(location.x - pitch.x) > pitch.halfX || Math.abs(location.z - pitch.z) > pitch.halfZ)
            return;
        if (forbiddenItem(player) !== null || soccerChargeActive(player) || discChargeActive(player))
            return;
        if (hasGloves(player) && !hasActiveGloves(player))
            return;
        if (hasAnyDisc(player) !== false)
            return;
        const inventory = player.getComponent("minecraft:inventory")?.container;
        if (!inventory)
            return;
        for (let slot = 0; slot < inventory.size; slot++) {
            const item = inventory.getItem(slot);
            if (item && BALL_ITEMS.has(item.typeId) && isKeeperBall(item))
                return;
        }
        for (const ball of balls.values())
            if (ball.possessorId === player.id)
                return;
        return pitch;
    }
    catch {
        return;
    } // Unknown blocks, or inventory cannot authorize a dash.
}
