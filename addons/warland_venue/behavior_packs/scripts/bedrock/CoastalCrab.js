import { observeColossus } from './ColossusObservation.js';
import { EntityDamageCause, GameMode, ItemStack, system } from '@minecraft/server';
import { COAST, chargeDistance, coastalSupport, coastHit, coastalOffset, emergenceAt, hookDistance } from '../core/CoastalCrab.js';
import { turn } from '../core/ColossusSummon.js';
import { passableForShadow } from '../equipment/ShadowStep.js';
import { isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { stopCoastalCamera } from './CoastalCamera.js';
import { updateEmergenceAnchor } from './CoastalAnchorVisual.js';
const wait = () => new Promise(resolve => system.runTimeout(resolve, 1));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const water = (id) => id === 'minecraft:water' || id === 'minecraft:flowing_water';
const waterPlant = (id) => ['minecraft:seagrass', 'minecraft:kelp', 'minecraft:kelp_plant', 'minecraft:sea_pickle'].includes(id);
const naturalLand = /^minecraft:(?:sand|red_sand|sandstone|red_sandstone|stone|gravel|grass_block|dirt|coarse_dirt|clay|mud|granite|andesite|diorite|moss_block|calcite|tuff)$/;
function surfaceReader(d, excluded) {
    const cache = new Map();
    return (x, z) => {
        x = Math.floor(x);
        z = Math.floor(z);
        const key = x + ',' + z;
        if (cache.has(key))
            return cache.get(key);
        let surface;
        if (!excluded(x, z, 1) && d.isChunkLoaded({ x, y: 64, z })) {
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
function clearance(d, p) {
    for (const dy of [.3, 1.35]) {
        const b = d.getBlock({ x: Math.floor(p.x), y: Math.floor(p.y + dy), z: Math.floor(p.z) });
        if (!b || (!passableForShadow(b) && !waterPlant(b.typeId)) || b.isLiquid && !water(b.typeId) || b.getComponent('minecraft:inventory'))
            return false;
    }
    return true;
}
function safeBody(d, p, h, read, excluded) {
    if (excluded(p.x, p.z, 3))
        return false;
    for (const side of [-1.15, 0, 1.15])
        for (const front of [-.85, 0, 1.1]) {
            const at = coastalOffset(p, h, front, side), s = read(at.x, at.z);
            if (!s || (!s.water && s.y > p.y + .48) || !clearance(d, at))
                return false;
        }
    return true;
}
// Lift the shell as its front reaches a beach lip; sample ahead for a gradual rise.
function emergenceOnTerrain(d, origin, shore, h, age, read, excluded) {
    const p = emergenceAt(origin, shore, age);
    if (age > 18) {
        for (const side of [-1.15, 0, 1.15])
            for (const front of [-.85, .2, 1.1, 1.7, 2.15]) {
                const at = coastalOffset(p, h, front, side), s = read(at.x, at.z);
                if (s && !s.water && s.y <= shore.y + .5)
                    p.y = Math.max(p.y, s.y - Math.max(0, front - 1.1) * .7);
            }
    }
    return safeBody(d, p, h, read, excluded) ? p : undefined;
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
            if (![0, 18, 37, 45, 52, 60, 69, 93].every(t => emergenceOnTerrain(d, origin, landing, heading, t, read, excluded)))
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
const cycle = ['sweep', 'charge', 'brine'];
const yaw = (h) => Math.atan2(-h.dx, h.dz) * 180 / Math.PI;
const steer = (a, b, fallback) => {
    const n = distance(a, b);
    return n < .1 ? fallback : { dx: (b.x - a.x) / n, dz: (b.z - a.z) / n };
};
export class CoastalEncounter {
    excluded;
    allowed;
    save;
    cast;
    attackIndex = 0;
    nextAttack = 0;
    nextHook = 0;
    nextCourse = 0;
    idleUntil = 0;
    nextIdle = 0;
    lastSaved = 0;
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
        this.cast = { kind, start: now, hit: new Set(), travel: 0, anchor };
        mob.clearVelocity();
        mob.setRotation({ x: 0, y: yaw(t) });
        this.pose(mob, COAST.poses[kind]);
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
    advance(t, mob, read, ahead, side) {
        const p = coastalOffset(t.position, t, ahead, side);
        if (this.excluded(p.x, p.z, 3))
            return false;
        const support = coastalSupport(p, t, read);
        if (!support || Math.abs(support.y - p.y) > 1.35)
            return false;
        p.y += Math.max(-.22, Math.min(.26, support.y - p.y));
        for (const lateral of [-1.15, 0, 1.15])
            for (const front of [-.85, 0, 1.1]) {
                const at = coastalOffset(p, t, front, lateral);
                at.y += support.offset(front, lateral) + .23;
                if (!clearance(mob.dimension, at))
                    return false;
            }
        if (distance(p, t.position) > .0001 || Math.abs(p.y - t.position.y) > .001)
            this.move(t, mob, p);
        this.stance(t, mob, support);
        return true;
    }
    players(t, mob, r) {
        return mob.dimension.getPlayers({ location: t.position, maxDistance: r }).filter(p => [GameMode.Survival, GameMode.Adventure].includes(p.getGameMode()) && this.allowed(mob, p));
    }
    hit(t, mob, c, kind, reach) {
        for (const p of this.players(t, mob, 8)) {
            if (c.hit.has(p.id) || !coastHit(kind, t.position, t, p.location, reach))
                continue;
            // Do not hit through a wall between the body and the participant.
            const a = { ...t.position, y: t.position.y + .8 }, b = p.getHeadLocation();
            const delta = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, len = Math.hypot(delta.x, delta.y, delta.z);
            if (len > .1 && mob.dimension.getBlockFromRay(a, { x: delta.x / len, y: delta.y / len, z: delta.z / len }, { maxDistance: len, includeLiquidBlocks: false }))
                continue;
            c.hit.add(p.id);
            p.applyDamage(COAST.strikes[kind], { cause: EntityDamageCause.contact });
            const push = steer(t.position, p.location, t);
            p.applyKnockback({ x: push.dx * .55, z: push.dz * .55 }, kind === 'charge' ? .28 : .16);
        }
    }
    /** Returns true once an earned molt has finished or the visit has expired. */
    tick(t, mob, now) {
        const d = mob.dimension, read = surfaceReader(d, this.excluded);
        const health = mob.getComponent('minecraft:health');
        if (!t.paid && !t.owed && health.currentValue <= health.effectiveMax * COAST.moltHealthFraction) {
            t.owed = 1;
            this.save();
        }
        if ((health.currentValue <= 1 || Date.now() >= t.due) && !t.closing) {
            t.closing = true;
            t.owed ??= t.paid;
            this.save();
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
            this.advance(t, mob, read, 0, 0);
        if (c) {
            const age = now - c.start;
            if (c.kind === 'emerge' && t.coastLanding) {
                const dest = emergenceOnTerrain(d, t.origin, t.coastLanding, t, age, read, this.excluded);
                if (!dest)
                    return true;
                this.move(t, mob, dest);
                updateEmergenceAnchor(mob, dest, t, t.coastAnchor, age);
                if (t.coastAnchor && age >= 32 && age <= 68)
                    observeColossus(t.kind, mob, { ...t.coastAnchor, y: t.coastAnchor.y + .25 }, now);
                if (age % 8 === 0 && age < 68)
                    d.spawnParticle('warland_venue:coast_foam', { ...dest, y: Math.max(t.origin.y + 1.48, dest.y + .5) });
            }
            else if (c.kind === 'molt' && age >= 26 && !t.paid) {
                t.paid = 1;
                this.save(); // Reserve the single claw before creating a world item.
                const item = d.spawnItem(new ItemStack(COAST.claw), { ...t.position, y: t.position.y + 1.5 });
                item.setDynamicProperty('warland_venue:fragment_guard', Date.now() + 2500);
            }
            else if (c.kind === 'charge' || c.kind === 'hook') {
                const charge = c.kind === 'charge', distanceNow = charge ? chargeDistance(age) : hookDistance(age);
                const delta = distanceNow - c.travel;
                if (delta > .001 || age % 4 < 2)
                    this.advance(t, mob, read, charge ? 0 : delta, charge ? -delta : 0);
                if (!charge) {
                    updateEmergenceAnchor(mob, t.position, t, c.anchor, age);
                    if (c.anchor && age >= 15 && age <= 37)
                        observeColossus(t.kind, mob, { ...c.anchor, y: c.anchor.y + .25 }, now);
                }
                c.travel = distanceNow;
                if (charge && age >= 30 && age <= 66)
                    this.hit(t, mob, c, 'charge');
                if (charge && (age === 14 || age === 22 || age >= 56 && age <= 66 && age % 4 === 0))
                    d.spawnParticle('warland_venue:coast_sand', coastalOffset(t.position, t, 1, 1.4));
            }
            else if (c.kind === 'brine' && age >= 12 && age < 34 && age % 6 === 0) {
                const mouth = coastalOffset(t.position, t, 1.02, 0);
                mouth.y += .86;
                d.spawnParticle('warland_venue:coast_drip', mouth);
            }
            else if (c.kind === 'sweep' && age >= 22 && age <= 28)
                this.hit(t, mob, c, 'sweep');
            else if (c.kind === 'brine' && age >= 34 && age <= 55) {
                const head = Math.min(1, (age - 33) / 5), tail = Math.max(0, (age - 51) / 5);
                const a = coastalOffset(t.position, t, 1.05, 0);
                a.y += .86;
                const aim = { x: t.dx * .995, y: -.10, z: t.dz * .995 };
                const wall = d.getBlockFromRay(a, aim, { maxDistance: 5.3, includeLiquidBlocks: false });
                const reach = wall ? Math.min(5.3, Math.hypot(wall.block.x + wall.faceLocation.x - a.x, wall.block.z + wall.faceLocation.z - a.z)) : 5.3;
                for (let n = 0; n <= 9; n++) {
                    const u = tail + (head - tail) * n / 9, travel = u * 5.3;
                    if (travel > reach)
                        break;
                    const p = coastalOffset(a, t, travel, 0);
                    p.y -= travel * .10;
                    d.spawnParticle('warland_venue:coast_foam', p);
                }
                this.hit(t, mob, c, 'brine', 1.05 + Math.min(head * 5.3, reach));
            }
            if (age >= COAST.lengths[c.kind]) {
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
                this.nextAttack = now + 32;
                this.save();
            }
            return false;
        }
        const players = this.players(t, mob, 11).sort((a, b) => distance(t.position, a.location) - distance(t.position, b.location));
        if (now >= this.nextAttack && (players.length || this.request)) {
            const kind = this.request ?? cycle[this.attackIndex % cycle.length];
            this.request = undefined;
            this.attackIndex++;
            if (players[0]) {
                const bearing = steer(t.position, players[0].location, t);
                const h = kind === 'charge' ? turn(bearing, -90) : bearing;
                t.dx = h.dx;
                t.dz = h.dz;
            }
            this.begin(kind, t, mob, now);
            return false;
        }
        if (now >= this.nextIdle) {
            this.nextIdle = now + 190;
            this.idleUntil = now + 26;
        }
        if (now < this.idleUntil) {
            this.advance(t, mob, read, 0, 0);
            this.pose(mob, COAST.poses.rest);
            return false;
        }
        const stance = coastalSupport(t.position, t, read);
        const swim = !!stance?.swimming;
        if (now >= this.nextCourse) {
            this.nextCourse = now + 230;
            if (swim) {
                // Find the nearest reachable bank rather than stranding the animal in open water.
                for (const r of [4, 8, 12]) {
                    const bearing = [0, 45, -45, 90, -90, 135, -135, 180].map(a => turn(t, a)).find(h => {
                        const at = coastalOffset(t.position, h, r, 0), bank = read(at.x, at.z);
                        return bank && !bank.water && Math.abs(bank.y - t.position.y) < 2;
                    });
                    if (bearing) {
                        t.dx = bearing.dx;
                        t.dz = bearing.dz;
                        break;
                    }
                }
            }
            else {
                const back = turn(steer(t.position, t.origin, t), -90);
                t.dx = back.dx;
                t.dz = back.dz;
            }
        }
        if (now >= this.nextHook) {
            this.nextHook = now + 300;
            const anchor = patrolAnchor(d, t.position, t, read);
            if (anchor) {
                this.begin('hook', t, mob, now, anchor);
                return false;
            }
        }
        const rocky = !!stance && !swim && (Math.abs(stance.roll) > 25 || Math.abs(stance.pitch) > 25 || stance.footPixels(t.position.y).some(y => Math.abs(y) > 3));
        if (this.advance(t, mob, read, swim ? .0625 : 0, swim ? 0 : rocky ? -.075 : -.0625)) {
            this.pose(mob, swim ? COAST.poses.swim : rocky ? COAST.poses.rock : COAST.poses.walk);
        }
        else {
            const h = turn(t, 45);
            t.dx = h.dx;
            t.dz = h.dz;
            mob.setRotation({ x: 0, y: yaw(t) });
            this.advance(t, mob, read, 0, 0);
            this.pose(mob, COAST.poses.rest);
        }
        if (now - this.lastSaved >= 40) {
            this.save();
            this.lastSaved = now;
        }
        return false;
    }
}
