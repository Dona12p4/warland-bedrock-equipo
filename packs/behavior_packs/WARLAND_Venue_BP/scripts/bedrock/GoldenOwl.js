import { observeColossus } from './ColossusObservation.js';
import { dealColossusContact } from './ColossusAbilities.js';
import { GameMode, Player } from '@minecraft/server';
import { ZEPHYR as Z } from '../config/Zephyr.js';
import { summonSites, turn } from '../core/ColossusSummon.js';
const duration = { despegue: 60, aterrizaje: 52, vortice: 60, picado: 74, andanada: 60 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
function smooth(t) { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); }
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const frost = (d, p) => d.spawnParticle('warland_venue:zephyr_wind', p);
function ring(d, p, r, n) {
    for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n;
        frost(d, { x: p.x + Math.cos(a) * r, y: p.y + .22, z: p.z + Math.sin(a) * r });
    }
}
// Sample the upper surface under the body. Wings are clear above the outer columns in flight.
function floor(d, x, z, margin, protectedAt) {
    if (protectedAt(x, z, margin))
        return;
    let max = -Infinity;
    for (const [dx, dz] of [[0, 0], [-margin, 0], [margin, 0], [0, -margin], [0, margin]]) {
        const q = { x: Math.floor(x + dx), z: Math.floor(z + dz) };
        if (!d.isChunkLoaded({ ...q, y: 64 }))
            return;
        const b = d.getTopmostBlock(q);
        if (!b || b.y > d.heightRange.max - 22)
            return;
        max = Math.max(max, b.y + 1);
    }
    return max;
}
export function owlSite(d, at, h, automatic, excluded) {
    for (const site of summonSites(at, h)) {
        const y = floor(d, site.x, site.z, 2, excluded);
        if (y === undefined)
            continue;
        const p = { ...site, y };
        const top = d.getTopmostBlock(site);
        if (!top || top.isLiquid || top.getComponent('minecraft:inventory') || y - top.y > 2)
            continue;
        if (automatic && (y < Z.minimumAltitude || !Z.mountains.includes(d.getBiome(p).id)))
            continue;
        if (!d.getPlayers({ location: p, maxDistance: 4 }).length)
            return p;
    }
    throw Error('[Venue] No encontré una cornisa despejada cerca. Prueba al aire libre.');
}
export class OwlEncounter {
    excluded;
    allowed;
    save;
    cast;
    shots = [];
    featherVictims = new Set();
    frostMarks = [];
    nextAttack = 0;
    nextDive = 0;
    nextFlight = 0;
    flying = false;
    volleyHits = 0;
    lastRanged = -999;
    lastStage = 0;
    pendingVortex = false;
    saveAt = 0;
    constructor(excluded, allowed, save) {
        this.excluded = excluded;
        this.allowed = allowed;
        this.save = save;
    }
    ranged(tick) { this.volleyHits = tick - this.lastRanged <= 120 ? this.volleyHits + 1 : 1; this.lastRanged = tick; }
    players(mob, r) {
        return mob.dimension.getPlayers({ location: mob.location, maxDistance: r }).filter(p => [GameMode.Adventure, GameMode.Survival].includes(p.getGameMode()) && this.allowed(mob, p));
    }
    pose(mob, key) {
        const n = Z.poses.indexOf(key);
        if (mob.getProperty(Z.pose) !== n)
            mob.setProperty(Z.pose, n);
    }
    move(t, mob, p) {
        mob.teleport(p, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
        t.position = { ...p };
    }
    begin(t, mob, name, now, target) {
        this.cast = { name, start: now, origin: { ...t.position }, target: { ...target }, released: false };
        if (name === 'picado' || name === 'andanada') {
            const n = flat(target, t.position);
            if (n > .1) {
                t.dx = (target.x - t.position.x) / n;
                t.dz = (target.z - t.position.z) / n;
            }
            this.move(t, mob, t.position);
        }
        this.pose(mob, name);
        if (name === 'vortice' || name === 'andanada' || name === 'picado') {
            this.nextAttack = now + Z.attackInterval;
            mob.dimension.playSound('mob.phantom.swoop', t.position, { pitch: .78 });
        }
    }
    blast(mob, p, r, dive) {
        ring(mob.dimension, p, r, 18);
        for (const target of this.players(mob, r + 8)) {
            const pos = target.location, n = flat(p, pos);
            if (range(p, pos) > r)
                continue;
            const eye = target.getHeadLocation(), from = { ...p, y: p.y + 1.1 }, dist = range(from, eye);
            if (dist > .1 && mob.dimension.getBlockFromRay(from, { x: (eye.x - from.x) / dist, y: (eye.y - from.y) / dist, z: (eye.z - from.z) / dist }, { maxDistance: dist }))
                continue;
            const strike = dive ? Z.attacks.picado : Z.attacks.vortice;
            dealColossusContact(target, strike.power, strike.cap);
            if (!target.isValid || !target.getComponent('minecraft:health')?.currentValue)
                continue;
            const strength = dive ? .32 : 1.6;
            target.applyKnockback({ x: strength * (pos.x - p.x) / Math.max(.2, n), z: strength * (pos.z - p.z) / Math.max(.2, n) }, dive ? .58 : .30);
            if (dive)
                target.addEffect('slowness', 40, { amplifier: 0 });
        }
    }
    volley(t, c) {
        this.featherVictims.clear();
        const p = { x: t.position.x + t.dx, y: t.position.y + 3.7, z: t.position.z + t.dz };
        const dy = (c.target.y + 1.1 - p.y) / Math.max(1, flat(p, c.target));
        for (let i = -2; i <= 2; i++) {
            const h = turn(t, i * 10), len = Math.hypot(1, dy);
            this.shots.push({ p: { ...p }, v: { x: h.dx / len, y: dy / len, z: h.dz / len }, left: 20 });
        }
    }
    mark(d, p, now) {
        const hit = d.getBlockFromRay({ ...p, y: p.y + .3 }, { x: 0, y: -1, z: 0 }, { maxDistance: 4 });
        if (hit)
            this.frostMarks.push({ p: { x: p.x, y: hit.block.y + hit.faceLocation.y + .06, z: p.z }, until: now + 50 });
    }
    projectiles(mob, now) {
        const d = mob.dimension;
        this.shots = this.shots.filter(s => {
            const step = Math.min(1.5, s.left);
            if (!d.isChunkLoaded(s.p))
                return false;
            const block = d.getBlockFromRay(s.p, s.v, { maxDistance: step });
            const hit = d.getEntitiesFromRay(s.p, s.v, { type: 'minecraft:player', maxDistance: step }).find(h => h.entity instanceof Player && [GameMode.Survival, GameMode.Adventure].includes(h.entity.getGameMode()) && this.allowed(mob, h.entity));
            const stop = block ? range(s.p, { x: block.block.x + block.faceLocation.x, y: block.block.y + block.faceLocation.y, z: block.block.z + block.faceLocation.z }) : step;
            if (hit && hit.distance <= stop) {
                if (this.featherVictims.has(hit.entity.id))
                    return false;
                this.featherVictims.add(hit.entity.id);
                dealColossusContact(hit.entity, Z.attacks.andanada.power, Z.attacks.andanada.cap);
                if (!hit.entity.isValid || !hit.entity.getComponent('minecraft:health')?.currentValue)
                    return false;
                hit.entity.addEffect('slowness', 50, { amplifier: 1 });
                this.mark(d, hit.entity.location, now);
                frost(d, hit.entity.location);
                return false;
            }
            s.p = { x: s.p.x + s.v.x * stop, y: s.p.y + s.v.y * stop, z: s.p.z + s.v.z * stop };
            frost(d, s.p);
            if (block) {
                this.mark(d, s.p, now);
                ring(d, s.p, .6, 5);
                return false;
            }
            s.left -= step;
            return s.left > 0;
        });
    }
    action(t, mob, c, now) {
        const age = now - c.start, d = mob.dimension;
        if (c.name === 'picado') {
            if (age <= 30 && age % 6 === 0)
                ring(d, c.target, 4.5, 12);
            const u = smooth(age / 30), v = smooth((age - 30) / 12);
            const y = mix(mix(c.origin.y, Math.max(c.origin.y, c.target.y + 10), u), c.target.y, v);
            const x = mix(c.origin.x, c.target.x, u), z = mix(c.origin.z, c.target.z, u);
            const ground = floor(d, x, z, 2, this.excluded);
            if (ground === undefined) {
                this.cast = undefined;
                this.pose(mob, 'planeo');
                this.flying = true;
                return;
            }
            this.move(t, mob, { x, y: Math.max(ground, y), z });
            if (age >= 42 && !c.released) {
                c.released = true;
                this.blast(mob, t.position, 4.5, true);
            }
        }
        else if (c.name === 'andanada' && age >= 20 && !c.released) {
            c.released = true;
            this.volley(t, c);
        }
        else if (c.name === 'vortice' && age >= 26 && !c.released) {
            c.released = true;
            this.blast(mob, t.position, 9, false);
        }
        else if (c.name === 'despegue' || c.name === 'aterrizaje') {
            const u = c.name === 'despegue' ? smooth((age - 18) / 42) : smooth(age / 35);
            this.move(t, mob, { x: c.origin.x, y: mix(c.origin.y, c.target.y, u), z: c.origin.z });
            if (c.name === 'despegue' && age >= 22 && age <= 57)
                observeColossus(t.kind, mob, { ...t.position, y: t.position.y + 2.4 }, now);
        }
        if (age < duration[c.name])
            return;
        if (c.name === 'despegue')
            this.flying = true;
        if (c.name === 'aterrizaje' || c.name === 'picado')
            this.flying = false;
        this.pose(mob, this.flying ? 'planeo' : 'reposo');
        this.cast = undefined;
        this.nextFlight = now + (this.flying ? 420 : 75);
    }
    tick(t, mob, now, stage, pay) {
        const wall = Date.now(), d = mob.dimension;
        if (t.phase === 'ending') {
            this.pose(mob, 'estatua');
            return wall >= t.endAt;
        }
        if (stage > this.lastStage) {
            this.pendingVortex = true;
            this.lastStage = stage;
        }
        if (stage > (t.owed ?? t.paid)) {
            t.owed = stage;
            this.save();
        }
        if (t.paid < (t.owed ?? 0))
            pay();
        if (wall >= t.due || stage === 10) {
            if (t.paid < (t.owed ?? 0))
                return false;
            if (stage === 10)
                return true;
            if (this.cast?.name === 'aterrizaje') {
                this.action(t, mob, this.cast, now);
                return false;
            }
            const y = floor(d, t.position.x, t.position.z, 2, this.excluded);
            if (y !== undefined && Math.abs(t.position.y - y) > .15) {
                this.begin(t, mob, 'aterrizaje', now, { ...t.position, y });
                return false;
            }
            t.phase = 'ending';
            t.endAt = wall + (t.quick ? 5000 : 120000);
            this.pose(mob, 'estatua');
            this.save();
            return false;
        }
        if (this.shots.length)
            this.projectiles(mob, now);
        if (this.frostMarks.length && now % 6 < 2) {
            this.frostMarks = this.frostMarks.filter(m => now < m.until && d.isChunkLoaded(m.p));
            for (const m of this.frostMarks)
                ring(d, m.p, .55, 4);
        }
        if (this.cast) {
            this.action(t, mob, this.cast, now);
            return false;
        }
        const p = t.position, currentFloor = floor(d, p.x, p.z, 2, this.excluded);
        if (currentFloor === undefined)
            return false;
        if (!this.nextFlight) {
            this.flying = p.y - currentFloor > 1;
            this.nextFlight = now + 45;
            this.pose(mob, this.flying ? 'planeo' : 'reposo');
        }
        if (now >= this.nextAttack) {
            this.nextAttack = now + 6;
            const players = this.players(mob, 32).sort((a, b) => range(p, a.location) - range(p, b.location));
            const close = players.filter(h => range(p, h.location) <= 6);
            const archer = players.find(h => flat(p, h.location) > 14);
            const target = players.find(h => { const r = flat(p, h.location); return r >= 10 && r <= 22; });
            if (this.pendingVortex || close.length >= 2) {
                this.pendingVortex = false;
                this.begin(t, mob, 'vortice', now, p);
            }
            else if (archer && this.volleyHits >= 2 && now - this.lastRanged <= 120) {
                this.volleyHits = 0;
                this.begin(t, mob, 'andanada', now, archer.location);
            }
            else if (target && now >= this.nextDive) {
                const aim = target.location, y = floor(d, aim.x, aim.z, 2, this.excluded);
                if (y !== undefined && Math.abs(aim.y - y) < 4) {
                    this.nextDive = now + Z.diveInterval;
                    this.begin(t, mob, 'picado', now, { ...aim, y });
                }
            }
            if (this.cast)
                return false;
        }
        if (now >= this.nextFlight) {
            this.begin(t, mob, this.flying ? 'aterrizaje' : 'despegue', now, { ...p, y: currentFloor + (this.flying ? 0 : 4) });
            return false;
        }
        if (this.flying) {
            const left = Math.max(0, t.distance - (t.manualTravel ?? 0));
            const step = Math.min(left, t.distance * 125 / (t.due - t.start));
            const x = p.x + t.dx * step, z = p.z + t.dz * step;
            const y = floor(d, x, z, 6, this.excluded);
            if (y === undefined) {
                const h = turn(t, 35);
                t.dx = h.dx;
                t.dz = h.dz;
            }
            else {
                const altitude = mix(p.y, Math.max(y + 3, currentFloor + 3), .15);
                if (altitude + 1 >= y) {
                    this.move(t, mob, { x, y: Math.max(y, altitude), z });
                    t.manualTravel = (t.manualTravel ?? 0) + step;
                }
                else
                    this.move(t, mob, { ...p, y: p.y + .45 });
            }
        }
        if (now >= this.saveAt) {
            this.saveAt = now + 40;
            this.save();
        }
        return false;
    }
}
