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
export const qualifies = (r, p) => (r.damage?.[p.id] ?? 0) >= C.participationMinDamage;
export function registerRiftParticipation(fight, save) {
    // On 1.26.70 the before-event exposes projected health (negative for overkill).
    // The after-event confirms the hit, but reports full nominal damage even on a 1 HP mob.
    let sampleTick = -1;
    const hits = new Map();
    world.beforeEvents.entityHurt.subscribe(e => {
        if (sampleTick !== system.currentTick) {
            hits.clear();
            sampleTick = system.currentTick;
        }
        const r = fight(), mob = e.hurtEntity;
        if (!r || e.cancel || e.damage <= 0 || !isWaveEnemy(mob, r.id))
            return;
        const p = playerSource(e.damageSource), bounds = chamberBounds(r.s);
        if (!p || !p.isValid || qualifies(r, p) || p.getGameMode() === GameMode.Spectator ||
            mob.dimension.id !== 'minecraft:overworld' || p.dimension.id !== mob.dimension.id ||
            !contains(p.location, bounds) || !contains(mob.location, bounds))
            return;
        const projected = mob.getComponent('minecraft:health')?.currentValue;
        if (projected === undefined)
            return;
        const pending = hits.get(mob.id) ?? [];
        pending.push({ id: r.id, player: p.id, hp: Math.max(0, e.damage + projected) });
        hits.set(mob.id, pending);
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const r = fight();
        if (!r || e.damage <= 0)
            return;
        const key = e.hurtEntity.id, pending = hits.get(key);
        if (!pending)
            return;
        const player = playerSource(e.damageSource);
        const index = pending.findIndex(hit => hit.id === r.id && hit.player === player?.id);
        if (index === -1)
            return;
        const hit = pending.splice(index, 1)[0];
        if (!pending.length)
            hits.delete(key);
        const scores = r.damage ??= {};
        const before = scores[hit.player] ?? 0;
        const after = Math.min(C.participationMinDamage, before + Math.min(e.damage, hit.hp));
        if (after > before) {
            scores[hit.player] = after;
            save(r);
        }
    });
}
