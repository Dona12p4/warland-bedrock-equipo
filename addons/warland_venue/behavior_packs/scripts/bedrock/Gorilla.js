import { observeColossus } from './ColossusObservation.js';
import { facingRaisedShield } from './RaisedShield.js';
import { GameMode } from '@minecraft/server';
import { GORILLA as G, gorillaCharge, gorillaLeap, gorillaHit } from '../core/Gorilla.js';
import { turn } from '../core/ColossusSummon.js';
import { dealColossusContact } from './ColossusAbilities.js';
export class GorillaEncounter {
    allowed;
    save;
    request;
    cast;
    ready;
    nextSave = 0;
    sequence = 0;
    constructor(allowed, save, now) {
        this.allowed = allowed;
        this.save = save;
        this.ready = now + G.cooldown;
    }
    pose(mob, n) { if (mob.getProperty(G.pose) !== n)
        mob.setProperty(G.pose, n); }
    targets(mob) {
        return mob.dimension.getPlayers({ location: mob.location, maxDistance: 12 }).filter(p => [GameMode.Survival, GameMode.Adventure].includes(p.getGameMode()) && this.allowed(mob, p));
    }
    move(t, mob, p, visibleY = p.y) {
        t.position = { ...p };
        mob.teleport({ ...p, y: visibleY }, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
    }
    damage(t, mob, c) {
        const attack = G.attacks[c.kind];
        for (const p of this.targets(mob)) {
            if (c.hit.has(p.id) || !gorillaHit(c.kind, p.location, t.position, t.dx, t.dz))
                continue;
            const from = { ...t.position, y: t.position.y + 1.6 }, eye = p.getHeadLocation();
            const distance = Math.hypot(eye.x - from.x, eye.y - from.y, eye.z - from.z);
            if (distance > .1 && mob.dimension.getBlockFromRay(from, { x: (eye.x - from.x) / distance, y: (eye.y - from.y) / distance, z: (eye.z - from.z) / distance }, { maxDistance: distance }))
                continue;
            c.hit.add(p.id);
            const shield = facingRaisedShield(p, c.origin) ? .5 : 1;
            dealColossusContact(p, attack.power * shield, attack.cap * shield);
            if (!p.isValid || !p.getComponent('minecraft:health')?.currentValue)
                continue;
            const x = p.location.x - t.position.x, z = p.location.z - t.position.z, n = Math.max(.1, Math.hypot(x, z));
            p.applyKnockback({ x: x / n * .85, z: z / n * .85 }, .33);
        }
    }
    action(t, mob, c, now, probe) {
        const age = now - c.start, attack = G.attacks[c.kind];
        if (c.kind === 'carga') {
            const travel = gorillaCharge(age), delta = travel - c.distance;
            // Probe the complete body at every quarter block, including fast charge ticks.
            for (let advanced = 0; advanced < delta;) {
                const step = Math.min(.25, delta - advanced), p = probe(t.position.x + t.dx * step, t.position.z + t.dz * step, t);
                if (!p || Math.abs(p.y - t.position.y) > .75)
                    break;
                this.move(t, mob, p);
                advanced += step;
            }
            c.distance = travel;
        }
        else if (c.kind === 'salto') {
            const leap = gorillaLeap(age), x = c.origin.x + t.dx * leap.along, z = c.origin.z + t.dz * leap.along;
            const p = probe(x, z, t);
            // A newly blocked landing ends the short hop on its last safe support.
            if (p && Math.abs(p.y - c.origin.y) <= .75)
                this.move(t, mob, p, p.y + leap.height);
            else
                this.move(t, mob, t.position);
        }
        else
            this.move(t, mob, t.position);
        const inWindow = c.kind === 'carga' ? age >= 19 && age <= 37 : age >= attack.impact && !c.released;
        if (inWindow) {
            this.damage(t, mob, c);
            c.released = true;
            if (c.kind === 'salto' || c.kind === 'manotazo') {
                mob.dimension.playSound('mob.ravager.step', t.position, { pitch: .65, volume: 1.5 });
                for (let i = 0; i < (c.kind === 'salto' ? 12 : 4); i++) {
                    const angle = i * Math.PI / 6;
                    mob.dimension.spawnParticle('warland_venue:polvo_coloso', { x: t.position.x + Math.cos(angle) * 1.4, y: t.position.y + .12, z: t.position.z + Math.sin(angle) * 1.4 });
                }
            }
        }
        if (age >= attack.ticks) {
            this.cast = undefined;
            this.pose(mob, 0);
            this.move(t, mob, t.position);
            this.save();
        }
    }
    tick(t, mob, now, stage, pay, probe) {
        if (stage >= G.rewardStage && t.paid === 0) {
            t.owed = 1;
            this.save();
            pay();
        }
        if (Date.now() >= t.due || stage === 10) {
            this.pose(mob, 0);
            return true;
        }
        if (this.cast) {
            this.action(t, mob, this.cast, now, probe);
            return false;
        }
        const players = this.targets(mob).sort((a, b) => Math.hypot(a.location.x - t.position.x, a.location.z - t.position.z) - Math.hypot(b.location.x - t.position.x, b.location.z - t.position.z));
        const target = players[0];
        if (target && now >= this.ready) {
            const dx = target.location.x - t.position.x, dz = target.location.z - t.position.z, n = Math.hypot(dx, dz);
            const kind = this.request ?? ['manotazo', 'carga', 'salto'][this.sequence % 3];
            if (this.request || n <= (kind === 'carga' ? 7 : 4)) {
                if (n > .1) {
                    const h = { dx: dx / n, dz: dz / n };
                    if (!probe(t.position.x, t.position.z, h))
                        return false;
                    t.dx = h.dx;
                    t.dz = h.dz;
                }
                this.move(t, mob, t.position);
                this.cast = { kind, start: now, origin: { ...t.position }, distance: 0, hit: new Set(), released: false };
                this.request = undefined;
                this.sequence++;
                this.ready = now + G.cooldown;
                this.pose(mob, G.attacks[kind].pose);
                mob.dimension.playSound('mob.ravager.roar', t.position, { volume: .55, pitch: .72 });
                return false;
            }
        }
        const slow = mob.getEffect('slowness');
        const speed = slow ? Math.max(0, 1 - .15 * (slow.amplifier + 1)) : 1;
        const step = Math.max(0, Math.min(.12, t.distance - (t.manualTravel ?? 0), t.distance / (t.due - t.start) * 100)) * speed;
        if (step === 0) {
            this.pose(mob, 0);
            return false;
        }
        let heading = t;
        if (target) {
            const x = target.location.x - t.position.x, z = target.location.z - t.position.z;
            const difference = Math.atan2(t.dx * z - t.dz * x, t.dx * x + t.dz * z) * 180 / Math.PI;
            heading = turn(t, Math.max(-4, Math.min(4, difference)));
        }
        const p = probe(t.position.x + heading.dx * step, t.position.z + heading.dz * step, heading);
        if (p && Math.abs(p.y - t.position.y) <= .75) {
            t.dx = heading.dx;
            t.dz = heading.dz;
            this.move(t, mob, p);
            this.pose(mob, 1);
            observeColossus('gorilla', mob, { ...p, y: p.y + 1.7 }, now);
            t.manualTravel = Math.min(t.distance, (t.manualTravel ?? 0) + step);
        }
        else {
            const rotated = turn(t, 10);
            if (probe(t.position.x, t.position.z, rotated)) {
                t.dx = rotated.dx;
                t.dz = rotated.dz;
            }
            this.move(t, mob, t.position);
            this.pose(mob, 0);
        }
        if (now >= this.nextSave) {
            this.nextSave = now + 40;
            this.save();
        }
        return false;
    }
}
