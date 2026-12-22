import { world, system, Player, GameMode } from '@minecraft/server';
import { VOID_RIFT_CONFIG as C, contains, chamberBounds } from '../core/RiftLayout.js';
import { isWaveEnemy } from './RiftWave.js';
function playerSource(source) {
    if (source.damagingEntity instanceof Player)
        return source.damagingEntity;
    const projectile = source.damagingProjectile;
    const owner = projectile?.isValid ? projectile.getComponent('minecraft:projectile')?.owner : undefined;
    return owner instanceof Player ? owner : undefined;
}
function projectileId(projectile) {
    try { return projectile?.id; }
    catch { return undefined; } // A removed projectile may only retain its object identity.
}
export const qualifies = (r, p) => (r.damage?.[p.id] ?? 0) >= C.participationMinDamage;
export function registerRiftParticipation(fight, save) {
    // On 1.26.70 the before-event exposes projected health (negative for overkill).
    // The after-event confirms the hit, but reports full nominal damage even on a 1 HP mob.
    let sampleTick = -1;
    const hits = new Map();
    // A second confirmation of a spent arrow must not consume another
    // archer's outstanding hit if the engine reuses a projectile id.
    const consumedByTarget = new Map();
    world.beforeEvents.entityHurt.subscribe(e => {
        if (sampleTick !== system.currentTick) {
            hits.clear();
            consumedByTarget.clear();
            sampleTick = system.currentTick;
        }
        const r = fight(), mob = e.hurtEntity;
        if (!r || e.cancel || !Number.isFinite(e.damage) || e.damage <= 0 || !isWaveEnemy(mob, r.id))
            return;
        const p = playerSource(e.damageSource), bounds = chamberBounds(r.s);
        if (!p || !p.isValid || !p.id || qualifies(r, p) || p.getGameMode() === GameMode.Spectator ||
            mob.dimension.id !== 'minecraft:overworld' || p.dimension.id !== mob.dimension.id ||
            !contains(p.location, bounds) || !contains(mob.location, bounds))
            return;
        const projected = mob.getComponent('minecraft:health')?.currentValue;
        if (!Number.isFinite(projected))
            return;
        const projectile = e.damageSource.damagingProjectile;
        const pending = hits.get(mob.id) ?? [];
        pending.push({ id: r.id, player: p.id, hp: Math.max(0, e.damage + projected),
            cause: e.damageSource.cause, projectile, projectileId: projectileId(projectile) });
        hits.set(mob.id, pending);
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const r = fight();
        if (!r || sampleTick !== system.currentTick)
            return;
        const key = e.hurtEntity.id, pending = hits.get(key);
        if (!pending)
            return;
        // A projectile can disappear between the two notifications. Never infer
        // its owner from the target alone: another archer may hit it this tick.
        const player = playerSource(e.damageSource), projectile = e.damageSource.damagingProjectile;
        const id = projectileId(projectile);
        const eligible = hit => hit.id === r.id && hit.cause === e.damageSource.cause &&
            (!player || hit.player === player.id);
        let index = pending.findIndex(hit => eligible(hit) &&
            (projectile ? hit.projectile === projectile : !hit.projectile && hit.player === player?.id));
        if (index === -1 && id && !consumedByTarget.get(key)?.has(id)) {
            // Bedrock may return a new wrapper after impact. A reused id alone
            // must never give one archer credit for another archer's hit.
            for (let i = 0; i < pending.length; i++) {
                if (!eligible(pending[i]) || pending[i].projectileId !== id) continue;
                if (index !== -1) return;
                index = i;
            }
        }
        if (index === -1)
            return;
        const hit = pending.splice(index, 1)[0];
        if (hit.projectileId) {
            let consumed = consumedByTarget.get(key);
            if (!consumed) consumedByTarget.set(key, consumed = new Set());
            consumed.add(hit.projectileId);
        }
        if (!pending.length)
            hits.delete(key);
        if (e.cancel || !Number.isFinite(e.damage) || e.damage <= 0)
            return;
        const scores = r.damage ??= {};
        const before = scores[hit.player] ?? 0;
        const after = Math.min(C.participationMinDamage, before + Math.min(e.damage, hit.hp));
        if (after > before) {
            scores[hit.player] = after;
            save(r);
        }
    });
}
