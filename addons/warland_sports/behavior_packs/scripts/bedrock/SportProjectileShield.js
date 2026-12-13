import { system, world } from "@minecraft/server";
const targets = new Set(["warland:soccer_ball_entity", "warland:frisbee_projectile", "warland:frisbee_dropped"]);
const velocity = new Map();
export function rememberSportVelocity(entity) {
    try {
        if (entity.isValid())
            velocity.set(entity.id, { value: { ...entity.getVelocity() }, tick: system.currentTick });
    }
    catch { }
}
function restoreVelocity(entity) {
    try {
        const saved = velocity.get(entity.id);
        if ((!saved || system.currentTick - saved.tick > 5) && entity.typeId !== "warland:frisbee_dropped")
            return;
        const v = saved?.value ?? { x: 0, y: 0, z: 0 };
        entity.clearVelocity();
        entity.applyImpulse(v);
    }
    catch { /* The projectile or target may have unloaded. */ }
}
/** Detach only hooks that reach a sports object; the fishing rod stays with its owner. */
export function detachNearbyHooks(entity) {
    try {
        let removed = false;
        for (const hook of entity.dimension.getEntities({ type: "minecraft:fishing_hook", location: entity.location, maxDistance: 0.8 })) {
            try {
                hook.remove();
                removed = true;
            }
            catch { }
        }
        if (removed)
            restoreVelocity(entity);
    }
    catch { /* Unsupported queries or unloaded chunks are retried on the next tick. */ }
}
world.afterEvents.projectileHitEntity.subscribe(event => {
    try {
        const target = event.getEntityHit().entity, projectile = event.projectile;
        if (!target || !targets.has(target.typeId) || (projectile.typeId !== "minecraft:arrow" && projectile.typeId !== "minecraft:fishing_hook"))
            return;
        if (projectile.typeId === "minecraft:fishing_hook")
            try {
                projectile.remove();
            }
            catch { }
        restoreVelocity(target);
    }
    catch { /* Bedrock may invalidate a projectile immediately after impact. */ }
});
world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => { velocity.delete(removedEntityId); });
// Ground discs are not part of the flight loop. Inspect only loaded discs near players.
system.runInterval(() => {
    const seen = new Set();
    for (const player of world.getAllPlayers()) {
        try {
            for (const disc of player.dimension.getEntities({ type: "warland:frisbee_dropped", location: player.location, maxDistance: 48 })) {
                if (seen.has(disc.id))
                    continue;
                seen.add(disc.id);
                detachNearbyHooks(disc);
                rememberSportVelocity(disc);
            }
        }
        catch { /* Retry when the dimension becomes available. */ }
    }
}, 1);
