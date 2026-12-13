import { Player } from '@minecraft/server';
// A hit arrow may already be invalid in afterEvents.entityHurt. Its id survives removal.
export class ColossusAttackers {
    shots = new Map();
    owner(source) {
        if (source.damagingEntity instanceof Player)
            return source.damagingEntity;
        const arrow = source.damagingProjectile;
        if (arrow?.isValid)
            return arrow.getComponent('minecraft:projectile')?.owner;
    }
    remember(arrow, player, tick) {
        if (!arrow)
            return;
        for (const [id, hit] of this.shots)
            if (tick - hit.tick > 2)
                this.shots.delete(id);
        this.shots.set(arrow.id, { tick, player });
    }
    resolve(source, tick) {
        const arrow = source.damagingProjectile;
        if (arrow) {
            const hit = this.shots.get(arrow.id);
            this.shots.delete(arrow.id);
            if (hit && tick - hit.tick <= 2)
                return hit.player;
        }
        return this.owner(source);
    }
}
