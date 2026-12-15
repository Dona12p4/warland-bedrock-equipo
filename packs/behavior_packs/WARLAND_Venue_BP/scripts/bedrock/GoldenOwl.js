import { habitatWindow } from './ColossusHabitat.js';
import { ColossusAttackMemory } from '../core/ColossusAttackMemory.js';
import { ColossusPursuit } from '../core/ColossusPursuit.js';
import { impactDust } from './ColossusCues.js';
import { observeColossus } from './ColossusObservation.js';
import { dealColossusContact } from './ColossusAbilities.js';
import { Player } from '@minecraft/server';
import { ZEPHYR as Z } from '../config/Zephyr.js';
import { traceColossusPath, colossusContactClear, colossusParticle, colossusWarningRing, isColossusTarget } from './ColossusReach.js';
import { combatPhase, maxRecentAttackers } from '../core/ColossusCombat.js';
import { flatDistanceSquared, inOwlBlast, owlReach } from '../core/ColossusReach.js';
import { summonSites, turn } from '../core/ColossusSummon.js';
// The 4 s flight is shared by the whole world. Entity properties reach
// clients one tick after the write, including people outside a camera.
const flightTicks = 81, flightMs = flightTicks * 50;
const farewellSignal = 'warland_venue:reveal';
const duration = { despegue: 60, aterrizaje: 52, vortice: 60, picado: 74, andanada: 60 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
function smooth(t) { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); }
function diveLaneClear(d, from, to) {
    try {
        return !traceColossusPath(d, { ...from, y: from.y + 1.1 }, { ...to, y: to.y + 1.1 });
    }
    catch {
        return false;
    }
}
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const gripKey = 'warland_venue:interrupted_owl_lift';
// Consume once, including stale or unrelated spawns. Only a technical
// cancellation in the same vertical column can cushion a fall.
export function recoverOwlGrip(p) {
    if (!p.isValid)
        return;
    const value = p.getDynamicProperty(gripKey);
    if (value === undefined)
        return;
    p.setDynamicProperty(gripKey, undefined);
    if (typeof value !== 'string' || p.isOnGround || p.isFlying || p.isGliding || p.isInWater)
        return;
    let mark;
    try {
        mark = JSON.parse(value);
    }
    catch {
        return;
    }
    if (!mark || mark.dimension !== p.dimension.id || !Number.isFinite(mark.x) || !Number.isFinite(mark.y) || !Number.isFinite(mark.z))
        return;
    const pos = p.location;
    if (flat(pos, mark) > 2 || pos.y <= mark.y + .25 || pos.y > mark.y + Z.talons.duelHeight + 1.5 ||
        !p.getComponent('minecraft:health')?.currentValue)
        return;
    const prior = p.getEffect('slow_falling');
    if ((prior?.duration ?? 0) >= 0 && (prior?.duration ?? 0) < Z.talons.safeTicks)
        p.addEffect('slow_falling', Z.talons.safeTicks, { amplifier: prior?.amplifier ?? 0, showParticles: false });
}
const frost = (d, p) => colossusParticle(d, 'owl_wind', p);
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
    attacks = new ColossusAttackMemory();
    pursuit = new ColossusPursuit();
    get activeAttack() {
        const name = this.cast?.name;
        return name === 'picado' || name === 'andanada' || name === 'vortice' ? name : undefined;
    }
    get occupied() { return !!this.cast || this.shots.length > 0; }
    get special() { return !!this.cast?.talons && !this.cast.released; }
    cast;
    shots = [];
    featherVictims = new Set();
    frostMarks = [];
    nextAttack = 0;
    nextDive = 0;
    nextFlight = 0;
    flying = false;
    breakaway;
    bankSide = 1;
    featherOpportunity = 0;
    // A volley earns one short dive opportunity, never a guaranteed victim.
    followDive;
    delayed = false;
    anchored = false;
    volleyHits = 0;
    lastRanged = -999;
    lastPhase = 0;
    pendingVortex = false;
    saveAt = 0;
    talonPhase = false;
    profileEnabled = false;
    profile;
    get bodyProfile() { return this.profile; }
    constructor(excluded, allowed, save) {
        this.excluded = excluded;
        this.allowed = allowed;
        this.save = save;
    }
    ranged(tick) { this.volleyHits = tick - this.lastRanged <= 120 ? this.volleyHits + 1 : 1; this.lastRanged = tick; }
    pose(mob, key) {
        if (this.profileEnabled) {
            const profile = key === 'presa' ? 'talons' : key === 'planeo' || key === 'picado' || key === 'andanada' ? 'air' : 'perched';
            if (this.profile !== profile) {
                mob.triggerEvent('warland_venue:owl_' + profile);
                this.profile = profile;
            }
        }
        const n = Z.poses.indexOf(key);
        if (mob.getProperty(Z.pose) !== n)
            mob.setProperty(Z.pose, n);
    }
    move(t, mob, p) {
        mob.teleport(p, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
        t.position = { ...p };
    }
    begin(t, mob, name, now, target, phase = 0, counter, frenzy) {
        const preparation = name === 'vortice' ? 18 + (this.talonPhase && this.delayed ? 8 : 0) : 0;
        if (name === 'vortice' && this.talonPhase)
            this.delayed = !this.delayed;
        this.cast = { name, start: now + preparation, origin: { ...t.position }, target: { ...target }, released: false, queuedCounter: counter, frenzy };
        this.cast.perch = name === 'aterrizaje' && flat(t.position, target) > .1;
        this.cast.talons = name === 'picado' && (this.talonPhase || !!frenzy);
        if (name === 'andanada')
            ring(mob.dimension, target, 1.3, 8);
        if (name === 'vortice' || name === 'picado') {
            const radius = name === 'vortice' ? owlReach.vortex.radius : this.cast.talons ? Z.talons.radius : owlReach.dive.radius;
            ring(mob.dimension, target, radius, 12);
            this.cast.warningAt = now + 6;
        }
        if (name === 'picado' || name === 'andanada') {
            const n = flat(target, t.position);
            if (n > .1) {
                t.dx = (target.x - t.position.x) / n;
                t.dz = (target.z - t.position.z) / n;
            }
            this.move(t, mob, t.position);
        }
        if (!preparation)
            this.pose(mob, name);
        if (name === 'vortice' || name === 'andanada' || name === 'picado') {
            this.nextAttack = now + preparation + [Z.attackInterval, 120, 102][phase];
            mob.dimension.playSound('mob.phantom.swoop', t.position, { pitch: .78 });
        }
    }
    // One real foot contact, never the ordinary dive blast on top of a grab.
    seize(mob, c, now, freeFall) {
        const d = mob.dimension, foot = mob.location, from = { ...foot, y: foot.y + 1.35 };
        let closest = Infinity, target;
        // Query a sphere enclosing the whole marked cylinder, including the rim on steps.
        const { radius, verticalTolerance } = Z.talons;
        for (const player of d.getPlayers({ location: foot, maxDistance: Math.hypot(radius, verticalTolerance) })) {
            if (!isColossusTarget(player))
                continue;
            const pos = player.location, distance = flatDistanceSquared(pos, foot);
            if (distance >= closest && player.id !== c.frenzy || distance > radius * radius || Math.abs(pos.y - foot.y) > verticalTolerance ||
                this.excluded(pos.x, pos.z, 1) || !this.allowed(mob, player) || !colossusContactClear(d, from, player))
                continue;
            closest = distance;
            target = player;
            if (player.id === c.frenzy)
                break;
        }
        if (!target)
            return;
        const strike = Z.attacks.picado;
        c.connected = dealColossusContact(target, strike.power, strike.cap);
        if (!c.connected || c.frenzy && target.id !== c.frenzy || !target.isValid ||
            !target.getComponent('minecraft:health')?.currentValue || !target.isOnGround || !this.free(target))
            return;
        const base = { ...target.location };
        const top = freeFall ? base.y + Z.talons.duelHeight + 6 : base.y + Z.talons.height + 2;
        if (!this.clearAbove(d, base, top, freeFall ? base.y - .5 : undefined))
            return;
        if (freeFall) {
            // Save before the first impulse. Normal release erases the marker and
            // deliberately grants no effects, even when the drop can be lethal.
            target.setDynamicProperty(gripKey, JSON.stringify({ ...base, dimension: d.id }));
        }
        else {
            const prior = target.getEffect('slow_falling');
            if ((prior?.duration ?? 0) >= 0 && (prior?.duration ?? 0) < Z.talons.safeTicks &&
                !target.addEffect('slow_falling', Z.talons.safeTicks, { amplifier: prior?.amplifier ?? 0, showParticles: false }))
                return;
        }
        c.grip = { player: target, base, since: now, freeFall };
        this.pose(mob, 'presa');
    }
    cancelGrip() {
        const cast = this.cast, grip = cast?.grip;
        if (!cast || !grip)
            return;
        cast.grip = undefined;
        if (grip.freeFall && grip.player.isValid) {
            try {
                recoverOwlGrip(grip.player);
            }
            catch (error) {
                console.warn('[Venue/búho] ' + String(error));
            }
        }
    }
    free(p) {
        return !p.isFlying && !p.isGliding && !p.isInWater && !p.isClimbing && !p.getComponent('minecraft:riding');
    }
    clearAbove(d, p, top, minFloor = -Infinity) {
        if (top >= d.heightRange.max || this.excluded(p.x, p.z, 1))
            return false;
        for (const x of new Set([Math.floor(p.x - .31), Math.floor(p.x + .31)])) {
            for (const z of new Set([Math.floor(p.z - .31), Math.floor(p.z + .31)])) {
                if (!d.isChunkLoaded({ x, y: p.y, z }))
                    return false;
                const block = d.getTopmostBlock({ x, z });
                if (!block || block.y + 1 > p.y + .05 || block.y + 1 < minFloor)
                    return false;
            }
        }
        return true;
    }
    lift(t, mob, c, now) {
        const { player: p, base, since, freeFall } = c.grip, age = now - since, d = mob.dimension;
        const height = freeFall ? Z.talons.duelHeight : Z.talons.height;
        if (!isColossusTarget(p) || p.dimension.id !== d.id || !this.allowed(mob, p) ||
            !this.free(p) || !freeFall && !p.getEffect('slow_falling') || !p.getComponent('minecraft:health')?.currentValue) {
            this.cancelGrip();
            return false;
        }
        const pos = p.location, up = pos.y - base.y;
        const velocity = p.getVelocity().y;
        if (flat(pos, base) > Z.talons.escapeDrift || up < -.25 || Math.abs(velocity) > .8 ||
            !this.clearAbove(d, pos, base.y + height + (freeFall ? 6 : 2), freeFall ? base.y - .5 : undefined) ||
            !colossusContactClear(d, { ...mob.location, y: mob.location.y + 1 }, p)) {
            this.cancelGrip();
            return false;
        }
        if (up >= height || age >= (freeFall ? Z.talons.duelLiftTicks : Z.talons.liftTicks)) {
            if (freeFall)
                p.setDynamicProperty(gripKey, undefined);
            return false;
        }
        // Track actual movement instead of teleporting players. Lateral escape stays possible.
        const speed = freeFall ? clamp((height - up) * .33, .1, .48) : clamp((height - up) * .25, .08, .38);
        if (velocity < speed)
            p.applyImpulse({ x: 0, y: Math.min(.48, speed - velocity), z: 0 });
        const u = smooth(age / 5);
        this.move(t, mob, { x: mix(c.target.x, pos.x, u), y: Math.max(c.target.y, pos.y + 1.36 * u), z: mix(c.target.z, pos.z, u) });
        if (age % 4 < 2)
            frost(d, { ...pos, y: pos.y + 1.25 });
        return true;
    }
    blast(mob, p, dive, visualY = p.y) {
        const d = mob.dimension, { radius, below, above } = dive ? owlReach.dive : owlReach.vortex;
        ring(d, { ...p, y: visualY }, radius, 18);
        const from = { ...p, y: p.y + 1.1 };
        for (const target of d.getPlayers({ location: p, maxDistance: Math.hypot(radius, Math.max(below, above)) })) {
            const pos = target.location;
            if (!isColossusTarget(target) || !inOwlBlast(pos, p, dive) || !this.allowed(mob, target) || !colossusContactClear(d, from, target))
                continue;
            const strike = dive ? Z.attacks.picado : Z.attacks.vortice;
            if (dealColossusContact(target, strike.power, strike.cap) && this.cast)
                this.cast.connected = true;
            if (!target.isValid || !target.getComponent('minecraft:health')?.currentValue)
                continue;
            const strength = dive ? .32 : 1.6, n = Math.max(.2, flat(p, pos));
            target.applyKnockback({ x: strength * (pos.x - p.x) / n, z: strength * (pos.z - p.z) / n }, dive ? .58 : .30);
            if (dive)
                target.addEffect('slowness', 40, { amplifier: 0 });
        }
    }
    volley(t, c) {
        this.featherVictims.clear();
        const p = { x: t.position.x + t.dx, y: t.position.y + 3.7, z: t.position.z + t.dz };
        const distance = Math.max(1, flat(p, c.target)), height = c.target.y + 1.1 - p.y;
        const dy = height / distance, left = Math.hypot(distance, height) + owlReach.feathers.travelMargin;
        for (let i = -2; i <= 2; i++) {
            const h = turn(t, i * 10), len = Math.hypot(1, dy);
            this.shots.push({ owner: c, p: { ...p }, v: { x: h.dx / len, y: dy / len, z: h.dz / len }, left });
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
            const step = Math.min(owlReach.feathers.step, s.left);
            if (!d.isChunkLoaded(s.p))
                return false;
            const end = { x: s.p.x + s.v.x * step, y: s.p.y + s.v.y * step, z: s.p.z + s.v.z * step };
            const guarded = this.talonPhase || !!s.owner.frenzy;
            if (guarded && (!d.isChunkLoaded(end) || this.excluded(end.x, end.z, 0)))
                return false;
            let block;
            try {
                block = guarded ? traceColossusPath(d, s.p, end) : d.getBlockFromRay(s.p, s.v, { maxDistance: step });
            }
            catch {
                return false;
            }
            const stop = block ? range(s.p, { x: block.block.x + block.faceLocation.x, y: block.block.y + block.faceLocation.y, z: block.block.z + block.faceLocation.z }) : step;
            const hits = stop > .01 ? d.getEntitiesFromRay(s.p, s.v, { type: 'minecraft:player', maxDistance: Math.min(stop, step) }) : [];
            let hit;
            for (const candidate of hits) {
                if (candidate.distance > stop || guarded && block && candidate.distance >= stop - .001 || candidate.distance >= (hit?.distance ?? Infinity))
                    continue;
                const p = candidate.entity;
                if (p instanceof Player && isColossusTarget(p) && this.allowed(mob, p))
                    hit = candidate;
            }
            if (hit && hit.distance <= stop) {
                if (this.featherVictims.has(hit.entity.id))
                    return false;
                this.featherVictims.add(hit.entity.id);
                if (dealColossusContact(hit.entity, Z.attacks.andanada.power, Z.attacks.andanada.cap)) {
                    s.owner.connected = true;
                }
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
    // Leave the landing lane before choosing another attack. The destination never follows a dodging player.
    bank(t, mob, now, combat, attackers) {
        const flight = this.breakaway;
        if (!flight)
            return false;
        const from = t.position, d = mob.dimension;
        if (!flight.side) {
            const target = attackers.find(p => p.isValid && isColossusTarget(p) && combat.recentHit(p.id, now)
                && flatDistanceSquared(p.location, from) <= owlReach.vortex.radius ** 2 && this.allowed(mob, p)
                && colossusContactClear(d, { ...from, y: from.y + 1.1 }, p));
            if (!target) {
                this.breakaway = undefined;
                return false;
            }
            const distance = flat(target.location, from);
            const away = distance < .1 ? turn(t, 180) : { dx: (from.x - target.location.x) / distance, dz: (from.z - target.location.z) / distance };
            this.bankSide *= -1;
            flight.side = this.bankSide;
            flight.axis = turn(away, flight.side * 32);
            flight.start = now;
        }
        const fraction = Math.min(1, (now - flight.start + 2) / 24);
        const u = smooth(fraction), length = 6 * u;
        const x = flight.origin.x + flight.axis.dx * length, z = flight.origin.z + flight.axis.dz * length;
        const ground = floor(d, x, z, 2, this.excluded);
        const y = flight.origin.y + Math.max(0, 4.5 - (flight.origin.y - (ground ?? from.y))) * u;
        if (ground === undefined || ground > from.y + .1 || Math.abs(y - from.y) > .7 || y + 5 >= d.heightRange.max) {
            this.breakaway = undefined;
            return false;
        }
        const angle = Math.atan2(flight.face.dx * flight.axis.dz - flight.face.dz * flight.axis.dx, flight.face.dx * flight.axis.dx + flight.face.dz * flight.axis.dz) * 180 / Math.PI;
        const face = turn(flight.face, angle * u);
        t.dx = face.dx;
        t.dz = face.dz;
        this.move(t, mob, { x, y, z });
        this.flying = true;
        this.pose(mob, 'planeo');
        if (fraction === 1) {
            this.breakaway = undefined;
            this.featherOpportunity = now + 32;
            this.nextFlight = now + 80;
        }
        return true;
    }
    finishAction(t, mob, c, now, combat) {
        this.cast = undefined;
        const d = mob.dimension, p = t.position;
        if (c.name === 'despegue')
            this.flying = true;
        if (c.name === 'aterrizaje' || c.name === 'picado') {
            const y = floor(d, p.x, p.z, 2, this.excluded) ?? floor(d, p.x, p.z, 0, this.excluded);
            this.flying = y === undefined || Math.abs(p.y - y) > .4;
            if (y !== undefined && !this.flying)
                this.move(t, mob, { ...p, y });
        }
        this.pose(mob, this.flying ? 'planeo' : 'reposo');
        if (c.frenzy && combat) {
            if (c.name === 'picado' && (!c.released || this.flying && !combat.frenzy.touched)) {
                combat.frenzy.cancel(now);
            }
            else
                combat.frenzy.finish(now);
            this.nextFlight = now + (this.flying ? 18 : 75);
            this.nextAttack = now + 14;
            return;
        }
        if (combat && (c.name === 'picado' || c.name === 'vortice' || c.name === 'andanada')) {
            combat.endGuard();
            if (this.talonPhase) {
                this.attacks.outcome(c.name, !!c.connected);
                if (c.name === 'vortice')
                    this.breakaway = { origin: { ...p }, start: now, face: { dx: t.dx, dz: t.dz }, axis: { dx: t.dx, dz: t.dz }, side: 0 };
                if (!c.miss) {
                    const ready = this.pursuit.recover(combat, now, !!c.connected);
                    this.nextAttack = Math.max(this.nextAttack, ready);
                    if (c.name === 'andanada' && c.queuedCounter) {
                        this.followDive = { id: c.queuedCounter, expires: ready + 14 };
                        this.nextAttack = ready;
                        this.nextFlight = ready + 16;
                    }
                }
            }
            else
                combat.openRecovery(now, 32);
        }
        if (!this.followDive)
            this.nextFlight = now + (this.flying ? (c.name === 'picado' || c.name === 'aterrizaje' ? 18 : 420) : 75);
    }
    perch(t, d, below) {
        const p = t.position;
        if (p.y < below + 2.5 || t.distance - (t.manualTravel ?? 0) < 5)
            return;
        for (const angle of [0, 35, -35, 75, -75]) {
            const h = turn(t, angle), x = p.x + 5 * h.dx, z = p.z + 5 * h.dz;
            const y = floor(d, x, z, 2, this.excluded);
            if (y === undefined || y < below + 2 || y > p.y - .5)
                continue;
            const top = d.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
            if (!top || top.y + 1 !== y || top.getComponent('minecraft:inventory') ||
                !/^minecraft:(?:stone|grass_block|dirt|andesite|granite|diorite|deepslate|calcite|gravel|tuff)$/.test(top.typeId))
                continue;
            const middle = floor(d, (p.x + x) / 2, (p.z + z) / 2, 2, this.excluded);
            if (middle !== undefined && middle <= p.y)
                return { x, y, z };
        }
    }
    action(t, mob, c, now, combat) {
        const age = now - c.start, d = mob.dimension;
        // Distant plumes may still be airborne at frame 60. Resolve their single cast
        // result after the last projectile, before recovery or a follow-up dive.
        if (this.talonPhase && c.name === 'andanada' && this.shots.length)
            return;
        if (age >= duration[c.name]) {
            this.cancelGrip();
            this.finishAction(t, mob, c, now, combat);
            return;
        }
        if (c.name === 'vortice' || c.name === 'picado') {
            const vortex = c.name === 'vortice';
            if (vortex && range(mob.location, c.origin) > .04) {
                mob.clearVelocity();
                this.move(t, mob, c.origin);
            }
            if (age < (vortex ? 26 : c.talons ? Z.talons.impact : 30) && now >= (c.warningAt ?? now)) {
                ring(d, c.target, vortex ? owlReach.vortex.radius : c.talons ? Z.talons.radius : owlReach.dive.radius, 12);
                c.warningAt = now + 6;
            }
            if (age < 0)
                return;
            if (vortex)
                this.pose(mob, c.name);
            if (c.queuedCounter) {
                combat?.counter(c.queuedCounter, c.start + 26);
                c.queuedCounter = undefined;
            }
        }
        if (c.name === 'picado') {
            if (c.miss) {
                // A dodged dive exposes the bird at the landing point, then it climbs under its own power.
                const elapsed = now - c.miss.at;
                if (elapsed >= 20) {
                    const floorY = floor(d, t.position.x, t.position.z, 2, this.excluded);
                    if (floorY !== undefined && floorY <= t.position.y + .1) {
                        this.flying = true;
                        this.pose(mob, 'planeo');
                        this.move(t, mob, { ...t.position, y: c.miss.y + 2.4 * smooth((elapsed - 20) / 12) });
                    }
                }
                return;
            }
            if (c.talons && c.released) {
                if (c.grip && !this.lift(t, mob, c, now)) {
                    c.grip = undefined;
                    this.flying = true;
                    this.pose(mob, 'planeo');
                    d.playSound('mob.phantom.swoop', t.position, { pitch: 1.38, volume: .65 });
                    ring(d, t.position, 1.4, 9);
                }
                return;
            }
            const u = smooth(age / 30), v = smooth((age - 30) / 12);
            const y = mix(mix(c.origin.y, Math.max(c.origin.y, c.target.y + 10), u), c.target.y, v);
            const x = mix(c.origin.x, c.target.x, u), z = mix(c.origin.z, c.target.z, u);
            const ground = floor(d, x, z, 2, this.excluded);
            // Check the announced lane, never the player's live position after commitment.
            if (ground === undefined || c.talons && (ground > t.position.y + 1.25 || y + 5 >= d.heightRange.max ||
                !diveLaneClear(d, c.origin, c.target))) {
                if (c.frenzy)
                    combat?.frenzy.cancel(now);
                this.cast = undefined;
                this.pose(mob, 'planeo');
                this.flying = true;
                if (combat) {
                    combat.endGuard();
                    combat.recoveryUntil = now + 32;
                }
                return;
            }
            this.move(t, mob, { x, y: Math.max(ground, y), z });
            if (age >= Z.talons.impact && !c.released) {
                c.released = true;
                if (Math.abs(t.position.y - c.target.y) <= 1) {
                    if (!c.talons)
                        this.blast(mob, t.position, true);
                    else if (age <= Z.talons.impact + 3) {
                        impactDust(mob, t.position, 'golden_owl');
                        this.seize(mob, c, now, !!t.frenzy);
                        if (c.grip)
                            this.lift(t, mob, c, now);
                    }
                }
                if (c.talons && !c.frenzy && !c.connected && combat && Math.abs(t.position.y - c.target.y) <= 1) {
                    c.miss = { at: now, y: t.position.y };
                    combat.endGuard();
                    combat.openRecovery(now, 20);
                }
            }
        }
        else if (c.name === 'andanada' && age >= 20 && !c.released) {
            c.released = true;
            this.volley(t, c);
        }
        else if (c.name === 'vortice') {
            if (age >= 26 && !c.released) {
                c.released = true;
                this.blast(mob, t.position, false, c.target.y);
            }
        }
        else if (c.name === 'despegue' || c.name === 'aterrizaje') {
            if (c.perch) {
                // Glide across first, then fold the wings and settle on the ledge.
                const across = smooth(age / 22), down = smooth((age - 22) / 24);
                const x = mix(c.origin.x, c.target.x, across), z = mix(c.origin.z, c.target.z, across);
                const y = mix(c.origin.y, c.target.y, down), surface = floor(d, x, z, 2, this.excluded);
                if (surface === undefined || surface > y || age >= 22 && (surface !== c.target.y ||
                    d.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) })?.y !== surface - 1)) {
                    this.cast = undefined;
                    this.pose(mob, 'planeo');
                    this.nextFlight = now + 35;
                    return;
                }
                t.manualTravel = (t.manualTravel ?? 0) + flat(t.position, { x, y, z });
                this.move(t, mob, { x, y, z });
                return;
            }
            const u = c.name === 'despegue' ? smooth((age - 18) / 42) : smooth(age / 35);
            this.move(t, mob, { x: c.origin.x, y: mix(c.origin.y, c.target.y, u), z: c.origin.z });
            if (c.name === 'despegue' && age >= 22 && age <= 57)
                observeColossus(t.kind, mob, { ...t.position, y: t.position.y + 2.4 }, now);
        }
    }
    frenzy(t, mob, now, combat, attackers) {
        const f = combat.frenzy;
        if (f.state !== 'pending' && f.state !== 'ready')
            return f.active;
        const p = attackers.find(p => p.id === f.target);
        if (!p || !isColossusTarget(p) || !this.allowed(mob, p)) {
            f.cancel(now);
            return false;
        }
        const at = t.position, pos = p.location, d = mob.dimension, distance = flat(at, pos);
        if (Math.abs(pos.y - at.y) > 14 || !colossusContactClear(d, { ...at, y: at.y + 3.7 }, p))
            return f.active;
        if (f.action === 1) {
            // A preceding dive can leave the bird directly over its target. Back off
            // before warning, otherwise the feather origin is already past the prey.
            if (distance < 2 - .001 && f.state === 'pending') {
                const face = distance < .1 ? t : { dx: (pos.x - at.x) / distance, dz: (pos.z - at.z) / distance };
                const x = at.x - face.dx * .4, z = at.z - face.dz * .4;
                const y = floor(d, x, z, 2, this.excluded);
                if (y === undefined || y > at.y + .25 || at.y + 5 >= d.heightRange.max)
                    return false;
                t.dx = face.dx;
                t.dz = face.dz;
                this.flying = true;
                this.pose(mob, 'planeo');
                this.move(t, mob, { x, y: Math.max(at.y, y), z });
                return true;
            }
            if (distance < 2 - .001 || distance > owlReach.feathers.maxTarget || floor(d, at.x, at.z, 2, this.excluded) === undefined)
                return f.active;
            if (f.state === 'pending') {
                if (t.paid < (t.owed ?? 0) || !f.start(now))
                    return false;
                this.breakaway = undefined;
                this.followDive = undefined;
                this.featherOpportunity = 0;
                this.pose(mob, this.flying ? 'planeo' : 'reposo');
                return true;
            }
            const lead = combat.lead(p.id, pos, now, 20 + distance * 2 / owlReach.feathers.step, 12);
            const aim = flat(at, lead) >= 2 && flat(at, lead) <= owlReach.feathers.maxTarget &&
                colossusContactClear(d, { ...at, y: at.y + 3.7 }, p, lead) ? lead : pos;
            if (!f.commit(now))
                return true;
            this.begin(t, mob, 'andanada', now, { ...aim }, 2, undefined, p.id);
        }
        else {
            const lead = combat.lead(p.id, pos, now, 42, 9.5, at);
            const point = flat(at, lead) <= owlReach.dive.maxTarget ? lead : pos;
            if (distance > owlReach.dive.maxTarget || flat(at, point) > owlReach.dive.maxTarget)
                return true;
            const y = floor(d, point.x, point.z, 2, this.excluded);
            if (y === undefined || Math.abs(point.y - y) > 3.5 || Math.max(y + 10, at.y) + 5 >= d.heightRange.max ||
                !diveLaneClear(d, at, { ...point, y }) || !f.commit(now))
                return true;
            this.begin(t, mob, 'picado', now, { ...point, y }, 2, undefined, p.id);
        }
        return true;
    }
    departed;
    depart(t, mob, now, wall) {
        mob.clearVelocity();
        this.pose(mob, 'reposo');
        t.phase = 'ending';
        t.endAt = wall + flightMs;
        this.departed = now;
        this.save();
        // Do not let a resource failure strand the actor or repeat the final reward.
        try {
            mob.setProperty(farewellSignal, 2);
        }
        catch (error) {
            console.warn('[Venue/búho] Despedida visual omitida · ' + String(error));
        }
        return false;
    }
    tick(t, mob, now, stage, pay, combat, attackers = [], discovery = false) {
        const wall = Date.now(), d = mob.dimension, phase = combat?.phase(stage) ?? combatPhase(stage);
        if (t.phase === 'ending') {
            if (this.departed !== undefined)
                return now - this.departed >= flightTicks || wall >= t.endAt + 1000;
            // Recover a former statue once, without landing a second time or paying
            // again. A flight already in progress retains its saved deadline.
            if (wall >= t.endAt)
                return true;
            if (mob.getProperty(Z.pose) === 7 || t.endAt - wall > flightMs)
                return this.depart(t, mob, now, wall);
            return false;
        }
        if (combat?.trial && (phase === 2 && !this.talonPhase || t.frenzy && !this.profileEnabled)) {
            this.profileEnabled = true;
            if (phase === 2) {
                this.talonPhase = true;
                this.nextDive = now;
            }
            this.pose(mob, Z.poses[Number(mob.getProperty(Z.pose))] ?? 'reposo');
        }
        if (!this.anchored) {
            mob.clearVelocity();
            this.move(t, mob, t.position);
            this.anchored = true;
        }
        if (phase > this.lastPhase) {
            this.pendingVortex = true;
            this.lastPhase = phase;
        }
        if (stage > (t.owed ?? t.paid)) {
            t.owed = stage;
            this.save();
        }
        if (t.paid < (t.owed ?? 0))
            pay();
        if (wall >= t.due || stage === 10 || combat?.trial && t.closing) {
            if (combat?.trial) {
                this.cancelGrip();
                this.followDive = undefined;
                this.shots.length = 0;
                this.breakaway = undefined;
                if (this.cast?.name !== 'aterrizaje')
                    this.cast = undefined;
                combat.endGuard();
            }
            if (t.paid < (t.owed ?? 0))
                return false;
            if (this.cast?.name === 'aterrizaje') {
                this.action(t, mob, this.cast, now, combat);
                return false;
            }
            const y = floor(d, t.position.x, t.position.z, 2, this.excluded);
            if (y !== undefined && Math.abs(t.position.y - y) > .15) {
                this.begin(t, mob, 'aterrizaje', now, { ...t.position, y });
                return false;
            }
            return this.depart(t, mob, now, wall);
        }
        if (this.cast?.frenzy && combat?.frenzy.state !== 'attack') {
            this.cancelGrip();
            this.cast = undefined;
            this.shots.length = 0;
            this.pose(mob, this.flying ? 'planeo' : 'reposo');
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
            this.action(t, mob, this.cast, now, combat);
            return false;
        }
        if (combat && now < combat.recoveryUntil)
            return false;
        if (combat?.frenzy.enabled && this.frenzy(t, mob, now, combat, attackers))
            return false;
        if (this.breakaway && combat && this.bank(t, mob, now, combat, attackers))
            return false;
        if (this.followDive && this.followDive.expires < now)
            this.followDive = undefined;
        const p = t.position, currentFloor = floor(d, p.x, p.z, 2, this.excluded) ?? floor(d, p.x, p.z, 0, this.excluded);
        if (currentFloor === undefined)
            return false;
        if (!this.nextFlight) {
            this.flying = p.y - currentFloor > 1;
            this.nextFlight = now + 45;
            this.pose(mob, this.flying ? 'planeo' : 'reposo');
        }
        // A peaceful first sighting must not start a dive behind the free camera.
        if (discovery && !attackers.length)
            this.nextAttack = Math.max(this.nextAttack, now + 6);
        const normalReady = now >= this.nextAttack;
        const bankVolley = this.talonPhase && now < this.featherOpportunity;
        // A bank opens only a feather shot. The regular cooldown still gates vortex and dive.
        const early = this.talonPhase ? bankVolley : combat && now >= this.nextAttack - 24;
        if (normalReady || early && now % 6 < 2) {
            if (normalReady)
                this.nextAttack = now + 6;
            const { vortex, dive, feathers } = owlReach;
            const minDive = this.talonPhase ? 0 : dive.minTarget;
            const query = Math.hypot(feathers.maxTarget, 14);
            let close = 0, recentClose = false, diveRange = Infinity, archerRange = Infinity;
            let archer, landing, closeCounter, archerCounter;
            let landingId, archerId, closeId, closeCost = Infinity, counterCost = Infinity;
            let linked = false;
            const searchVolley = this.volleyHits >= 2 && now - this.lastRanged <= 120;
            const dynamicLead = (player, ticks, max, orbit) => combat?.lead(player.id, player.location, now, ticks, max, orbit) ?? player.location;
            const nearby = d.getPlayers({ location: p, maxDistance: query, ...(this.talonPhase ? { closest: maxRecentAttackers } : {}) });
            const candidates = this.talonPhase ? new Map([...attackers.slice(0, maxRecentAttackers), ...nearby].map(player => [player.id, player])).values() : nearby;
            for (const player of candidates) {
                if (!isColossusTarget(player) || !this.allowed(mob, player))
                    continue;
                const aim = player.location, r2 = flatDistanceSquared(p, aim), dy = Math.abs(aim.y - p.y);
                if (r2 > feathers.maxTarget ** 2 || dy > 14 || this.excluded(aim.x, aim.z, 0) || !colossusContactClear(d, { ...p, y: p.y + 1.1 }, player))
                    continue;
                // A follow-up is not a fresh opportunity to acquire another player.
                if (this.followDive && (player.id !== this.followDive.id || !combat?.recentHit(player.id, now)))
                    continue;
                const intent = this.talonPhase ? combat?.read(player.id, aim, now, p) : undefined;
                const follow = normalReady && this.followDive?.id === player.id && combat?.recentHit(player.id, now);
                const cost = follow ? -Infinity : combat?.targetCost(player.id, r2) ?? r2;
                const pattern = combat?.pattern(player.id, aim, now, phase, p);
                const anticipated = dynamicLead(player, 44, 9.5, p);
                if (!this.followDive && inOwlBlast(aim, p, false) && inOwlBlast(anticipated, p, false)) {
                    close++;
                    recentClose ||= !!combat?.recentHit(player.id, now);
                    if (cost < closeCost) {
                        closeId = player.id;
                        closeCost = cost;
                    }
                    if (pattern && cost < counterCost) {
                        closeCounter = player;
                        counterCost = cost;
                    }
                }
                const reactive = pattern === 'ranged' || intent === 'archer' || intent === 'perch' || intent === 'retreat';
                const afterBank = bankVolley && !!combat?.recentHit(player.id, now)
                    && r2 > 25 && colossusContactClear(d, { ...p, y: p.y + 2 }, player);
                if (!this.followDive && (normalReady && (reactive || searchVolley) || afterBank) && r2 > (afterBank ? 5 : reactive ? vortex.radius : feathers.minTarget) ** 2 && r2 <= feathers.maxTarget ** 2 && dy <= 14 &&
                    (reactive && !archerCounter || (reactive === !!archerCounter && cost < archerRange))) {
                    // Plumes advance once per two simulation ticks. Refine the travel time once for the led point.
                    const speed = feathers.step / 2;
                    const first = dynamicLead(player, 20 + Math.sqrt(r2) / speed, 12);
                    const predicted = dynamicLead(player, 20 + flat(first, p) / speed, 12);
                    if (flatDistanceSquared(predicted, p) <= feathers.maxTarget ** 2 && flatDistanceSquared(predicted, p) >= 4 &&
                        colossusContactClear(d, { ...p, y: p.y + 3.7 }, player, predicted)) {
                        archer = predicted;
                        archerRange = cost;
                        archerId = player.id;
                        archerCounter = reactive ? player : undefined;
                    }
                }
                if ((follow || now >= this.nextDive) && r2 >= minDive ** 2 && r2 <= dive.maxTarget ** 2 && dy <= 14 && cost < diveRange) {
                    const point = dynamicLead(player, 42, 9.5, p), predicted = flatDistanceSquared(p, point);
                    if (predicted < minDive ** 2 || predicted > dive.maxTarget ** 2)
                        continue;
                    const y = floor(d, point.x, point.z, 2, this.excluded);
                    if (y !== undefined && Math.abs(aim.y - y) < 4 && diveLaneClear(d, p, { ...point, y })) {
                        landing = { ...point, y };
                        diveRange = cost;
                        landingId = player.id;
                        linked = !!follow;
                    }
                }
            }
            const canVortex = closeCounter || recentClose || normalReady && close >= (this.pendingVortex || phase === 2 ? 1 : 2);
            let choice;
            if (this.talonPhase) {
                // At equal rank answer a visible distant archer with a volley before diving.
                if (normalReady && landing)
                    choice = 'picado';
                if (normalReady && canVortex && (!choice || this.attacks.rank('vortice') < this.attacks.rank(choice)))
                    choice = 'vortice';
                const distantArcher = archerCounter && flatDistanceSquared(p, archerCounter.location) > vortex.radius ** 2;
                if (archer && (!choice || this.attacks.rank('andanada') < this.attacks.rank(choice) ||
                    distantArcher && this.attacks.rank('andanada') === this.attacks.rank(choice)))
                    choice = 'andanada';
            }
            else if (canVortex)
                choice = 'vortice';
            else if (normalReady)
                choice = archer ? 'andanada' : landing ? 'picado' : undefined;
            // A confirmed attacker touching the body outranks a distant archer,
            // but never redirect the committed second move of a combination.
            if (normalReady && !linked && Math.min(closeCost, diveRange) < 0) {
                if (closeCost < counterCost)
                    closeCounter = undefined;
                if (landing && diveRange < 0 && (!canVortex || closeCost >= 0 || choice !== 'vortice'))
                    choice = 'picado';
                else if (canVortex && closeCost < 0)
                    choice = 'vortice';
            }
            if (linked && landing)
                choice = 'picado';
            if (choice || normalReady)
                this.followDive = undefined;
            if (choice === 'vortice') {
                this.pendingVortex = false;
                this.begin(t, mob, 'vortice', now, { ...p, y: Math.max(currentFloor, p.y - vortex.below) }, phase, closeCounter?.id);
            }
            else if (choice === 'andanada' && archer) {
                this.volleyHits = 0;
                if (archerCounter) {
                    combat?.counter(archerCounter.id, now + 20);
                    colossusWarningRing(d, { ...p, y: p.y + 3.6 }, 1.45, 'owl_wind');
                }
                this.begin(t, mob, 'andanada', now, archer, phase, this.talonPhase ? archerId : undefined);
            }
            else if (choice === 'picado' && landing) {
                this.nextDive = now + [Z.diveInterval, 280, 200][phase];
                this.begin(t, mob, 'picado', now, landing, phase);
            }
            if (this.talonPhase && choice && this.cast) {
                this.featherOpportunity = 0;
                this.attacks.remember(choice);
                const id = choice === 'picado' ? landingId : choice === 'andanada' ? archerId : closeCounter?.id ?? closeId;
                if (id)
                    combat?.focus(id);
            }
            if (this.cast)
                return false;
        }
        if (!this.followDive && now >= this.nextFlight && (!discovery || attackers.length)) {
            const perch = this.flying && habitatWindow(t, combat, now) ? this.perch(t, d, currentFloor) : undefined;
            this.begin(t, mob, this.flying ? 'aterrizaje' : 'despegue', now, perch ?? { ...p, y: currentFloor + (this.flying ? 0 : 4) });
            return false;
        }
        if (this.flying) {
            const left = Math.max(0, t.distance - (t.manualTravel ?? 0));
            const step = Math.min(left, t.distance * 125 / (t.due - t.start));
            const heading = this.pursuit.steer(t, now, combat, attackers, player => colossusContactClear(d, { ...p, y: p.y + 2.5 }, player))?.heading ?? t;
            const x = p.x + heading.dx * step, z = p.z + heading.dz * step;
            const y = floor(d, x, z, 6, this.excluded);
            if (y === undefined) {
                const h = turn(t, 35);
                t.dx = h.dx;
                t.dz = h.dz;
            }
            else {
                t.dx = heading.dx;
                t.dz = heading.dz;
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
