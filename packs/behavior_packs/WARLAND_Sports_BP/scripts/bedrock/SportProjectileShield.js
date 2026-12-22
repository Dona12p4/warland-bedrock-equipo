import { tickPlayers } from "./TickPlayers.js";
import { system, world } from "@minecraft/server";
const targets = new Set(["warland:soccer_ball_entity", "warland:frisbee_projectile", "warland:frisbee_dropped"]);
const velocity = new Map();
export function rememberSportVelocity(entity) {
    try {
        if (entity.isValid)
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
// Los discos en el suelo se siguen por ciclo de vida de la entidad; no se consulta el entorno de cada jugador en cada tick.
const drops = new Map();
const dropped = "warland:frisbee_dropped";
function track({ entity }) {
    if (entity.isValid && entity.typeId === dropped)
        drops.set(entity.id, entity);
}
world.afterEvents.entitySpawn.subscribe(track);
world.afterEvents.entityLoad.subscribe(track);
world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    velocity.delete(removedEntityId);
    drops.delete(removedEntityId);
});
function recoverDrops() {
    // Una recarga de scripts puede dejar entidades ya cargadas sin aviso de aparición.
    const visited = new Set();
    for (const player of tickPlayers()) {
        const d = player.dimension;
        if (visited.has(d.id))
            continue;
        visited.add(d.id);
        try {
            for (const entity of d.getEntities({ type: dropped }))
                track({ entity });
        }
        catch { /* Se reintenta en la siguiente conciliación. */ }
    }
}
system.run(recoverDrops);
system.runInterval(recoverDrops, 100);
system.runInterval(() => {
    if (!drops.size)
        return;
    const players = tickPlayers();
    for (const [id, disc] of drops) {
        if (!disc.isValid) {
            drops.delete(id);
            velocity.delete(id);
            continue;
        }
        try {
            const p = disc.location, dim = disc.dimension.id;
            for (const player of players) {
                if (!player.isValid || player.dimension.id !== dim)
                    continue;
                const q = player.location;
                if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 > 48 * 48)
                    continue;
                detachNearbyHooks(disc);
                rememberSportVelocity(disc);
                break;
            }
        }
        catch { /* La descarga de la entidad se gestiona arriba. */ }
    }
}, 1);
