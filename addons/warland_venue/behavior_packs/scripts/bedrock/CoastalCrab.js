import { habitatTarget, habitatWindow } from './ColossusHabitat.js';
import { retainsCoastalFinish } from '../core/FrenzyReserve.js';
import { approachStep, followup, readThreat } from '../core/ColossusFollowup.js';
import { ColossusPursuit } from '../core/ColossusPursuit.js';
import { ColossusAttackMemory } from '../core/ColossusAttackMemory.js';
import { impactDust } from './ColossusCues.js';
import { colossusContactClear, colossusParticle, isColossusTarget, traceColossusPath } from './ColossusReach.js';
import { flatDistanceSquared } from '../core/ColossusReach.js';
import { combatPhase, sampleMotionMargin } from '../core/ColossusCombat.js';
import { observeColossus } from './ColossusObservation.js';
import { ItemStack, system } from '@minecraft/server';
import { dealColossusContact } from './ColossusAbilities.js';
import { coastalImpactDamage } from '../core/ColossusAbilities.js';
import { COAST, tidalYaw, brineSpan, chargeDistance, coastalActivationRange, coastalCanStart, coastalChargeContact, coastalCycle, coastalReach, coastalSupport, coastHit, coastalOffset, emergenceAt, hookDistance } from '../core/CoastalCrab.js';
import { turn } from '../core/ColossusSummon.js';
import { damageStage } from '../core/Colossi.js';
import { passableForShadow } from '../equipment/ShadowStep.js';
import { isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { stopCoastalCamera } from './CoastalCamera.js';
import { updateEmergenceAnchor } from './CoastalAnchorVisual.js';
const wait = () => new Promise(resolve => system.runTimeout(resolve, 1));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const water = (id) => id === 'minecraft:water' || id === 'minecraft:flowing_water';
const waterPlant = (id) => ['minecraft:seagrass', 'minecraft:kelp', 'minecraft:kelp_plant', 'minecraft:sea_pickle'].includes(id);
const naturalLand = /^minecraft:(?:sand|red_sand|sandstone|red_sandstone|stone|gravel|grass_block|dirt|coarse_dirt|clay|mud|granite|andesite|diorite|moss_block|calcite|tuff)$/;
function surfaceReader(d, excluded, sameTick = false) {
    const cache = new Map();
    const loadedChunks = sameTick ? new Map() : undefined;
    const chunkLoaded = (x, z) => {
        if (!loadedChunks)
            return d.isChunkLoaded({ x, y: 64, z });
        const key = Math.floor(x / 16) + ',' + Math.floor(z / 16);
        const cached = loadedChunks.get(key);
        if (cached !== undefined)
            return cached;
        const loaded = d.isChunkLoaded({ x, y: 64, z });
        loadedChunks.set(key, loaded);
        return loaded;
    };
    return (x, z) => {
        x = Math.floor(x);
        z = Math.floor(z);
        const key = x + ',' + z;
        if (cache.has(key))
            return cache.get(key);
        let surface;
        if (!excluded(x, z, 1) && chunkLoaded(x, z)) {
            let block = d.getTopmostBlock({ x, z });
            // Some heightmaps return the solid bed below the water. Check the waterline too.
            if (block && block.y < 63) {
                const sea = d.getBlock({ x, y: 62, z });
                if (sea && (water(sea.typeId) || waterPlant(sea.typeId)))
                    block = sea;
            }
            for (let i = 0; block && i < 6; i++) {
                if (water(block.typeId) || waterPlant(block.typeId)) {
                    let above = block.above();
                    while (above && above.y < block.y + 12 && (water(above.typeId) || waterPlant(above.typeId)))
                        above = above.above();
                    if (above?.isAir) {
                        surface = { y: above.y, water: true };
                        for (let depth = 1; depth <= 3; depth++) {
                            const bed = above.below(depth);
                            if (!bed || water(bed.typeId) || waterPlant(bed.typeId))
                                continue;
                            if (naturalLand.test(bed.typeId))
                                surface.bed = bed.y + 1;
                            break;
                        }
                    }
                    break;
                }
                if (naturalLand.test(block.typeId)) {
                    const above = block.above();
                    if (above && (water(above.typeId) || waterPlant(above.typeId))) {
                        block = above;
                        continue;
                    }
                    surface = { y: block.y + 1, water: false };
                    break;
                }
                if (!passableForShadow(block) || block.isLiquid || isProtectedTerrainBlock(block.typeId))
                    break;
                block = block.below();
            }
        }
        cache.set(key, surface);
        return surface;
    };
}
function clearanceReader(d, sameTick = false) {
    const free = (x, y, z) => {
        const b = d.getBlock({ x, y, z });
        return !!b && (passableForShadow(b) || waterPlant(b.typeId)) && (!b.isLiquid || water(b.typeId))
            && !b.getComponent('minecraft:inventory');
    };
    let blocks;
    const sample = sameTick ? (x, y, z) => {
        blocks ??= new Map();
        const key = x + ',' + y + ',' + z, cached = blocks.get(key);
        if (cached !== undefined)
            return cached;
        const clear = free(x, y, z);
        blocks.set(key, clear);
        return clear;
    } : free;
    return (p) => {
        const x = Math.floor(p.x), z = Math.floor(p.z);
        return sample(x, Math.floor(p.y + .3), z) && sample(x, Math.floor(p.y + 1.35), z);
    };
}
function safeBody(p, h, { surface, clear }, excluded) {
    if (excluded(p.x, p.z, 3))
        return false;
    for (const side of [-1.15, 0, 1.15])
        for (const front of [-.85, 0, 1.1]) {
            const at = coastalOffset(p, h, front, side), s = surface(at.x, at.z);
            if (!s || (!s.water && s.y > p.y + .48) || !clear(at))
                return false;
        }
    return true;
}
// Lift the shell as its front reaches a beach lip; sample ahead for a gradual rise.
function emergenceOnTerrain(origin, shore, h, age, terrain, excluded) {
    const p = emergenceAt(origin, shore, age);
    if (age > 18) {
        for (const side of [-1.15, 0, 1.15])
            for (const front of [-.85, .2, 1.1, 1.7, 2.15]) {
                const at = coastalOffset(p, h, front, side), s = terrain.surface(at.x, at.z);
                if (s && !s.water && s.y <= shore.y + .5)
                    p.y = Math.max(p.y, s.y - Math.max(0, front - 1.1) * .7);
            }
    }
    return safeBody(p, h, terrain, excluded) ? p : undefined;
}
export const coastStoneType = 'minecraft:andesite';
export const coastStoneSupport = (id) => naturalLand.test(id);
export const exposedCoastRock = /^minecraft:(?:stone|andesite|granite|diorite|calcite|tuff|sandstone|red_sandstone)$/;
function shoreAnchor(d, origin, landing, heading, read, protectedNear) {
    let onSand;
    for (const ahead of [7.5, 7, 8, 6.5])
        for (const side of [-1.5, -2.25, -.75]) {
            const at = coastalOffset(origin, heading, ahead, side), surface = read(at.x, at.z);
            if (!surface || surface.water || Math.abs(surface.y - landing.y) > 1)
                continue;
            const p = { x: Math.floor(at.x), y: surface.y, z: Math.floor(at.z) };
            const ground = d.getBlock({ ...p, y: p.y - 1 }), above = d.getBlock(p);
            if (!ground || !above?.isAir)
                continue;
            if (exposedCoastRock.test(ground.typeId))
                return { anchor: { x: p.x + .5, y: p.y, z: p.z + .5 } };
            if (!onSand && coastStoneSupport(ground.typeId)
                && !protectedNear(p) && !d.getPlayers({ location: p, maxDistance: 3 }).length) {
                // Choose the seaward face of a rock resting on the sand, outside the body's route.
                const xFace = Math.abs(heading.dx) > Math.abs(heading.dz);
                onSand = { stone: p, anchor: { x: p.x + .5 - (xFace ? Math.sign(heading.dx) * .5 : 0), y: p.y + .78,
                        z: p.z + .5 - (xFace ? 0 : Math.sign(heading.dz) * .5) } };
            }
        }
    return onSand;
}
export async function findCoastalSite(d, at, forward, excluded, current, protectedNear) {
    const read = surfaceReader(d, excluded);
    const terrain = { surface: read, clear: clearanceReader(d) };
    let attempts = 0;
    // A shore can run between the spokes of a radial search. Use a staggered grid.
    const sites = [];
    for (let dx = -36; dx <= 36; dx += 3)
        for (let dz = -36; dz <= 36; dz += 3) {
            const radius = Math.hypot(dx, dz);
            if (radius < 6 || radius > 38)
                continue;
            sites.push({ x: Math.floor(at.x + dx) + .5, z: Math.floor(at.z + dz) + .5, score: radius - .18 * (dx * forward.dx + dz * forward.dz) });
        }
    sites.sort((a, b) => a.score - b.score);
    for (const cell of sites) {
        if (++attempts % 18 === 0) {
            await wait();
            if (!current())
                throw Error('[Venue] Búsqueda cancelada.');
        }
        const sea = read(cell.x, cell.z);
        if (!sea?.water || Math.abs(at.y - sea.y) > 48)
            continue;
        const origin = { x: cell.x, z: cell.z, y: sea.y - 1.45 };
        for (const angle of [0, 45, -45, 90, -90, 135, -135, 180]) {
            const heading = turn(forward, angle), landing = coastalOffset(origin, heading, 81 / 16, 0);
            const ground = read(landing.x, landing.z);
            if (!ground || ground.water || ground.y - sea.y > 1 || ground.y < sea.y - .75)
                continue;
            landing.y = ground.y;
            if (d.getPlayers({ location: origin, maxDistance: 3 }).length || d.getPlayers({ location: landing, maxDistance: 3 }).length)
                continue;
            if (![0, 18, 37, 45, 52, 60, 69, 93].every(t => emergenceOnTerrain(origin, landing, heading, t, terrain, excluded)))
                continue;
            const contact = shoreAnchor(d, origin, landing, heading, read, protectedNear);
            if (contact)
                return { origin, landing, heading, ...contact };
        }
    }
    throw Error('[Venue] Acércate a una orilla con agua y una salida despejada para el crustáceo.');
}
// A patrol throw uses the first exposed rock face actually visible from the launcher.
function patrolAnchor(d, p, h, read) {
    const socket = coastalOffset(p, h, 28 / 16, -24.3 / 16);
    socket.y += 15 / 16;
    for (const front of [4.3, 3.7, 4.8])
        for (const side of [-1.5, -2, -1]) {
            const cell = coastalOffset(p, h, front, side), s = read(cell.x, cell.z);
            if (!s || s.water || Math.abs(s.y - p.y) > 2)
                continue;
            const target = { x: Math.floor(cell.x) + .5, y: s.y - .08, z: Math.floor(cell.z) + .5 };
            const dx = target.x - socket.x, dy = target.y - socket.y, dz = target.z - socket.z, len = Math.hypot(dx, dy, dz);
            const hit = d.getBlockFromRay(socket, { x: dx / len, y: dy / len, z: dz / len }, { maxDistance: len + .05, includeLiquidBlocks: false, includePassableBlocks: false });
            if (hit && exposedCoastRock.test(hit.block.typeId))
                return {
                    x: hit.block.x + hit.faceLocation.x, y: hit.block.y + hit.faceLocation.y, z: hit.block.z + hit.faceLocation.z,
                };
        }
}
const yaw = (h) => Math.atan2(-h.dx, h.dz) * 180 / Math.PI;
const steer = (a, b, fallback) => {
    const n = distance(a, b);
    return n < .1 ? fallback : { dx: (b.x - a.x) / n, dz: (b.z - a.z) / n };
};
export class CoastalEncounter {
    excluded;
    allowed;
    save;
    pursuit = new ColossusPursuit();
    attacks = new ColossusAttackMemory();
    get activeAttack() {
        const k = this.cast?.kind;
        return k === 'sweep' || k === 'charge' || k === 'brine' ? k : undefined;
    }
    get occupied() { return !!this.cast || !!this.pincher || !!this.submerged; }
    submerged;
    nextDive = 0;
    diveSide = 1;
    pincher;
    get special() { return !!this.cast?.axis; }
    cast;
    attackIndex = 0;
    nextAttack = 0;
    nextHook = 0;
    nextCourse = 0;
    idleUntil = 0;
    nextIdle = 0;
    lastSaved = 0;
    anchored = false;
    nextApproach = 0;
    bypass;
    sidestep;
    landfall = 0;
    soundOrigin;
    lastTravelSound = -Infinity;
    request;
    constructor(excluded, allowed, save) {
        this.excluded = excluded;
        this.allowed = allowed;
        this.save = save;
    }
    pose(mob, n) {
        if (mob.getProperty('warland_venue:coast_pose') !== n)
            mob.setProperty('warland_venue:coast_pose', n);
    }
    move(t, mob, p) {
        mob.teleport(p, { rotation: { x: 0, y: yaw(t) } });
        t.position = { ...p };
    }
    begin(kind, t, mob, now, anchor) {
        this.cast = { kind, start: now, hit: new Set(), travel: 0, anchor, frame: now };
        mob.clearVelocity();
        mob.setRotation({ x: 0, y: yaw(t) });
        this.pose(mob, COAST.poses[kind]);
        return this.cast;
    }
    stance(t, mob, support) {
        const set = (k, value) => {
            const key = 'warland_venue:' + k;
            if (mob.getProperty(key) !== value)
                mob.setProperty(key, value);
        };
        set('coast_pitch', support.pitch);
        set('coast_roll', support.roll);
        support.footPixels(t.position.y).forEach((y, i) => set('leg_' + i, y));
    }
    advance(t, mob, terrain, ahead, side, h = t, stepUp = false) {
        const p = coastalOffset(t.position, h, ahead, side);
        if (this.excluded(p.x, p.z, 3))
            return false;
        let support = coastalSupport(p, h, terrain.surface);
        if (!support || Math.abs(support.y - p.y) > 1.35)
            return false;
        const clear = (profile) => [-1.15, 0, 1.15].every(lateral => [-.85, 0, 1.1].every(front => {
            const at = coastalOffset(p, h, front, lateral);
            at.y += profile.offset(front, lateral) + .23;
            return terrain.clear(at);
        }));
        p.y += Math.max(-.22, Math.min(.26, support.y - p.y));
        if (!clear(support)) {
            if (!stepUp || support.y <= p.y)
                return false;
            const lift = p.y;
            p.y = support.y;
            if (!clear(support))
                return false;
            if (terrain.surface(t.position.x, t.position.z)?.water) {
                // Verify the destination at full height, then rise in the old footprint.
                // Do not count a lift as horizontal travel or move into the bank early.
                p.x = t.position.x;
                p.z = t.position.z;
                p.y = lift;
                support = coastalSupport(p, h, terrain.surface);
                if (!support || !clear(support))
                    return false;
            }
        }
        const changed = h.dx !== t.dx || h.dz !== t.dz;
        t.dx = h.dx;
        t.dz = h.dz;
        if (changed || distance(p, t.position) > .0001 || Math.abs(p.y - t.position.y) > .001)
            this.move(t, mob, p);
        this.stance(t, mob, support);
        return true;
    }
    // A wet centre keeps its approach even after the outermost feet find sand.
    // When blocked, walk parallel to the obstacle long enough to clear a full
    // shell. Keep the facing to avoid clipping the corner during a 90° turn.
    bankStep(t, mob, terrain, bearing, stride) {
        const slide = this.sidestep;
        this.sidestep = undefined;
        const along = (face, side, left) => {
            if (!this.advance(t, mob, terrain, 0, side * stride, face, true))
                return false;
            if (left > stride + .001)
                this.sidestep = { face, side, remaining: left - stride };
            return true;
        };
        if (slide && slide.face.dx * bearing.dx + slide.face.dz * bearing.dz > .35 &&
            along(slide.face, slide.side, slide.remaining))
            return true;
        if (this.advance(t, mob, terrain, stride, 0, bearing, true))
            return true;
        // Prefer the lower accessible bank. Reject high walls, chests and unknown terrain.
        const cost = (side) => {
            const p = coastalOffset(t.position, bearing, 2.5, side * 3.5), s = terrain.surface(p.x, p.z);
            return !s || s.y > t.position.y + 1.8 ? 2 : s.water ? 1 : 0;
        };
        const side = cost(-1) < cost(1) ? -1 : 1;
        return along(bearing, side, 3.5) || along(bearing, -side, 3.5);
    }
    travelSound(mob, before, after, now) {
        const pose = mob.getProperty('warland_venue:coast_pose');
        const wet = pose === COAST.poses.swim;
        if (!wet && pose !== COAST.poses.walk && pose !== COAST.poses.rock) {
            this.soundOrigin = undefined;
            return;
        }
        if (distance(before, after) < .001)
            return;
        this.soundOrigin ??= before;
        if (now - this.lastTravelSound < 12 || distance(after, this.soundOrigin) < (wet ? .85 : .55))
            return;
        this.soundOrigin = after;
        this.lastTravelSound = now;
        try {
            mob.dimension.playSound(wet ? 'warland_venue.coastal_nado_breve' : 'warland_venue.coastal_pisada', after, { volume: .6 });
        }
        catch { /* El sonido no altera la marcha ni el combate. */ }
    }
    approach(t, mob, terrain, target, pursuit) {
        const bearing = pursuit ?? steer(t.position, target, t);
        const step = (h) => {
            if (!h || !this.advance(t, mob, terrain, .24, 0, h, true))
                return false;
            this.bypass = h === bearing ? undefined : h;
            this.pose(mob, terrain.surface(t.position.x, t.position.z)?.water ? COAST.poses.swim : COAST.poses.rock);
            return true;
        };
        if (terrain.surface(t.position.x, t.position.z)?.water) {
            this.bypass = undefined;
            const moved = this.bankStep(t, mob, terrain, bearing, .24);
            this.pose(mob, moved ? COAST.poses.swim : COAST.poses.rest);
            return moved;
        }
        this.sidestep = undefined;
        if (step(bearing) || step(this.bypass))
            return true;
        for (const angle of [32, -32, 64, -64, 95, -95, 145, -145, 180])
            if (step(turn(bearing, angle)))
                return true;
        this.bypass = undefined;
        this.pose(mob, COAST.poses.rest);
        return false;
    }
    hit(t, mob, c, kind, previous, now, combat, beam) {
        const d = mob.dimension, at = t.position;
        const width = kind === 'charge' ? Math.hypot(coastalReach.chargeWidth, coastalReach.chargeDepth) + distance(previous, at) :
            beam ? Math.hypot(beam.head, coastalReach.brineWidth) : coastalReach.sweep;
        const vertical = (beam?.geometry.vertical ?? coastalReach.vertical) + Math.abs(previous.y - at.y), start = c.start + (kind === 'brine' ? 34 : kind === 'charge' ? 30 : 22);
        for (const p of d.getPlayers({ location: at, maxDistance: Math.hypot(width + (combat ? sampleMotionMargin : 0), vertical) })) {
            if (c.hit.has(p.id) || !isColossusTarget(p) || !this.allowed(mob, p))
                continue;
            const test = (pos, tick) => {
                const u = Math.max(0, (tick - c.frame) / Math.max(1, now - c.frame));
                const center = kind === 'charge' && combat ?
                    { x: previous.x + (at.x - previous.x) * u, y: previous.y + (at.y - previous.y) * u, z: previous.z + (at.z - previous.z) * u } : at;
                const span = beam && brineSpan(tick - c.start, beam.wall, beam.geometry.length);
                const contact = kind === 'charge' ? coastalChargeContact(combat ? center : previous, center, t, pos) :
                    coastHit(kind, center, t, pos, span?.head, span?.tail, beam?.geometry.vertical) ? center : undefined;
                if (!contact)
                    return;
                const source = beam?.geometry.start ?? { ...contact, y: contact.y + .8 };
                if (beam) {
                    const ahead = (pos.x - source.x) * t.dx + (pos.z - source.z) * t.dz;
                    const beamY = source.y + ahead * beam.geometry.slope;
                    const height = p.getHeadLocation().y - p.location.y;
                    if (pos.y > beamY + .65 || pos.y + height < beamY - .65)
                        return;
                }
                if (colossusContactClear(d, source, p, pos))
                    return contact;
            };
            const contact = combat && !c.axis ? combat.contact(p.id, p.location, now, Math.max(c.frame, start), test) : test(p.location, now);
            if (!contact)
                continue;
            c.hit.add(p.id);
            const power = COAST.strikes[kind];
            if (dealColossusContact(p, power, power, coastalImpactDamage))
                c.connected = true;
            if (!p.isValid || !p.getComponent('minecraft:health')?.currentValue)
                continue;
            const push = steer(contact, p.location, t);
            p.applyKnockback({ x: push.dx * .55, z: push.dz * .55 }, kind === 'charge' ? .28 : .16);
        }
    }
    beam(t, h, aim, ledge = false) {
        const { mouth, brineHeight, brineSlope } = coastalReach;
        const start = coastalOffset(t.position, h, mouth, 0);
        start.y += brineHeight;
        const rise = aim ? (aim.y + .48 - start.y) / Math.max(1, distance(start, aim)) : -brineSlope;
        return { start, slope: Math.max(ledge ? -2.6 : -brineSlope, Math.min(ledge ? 2.6 : .29, rise)),
            length: ledge && aim ? Math.min(coastalReach.brineLength, distance(start, aim) + .75) : coastalReach.brineLength,
            vertical: ledge ? coastalReach.brineLedge : coastalReach.vertical };
    }
    brineLane(t, d, beam) {
        const { start, slope, length } = beam;
        const end = coastalOffset(start, t, length, 0);
        end.y += length * slope;
        try {
            if (traceColossusPath(d, { ...t.position, y: start.y }, start))
                return 0;
            const wall = traceColossusPath(d, start, end);
            return wall ? Math.min(length, Math.hypot(wall.block.x + wall.faceLocation.x - start.x, wall.block.z + wall.faceLocation.z - start.z)) : length;
        }
        catch {
            return 0;
        }
    }
    brineWarning(t, d, beam) {
        const { start, slope } = beam, length = this.brineLane(t, d, beam);
        for (const fraction of [0, .33, .66, 1]) {
            const travel = length * fraction, p = coastalOffset(start, t, travel, 0);
            p.y += travel * slope;
            colossusParticle(d, 'coast_drip', p);
        }
    }
    sweepWarning(t, mob) {
        for (const angle of [-90, -60, -30, 0, 30, 60, 90]) {
            const radians = angle * Math.PI / 180, r = coastalReach.sweep;
            const p = coastalOffset(t.position, t, Math.cos(radians) * r, Math.sin(radians) * r);
            p.y += .15;
            colossusParticle(mob.dimension, 'coast_sand', p);
        }
    }
    intercept(kind, id, pos, at, now, combat, ledge = false) {
        if (!(ledge && kind === 'brine' ? Math.abs(pos.y - at.y) <= coastalReach.brineLedge && flatDistanceSquared(at, pos) <= coastalActivationRange('brine') ** 2 :
            coastalCanStart(kind, at, pos)))
            return;
        if (kind === 'charge') {
            for (const age of [38, 48, 58, 66]) {
                const point = combat?.lead(id, pos, now, age, 9.5, at) ?? pos;
                if (coastalCanStart(kind, at, point) && flatDistanceSquared(at, point) <= (chargeDistance(age) + coastalReach.chargeWidth) ** 2)
                    return point;
            }
            return;
        }
        const age = kind === 'sweep' ? 24 : 34 + Math.ceil(5 * Math.min(1, distance(at, pos) / coastalActivationRange('brine')));
        const point = combat?.lead(id, pos, now, age, kind === 'sweep' ? 5.8 : 8.5, at) ?? pos;
        if (ledge && kind === 'brine' && Math.abs(point.y - at.y) <= coastalReach.brineLedge &&
            flatDistanceSquared(at, point) <= coastalActivationRange('brine') ** 2)
            return point;
        if (coastalCanStart(kind, at, point))
            return point;
    }
    canConnect(t, d, attack, p, aim, ledge = false) {
        const at = t.position, source = { ...at, y: at.y + .86 };
        if (attack !== 'brine')
            return colossusContactClear(d, source, p, aim);
        const h = steer(at, aim, t), beam = this.beam(t, h, aim, ledge);
        const length = (aim.x - beam.start.x) * h.dx + (aim.z - beam.start.z) * h.dz;
        if (length <= 0)
            return false;
        const reach = this.brineLane({ ...t, ...h }, d, beam);
        const y = beam.start.y + length * beam.slope;
        const height = p.getHeadLocation().y - p.location.y;
        return reach + .1 >= length && aim.y <= y + .65 && aim.y + height >= y - .65 &&
            (!ledge || colossusContactClear(d, source, p, aim));
    }
    frenzy(t, mob, terrain, combat, now, attackers) {
        const f = combat.frenzy;
        if (f.state !== 'pending' && f.state !== 'ready')
            return f.active;
        const p = attackers.find(p => p.id === f.target);
        if (!p || !isColossusTarget(p) || !this.allowed(mob, p)) {
            f.cancel(now);
            return false;
        }
        const pos = p.location, at = t.position, d = mob.dimension;
        if (!colossusContactClear(d, { ...at, y: at.y + .86 }, p))
            return f.active;
        const range = distance(at, pos), ledge = Math.abs(pos.y - at.y) > 1.35;
        // A point inside the mouth cannot receive the jet. Make space on
        // already checked terrain, without firing behind or switching victims.
        if (f.repeat && f.action === 1 && !this.request && !t.coastLanding && t.paid >= (t.owed ?? 0) &&
            range <= coastalReach.mouth + .05 && this.advance(t, mob, terrain, -.24, 0, steer(at, pos, t), true)) {
            this.pose(mob, terrain.surface(at.x, at.z)?.water ? COAST.poses.swim : COAST.poses.walk);
            return true;
        }
        if (f.state === 'pending') {
            if (this.request || t.coastLanding || t.paid < (t.owed ?? 0) ||
                !this.canConnect(t, d, 'brine', p, pos, ledge) || !this.advance(t, mob, terrain, 0, 0))
                return false;
            this.pose(mob, COAST.poses.rest);
            return f.start(now);
        }
        // The approach is harmless. Commit a charge only if a supported lateral
        // starting stance exists. Full body support is rechecked during travel.
        const step = () => this.advance(t, mob, terrain, .24, 0, steer(at, pos, t), true);
        if (f.action === 2 && retainsCoastalFinish(t, Date.now() + 2 * 50) && range > coastalReach.sweep - .45 &&
            (now - f.since < 10 || !coastalCanStart('charge', at, pos)) && step()) {
            this.pose(mob, terrain.surface(at.x, at.z)?.water ? COAST.poses.swim : COAST.poses.rock);
            return true;
        }
        const kind = f.action === 1 ? 'brine' : range <= coastalReach.sweep ? 'sweep' : 'charge';
        const lead = this.intercept(kind, p.id, pos, at, now, combat, ledge);
        const point = lead && this.canConnect(t, d, kind, p, lead, ledge) ? lead : pos;
        if (!this.intercept(kind, p.id, pos, at, now, undefined, ledge) || !this.canConnect(t, d, kind, p, point, ledge))
            return true;
        const face = steer(at, point, t), heading = kind === 'charge' ? turn(face, -90) : face;
        if (!this.advance(t, mob, terrain, 0, 0, heading) || !f.commit(now))
            return true;
        const action = this.begin(kind, t, mob, now);
        action.frenzy = true;
        if (kind === 'sweep')
            this.sweepWarning(t, mob);
        if (kind === 'brine') {
            action.beam = this.beam(t, t, point, ledge);
            this.brineWarning(t, d, action.beam);
        }
        return true;
    }
    closeForSweep(t, mob, terrain, combat, now, plan) {
        if (now < plan.ready)
            return;
        const at = t.position, reach = coastalActivationRange('brine');
        const target = mob.dimension.getPlayers({ location: at, maxDistance: Math.hypot(reach, coastalReach.vertical) })
            .find(p => p.id === plan.id && isColossusTarget(p) && this.allowed(mob, p));
        const pos = target?.location;
        const step = target && pos && Math.abs(pos.y - at.y) <= coastalReach.vertical && distance(at, pos) <= reach &&
            colossusContactClear(mob.dimension, { ...at, y: at.y + .86 }, target, pos) &&
            approachStep(at, t, pos, plan.expires - now, coastalReach.sweep - .45, .24, 14);
        // Only the original target can trigger the follow-up. A blocked approach never
        // becomes a sweep in place. The charge and the contact checks remain separate.
        if (step && this.advance(t, mob, terrain, step.stride, 0, step.heading, true)) {
            if (!step.ready) {
                this.pose(mob, terrain.surface(t.position.x, t.position.z)?.water ? COAST.poses.swim : COAST.poses.rock);
                return;
            }
            this.pincher = undefined;
            this.begin('sweep', t, mob, now);
            this.attacks.remember('sweep');
            combat.focus(plan.id);
            this.sweepWarning(t, mob);
            return;
        }
        this.pincher = undefined;
        this.pose(mob, COAST.poses.rest);
        this.nextAttack = this.pursuit.recover(combat, now, plan.connected);
    }
    dive(t, mob, now, terrain, combat, attackers) {
        const d = mob.dimension;
        if (!this.submerged && now < this.nextDive)
            return false;
        // Test water, not merely absence of a known bed. Kelp is permeable,
        // whereas a submerged block, unloaded cell or protected bank stops us.
        const checked = new Map();
        const deep = (at, h) => {
            if (this.excluded(at.x, at.z, 3))
                return false;
            for (const side of [0, -1.2, 1.2])
                for (const front of [0, -.9, 1.1]) {
                    const sample = coastalOffset(at, h, front, side);
                    const x = Math.floor(sample.x), z = Math.floor(sample.z), key = x + ',' + z;
                    if (checked.has(key)) {
                        if (!checked.get(key))
                            return false;
                        continue;
                    }
                    checked.set(key, false);
                    const s = terrain.surface(x, z);
                    if (!s?.water || Math.abs(s.y - .65 - at.y) > .35 || s.bed !== undefined)
                        return false;
                    for (let dy = 1; dy <= 3; dy++) {
                        const b = d.getBlock({ x, z, y: s.y - dy });
                        if (!b || !water(b.typeId) && !waterPlant(b.typeId))
                            return false;
                    }
                    checked.set(key, true);
                }
            return true;
        };
        if (!this.submerged) {
            this.nextDive = now + 40;
            const face = habitatTarget(mob, combat, now, attackers, this.allowed, 2, 11);
            const at = t.position, sea = terrain.surface(at.x, at.z);
            if (!face || !sea?.water || !deep(at, face))
                return false;
            const from = { ...at, y: sea.y - .65 };
            for (const side of [this.diveSide, -this.diveSide]) {
                const exit = coastalOffset(from, face, .6, side * 3);
                if (!deep(exit, face) || !safeBody(exit, face, terrain, this.excluded))
                    continue;
                this.submerged = { start: now, from, face, side };
                this.diveSide = -side;
                this.nextDive = now + 200;
                t.dx = face.dx;
                t.dz = face.dz;
                this.pose(mob, COAST.poses.swim);
                break;
            }
        }
        const path = this.submerged;
        if (!path)
            return false;
        const u = Math.min(1, (now - path.start) / 18), k = u * u * (3 - 2 * u);
        const point = coastalOffset(path.from, path.face, .6 * k, path.side * 3 * k);
        if (!deep(point, path.face) || !safeBody(point, path.face, terrain, this.excluded)) {
            this.submerged = undefined;
            this.move(t, mob, t.position);
            this.pose(mob, COAST.poses.swim);
            return true;
        }
        // Keep the journal on the tested surface even if the server reloads mid-dive.
        t.position = point;
        mob.teleport({ ...point, y: point.y - 1.8 * Math.sin(Math.PI * u) }, { rotation: { x: 0, y: yaw(path.face) } });
        const wake = coastalOffset(point, path.face, 0, path.side * .55);
        colossusParticle(d, 'coast_foam', { ...point, y: point.y + .7 });
        try {
            d.spawnParticle('minecraft:basic_bubble_particle', wake);
        }
        catch { /* Cosmetic. */ }
        if (u >= 1) {
            this.submerged = undefined;
            this.save();
        }
        return true;
    }
    /** Returns true once an earned molt has finished or the visit has expired. */
    tick(t, mob, now, combat, attackers, health = mob.getComponent('minecraft:health')) {
        const before = t.position;
        const done = this.update(t, mob, now, combat, attackers, health);
        if (!done && !this.submerged && !t.coastLanding && before === t.position) {
            // Water still applies a small downward velocity with gravity disabled.
            // Arrest that drift during idle frames, before the next shore step.
            const actual = mob.location;
            if (Math.abs(actual.y - before.y) > .005 || distance(actual, before) > .005) {
                mob.clearVelocity();
                this.move(t, mob, before);
            }
        }
        this.travelSound(mob, before, t.position, now);
        return done;
    }
    update(t, mob, now, combat, attackers, health) {
        const d = mob.dimension, read = surfaceReader(d, this.excluded, true);
        // The terrain can change before the next tick, including during a paused attack.
        const terrain = { surface: read, clear: clearanceReader(d, true) };
        if (!this.anchored) {
            mob.clearVelocity();
            this.move(t, mob, t.position);
            this.pose(mob, COAST.poses.rest);
            this.anchored = true;
        }
        const stage = damageStage(health.currentValue, health.effectiveMax), phase = combat?.phase(stage) ?? combatPhase(stage);
        if (!t.paid && !t.owed && health.currentValue <= health.effectiveMax * COAST.moltHealthFraction) {
            t.owed = 1;
            this.save();
        }
        if ((stage === 10 || Date.now() >= t.due) && !t.closing) {
            t.closing = true;
            t.owed ??= t.paid;
            this.save();
        }
        if (t.closing || t.coastLanding || this.request || !combat?.enraged || (!t.paid && t.owed))
            this.pincher = undefined;
        if (this.submerged && (t.closing || this.request || !t.paid && t.owed || !combat)) {
            this.submerged = undefined;
            this.move(t, mob, t.position);
        }
        if (t.duel && t.closing && this.activeAttack || this.cast?.frenzy && combat?.frenzy.state !== 'attack') {
            // Abandon only the damaging cast. The molt below still owns its single payout.
            this.cast = undefined;
            this.request = undefined;
            combat?.endGuard();
            combat?.discardCancelledAction();
            this.pose(mob, COAST.poses.rest);
        }
        if (t.coastLanding && !this.cast) {
            this.begin('emerge', t, mob, now);
            // Resume an interrupted entrance from the saved event clock, never replay a reward.
            this.cast.start = now - Math.min(112, Math.max(0, Math.floor((Date.now() - t.start) / 50)));
        }
        if (!this.cast) {
            if (!t.paid && t.owed)
                this.begin('molt', t, mob, now);
            else if (t.closing)
                return true;
        }
        const c = this.cast;
        // Turning to attack, standing at a ledge or changing the ground below the
        // crab all change the feet even when it travels no horizontal distance.
        if (c && c.kind !== 'emerge' && c.kind !== 'hook' && c.kind !== 'charge' && now % 4 < 2)
            this.advance(t, mob, terrain, 0, 0);
        if (c) {
            const age = now - c.start;
            if (c.axis && c.beam) {
                const h = turn(c.axis, tidalYaw(age));
                t.dx = h.dx;
                t.dz = h.dz;
                mob.setRotation({ x: 0, y: yaw(h) });
                const start = coastalOffset(t.position, h, coastalReach.mouth, 0);
                start.y += coastalReach.brineHeight;
                c.beam.start = start;
            }
            if (c.kind === 'sweep' && age < 22 && age % 8 < 2)
                this.sweepWarning(t, mob);
            if (c.kind === 'emerge' && t.coastLanding) {
                const dest = emergenceOnTerrain(t.origin, t.coastLanding, t, age, terrain, this.excluded);
                if (!dest)
                    return true;
                this.move(t, mob, dest);
                updateEmergenceAnchor(mob, dest, t, t.coastAnchor, age);
                if (t.coastAnchor && age >= 32 && age <= 68)
                    observeColossus(t.kind, mob, { ...t.coastAnchor, y: t.coastAnchor.y + .25 }, now);
                if (age % 8 === 0 && age < 68)
                    colossusParticle(d, 'coast_foam', { ...dest, y: Math.max(t.origin.y + 1.48, dest.y + .5) });
            }
            else if (c.kind === 'molt' && age >= 26 && !t.paid) {
                t.paid = 1;
                this.save(); // Reserve the single claw before creating a world item.
                const item = d.spawnItem(new ItemStack(COAST.claw), { ...t.position, y: t.position.y + 1.5 });
                item.setDynamicProperty('warland_venue:fragment_guard', Date.now() + 2500);
            }
            else if (c.kind === 'charge' || c.kind === 'hook') {
                const charge = c.kind === 'charge', distanceNow = charge ? chargeDistance(age) : hookDistance(age);
                const delta = distanceNow - c.travel, previous = t.position;
                if (charge && !c.blocked) {
                    for (let remaining = delta; remaining > .001;) {
                        const step = Math.min(.5, remaining);
                        if (!this.advance(t, mob, terrain, 0, -step)) {
                            c.blocked = true;
                            break;
                        }
                        remaining -= step;
                    }
                }
                else if (!charge && (delta > .001 || age % 4 < 2))
                    this.advance(t, mob, terrain, delta, 0);
                if (charge && delta <= .001 && age % 4 < 2)
                    this.advance(t, mob, terrain, 0, 0);
                if (!charge) {
                    updateEmergenceAnchor(mob, t.position, t, c.anchor, age);
                    if (c.anchor && age >= 15 && age <= 37)
                        observeColossus(t.kind, mob, { ...c.anchor, y: c.anchor.y + .25 }, now);
                }
                c.travel = distanceNow;
                if (charge && age >= 30 && age <= 66)
                    this.hit(t, mob, c, 'charge', previous, now, combat);
                if (charge && (age === 14 || age === 22 || age >= 56 && age <= 66 && age % 4 === 0))
                    colossusParticle(d, 'coast_sand', coastalOffset(t.position, t, 1, 1.4));
            }
            else if (c.kind === 'brine' && age < 34 && age % 10 < 2)
                this.brineWarning(t, d, c.beam ?? this.beam(t, t));
            else if (c.kind === 'sweep' && age >= 22 && age <= 28)
                this.hit(t, mob, c, 'sweep', t.position, now, combat);
            else if (c.kind === 'brine' && age >= 34 && age <= 55) {
                const { mouth } = coastalReach, beam = c.beam ?? this.beam(t, t), { start: a, slope } = beam, reach = this.brineLane(t, d, beam);
                const span = brineSpan(age, reach, beam.length);
                if (c.axis && age % 6 < 2 && reach > 0) {
                    const p = coastalOffset(t.position, t, span.head, 0);
                    impactDust(mob, p, 'coastal_crab');
                }
                if (reach > 0 && span.tail <= span.head) {
                    for (let n = 0; n <= 9; n++) {
                        const travel = span.tail - mouth + (span.head - span.tail) * n / 9;
                        const p = coastalOffset(a, t, travel, 0);
                        p.y += travel * slope;
                        colossusParticle(d, 'coast_foam', p);
                    }
                    this.hit(t, mob, c, 'brine', t.position, now, combat, { head: span.head, wall: reach, geometry: beam });
                }
            }
            c.frame = now;
            if (age >= COAST.lengths[c.kind]) {
                const attack = this.activeAttack;
                this.cast = undefined;
                this.pose(mob, COAST.poses.rest);
                if (c.kind === 'emerge' || c.kind === 'hook')
                    updateEmergenceAnchor(mob, t.position, t, undefined, 0);
                if (c.kind === 'emerge') {
                    stopCoastalCamera(t.token);
                    delete t.coastAnchor;
                    delete t.coastLanding;
                    this.nextHook = now + 260;
                    this.nextIdle = now + 120;
                    this.nextCourse = now + 290;
                }
                this.nextAttack = now + (attack && !c.manual && combat ? [32, 26, 20][phase] : 32);
                if (attack && combat && !c.manual) {
                    if (c.frenzy) {
                        if (c.blocked)
                            combat.frenzy.cancel(now);
                        else
                            combat.frenzy.finish(now);
                        this.save();
                        return false;
                    }
                    if (combat.enraged)
                        this.attacks.outcome(attack, !!c.connected);
                    if (combat.enraged && combat.presentation.ready && combat.frenzy.state !== 'pending' && c.focus && !t.closing && (!t.owed || t.paid)) {
                        this.pincher = followup(c.focus, now, 8, 44, !!c.connected);
                    }
                    else if (combat.enraged && combat.presentation.ready)
                        this.nextAttack = this.pursuit.recover(combat, now, !!c.connected);
                    else
                        combat.openRecovery(now, c.counter ? 32 : 20);
                }
                this.save();
            }
            return false;
        }
        if (combat && this.pincher) {
            this.closeForSweep(t, mob, terrain, combat, now, this.pincher);
            return false;
        }
        if (combat && now < combat.recoveryUntil)
            return false;
        if (combat && (this.submerged || !this.request && habitatWindow(t, combat, now)) &&
            this.dive(t, mob, now, terrain, combat, attackers ?? []))
            return false;
        if (combat?.frenzy.enabled && this.frenzy(t, mob, terrain, combat, now, attackers ?? []))
            return false;
        if (combat && this.pursuit.repositioning(now)) {
            if (now < this.nextApproach)
                return false;
            this.nextApproach = now + 4;
            this.bypass = undefined;
            const moved = this.pursuit.reposition(t, now, combat, attackers ?? [], p => colossusContactClear(d, { ...t.position, y: t.position.y + .95 }, p), (face, move, stride) => {
                const ahead = face.dx * move.dx + face.dz * move.dz;
                const side = face.dz * move.dx - face.dx * move.dz;
                return this.advance(t, mob, terrain, .24 * stride * ahead, .24 * stride * side, face, true);
            });
            this.pose(mob, !moved ? COAST.poses.rest : read(t.position.x, t.position.z)?.water ? COAST.poses.swim : COAST.poses.rock);
            return false;
        }
        let aggressor, aggressorDistance = Infinity;
        if (combat) {
            const candidates = attackers ?? d.getPlayers({ location: t.position, maxDistance: 13 });
            for (const player of candidates) {
                if (!isColossusTarget(player) || !combat?.recentHit(player.id, now) || !this.allowed(mob, player))
                    continue;
                const range = flatDistanceSquared(player.location, t.position);
                if (range < aggressorDistance) {
                    aggressor = player.location;
                    aggressorDistance = range;
                }
            }
        }
        if (now >= this.nextAttack) {
            const at = t.position;
            const range = Math.max(...coastalCycle.map(coastalActivationRange));
            const variety = !!combat?.enraged && !this.request;
            let bestRank = Infinity;
            let target, point, kind = this.request, order = this.attackIndex, nearest = Infinity, countering = false, onLedge = false;
            const source = { ...at, y: at.y + .86 };
            const threat = variety && combat ? readThreat(combat, now, at, attackers ?? [], p => isColossusTarget(p) && this.allowed(mob, p), p => colossusContactClear(d, source, p)) : undefined;
            const aimAt = (attack, p, pos, ledge = false) => {
                const lead = this.intercept(attack, p.id, pos, at, now, combat, ledge);
                if (lead && this.canConnect(t, d, attack, p, lead, ledge))
                    return lead;
                // A prediction beyond the shore or the jet still gives no firing solution.
                // A recent attacker can be warned at their current position and dodge normally.
                if (attack === 'brine' && lead !== pos && combat?.recentHit(p.id, now) &&
                    this.intercept(attack, p.id, pos, at, now, undefined, ledge) && this.canConnect(t, d, attack, p, pos, ledge))
                    return pos;
            };
            for (const p of d.getPlayers({ location: at, maxDistance: Math.hypot(range + (combat ? 2 : 0), coastalReach.vertical) })) {
                if (!isColossusTarget(p))
                    continue;
                const pos = p.location, dist = flatDistanceSquared(at, pos);
                const cost = combat?.targetCost(p.id, dist) ?? dist;
                if (!this.allowed(mob, p) || !this.request && !colossusContactClear(d, source, p))
                    continue;
                const pattern = !this.request && combat?.pattern(p.id, pos, now, phase, at);
                const elevation = Math.abs(pos.y - at.y);
                const ledge = !this.request && !!combat?.recentHit(p.id, now) && elevation > 1.35 &&
                    elevation <= coastalReach.brineLedge && dist <= coastalActivationRange('brine') ** 2;
                const behavior = p.id === threat?.target.id ? threat.tactic : undefined;
                const response = ledge || behavior === 'perch' || behavior === 'hold' || behavior === 'archer' || behavior === 'retreat' || pattern === 'ranged' ? 'brine' :
                    behavior === 'orbit' || behavior === 'press' || pattern === 'melee' ? 'sweep' : undefined;
                for (const choice of this.attacks.order(coastalCycle, this.attackIndex, response, this.request, variety)) {
                    const { kind: attack, index, counter } = choice;
                    // A viable adjacent attacker outranks attack variety and a ranged counter.
                    const rank = choice.rank - (combat?.atBody(p.id) ? 8 : 0);
                    if (rank > bestRank || rank === bestRank && (counter === countering ? cost >= nearest : countering))
                        break;
                    const ahead = this.request ? pos : aimAt(attack, p, pos, counter && ledge);
                    if (!ahead)
                        continue;
                    target = p;
                    point = ahead;
                    kind = attack;
                    order = index;
                    nearest = cost;
                    countering = counter;
                    onLedge = counter && ledge;
                    bestRank = rank;
                    break;
                }
            }
            if (kind) {
                const manual = !!this.request;
                this.request = undefined;
                this.attackIndex = order + 1;
                if (point) {
                    const bearing = steer(at, point, t);
                    const h = kind === 'charge' ? turn(bearing, -90) : bearing;
                    t.dx = h.dx;
                    t.dz = h.dz;
                }
                const action = this.begin(kind, t, mob, now);
                if (!manual && target)
                    combat?.focus(target.id);
                if (variety)
                    this.attacks.remember(kind);
                action.manual = manual;
                action.counter = countering;
                if (countering && target) {
                    combat?.counter(target.id, now + (kind === 'sweep' ? 22 : 34));
                    d.playSound('mob.ravager.roar', at, { pitch: .65, volume: .45 });
                }
                if (kind === 'sweep')
                    this.sweepWarning(t, mob);
                if (kind === 'brine') {
                    if (combat?.enraged && !manual) {
                        if (target && !onLedge && combat.recentHit(target.id, now) && !this.attacks.unreliable('sweep'))
                            action.focus = target.id;
                        action.axis = { dx: t.dx, dz: t.dz };
                        for (const angle of [-24, 24]) {
                            const edge = turn(t, angle);
                            this.brineWarning({ ...t, ...edge }, d, this.beam(t, edge, point, onLedge));
                        }
                    }
                    action.beam = this.beam(t, t, point, onLedge);
                    this.brineWarning(t, d, action.beam);
                }
                return false;
            }
            this.nextAttack = now + 4;
        }
        if (aggressor) {
            if (now >= this.nextApproach) {
                this.nextApproach = now + 4;
                const pursuit = !this.request ? this.pursuit.steer(t, now, combat, attackers ?? [], p => colossusContactClear(d, { ...t.position, y: t.position.y + .95 }, p)) : undefined;
                this.approach(t, mob, terrain, aggressor, pursuit?.heading);
            }
            return false;
        }
        if (now >= this.nextIdle) {
            this.nextIdle = now + 190;
            this.idleUntil = now + 26;
        }
        if (now < this.idleUntil) {
            this.advance(t, mob, terrain, 0, 0);
            this.pose(mob, COAST.poses.rest);
            return false;
        }
        const center = read(t.position.x, t.position.z), swim = !!center?.water;
        if (swim)
            this.landfall = 2.5;
        const crossing = swim || this.landfall > 0;
        if (now >= this.nextCourse) {
            this.nextCourse = now + 230;
            if (swim) {
                // Find the nearest reachable bank rather than stranding the animal in open water.
                for (const r of [4, 8, 12]) {
                    const bearing = [0, 45, -45, 90, -90, 135, -135, 180].map(a => turn(t, a)).find(h => {
                        const at = coastalOffset(t.position, h, r, 0), bank = read(at.x, at.z);
                        return bank && !bank.water && Math.abs(bank.y - center.y) <= 1;
                    });
                    if (bearing) {
                        t.dx = bearing.dx;
                        t.dz = bearing.dz;
                        break;
                    }
                }
            }
            else if (!crossing) {
                const back = turn(steer(t.position, t.origin, t), -90);
                // The original spawn is offshore. Keep patrolling along a dry
                // bank instead of ordering a return to sea on the next course tick.
                const ahead = coastalOffset(t.position, back, 0, -4);
                if (read(ahead.x, ahead.z)?.water === false) {
                    t.dx = back.dx;
                    t.dz = back.dz;
                }
            }
        }
        if (crossing) {
            // Do not turn sideways or throw the grappling claw until clear of the lip.
            if (this.bankStep(t, mob, terrain, { dx: t.dx, dz: t.dz }, .0625)) {
                if (!swim)
                    this.landfall = Math.max(0, this.landfall - .0625);
                this.pose(mob, swim ? COAST.poses.swim : COAST.poses.rock);
            }
            else {
                this.pose(mob, COAST.poses.rest);
                this.idleUntil = now + 12;
                this.nextCourse = this.idleUntil;
            }
            if (now - this.lastSaved >= 40) {
                this.save();
                this.lastSaved = now;
            }
            return false;
        }
        this.sidestep = undefined;
        if (now >= this.nextHook) {
            this.nextHook = now + 300;
            const anchor = patrolAnchor(d, t.position, t, read);
            if (anchor) {
                this.begin('hook', t, mob, now, anchor);
                return false;
            }
        }
        const stance = coastalSupport(t.position, t, read);
        const rocky = !!stance && (Math.abs(stance.roll) > 25 || Math.abs(stance.pitch) > 25 || stance.footPixels(t.position.y).some(y => Math.abs(y) > 3));
        if (this.advance(t, mob, terrain, 0, rocky ? -.075 : -.0625, t, true)) {
            this.pose(mob, rocky ? COAST.poses.rock : COAST.poses.walk);
        }
        else {
            // Commit only a supported turn. If enclosed, retry after a short quiet pause.
            const moved = [45, -45, 90, -90, 180].some(angle => this.advance(t, mob, terrain, 0, -.0625, turn(t, angle), true));
            this.pose(mob, moved ? COAST.poses.rock : COAST.poses.rest);
            if (!moved)
                this.idleUntil = now + 12;
        }
        if (now - this.lastSaved >= 40) {
            this.save();
            this.lastSaved = now;
        }
        return false;
    }
}
