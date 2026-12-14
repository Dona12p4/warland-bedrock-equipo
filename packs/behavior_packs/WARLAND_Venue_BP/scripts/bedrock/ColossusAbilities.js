import { geodeFormation, exposedFlank } from '../core/GeodeFormation.js';
import { COLOSSI } from '../config/Colossi.js';
import { duelDamage } from '../core/ColossusTactics.js';
import { contactDamage, encounterPressure, encounterDamage } from './ColossusAudit.js';
import { ColossusAttackMemory } from '../core/ColossusAttackMemory.js';
import { impactDust } from './ColossusCues.js';
import { facingRaisedShield } from './RaisedShield.js';
import { EntityDamageCause } from '@minecraft/server';
import { colossusContactClear, colossusWarningRing, isColossusTarget, traceColossusPath } from './ColossusReach.js';
import { centipedeTailSource, colossusRetaliationRange, sampleMotionMargin } from '../core/ColossusCombat.js';
import { flatDistanceSquared, inWhipSweep, whipAngle } from '../core/ColossusReach.js';
import { burrowAt, burrowPath } from '../core/ColossusBurrow.js';
import { coastalImpactDamage, AbilityTriggers, alternateCounter, shorterLead, fracturePath, fractureTiming, abilityTiming, colossusImpactDamage, arc, inCircle, inCollapse, local, mortarFlightTicks, mortarLaunch, mortarWarningTicks, offset } from '../core/ColossusAbilities.js';
const canFight = (mob, p, allowed) => isColossusTarget(p) && allowed(mob, p);
const reportedParticles = new Set();
function particle(d, id, p) {
    try {
        d.spawnParticle('warland_venue:' + id, p);
    }
    catch (error) {
        // A distant marker can cross a streaming boundary. Combat still follows its telegraph.
        if (d.isChunkLoaded(p) && !reportedParticles.has(id)) {
            reportedParticles.add(id);
            console.warn('[Venue/colosos] Partícula ' + id + ': ' + String(error));
        }
    }
}
function grounded(p, ground) {
    const y = ground(Math.floor(p.x), Math.floor(p.z));
    return y === undefined ? undefined : { x: p.x, y, z: p.z };
}
function mark(center, radius, ground) {
    const ring = [];
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, at = grounded({ x: center.x + radius * Math.cos(a), y: center.y, z: center.z + radius * Math.sin(a) }, ground);
        if (at)
            ring.push({ ...at, y: at.y + .12 });
    }
    return { center, ring };
}
function mortarMarks(targets, h, ground) {
    const marks = [];
    // Fixed at the start. Each player can walk out, including the one who drew the shot.
    const spread = [[.35, 0], [-1.55, 2.65], [3.15, 1.7], [.95, -3.45]];
    for (const [i, [along, side]] of spread.entries()) {
        const target = targets[i % targets.length];
        const center = grounded(offset(target, h, along, side), ground);
        if (center && Math.abs(center.y - target.y) <= 2.75)
            marks.push(mark(center, 2, ground));
    }
    return marks;
}
// Bedrock applies armor and enchantments first. Limit only our synchronous contact hit
// to keep the attack survivable at full health in light gear.
const contactCaps = new Map();
export function capColossusContact(e) {
    if (e.damageSource.cause !== EntityDamageCause.contact)
        return;
    const hit = contactCaps.get(e.hurtEntity.id);
    if (hit && e.damage > 0) {
        const base = hit.adjust(e.damage, hit.cap);
        e.damage = encounterDamage(base, duelDamage(base, hit.cap, encounterPressure(e.hurtEntity.id)), hit.cap);
    }
}
export function dealColossusContact(target, power, cap, adjust = colossusImpactDamage) {
    const id = target.id, previous = contactCaps.get(id);
    contactCaps.set(id, { cap, adjust });
    try {
        return contactDamage(target, power, { cause: EntityDamageCause.contact });
    }
    finally {
        if (previous)
            contactCaps.set(id, previous);
        else
            contactCaps.delete(id);
    }
}
// Native phase-I contact outside a committed frenzy. The enhanced route
// retains one native damage event and applies its existing armor limits.
export function dealLandContact(p, source, combat) {
    const power = COLOSSI.strikeDamage;
    if (!combat?.trial || (!combat.presentation.ready && combat.frenzy.state !== 'attack'))
        return contactDamage(p, power, { cause: EntityDamageCause.contact });
    const strike = facingRaisedShield(p, source) ? power * .5 : power;
    return dealColossusContact(p, strike, strike, coastalImpactDamage);
}
function deal(p, cast, center) {
    const kind = cast.kind, shieldable = kind === 'latigazo' || kind === 'mortero';
    const mitigated = shieldable && facingRaisedShield(p, cast.tail?.source ?? cast.origin);
    const multiplier = mitigated ? .5 : 1;
    const { damage, power } = abilityTiming[kind];
    if (dealColossusContact(p, power * multiplier, damage * multiplier))
        cast.connected = true;
    if (!p.isValid || !(p.getComponent('minecraft:health').currentValue > 0))
        return;
    if (kind === 'mortero')
        return;
    const pos = p.location, dx = pos.x - center.x, dz = pos.z - center.z, len = Math.hypot(dx, dz);
    const horizontalPush = kind === 'latigazo' ? 1.05 : kind === 'desplome' ? .88 : .18;
    const nx = kind === 'desplome' ? cast.side * cast.heading.dz : len > .01 ? dx / len : cast.heading.dx;
    const nz = kind === 'desplome' ? -cast.side * cast.heading.dx : len > .01 ? dz / len : cast.heading.dz;
    p.applyKnockback({ x: nx * horizontalPush, z: nz * horizontalPush }, kind === 'emboscada' ? .63 : .27);
    if (kind === 'latigazo')
        p.addEffect('blindness', 30, { amplifier: 0 });
    if (kind === 'desplome')
        p.addEffect('slowness', 40, { amplifier: 1 });
}
function strike(cast, mob, allowed, center, shot = 0, from = 0, to = 0, combat, candidates) {
    const { kind, heading, side } = cast, d = mob.dimension;
    const radius = cast.fracture ? fractureTiming.radius : cast.tail ? 2.9 : kind === 'latigazo' ? 5.5 + (combat ? sampleMotionMargin : 0) : kind === 'emboscada' ? 3 : kind === 'mortero' ? 2 : 5;
    const elevation = kind === 'desplome' ? Math.max(...cast.flank.map(p => Math.abs(p.y - center.y))) : 0;
    for (const p of candidates ?? d.getPlayers({ location: center, maxDistance: Math.hypot(radius, 2.75 + elevation) })) {
        const key = shot + '|' + p.id;
        if (cast.hit.has(key) || !isColossusTarget(p))
            continue;
        const target = p.location;
        let inside;
        if (kind === 'desplome') {
            const along = local(target, center, heading).along;
            const foot = cast.flank[along < -.75 ? 0 : along > .75 ? 2 : 1];
            inside = inCollapse(target, { ...center, y: foot.y }, heading, side);
        }
        else if (cast.fracture)
            inside = inCircle(target, center, radius, fractureTiming.vertical);
        else if (cast.tail)
            inside = inCircle(target, center, radius, 2.5);
        else if (kind === 'latigazo')
            inside = inWhipSweep(target, center, heading, from, to);
        else
            inside = inCircle(target, center, radius, kind === 'mortero' ? 2 : 2.75);
        // Only a moving whip can make contact between two samples.
        if (!inside && !(kind === 'latigazo' && combat && !cast.tail))
            continue;
        if (!allowed(mob, p))
            continue;
        const source = cast.tail?.source ?? { ...center, y: center.y + (kind === 'mortero' ? .55 : 1.05) };
        if (kind === 'latigazo' && combat && !cast.tail) {
            const contact = combat.contact(p.id, target, cast.started + to, cast.started + Math.max(24, from), (position, t) => {
                const frame = t - cast.started;
                return frame <= 36 && inWhipSweep(position, center, heading, frame - .65, frame + .65) &&
                    colossusContactClear(d, source, p, position) ? position : undefined;
            });
            if (!contact)
                continue;
        }
        else if (!inside || !colossusContactClear(d, source, p))
            continue;
        cast.hit.add(key);
        deal(p, cast, center);
    }
}
// Stop on a new wall, unloaded chunk or missing support. A one-block
// step is allowed. A broken path never resumes on the far side.
function openStep(d, a, b) {
    try {
        const y = Math.max(a.y, b.y) + .35;
        return d.isChunkLoaded(b) && !traceColossusPath(d, { ...a, y }, { ...b, y }) &&
            !!traceColossusPath(d, { ...b, y: b.y + .3 }, { ...b, y: b.y - .5 });
    }
    catch {
        return false;
    }
}
function renderFracture(cast, path, mob, allowed, last, tick) {
    const d = mob.dimension, start = fractureTiming.stomp;
    if (tick < start && beat(last, tick, 6)) {
        for (let i = 1; i < path.length; i += 2) {
            const p = path[i];
            particle(d, 'mortero_marca', { ...p, y: p.y + .12 });
        }
    }
    let candidates;
    for (let i = Math.max(0, last - start + 1); i <= tick - start && i < path.length; i++) {
        const p = path[i];
        if (!openStep(d, path[Math.max(0, i - 1)], p)) {
            path.length = i;
            break;
        }
        if (i % 5 === 0)
            impactDust(mob, p, 'geode_colossus');
        particle(d, 'mortero_esquirla', { ...p, y: p.y + .32 });
        if (i % 3 === 0 || i === path.length - 1)
            particle(d, 'desplome_lascas', p);
        // All segments share the same hit key. Never replay stale impacts after a stall.
        if (tick - start - i <= 3) {
            if (!candidates) {
                // One query covers this update only. Bound by the farthest pending
                // center, including steps, then test the actual cylinder at each point.
                let span = 0;
                for (let j = i + 1; j <= tick - start && j < path.length; j++) {
                    const q = path[j];
                    span = Math.max(span, Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z));
                }
                candidates = d.getPlayers({ location: p, maxDistance: span + Math.hypot(fractureTiming.radius, fractureTiming.vertical) });
            }
            strike(cast, mob, allowed, p, 0, 0, 0, undefined, candidates);
        }
    }
}
function intercept(d, source, end, first, last) {
    let from = arc(source, end, first / mortarFlightTicks);
    for (let tick = first; tick < last;) {
        tick = Math.min(last, tick + 2);
        const target = arc(source, end, tick / mortarFlightTicks);
        const wall = traceColossusPath(d, from, target);
        if (wall) {
            const { block, faceLocation } = wall;
            return { x: block.x + faceLocation.x, y: block.y + faceLocation.y, z: block.z + faceLocation.z };
        }
        from = target;
    }
}
function crossed(from, to, instant) { return from < instant && to >= instant; }
function beat(from, to, every) { return Math.floor(from / every) < Math.floor(to / every); }
export class ColossusAbilities {
    triggers;
    fractureReady = 0;
    memory = new ColossusAttackMemory();
    previous;
    observedAt = -Infinity;
    sites = [];
    constructor(now, stage) { this.triggers = new AbilityTriggers(now, stage); }
    noteHit(playerId, ranged, now) { this.triggers.noteHit(playerId, ranged, now); }
    observe(t, mob, stage, now, allowed, refresh = false) {
        if (!refresh && now - this.observedAt < 4)
            return;
        this.observedAt = now;
        this.sites = mob.dimension.getPlayers({ location: t.position, maxDistance: 18 }).filter(p => canFight(mob, p, allowed)).map(p => ({ id: p.id, location: p.location }));
        this.triggers.observe(this.sites, t.position, t, stage, now);
    }
    choose(t, mob, now, allowed, ground, force, focus, combat) {
        // Footprints can be four ticks old. Refresh positions at commitment: a
        // past observation must not fire a mortar, side slam or whip by itself.
        if (now !== this.observedAt)
            this.observe(t, mob, 0, now, allowed, true);
        const previous = combat?.enraged && this.previous && now - this.previous.at <= 240 ? this.previous.kind : undefined;
        const visible = (aim) => {
            try {
                return !traceColossusPath(mob.dimension, offset(t.position, t, 0, 0, 1), offset(aim, t, 0, 0, 1));
            }
            catch {
                return false;
            }
        };
        this.sites = this.sites.filter(s => visible(s.location));
        if (!force && !this.sites.length)
            return;
        // The exceptional Geode prefers a marked shoulder over a ranged
        // response when an aggressor is standing on a supported flank.
        if (t.exceptional && t.frenzy && combat && (!force || focus) && previous !== 'desplome') {
            const flank = this.sites.find(p => combat.recentHit(p.id, now) && exposedFlank(t.position, t, p.location));
            if (flank) {
                const slam = this.plan(t, mob, now, ground, 'desplome', flank.location, combat, false);
                if (slam?.spires) {
                    slam.remember = true;
                    combat.focus(flank.id);
                    return slam;
                }
            }
        }
        const first = this.plan(t, mob, now, ground, force, focus, combat, previous !== 'fracture');
        if (!first || !combat?.enraged)
            return first;
        first.remember = true;
        if (!focus || !force || first.fracture || previous !== first.kind && !(previous && this.memory.unreliable(first.kind)))
            return first;
        const other = alternateCounter(first.kind, t.position, t, focus);
        if (other && (!this.memory.unreliable(other) || this.memory.unreliable(first.kind)) && visible(focus)) {
            const alt = this.plan(t, mob, now, ground, other, focus, combat, false);
            if (alt && alt.kind === other) {
                if (other === 'mortero') {
                    const end = alt.marks[0].center;
                    try {
                        if (!inCircle(end, focus, 2, 2) || intercept(mob.dimension, offset(t.position, t, -.4, 0, 3.45), { ...end, y: end.y + .2 }, 0, mortarFlightTicks))
                            return first;
                    }
                    catch {
                        return first;
                    }
                }
                if (other === 'emboscada')
                    alt.backup = first; // planBurrow may still reject its footprint.
                alt.remember = true;
                return alt;
            }
        }
        if (first.kind === 'emboscada' || first.kind === 'mortero') {
            // Forced counters carry a predicted point, not an ID. Do not blend
            // another attacker's location into the shot in multiplayer.
            const ids = combat.recentAttackerIds(now);
            const observed = ids.length === 1 ? this.sites.find(p => p.id === ids[0]) : undefined;
            if (observed) {
                const aim = shorterLead(focus, observed.location);
                if (flatDistanceSquared(aim, focus) > .01 && visible(aim)) {
                    const retry = this.plan(t, mob, now, ground, first.kind, aim, combat, false);
                    if (retry) {
                        retry.remember = true;
                        return retry;
                    }
                }
            }
        }
        return first;
    }
    // A committed sequence must retain its promised motion. Do not let the
    // variety planner replace the finishing side slam or tail with a mortar.
    sequence(t, mob, now, ground, kind, aim, combat) {
        const f = combat.frenzy;
        const armed = f.repeat && (f.state === 'ready' || f.state === 'attack' && f.action === 1);
        if (!t.duel || !combat.presentation.ready && !armed)
            return;
        if (kind === 'fracture') {
            if (t.kind !== 'geode_colossus' || !inCircle(aim, t.position, fractureTiming.reach, 3))
                return;
            const move = this.plan(t, mob, now, ground, undefined, aim, combat, true);
            if (!move?.fracture)
                return;
            move.remember = true;
            move.counter = true;
            return move;
        }
        const move = this.plan(t, mob, now, ground, kind, aim, combat, false);
        if (!move || move.kind !== kind || move.fracture || move.tail)
            return;
        move.remember = true;
        move.counter = true;
        return move;
    }
    plan(t, mob, now, ground, force, focus, combat, allowFracture) {
        const h = { dx: t.dx, dz: t.dz }, origin = { ...t.position };
        const phaseTwo = combat?.enraged;
        const committed = combat?.frenzy.state === 'ready' || combat?.frenzy.repeat && combat.frenzy.state === 'attack' && combat.frenzy.action === 1;
        if (allowFracture && combat && t.kind === 'geode_colossus' && (committed || phaseTwo && now >= this.fractureReady)) {
            let recent, cost = Infinity;
            if (!focus)
                for (const p of this.sites) {
                    if (!combat.recentHit(p.id, now) || !inCircle(p.location, origin, fractureTiming.reach, 3))
                        continue;
                    const score = combat.targetCost(p.id, flatDistanceSquared(p.location, origin));
                    if (score < cost) {
                        cost = score;
                        recent = p;
                    }
                }
            const aim = focus ?? (recent && combat.lead(recent.id, recent.location, now, 32, 4, origin));
            if (aim) {
                const path = fracturePath(origin, aim, ground);
                if (path.length >= 3 && path.some(step => inCircle(aim, step, fractureTiming.radius, fractureTiming.vertical))) {
                    if (recent)
                        combat.focus(recent.id);
                    return { kind: 'mortero', side: 1, origin, heading: h, started: now, duration: fractureTiming.duration,
                        spires: t.frenzy ? geodeFormation(origin, h, 1, ground, !!t.exceptional, path) : undefined,
                        fracture: path, marks: [], last: -1, hit: new Set(), flank: [], intercepted: new Set() };
                }
            }
        }
        if (phaseTwo && focus && !force)
            return;
        // A tail outside the rig's sweep cannot strike an arbitrary remote disk.
        if (combat?.trial && force === 'latigazo' && focus && !inCircle(focus, origin, 5.5, 2.75)) {
            if (!phaseTwo)
                return;
            force = 'emboscada';
        }
        const fallback = focus ?? offset(origin, h, 10, 0);
        const choice = force ? { kind: force, side: (local(fallback, origin, h).side >= 0 ? 1 : -1), targets: [fallback] } :
            this.triggers.choose(t.kind, this.sites, origin, h, now, p => grounded(p, ground)?.y);
        if (!choice)
            return;
        const { kind } = choice;
        let { side } = choice;
        const targetIds = !force && combat && (kind === 'mortero' || kind === 'emboscada') ?
            new Map(this.sites.map(site => [site.location, site.id])) : undefined;
        const predicted = (p, ticks, max) => {
            const id = targetIds?.get(p);
            return id && combat ? combat.lead(id, p, now, ticks, max) : p;
        };
        if (kind === 'desplome' && !force && combat) {
            let left = 0, right = 0;
            for (const site of this.sites) {
                const point = combat.lead(site.id, site.location, now, 34, 7.5, origin);
                if (inCollapse(point, origin, h, -1))
                    left++;
                else if (inCollapse(point, origin, h, 1))
                    right++;
            }
            if (left !== right)
                side = right > left ? 1 : -1;
        }
        if ((kind === 'latigazo' || kind === 'emboscada') !== (t.kind === 'astral_centipede'))
            return;
        const cast = { kind, side, origin, heading: h, started: now, duration: abilityTiming[kind].duration, marks: [], last: -1, hit: new Set(), flank: [], intercepted: new Set() };
        if (kind === 'latigazo' && force && combat && focus && !inCircle(focus, origin, 5.5, 2.75)) {
            const segment = centipedeTailSource(focus, origin, h), center = grounded(focus, ground);
            if (!segment || !center || Math.abs(center.y - focus.y) > 2)
                return;
            const support = grounded(segment, ground) ?? segment;
            cast.tail = { source: { ...support, y: support.y + .85 }, area: mark(center, 2.9, ground) };
        }
        if (kind === 'emboscada') {
            const point = choice.targets[0];
            const range = force && combat ? colossusRetaliationRange : 18;
            if (!point || !inCircle(point, origin, range, 18))
                return;
            const ahead = predicted(point, 30, 7.5);
            const destination = inCircle(ahead, origin, range, 18) ? ahead : point;
            const center = grounded(destination, ground) ?? grounded(point, ground);
            if (!center)
                return;
            if (combat && Math.abs(center.y - point.y) > 2.75)
                return;
            if (phaseTwo) {
                const path = burrowPath({ ...origin, ...h }, center, 0);
                cast.trail = [];
                for (let frame = 0; frame <= abilityTiming.emboscada.impact; frame += 2) {
                    const p = burrowAt(path, frame);
                    const tip = grounded(offset(p, p, 5.4, 0), ground);
                    if (!tip)
                        return;
                    const prev = cast.trail.at(-1);
                    if (prev) {
                        if (Math.abs(prev.y - tip.y) > 1)
                            return;
                        const y = Math.max(prev.y, tip.y) + .35;
                        try {
                            if (traceColossusPath(mob.dimension, { ...prev, y }, { ...tip, y }))
                                return;
                        }
                        catch {
                            return;
                        }
                    }
                    cast.trail.push(tip);
                }
            }
            cast.marks = [mark(center, 2.9, ground)];
            cast.target = center;
        }
        if (kind === 'mortero') {
            if (!choice.targets.length)
                return;
            const targets = choice.targets.map(p => {
                const ahead = predicted(p, 58, 12);
                return inCircle(ahead, origin, 16, 8) ? ahead : p;
            });
            cast.marks = mortarMarks(targets, h, ground);
            if (!cast.marks.length)
                cast.marks = mortarMarks(choice.targets, h, ground);
            if (!cast.marks.length)
                return;
        }
        if (kind === 'desplome') {
            if (t.frenzy)
                cast.spires = geodeFormation(origin, h, side, ground, !!t.exceptional);
            for (const along of [-1.5, 0, 1.5]) {
                const p = offset(origin, h, along, side * 1.75);
                cast.flank.push(grounded(p, ground) ?? p);
            }
        }
        return cast;
    }
    start(cast, now) {
        cast.started = now;
        if (cast.remember) {
            this.previous = { kind: cast.fracture ? 'fracture' : cast.kind, at: now };
            this.memory.remember(this.previous.kind);
        }
        if (cast.fracture)
            this.fractureReady = now + 160;
        else
            this.triggers.spend(cast.kind, now);
    }
    complete(cast) {
        if (cast.remember)
            this.memory.outcome(cast.fracture ? 'fracture' : cast.kind, !!cast.connected);
    }
    render(cast, mob, now, allowed, combat) {
        const tick = Math.min(cast.duration, now - cast.started), last = cast.last;
        if (tick <= last)
            return;
        cast.last = tick;
        const d = mob.dimension, at = cast.origin, h = cast.heading;
        if (cast.spires && last < 0 && tick < 4)
            for (const p of cast.spires.points)
                particle(d, cast.spires.rare ? 'geode_spire_rare' : 'geode_spire', p);
        if (cast.fracture)
            return renderFracture(cast, cast.fracture, mob, allowed, last, tick);
        if (cast.tail) {
            const { source, area } = cast.tail;
            if (tick < 24 && beat(last, tick, 6)) {
                particle(d, 'latigazo_ambar', source);
                for (const point of area.ring)
                    particle(d, 'latigazo_ambar', point);
            }
            if (crossed(last, tick, 24)) {
                strike(cast, mob, allowed, area.center);
                particle(d, 'emboscada_polvo', area.center);
            }
            return;
        }
        if (cast.kind === 'latigazo') {
            if (cast.counter && tick < 24 && beat(last, tick, 8))
                colossusWarningRing(d, at, 5.5, 'latigazo_ambar');
            if (tick < 24 && beat(last, tick, 2)) {
                const along = 5.4 - 10.8 * tick / 24;
                particle(d, 'latigazo_ambar', offset(at, h, along, .42 * Math.sin(tick * .32), .9));
            }
            if (tick >= 24 && last < 36) {
                const a = whipAngle(tick);
                particle(d, 'latigazo_ambar', offset(at, h, -5.5 * Math.cos(a), 5.5 * Math.sin(a), .25));
                strike(cast, mob, allowed, at, 0, last, tick, combat);
            }
        }
        else if (cast.kind === 'emboscada') {
            const target = cast.target;
            if (cast.trail && tick < 30 && beat(last, tick, 2)) {
                const tip = cast.trail[Math.floor(tick / 2)];
                particle(d, 'emboscada_aviso', { ...tip, y: tip.y + .16 });
                if (beat(last, tick, 6))
                    particle(d, 'emboscada_polvo', tip);
            }
            if (tick < 30 && beat(last, tick, 6)) {
                for (const p of cast.marks[0].ring)
                    particle(d, 'emboscada_aviso', p);
                if (!cast.trail)
                    particle(d, 'emboscada_aviso', offset(at, h, 5.4, 0, .1));
            }
            if (crossed(last, tick, 30)) {
                // Do not award a late strike or erupt through a newly placed obstruction.
                if (cast.trail && (tick > 33 || !openStep(d, cast.trail.at(-2), target)))
                    return;
                if (cast.trail)
                    impactDust(mob, target, 'astral_centipede');
                strike(cast, mob, allowed, target);
                particle(d, 'emboscada_granos', target);
                particle(d, 'emboscada_polvo', target);
            }
        }
        else if (cast.kind === 'desplome') {
            if (tick >= 10 && tick < 32 && beat(last, tick, 6))
                for (const p of cast.flank)
                    particle(d, 'desplome_aviso', p);
            if (crossed(last, tick, 34)) {
                strike(cast, mob, allowed, at);
                for (const p of cast.flank) {
                    particle(d, 'desplome_humo', p);
                    particle(d, 'desplome_lascas', p);
                }
            }
        }
        else {
            const source = offset(at, h, -.4, 0, 3.45);
            if (tick < 28 && beat(last, tick, 3))
                particle(d, 'mortero_carga', source);
            for (const [i, m] of cast.marks.entries()) {
                if (cast.intercepted.has(i))
                    continue;
                const launch = mortarLaunch(i), hit = launch + mortarFlightTicks;
                const end = { ...m.center, y: m.center.y + .2 };
                if (last < hit && tick >= launch) {
                    const wall = intercept(d, source, end, Math.max(0, last - launch), Math.min(mortarFlightTicks, tick - launch));
                    if (wall) {
                        cast.intercepted.add(i);
                        particle(d, 'mortero_impacto', wall);
                        continue;
                    }
                    if (tick < hit)
                        particle(d, 'mortero_esquirla', arc(source, end, (tick - launch) / mortarFlightTicks));
                }
                if (last < 0 && combat)
                    for (const p of m.ring)
                        particle(d, 'mortero_marca', p);
                if (tick >= hit - mortarWarningTicks && tick < hit && (crossed(last, tick, hit - mortarWarningTicks) || beat(last, tick, 6))) {
                    for (const p of m.ring)
                        particle(d, 'mortero_marca', p);
                }
                if (crossed(last, tick, hit)) {
                    strike(cast, mob, allowed, m.center, i);
                    particle(d, 'mortero_impacto', m.center);
                }
            }
        }
    }
}
