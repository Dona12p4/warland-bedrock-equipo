import { habitatTarget, habitatWindow } from './ColossusHabitat.js';
import { isVanillaLeaf } from '../core/Vegetation.js';
import { approachStep, followup, readThreat } from '../core/ColossusFollowup.js';
import { ColossusPursuit } from '../core/ColossusPursuit.js';
import { ColossusAttackMemory } from '../core/ColossusAttackMemory.js';
import { impactDust } from './ColossusCues.js';
import { observeColossus } from './ColossusObservation.js';
import { facingRaisedShield } from './RaisedShield.js';
import { GORILLA as G, gorillaCanStart, gorillaCharge, gorillaContact, gorillaCycle, gorillaLeap, gorillaMaxHop, gorillaRock, gorillaRockImpact, gorillaShock } from '../core/Gorilla.js';
import { turn } from '../core/ColossusSummon.js';
import { segmentEntry } from '../core/Collision.js';
import { flatDistanceSquared } from '../core/ColossusReach.js';
import { colossusContactClear, colossusParticle, colossusWarningRing, isColossusTarget, traceColossusPath } from './ColossusReach.js';
import { dealColossusContact } from './ColossusAbilities.js';
import { arc, inCircle, offset } from '../core/ColossusAbilities.js';
import { colossusRetaliationRange, combatPhase, sampleMotionMargin } from '../core/ColossusCombat.js';
import { chargePath, chargeWarning, gorillaCue, leapWarning, sweepWarning, warningStage } from '../core/GorillaWarnings.js';
const rockDistance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
const rockPoint = (rock, age) => {
    const launch = G.attacks.manotazo.impact;
    return arc(rock.from, { ...rock.center, y: rock.center.y + .32 }, (age - launch) / (rock.impact - launch));
};
export class GorillaEncounter {
    allowed;
    save;
    pursuit = new ColossusPursuit();
    attacks = new ColossusAttackMemory();
    request;
    get activeAttack() { return this.cast?.rock ? 'roca' : this.cast?.kind; }
    get occupied() { return !!this.cast || !!this.followThrough || !!this.spring; }
    spring;
    nextSpring = 0;
    get special() { return this.cast?.kind === 'salto' && !this.cast.manual && !this.cast.shock; }
    cast;
    ready;
    nextSave = 0;
    sequence = 0;
    anchored = false;
    bypass;
    nextSearch = 0;
    nextWalk = 0;
    nextExtended = 0;
    followThrough;
    approach;
    constructor(allowed, save, now) {
        this.allowed = allowed;
        this.save = save;
        this.ready = now + G.cooldown;
    }
    pose(mob, n) { if (mob.getProperty(G.pose) !== n)
        mob.setProperty(G.pose, n); }
    move(t, mob, p, visibleY = p.y) {
        mob.teleport({ ...p, y: visibleY }, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
        t.position = { ...p };
    }
    damage(t, mob, c, previous, now, combat) {
        const attack = G.attacks[c.kind], at = t.position, d = mob.dimension;
        if (c.shock) {
            const { target, center, sourceHeight } = c.shock;
            const p = d.getPlayers({ location: center, maxDistance: Math.hypot(gorillaShock.radius, gorillaShock.vertical) }).find(p => p.id === target);
            if (!p || !isColossusTarget(p) || !this.allowed(mob, p) || !inCircle(p.location, center, gorillaShock.radius, gorillaShock.vertical) ||
                !colossusContactClear(d, { ...at, y: at.y + sourceHeight }, p))
                return;
            const shield = facingRaisedShield(p, c.origin) ? .5 : 1;
            if (dealColossusContact(p, attack.power * shield, attack.cap * shield))
                c.connected = true;
            return;
        }
        const travel = Math.sqrt(flatDistanceSquared(previous, at));
        const moving = c.kind === 'carga' && combat;
        const range = Math.hypot(attack.radius + travel + (moving ? sampleMotionMargin : 0), 2.5 + Math.abs(previous.y - at.y));
        for (const p of d.getPlayers({ location: at, maxDistance: range })) {
            if (c.hit.has(p.id) || !isColossusTarget(p))
                continue;
            const test = (position, tick) => {
                const u = Math.max(0, (tick - c.frame) / Math.max(1, now - c.frame));
                const center = { x: previous.x + (at.x - previous.x) * u, y: previous.y + (at.y - previous.y) * u, z: previous.z + (at.z - previous.z) * u };
                const contact = gorillaContact(c.kind, position, moving ? center : previous, moving ? center : at, t);
                if (contact && colossusContactClear(d, { ...contact, y: contact.y + 1.6 }, p, position))
                    return contact;
            };
            if (!this.allowed(mob, p))
                continue;
            const contact = moving ? moving.contact(p.id, p.location, now, Math.max(c.frame, c.start + attack.impact), test) : test(p.location, now);
            if (!contact)
                continue;
            c.hit.add(p.id);
            const shield = facingRaisedShield(p, c.origin) ? .5 : 1;
            if (dealColossusContact(p, attack.power * shield, attack.cap * shield)) {
                c.connected = true;
                if (p.id === c.focus)
                    c.primaryConnected = true;
            }
            if (!p.isValid || !p.getComponent('minecraft:health')?.currentValue)
                continue;
            const x = p.location.x - contact.x, z = p.location.z - contact.z, n = Math.max(.1, Math.hypot(x, z));
            p.applyKnockback({ x: x / n * .85, z: z / n * .85 }, .33);
        }
    }
    settle(t, mob, probe) {
        this.pose(mob, 0);
        const at = t.position;
        let destination = at;
        try {
            const support = probe(at.x, at.z, t);
            if (support && Math.abs(support.y - at.y) <= 1.05)
                destination = support;
        }
        finally {
            mob.clearVelocity();
            this.move(t, mob, destination);
        }
    }
    finishAttack(t, mob, c, now, probe, combat, cancelled = false) {
        this.cast = undefined;
        combat?.endGuard();
        if (c.frenzy && combat) {
            if (cancelled || !c.rock && !c.released)
                combat.frenzy.cancel(now);
            else
                combat.frenzy.finish(now);
            this.ready = now;
            this.settle(t, mob, probe);
            this.save();
            return;
        }
        if (combat?.enraged && !cancelled && !c.manual && !c.rock && !c.shock)
            this.attacks.outcome(c.kind, !!c.connected);
        if (combat?.enraged && combat.presentation.ready && combat.frenzy.state !== 'pending' && !cancelled && !c.manual && !c.shock) {
            const next = c.rock ? 'salto' : c.kind === 'salto' && c.released ? 1 : c.strike === 1 && c.primaryConnected ? 2 : undefined;
            const id = c.focus;
            if (next && id) {
                // A leap must land close enough to make the first swipe plausible. The second
                // requires a successful first swipe. There is never a third one.
                const reach = next === 'salto' ? 8 : G.attacks.manotazo.radius;
                const target = this.chainTarget(mob, id, reach);
                if (target) {
                    const pause = next === 1 ? 4 : 8;
                    this.followThrough = { ...followup(id, now, pause, next === 'salto' ? 40 : 8, !!c.connected), next };
                    this.settle(t, mob, probe);
                    this.save();
                    return;
                }
            }
        }
        if (combat && !c.manual) {
            if (cancelled)
                combat.recoveryUntil = now + 32;
            else if (combat.enraged && combat.presentation.ready)
                this.ready = this.pursuit.recover(combat, now, !!c.connected);
            else
                combat.openRecovery(now, 32);
        }
        this.settle(t, mob, probe);
        this.save();
    }
    chainTarget(mob, id, reach) {
        const at = mob.location;
        return mob.dimension.getPlayers({ location: at, maxDistance: Math.hypot(reach, 2.5) })
            .find(p => p.id === id && isColossusTarget(p) && this.allowed(mob, p) && inCircle(p.location, at, reach, 2.5) &&
            colossusContactClear(mob.dimension, { ...at, y: at.y + 1.6 }, p));
    }
    hopSupport(at, start, heading, distance, probe, lift = 35 / 16) {
        let current = at;
        for (let advanced = 0; advanced < distance - .0001;) {
            const step = Math.min(.375, distance - advanced), p = probe(current.x + heading.dx * step, current.z + heading.dz * step, heading, lift);
            if (!p || Math.abs(p.y - current.y) > 1.05 || Math.abs(p.y - start.y) > 1.05)
                return;
            current = p;
            advanced += step;
        }
        return current;
    }
    warn(d, t, c, age, probe) {
        const kind = c.rock ? 'salto' : c.kind, impact = c.rock?.impact ?? G.attacks[c.kind].impact;
        const extended = c.rock?.extended && impact > gorillaRock.impact;
        const stage = extended ? (age < impact ? Math.floor(age / 10) : undefined) : warningStage(kind, age, impact);
        if (stage === undefined || stage === c.warningStage)
            return;
        c.warningStage = stage;
        try {
            const points = c.rock ? leapWarning(c.rock.center, gorillaRock.radius, extended ? Math.min(2, Math.floor(stage * 30 / impact)) : stage) :
                kind === 'salto' ? leapWarning(c.warning ?? c.origin, c.shock ? gorillaShock.radius : G.attacks.salto.radius, stage) :
                    kind === 'manotazo' ? sweepWarning(c.origin, t) :
                        chargeWarning(c.origin, t, gorillaCharge(40), probe);
            for (const { at, from } of points) {
                if (from && traceColossusPath(d, { ...from, y: from.y + .22 }, at))
                    continue;
                colossusParticle(d, gorillaCue[kind].particle, at);
            }
        }
        catch { /* Terrain may unload mid-warning. The attack still owns its clock. */ }
    }
    cue(d, kind, origin) {
        try {
            d.playSound(gorillaCue[kind].sound, origin, { volume: .82 });
        }
        catch { /* Presentation is optional on an unloaded sound source. */ }
    }
    extendedRockClear(d, rock) {
        const launch = G.attacks.manotazo.impact;
        let p = rock.from;
        try {
            // Preview only the extended return, without requesting chunks. Live checks still run per segment.
            for (let age = launch + 4;; age += 4) {
                const point = rockPoint(rock, Math.min(age, rock.impact));
                if (!d.isChunkLoaded(point) || traceColossusPath(d, p, point))
                    return false;
                if (age >= rock.impact)
                    return true;
                p = point;
            }
        }
        catch {
            return false;
        }
    }
    throwRock(t, mob, p, now, phase, probe, combat, extended = false, frenzy = false) {
        const at = t.position, pos = p.location, attack = G.attacks.manotazo, d = mob.dimension;
        if (!combat || this.request)
            return false;
        const reachable = (point) => extended ? rockDistance(at, point) <= colossusRetaliationRange :
            inCircle(point, at, gorillaRock.range, gorillaRock.height);
        const ranged = extended ? combat.recentHit(p.id, now, 'ranged') : combat.pattern(p.id, pos, now, phase, at) === 'ranged';
        if (!(frenzy || ranged || combat.enraged && combat.recentHit(p.id, now)) || !reachable(pos) || !probe(at.x, at.z, t))
            return false;
        const from = { ...at, y: at.y + 2.6 };
        const lead = combat.lead(p.id, pos, now, gorillaRockImpact(from, pos, extended), 6);
        const center = extended && !reachable(lead) ? pos : lead;
        if (!reachable(center) || !d.isChunkLoaded(center) || !colossusContactClear(d, from, p) || center !== pos && !colossusContactClear(d, from, p, center))
            return false;
        const rock = { target: p, center: { ...center }, from, frame: attack.impact, impact: gorillaRockImpact(from, center, extended), extended };
        if (extended && !this.extendedRockClear(d, rock))
            return false;
        const distance = Math.hypot(center.x - at.x, center.z - at.z);
        const bearing = distance > .1 ? { dx: (center.x - at.x) / distance, dz: (center.z - at.z) / distance } : t;
        const support = probe(at.x, at.z, bearing);
        if (frenzy && (!support || Math.abs(support.y - at.y) > 1.05 || !combat.frenzy.commit(now)))
            return false;
        if (support && Math.abs(support.y - at.y) < .1) {
            t.dx = bearing.dx;
            t.dz = bearing.dz;
            this.move(t, mob, at);
        }
        const cast = { kind: 'manotazo', focus: p.id, start: now, origin: { ...at }, distance: 0, hit: new Set(), released: false, blocked: false, manual: false, frame: now, hop: 0, rock, frenzy };
        this.cast = cast;
        this.ready = now + [140, 120, 100][phase];
        if (combat.enraged) {
            this.attacks.remember('roca');
            combat.focus(p.id);
        }
        combat.counter(p.id, now + attack.impact);
        this.pose(mob, attack.pose);
        this.cue(d, 'manotazo', at);
        this.warn(d, t, cast, 0, probe);
        return true;
    }
    rockDamage(mob, c, rock, at) {
        rock.done = true;
        colossusParticle(mob.dimension, 'polvo_coloso', at);
        const shield = facingRaisedShield(rock.target, c.origin) ? .5 : 1, { power, cap } = G.attacks.manotazo;
        if (dealColossusContact(rock.target, power * shield, cap * shield))
            c.connected = true;
    }
    rockFlight(mob, c, rock, age) {
        const launch = G.attacks.manotazo.impact;
        if (age < launch || rock.done)
            return;
        const d = mob.dimension;
        const end = Math.min(age, rock.impact), target = rock.target;
        const pos = isColossusTarget(target) && this.allowed(mob, target) ? target.location : undefined;
        const box = pos ? target.getAABB() : undefined;
        let p = rockPoint(rock, rock.frame);
        for (let frame = rock.frame + 1; frame <= end; frame++) {
            const next = rockPoint(rock, frame);
            try {
                if (rock.extended && !d.isChunkLoaded(next)) {
                    rock.done = true;
                    return;
                }
                const wall = traceColossusPath(d, p, next);
                const end = wall ? { x: wall.block.x + wall.faceLocation.x, y: wall.block.y + wall.faceLocation.y, z: wall.block.z + wall.faceLocation.z } : next;
                const entry = box && segmentEntry(p, end, box);
                if (entry !== undefined && (!wall || entry < 1 - .001)) {
                    this.rockDamage(mob, c, rock, { x: p.x + (end.x - p.x) * entry, y: p.y + (end.y - p.y) * entry, z: p.z + (end.z - p.z) * entry });
                    return;
                }
                if (wall) {
                    rock.done = true;
                    colossusParticle(d, 'polvo_coloso', end);
                    return;
                }
            }
            catch {
                rock.done = true;
                return;
            }
            p = next;
        }
        rock.frame = end;
        colossusParticle(d, 'gorilla_roca', p);
        if (end < rock.impact)
            return;
        rock.done = true;
        if (pos && inCircle(pos, rock.center, gorillaRock.radius, 1.9) && colossusContactClear(d, p, target))
            this.rockDamage(mob, c, rock, p);
    }
    action(t, mob, c, now, probe, combat) {
        const age = now - c.start, attack = G.attacks[c.kind], previous = t.position;
        const rock = c.rock;
        if (age >= Math.max(attack.ticks, rock ? rock.impact + 2 : 0) || rock?.done && age >= attack.ticks) {
            try {
                if (rock && age <= rock.impact + 2 && rock.frame >= rock.impact - gorillaRock.catchUp)
                    this.rockFlight(mob, c, rock, age);
            }
            finally {
                this.finishAttack(t, mob, c, now, probe, combat);
            }
            return;
        }
        this.warn(mob.dimension, t, c, age, probe);
        if (rock) {
            if (age >= attack.ticks)
                this.pose(mob, 0);
            const pos = mob.location, at = t.position;
            if (Math.hypot(pos.x - at.x, pos.y - at.y, pos.z - at.z) > .03) {
                mob.clearVelocity();
                this.move(t, mob, at);
            }
            this.rockFlight(mob, c, rock, age);
            return;
        }
        if (c.kind === 'carga' && !c.blocked) {
            const travel = gorillaCharge(age), delta = travel - c.distance;
            // Probe the complete body at every quarter block, including fast charge ticks.
            const { destination, blocked } = chargePath(t.position, t, delta, probe);
            if (blocked) {
                c.blocked = true;
                combat?.endGuard();
            }
            c.distance = travel;
            this.move(t, mob, destination);
        }
        else if (c.kind === 'salto') {
            const leap = gorillaLeap(age, c.hop);
            const p = this.hopSupport(t.position, c.origin, t, leap.along - c.distance, probe, leap.height);
            if (!p) {
                this.finishAttack(t, mob, c, now, probe, combat, true);
                return;
            }
            c.distance = leap.along;
            this.move(t, mob, p, p.y + leap.height);
        }
        else
            this.move(t, mob, t.position);
        const inWindow = c.kind === 'carga' ? age >= attack.impact && age <= 40 : age >= attack.impact && !c.released;
        if (inWindow) {
            this.damage(t, mob, c, c.kind === 'carga' ? previous : t.position, now, combat);
            c.released = true;
            if (c.kind === 'salto' || c.kind === 'manotazo') {
                if (combat?.enraged)
                    impactDust(mob, t.position, 'gorilla');
                mob.dimension.playSound('mob.ravager.step', t.position, { pitch: .65, volume: 1.5 });
                if (c.shock) {
                    const d = mob.dimension, center = c.shock.center;
                    for (const u of [.2, .4, .6, .8])
                        colossusParticle(d, 'polvo_coloso', {
                            x: t.position.x + (center.x - t.position.x) * u, y: t.position.y + (center.y - t.position.y) * u + .22, z: t.position.z + (center.z - t.position.z) * u,
                        });
                    colossusWarningRing(d, center, gorillaShock.radius, 'desplome_humo');
                }
                else {
                    const angles = c.kind === 'salto' ? [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] : [-67.5, -22.5, 22.5, 67.5];
                    for (const degrees of angles) {
                        const angle = degrees * Math.PI / 180;
                        colossusParticle(mob.dimension, 'polvo_coloso', offset(t.position, t, Math.cos(angle) * attack.radius, Math.sin(angle) * attack.radius, .12));
                    }
                }
            }
        }
        c.frame = now;
    }
    intercept(kind, id, pos, at, now, combat) {
        if (!(kind === 'salto' && combat ? inCircle(pos, at, gorillaMaxHop + G.attacks.salto.radius, 2.5) : gorillaCanStart(kind, pos, at)))
            return;
        if (kind === 'carga') {
            for (const age of [22, 28, 34, 40]) {
                const point = combat?.lead(id, pos, now, age, 7.8, at) ?? pos;
                if (gorillaCanStart(kind, point, at) && flatDistanceSquared(point, at) <= (gorillaCharge(age) + G.attacks[kind].radius) ** 2)
                    return point;
            }
            return;
        }
        const point = combat?.lead(id, pos, now, G.attacks[kind].impact, kind === 'salto' ? 7 : 4.8, at) ?? pos;
        if (kind === 'salto' && combat && Math.abs(point.y - at.y) <= 2.5 && flatDistanceSquared(point, at) <= (gorillaMaxHop + G.attacks.salto.radius) ** 2)
            return point;
        if (gorillaCanStart(kind, point, at))
            return point;
    }
    stride(t, mob) {
        const slow = mob.getEffect('slowness');
        const speed = slow ? Math.max(0, 1 - .15 * (slow.amplifier + 1)) : 1;
        return Math.max(0, Math.min(.12, t.distance - (t.manualTravel ?? 0), t.distance / (t.due - t.start) * 100)) * speed;
    }
    walk(t, mob, now, probe, step, face, move) {
        const p = probe(t.position.x + move.dx * step, t.position.z + move.dz * step, face);
        if (!p || Math.abs(p.y - t.position.y) > 1.05)
            return false;
        t.dx = face.dx;
        t.dz = face.dz;
        this.move(t, mob, p);
        if (!step) {
            this.pose(mob, 0);
            return true;
        }
        this.pose(mob, 1);
        observeColossus('gorilla', mob, { ...p, y: p.y + 1.7 }, now);
        t.manualTravel = Math.min(t.distance, (t.manualTravel ?? 0) + step);
        return true;
    }
    approachHeading(t, p) {
        const x = p.x - t.position.x, z = p.z - t.position.z;
        const angle = Math.atan2(t.dx * z - t.dz * x, t.dx * x + t.dz * z) * 180 / Math.PI;
        return turn(t, Math.max(-12, Math.min(12, angle)));
    }
    fallback(t, mob, target, now, phase, probe, combat) {
        const at = t.position, pos = target.location, attack = G.attacks.salto, d = mob.dimension;
        const reachable = (p) => p.y >= at.y - 1.8 && inCircle(p, at, gorillaShock.reach, gorillaShock.ledge);
        if (!combat?.recentHit(target.id, now) || !reachable(pos) || !probe(at.x, at.z, t))
            return false;
        const point = combat.lead(target.id, pos, now, attack.impact, 5, at);
        const sourceHeight = point.y - at.y > 2.5 ? 2.8 : 1.6;
        if (!reachable(point) || !colossusContactClear(d, { ...at, y: at.y + sourceHeight }, target) || !colossusContactClear(d, { ...at, y: at.y + sourceHeight }, target, point))
            return false;
        if (combat.trial)
            return this.throwRock(t, mob, target, now, phase, probe, combat);
        const shock = inCircle(point, at, attack.radius, 2.5) ? undefined : { target: target.id, center: { ...point }, sourceHeight };
        if (shock && !d.isChunkLoaded(shock.center))
            return false;
        const warning = shock?.center ?? at;
        this.cast = { kind: 'salto', start: now, origin: { ...at }, distance: 0, hit: new Set(), released: false, blocked: false, manual: false, warning, frame: now, hop: 0, shock };
        this.ready = now + [140, 120, 100][phase];
        this.pose(mob, attack.pose);
        if (combat.pattern(target.id, pos, now, phase, at))
            combat.counter(target.id, now + attack.impact);
        this.cue(d, 'salto', at);
        this.warn(d, t, this.cast, 0, probe);
        return true;
    }
    treeSpring(t, mob, now, probe, combat, attackers) {
        const d = mob.dimension;
        if (!this.spring) {
            if (now < this.nextSpring || t.distance - (t.manualTravel ?? 0) < 3)
                return false;
            this.nextSpring = now + 32;
            const face = habitatTarget(mob, combat, now, attackers, this.allowed, 5.5, 14);
            if (!face)
                return false;
            // Require a standing trunk and foliage. Never punch through the trunk.
            const tree = [0, 34, -34, 68, -68].some(angle => {
                const at = offset(t.position, turn(face, angle), -2.7, 0, 1);
                if (!d.isChunkLoaded(at))
                    return false;
                const x = Math.floor(at.x), z = Math.floor(at.z), y = Math.floor(at.y);
                const block = d.getBlock({ x, y, z });
                if (!block || !/^minecraft:(?:oak|birch|spruce|jungle|acacia|dark_oak|cherry|mangrove|pale_oak)_log$/.test(block.typeId) ||
                    block.getComponent('minecraft:inventory'))
                    return false;
                const crown = d.getTopmostBlock({ x, z });
                if (!crown || !isVanillaLeaf(crown.typeId) || crown.y - y < 2 || crown.y - y > 14)
                    return false;
                colossusParticle(d, 'polvo_coloso', at);
                return true;
            });
            if (!tree)
                return false;
            const start = probe(t.position.x, t.position.z, face), end = offset(t.position, face, 3, 0);
            if (!start || !probe(end.x, end.z, face))
                return false;
            this.spring = { start: now, from: { ...t.position }, face };
            this.nextSpring = now + 180;
            this.pose(mob, 1);
        }
        const { start, from, face } = this.spring;
        const u = Math.min(1, (now - start) / 16), dest = offset(from, face, 3 * u, 0);
        // Each step is <= .375 blocks. Reuse the same protected full-body probe
        // as a leap and inspect the additional headroom of the short arc.
        const height = 4 * u * (1 - u) * .72, ground = probe(dest.x, dest.z, face, height);
        const safe = ground && Math.abs(ground.y - t.position.y) <= 1.05 && [-1.25, 0, 1.25].every(side => [-1.35, 0, 1.35].every(front => {
            const p = offset(ground, face, front, side, 3.8 + height);
            return p.y < d.heightRange.max && d.isChunkLoaded(p) && d.getBlock(p)?.isAir;
        }));
        if (!ground || !safe) {
            this.spring = undefined;
            this.settle(t, mob, probe);
            return true;
        }
        t.dx = face.dx;
        t.dz = face.dz;
        t.manualTravel = Math.min(t.distance, (t.manualTravel ?? 0) + Math.sqrt(flatDistanceSquared(t.position, ground)));
        this.move(t, mob, ground, ground.y + height);
        if (u >= 1) {
            this.spring = undefined;
            this.pose(mob, 0);
            colossusParticle(d, 'polvo_coloso', ground);
            this.save();
        }
        return true;
    }
    tick(t, mob, now, stage, pay, probe, combat, attackers = [], enraged = false) {
        const cache = new Map(), check = probe;
        probe = (x, z, h, lift = 0) => {
            const key = x + ',' + z + ',' + h.dx + ',' + h.dz + ',' + Math.ceil(lift + 3.8);
            if (!cache.has(key))
                cache.set(key, check(x, z, h, lift));
            return cache.get(key);
        };
        if (stage >= G.rewardStage && t.paid === 0) {
            t.owed = 1;
            this.save();
            pay();
        }
        if (Date.now() >= t.due || stage === 10) {
            this.spring = undefined;
            this.cast = undefined;
            this.followThrough = undefined;
            combat?.endGuard();
            this.settle(t, mob, probe);
            return true;
        }
        if (!this.anchored) {
            this.settle(t, mob, probe);
            this.anchored = true;
        }
        if (this.cast?.frenzy && combat?.frenzy.state !== 'attack') {
            this.cast = undefined;
            this.settle(t, mob, probe);
            return false;
        }
        if (this.cast) {
            this.action(t, mob, this.cast, now, probe, combat);
            return false;
        }
        if (combat && now < combat.recoveryUntil)
            return false;
        const d = mob.dimension, at = t.position, phase = combat?.phase(stage) ?? combatPhase(stage);
        if (combat && (this.spring || !this.request && !this.followThrough && habitatWindow(t, combat, now)) &&
            this.treeSpring(t, mob, now, probe, combat, attackers))
            return false;
        const plan = (kind, p) => {
            const n = Math.hypot(p.x - at.x, p.z - at.z), h = n > .1 ? { dx: (p.x - at.x) / n, dz: (p.z - at.z) / n } : t;
            const root = probe(at.x, at.z, h, kind === 'salto' ? 35 / 16 : 0);
            if (!root || Math.abs(root.y - at.y) > 1.05)
                return;
            const travel = kind === 'salto' && combat && !this.request ? Math.max(1, Math.min(gorillaMaxHop, n - G.attacks.salto.radius + .15)) : 1;
            const end = kind === 'salto' ? this.hopSupport(root, root, h, travel, probe) : root;
            if (end)
                return { heading: h, landing: end, hop: travel };
        };
        if (combat && combat.frenzy.enabled) {
            const f = combat.frenzy;
            if (f.state === 'pending' && !this.occupied && !this.request && t.paid >= (t.owed ?? 0)) {
                const p = attackers.find(p => p.id === f.target);
                if (p && probe(at.x, at.z, t) && rockDistance(at, p.location) <= colossusRetaliationRange &&
                    colossusContactClear(d, { ...at, y: at.y + 1.6 }, p) && f.start(now))
                    this.pose(mob, 0);
            }
            if (f.state === 'ready') {
                const p = attackers.find(p => p.id === f.target);
                if (!p || !isColossusTarget(p) || !this.allowed(mob, p)) {
                    f.cancel(now);
                    return false;
                }
                const pos = p.location, source = { ...at, y: at.y + 1.6 };
                if (!colossusContactClear(d, source, p))
                    return false;
                if (f.action === 1 && !gorillaCanStart('manotazo', pos, at)) {
                    this.throwRock(t, mob, p, now, phase, probe, combat, true, true);
                    return false;
                }
                const kind = f.action === 1 ? 'manotazo' : 'salto';
                const point = this.intercept(kind, p.id, pos, at, now, combat) ?? pos;
                const path = plan(kind, point);
                if (!path || !inCircle(point, path.landing, G.attacks[kind].radius, 2.5) || !colossusContactClear(d, source, p, point)) {
                    if (f.action === 2) {
                        const stride = this.stride(t, mob), face = this.approachHeading(t, pos);
                        if (stride > 0)
                            this.walk(t, mob, now, probe, stride, face, face);
                    }
                    return false;
                }
                if (!f.commit(now))
                    return false;
                t.dx = path.heading.dx;
                t.dz = path.heading.dz;
                this.move(t, mob, at);
                this.cast = { kind, frenzy: true, focus: p.id, start: now, origin: { ...at }, distance: 0, hit: new Set(), released: false,
                    blocked: false, manual: false, warning: kind === 'salto' ? path.landing : undefined, frame: now, hop: path.hop };
                this.pose(mob, G.attacks[kind].pose);
                this.cue(d, kind, at);
                this.warn(d, t, this.cast, 0, probe);
                return false;
            }
            if (f.active)
                return false;
        }
        if (combat && this.pursuit.repositioning(now)) {
            const step = this.stride(t, mob);
            this.bypass = undefined;
            const moved = step > 0 && this.pursuit.reposition(t, now, combat, attackers, p => colossusContactClear(d, { ...at, y: at.y + 1.5 }, p), (face, move, stride) => this.walk(t, mob, now, probe, Math.min(step * stride, t.distance - (t.manualTravel ?? 0)), face, move));
            if (!moved)
                this.pose(mob, 0);
            return false;
        }
        const combo = this.request ? undefined : this.followThrough;
        this.followThrough = undefined;
        let continuing;
        if (combo && combat) {
            if (now < combo.ready) {
                this.followThrough = combo;
                return false;
            }
            const jump = combo.next === 'salto';
            const player = this.chainTarget(mob, combo.id, jump ? 8 : G.attacks.manotazo.radius);
            const step = player && approachStep(at, t, player.location, combo.expires - now, jump ? G.attacks.salto.radius + gorillaMaxHop - .15 : G.attacks.manotazo.radius, this.stride(t, mob), 12);
            if (step?.ready)
                continuing = player;
            else if (step && this.walk(t, mob, now, probe, step.stride, step.heading, step.heading)) {
                this.followThrough = combo;
                return false;
            }
            else {
                this.pose(mob, 0);
                this.ready = this.pursuit.recover(combat, now, combo.connected);
                return false;
            }
        }
        let target, nearest = Infinity, aggressor, aggressorDistance = Infinity;
        let rangedTarget, rangedDistance = Infinity;
        let aim, point, heading, landing, hop = 1, attack, order = this.sequence, attackDistance = Infinity, countering = false;
        const ready = !!continuing || now >= this.ready && now >= this.nextSearch;
        const variety = !!combat?.enraged && !this.request;
        let bestRank = Infinity;
        const source = { ...at, y: at.y + 1.5 };
        const players = new Map();
        if (continuing)
            players.set(continuing.id, continuing);
        else {
            for (const p of attackers)
                if (combat?.recentHit(p.id, now))
                    players.set(p.id, p);
            for (const p of d.getPlayers({ location: at, maxDistance: 12 }))
                players.set(p.id, p);
        }
        const threat = ready && variety && !combo && combat ? readThreat(combat, now, at, attackers, p => isColossusTarget(p) && this.allowed(mob, p), p => colossusContactClear(d, source, p)) : undefined;
        const reader = threat?.target, tactic = threat?.tactic;
        if (reader && combat && tactic && this.attacks.rank('roca') === 0 &&
            (tactic === 'archer' || tactic === 'retreat' || tactic === 'perch' || tactic === 'hold' && flatDistanceSquared(reader.location, at) > 3.5 ** 2) &&
            this.throwRock(t, mob, reader, now, phase, probe, combat))
            return false;
        for (const p of players.values()) {
            if (!isColossusTarget(p) || !this.allowed(mob, p))
                continue;
            const pos = p.location, range = flatDistanceSquared(pos, at);
            if (combat?.recentHit(p.id, now) && range < aggressorDistance) {
                aggressor = p;
                aggressorDistance = range;
            }
            if (range < nearest) {
                target = p;
                nearest = range;
            }
            if (enraged && ready && range < rangedDistance && combat?.recentHit(p.id, now, 'ranged') &&
                !inCircle(pos, at, gorillaRock.range, gorillaRock.height) && rockDistance(at, pos) <= colossusRetaliationRange) {
                rangedTarget = p;
                rangedDistance = range;
            }
            if (!ready || !this.request && !colossusContactClear(d, source, p))
                continue;
            const pattern = !this.request && combat?.pattern(p.id, pos, now, phase, at);
            const behavior = p.id === reader?.id ? tactic : undefined;
            const response = combo ? (combo.next === 'salto' ? 'salto' : 'manotazo') :
                behavior === 'orbit' || behavior === 'press' ? 'salto' : behavior === 'retreat' ? 'carga' :
                    pattern === 'melee' ? 'salto' : pattern === 'ranged' ? 'carga' : undefined;
            const cost = combat?.targetCost(p.id, range) ?? range;
            // The follow-through is part of the leap, not a new choice of attack.
            const choices = this.attacks.order(gorillaCycle, this.sequence, response, this.request, variety && !combo);
            for (const choice of choices) {
                const { kind, index, counter } = choice;
                if (combo && !counter)
                    break;
                // A viable adjacent attacker outranks attack variety and a ranged counter.
                const rank = choice.rank - (combat?.atBody(p.id) ? 8 : 0);
                if (rank > bestRank || rank === bestRank && (counter === countering ? cost >= attackDistance : countering))
                    break;
                const ahead = this.request ? pos : this.intercept(kind, p.id, pos, at, now, combat);
                if (!ahead || (!this.request && ahead !== pos && !colossusContactClear(d, source, p, ahead)))
                    continue;
                const path = plan(kind, ahead);
                if (!path)
                    continue;
                aim = p;
                point = ahead;
                ({ heading, landing, hop } = path);
                attack = kind;
                order = index;
                countering = counter;
                attackDistance = cost;
                bestRank = rank;
                break;
            }
        }
        if (aim && point && attack && heading) {
            t.dx = heading.dx;
            t.dz = heading.dz;
            this.bypass = undefined;
            this.move(t, mob, at);
            const { impact, pose } = G.attacks[attack], manual = !!this.request;
            const warning = attack === 'salto' ? landing : undefined;
            this.cast = { kind: attack, focus: aim.id, strike: combo && combo.next !== 'salto' ? combo.next : undefined, start: now, origin: { ...at }, distance: 0, hit: new Set(), released: false, blocked: false, manual, warning, frame: now, hop };
            if (!manual)
                combat?.focus(aim.id);
            if (variety)
                this.attacks.remember(attack);
            if (countering)
                combat?.counter(aim.id, now + impact);
            this.request = undefined;
            this.sequence = order + 1;
            this.ready = now + (manual ? G.cooldown : combat?.enraged ? 84 : [140, 120, 100][phase]);
            this.pose(mob, pose);
            this.cue(d, attack, at);
            this.warn(d, t, this.cast, 0, probe);
            return false;
        }
        if (combo && combat) {
            this.ready = this.pursuit.recover(combat, now, combo.connected);
            return false;
        }
        if (!this.request) {
            if (rangedTarget && now >= this.nextExtended) {
                this.nextExtended = now + 18;
                if (this.throwRock(t, mob, rangedTarget, now, phase, probe, combat, true))
                    return false;
            }
            target = aggressor ?? target;
            if (aggressor) {
                const distance = Math.sqrt(aggressorDistance);
                if (this.approach?.target !== aggressor.id || distance < this.approach.distance - .45) {
                    this.approach = { target: aggressor.id, distance, gained: now };
                }
                if (ready && aggressor.location.y - at.y > 2.5 && this.fallback(t, mob, aggressor, now, phase, probe, combat))
                    return false;
                if (ready && now - this.approach.gained >= 38 && this.throwRock(t, mob, aggressor, now, phase, probe, combat))
                    return false;
            }
            else
                this.approach = undefined;
        }
        if (ready)
            this.nextSearch = now + 6;
        if (now < this.nextWalk)
            return false;
        const step = this.stride(t, mob);
        if (step === 0) {
            if (ready && target && !this.request && (this.fallback(t, mob, target, now, phase, probe, combat) || this.throwRock(t, mob, target, now, phase, probe, combat)))
                return false;
            this.pose(mob, 0);
            return false;
        }
        const pursuit = !this.request ? this.pursuit.steer(t, now, combat, attackers, p => colossusContactClear(d, source, p)) : undefined;
        const bearing = pursuit?.heading ?? (target ? this.approachHeading(t, target.location) : t);
        let moved = false;
        const headings = [bearing, this.bypass, ...[25, -25, 50, -50, 90, -90, 180].map(angle => turn(bearing, angle))];
        for (const h of headings) {
            if (!h)
                continue;
            if (!this.walk(t, mob, now, probe, step, h, h))
                continue;
            this.bypass = h === bearing ? undefined : h;
            moved = true;
            break;
        }
        if (!moved) {
            this.bypass = undefined;
            this.nextWalk = now + 8;
            if (now >= this.ready && target && !this.request && (this.fallback(t, mob, target, now, phase, probe, combat) || this.throwRock(t, mob, target, now, phase, probe, combat)))
                return false;
            this.pose(mob, 0);
        }
        if (now >= this.nextSave) {
            this.nextSave = now + 40;
            this.save();
        }
        return false;
    }
}
