import {eventNotice} from './EventNotice.js';
import { tickPlayers } from './TickPlayers.js';
import { GorillaEncounter } from './Gorilla.js';
import { GORILLA } from '../core/Gorilla.js';
import { observeColossus } from './ColossusObservation.js';
import { ColossusAttackers } from './ColossusAttackers.js';
import { OwlEncounter, owlSite } from './GoldenOwl.js';
import { ZEPHYR } from '../config/Zephyr.js';
import { registerCoastalCamera, startCoastalCamera, stopCoastalCamera } from './CoastalCamera.js';
import { CoastalEncounter, findCoastalSite, coastStoneType, coastStoneSupport, exposedCoastRock } from './CoastalCrab.js';
import { COAST } from '../core/CoastalCrab.js';
import { riftBusy } from '../core/RiftActivity.js';
import { ColossusAbilities, capColossusContact } from './ColossusAbilities.js';
import { globalAttackTicks } from '../core/ColossusAbilities.js';
import { burrowPath, burrowAt, eruptionTick } from '../core/ColossusBurrow.js';
import { groundContacts } from '../core/ColossusContacts.js';
import { fitSupport, supportOffset } from '../core/ColossusHeights.js';
import { bodyColumns, leaveExit, summonSites, turn } from '../core/ColossusSummon.js';
import { inspectTerrainBlock, isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { isVanillaLeaf } from '../core/Vegetation.js';
import { bindColossusActivity } from '../core/ColossusActivity.js';
import { world, system, Player, EntityDamageCause, GameMode, ItemStack, BlockPermutation } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { showForm } from './Forms.js';
import { Journal } from '../core/Persistence.js';
import { smallFlora, creatures, damageStage, inColossusAura, rewardPlan, validateColossi } from '../core/Colossi.js';
import { COLOSSI as C } from '../config/Colossi.js';
import { canAffectTarget } from '../equipment/CombatPolicy.js';
import { smithBlocksCombat, smithBusy, isSmithPreview } from './SmithPreview.js';
import { isForgeProtected } from './Forge.js';
import { eventSearchBusy } from './EventSchedule.js';
import { requireVenueOperator } from './Permissions.js';
const dim = () => world.getDimension('overworld');
const OWNER = 'warland_venue:colossus_token', GUARD = 'warland_venue:fragment_guard';
const journal = new Journal(world, validateColossi, 'warland_venue:colossi');
let record = { schema: 1 }, venue, fault = false, working = false, cancelled = false;
let tile = '', areaSlot = 0, poseEnd = 0, impactAt = 0, nextAction = 0, lastSave = 0, missingSince = 0, lastWarning = '';
// The approved shake lasts 28 ticks. Release after its visible crest.
let releaseAt = 0, nextShake = 0, activePose = 0;
let gorilla;
let owl;
let coastal;
let abilities, cast, tunnel;
let sharedReady = 0, nextSearch = 0, previousNew = false;
let rehearsal;
const shakeTicks = 28, releaseTick = 18;
const areas = ['warland_venue_colossi_a', 'warland_venue_colossi_b'];
export function colossusJournalStatus() {
    if (fault)
        return 'Estado no disponible.';
    const trip = record.trip;
    if (trip)
        return trip.phase === 'walk' && !trip.closing ? 'En ruta: ' + creatures[trip.kind].name + '.' : 'Recorrido finalizando.';
    if (working)
        return 'Buscando un recorrido.';
}
const busy = () => fault || working || !!record.trip;
const save = () => journal.write(record);
const announce = (text) => eventNotice('[Venue] ' + text);
const wait = () => new Promise(resolve => system.runTimeout(resolve, 1));
const soil = new Set(['grass_block', 'dirt', 'coarse_dirt', 'sand', 'red_sand', 'sandstone', 'stone', 'gravel', 'andesite', 'granite', 'diorite', 'terracotta', 'podzol', 'rooted_dirt', 'mud'].map(s => 'minecraft:' + s));
const flora = new Set(['short_grass', 'tall_grass', 'deadbush', 'dead_bush', 'fern', 'acacia_leaves', 'acacia_log', 'leaves2', 'log2', 'yellow_flower', 'red_flower', 'cactus'].map(s => 'minecraft:' + s));
function unload() {
    for (const key of areas)
        if (world.tickingAreaManager.hasTickingArea(key))
            world.tickingAreaManager.removeTickingArea(key);
    tile = '';
}
async function load(p) {
    const x = Math.floor(p.x / 16), z = Math.floor(p.z / 16), key = x + ',' + z;
    if (key === tile && world.tickingAreaManager.hasTickingArea(areas[areaSlot]))
        return;
    const m = world.tickingAreaManager, next = 1 - areaSlot, name = areas[next];
    if (m.hasTickingArea(name))
        m.removeTickingArea(name);
    const options = { dimension: dim(), from: { x: (x - 1) * 16, y: 0, z: (z - 1) * 16 }, to: { x: (x + 2) * 16 - 1, y: 0, z: (z + 2) * 16 - 1 } };
    if (!m.hasCapacity(options))
        throw Error('Sin capacidad para cargar el tramo.');
    await m.createTickingArea(name, options);
    await wait();
    const old = areas[areaSlot];
    if (m.hasTickingArea(old))
        m.removeTickingArea(old);
    areaSlot = next;
    tile = key;
}
function excluded(x, z, margin) {
    return venue.state.settings.exclusions.some(a => ['minecraft:overworld', 'overworld'].includes(a.dimension) && x + margin >= a.min.x && x - margin <= a.max.x && z + margin >= a.min.z && z - margin <= a.max.z);
}
function floorAt(d, x, z) {
    let b = d.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
    for (let n = 0; b && n < 18; n++) {
        if (soil.has(b.typeId)) {
            const above = b.above();
            if (!above || above.isLiquid || above.isWaterlogged)
                return;
            return b.y + 1;
        }
        if (!b.isAir && !flora.has(b.typeId))
            break;
        b = b.below();
    }
    return undefined;
}
function groundReader(kind) {
    const d = dim(), height = bodySize(kind).height + 2, cache = new Map();
    return (x, z) => {
        const key = x + ',' + z;
        let ground = cache.get(key);
        if (!ground) {
            ground = d.isChunkLoaded({ x, y: 64, z }) ? manualGround(d, x, z, height) : { reason: 'obstáculo' };
            cache.set(key, ground);
        }
        return ground;
    };
}
function contactsAt(kind, at, read) {
    if (kind === 'coastal_crab' || kind === 'golden_owl' || kind === 'gorilla')
        return undefined;
    return groundContacts(kind, at.x, at.z, at, (x, z) => {
        const ground = read(x, z);
        return 'y' in ground ? ground.y : undefined;
    });
}
function setSupport(mob, p) {
    p.pixels.forEach((value, n) => {
        const id = 'warland_venue:contact_' + n;
        if (mob.getProperty(id) !== value)
            mob.setProperty(id, value);
    });
    for (const part of ['rear', 'front']) {
        const id = 'warland_venue:grade_' + part;
        if (mob.getProperty(id) !== p[part])
            mob.setProperty(id, p[part]);
    }
}
const moreSoftPlants = new Set(['tall_grass', 'double_plant', 'large_fern', 'short_dry_grass', 'tall_dry_grass', 'bush', 'firefly_bush'].map(n => 'minecraft:' + n));
const softPlant = (type) => inspectTerrainBlock(type) === 'plant' || moreSoftPlants.has(type);
/** During manual walks inspect the ground under foliage and the actual space occupied by the animal. */
function manualGround(d, x, z, height) {
    let b = d.getTopmostBlock({ x: Math.floor(x), z: Math.floor(z) });
    for (let n = 0; b && n < 24; n++, b = b.below()) {
        if (b.isLiquid || b.isWaterlogged)
            return { reason: 'agua o lava' };
        if (b.isAir || softPlant(b.typeId) || isVanillaLeaf(b.typeId))
            continue;
        if (isProtectedTerrainBlock(b.typeId) || b.getComponent('minecraft:inventory'))
            return { reason: 'protección' };
        if ((!soil.has(b.typeId) && inspectTerrainBlock(b.typeId, 'body_on_surface') !== 'ground') || b.typeId === 'minecraft:powder_snow')
            return { reason: 'suelo no apto' };
        if (b.y + height >= d.heightRange.max)
            return { reason: 'obstáculo' };
        for (let dy = 1; dy <= height; dy++) {
            const above = b.above(dy);
            if (!above)
                return { reason: 'obstáculo' };
            if (above.isLiquid || above.isWaterlogged)
                return { reason: 'agua o lava' };
            if (!above.isAir && !softPlant(above.typeId))
                return { reason: isProtectedTerrainBlock(above.typeId) ? 'protección' : 'obstáculo' };
        }
        return { y: b.y + 1 };
    }
    return { reason: 'suelo no apto' };
}
function loadedAround(p) {
    const d = dim();
    return [-8, 8].every(dx => [-8, 8].every(dz => d.isChunkLoaded({ x: Math.floor(p.x) + dx, y: 64, z: Math.floor(p.z) + dz })));
}
const bodySize = (kind) => kind === 'gorilla' ? { length: 1.8, width: 1.7, height: 3.8 } : kind === 'astral_centipede' ? { length: 7, width: 2, height: 2 } : { length: 4, width: 1.8, height: 5 };
function bodyProbe(kind, read = groundReader(kind)) {
    const { length, width, height } = bodySize(kind), d = dim();
    return (x, z, h, padding = 0) => {
        if (excluded(x, z, length + 1 + padding))
            return { reason: 'protección' };
        const cells = [];
        const halfCell = (Math.abs(h.dx) + Math.abs(h.dz)) / 2;
        for (const cell of bodyColumns(x, z, h, length, width, padding)) {
            const g = read(cell.x, cell.z);
            if ('reason' in g)
                return g;
            cells.push({ ...cell, y: g.y, radius2: (cell.x + .5 - x) ** 2 + (cell.z + .5 - z) ** 2, along: (cell.x + .5 - x) * h.dx + (cell.z + .5 - z) * h.dz });
        }
        const profile = fitSupport(cells, kind === 'astral_centipede', halfCell);
        if (!profile)
            return { reason: 'desnivel' };
        for (const c of cells) {
            const top = profile.y + Math.max(supportOffset(profile, c.along - halfCell), supportOffset(profile, c.along + halfCell), supportOffset(profile, c.along)) + height;
            for (let y = c.y + height + 2; y < Math.ceil(top); y++) {
                if (y >= d.heightRange.max)
                    return { reason: 'obstáculo' };
                const b = d.getBlock({ x: c.x, y, z: c.z });
                if (!b || (!b.isAir && !softPlant(b.typeId)))
                    return { reason: 'obstáculo' };
            }
        }
        return profile;
    };
}
function inspectManualSite(x, z, h, kind) {
    const ground = bodyProbe(kind)(x, z, h);
    if ('reason' in ground)
        return ground.reason;
    if (dim().getPlayers({ location: { x, y: ground.y, z }, maxDistance: bodySize(kind).length + 1 }).length)
        return 'jugador cerca';
    return { x, z, ...ground, ...h };
}
async function manualSite(at, forward, kind) {
    const counts = new Map();
    const note = (reason) => counts.set(reason, (counts.get(reason) ?? 0) + 1);
    for (const candidate of summonSites(at, forward)) {
        if (cancelled)
            throw Error('[Venue] Búsqueda cancelada.');
        if (!loadedAround(candidate))
            await load({ ...candidate, y: at.y });
        for (const offset of [0, 90]) {
            const h = turn(forward, offset), site = inspectManualSite(candidate.x, candidate.z, h, kind);
            if (typeof site !== 'string') {
                await load(site);
                if (cancelled)
                    throw Error('[Venue] Búsqueda cancelada.');
                const current = inspectManualSite(site.x, site.z, h, kind);
                if (typeof current !== 'string')
                    return current;
                note(current);
            }
            else {
                note(site);
                if (site === 'jugador cerca' || (site === 'protección' && excluded(candidate.x, candidate.z, 8)))
                    break;
            }
            await wait();
        }
        await wait();
    }
    const reasons = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 2);
    throw Error('[Venue] Sin sitio seguro a 40 bloques. Motivos más frecuentes: ' + reasons.join(' y ') + '.');
}
let nextTurn = 0, turnRemaining = 0, committedDistance = 0, backOut = 0, escaping = false;
let blockedAt;
function routeStep(t, advance, read) {
    const tick = system.currentTick, sample = bodyProbe(t.kind, read), p = { ...t.position, y: t.clearanceY ?? t.position.y }, size = bodySize(t.kind);
    // Steering and clearance use the same swept body during planning and motion.
    const step = (at, heading, angle, distance) => {
        const h = turn(heading, angle), mid = turn(heading, angle / 2);
        const x = at.x + h.dx * distance, z = at.z + h.dz * distance;
        if (Math.floor(x) !== Math.floor(at.x) || Math.floor(z) !== Math.floor(at.z)) {
            const before = read(Math.floor(at.x), Math.floor(at.z)), after = read(Math.floor(x), Math.floor(z));
            if ('reason' in before || 'reason' in after || Math.abs(after.y - before.y) > 2)
                return;
        }
        const padding = Math.abs(distance) / 2 + 2 * Math.hypot(size.length, size.width) * Math.sin(Math.abs(angle) * Math.PI / 720);
        const ground = sample((x + at.x) / 2, (z + at.z) / 2, mid, padding);
        if ('reason' in ground)
            return;
        return { x, z, ...ground, y: ground.y + supportOffset(ground, distance / 2), ...h };
    };
    if (t.manualTravel === undefined)
        return step(p, t, 0, advance);
    if (escaping && backOut > 0) {
        const back = step(p, t, 0, -advance);
        if (back) {
            backOut -= advance;
            return back;
        }
        backOut = 0;
    }
    if (Math.abs(turnRemaining) < .01 && committedDistance <= 0 && tick >= nextTurn) {
        // Look a full body length ahead. First verify the rotation at the
        // current position, then score the usable corridor in that direction.
        const horizon = t.kind === 'geode_colossus' ? 12 : 9;
        let best = -Infinity, bestAngle = 0, bestClear = 0;
        const angles = escaping ? [90, -90, 120, -120, 150, -150, 180, 60, -60] : [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180];
        // Each six-degree sector is checked at most once in either direction.
        const pivots = new Map([[0, t]]);
        const headingAt = (angle) => {
            const stride = Math.sign(angle) * 6;
            for (let yaw = stride; Math.abs(yaw) <= Math.abs(angle) && stride; yaw += stride) {
                if (pivots.has(yaw))
                    continue;
                const previous = pivots.get(yaw - stride);
                pivots.set(yaw, previous ? step(p, previous, stride, 0) : undefined);
            }
            return pivots.get(angle);
        };
        for (const angle of angles) {
            const h = headingAt(angle);
            if (!h)
                continue;
            let at = p, clear = 0;
            for (; clear < horizon; clear++) {
                const projected = step(at, h, 0, 1);
                if (!projected)
                    break;
                at = projected;
            }
            const reenters = blockedAt && Math.hypot(at.x - blockedAt.x, at.z - blockedAt.z) < Math.min(8, Math.hypot(p.x - blockedAt.x, p.z - blockedAt.z));
            const score = clear - (reenters ? horizon : 0);
            if (score > best) {
                best = score;
                bestClear = clear;
                bestAngle = angle;
            }
            if (score === horizon)
                break;
        }
        if (!escaping || best >= 4) {
            turnRemaining = bestAngle;
            if (bestAngle)
                committedDistance = Math.min(bestClear, 6);
            escaping = false;
        }
        nextTurn = tick + (escaping ? 12 : 18);
    }
    if (Math.abs(turnRemaining) > .01) {
        const delta = Math.sign(turnRemaining) * Math.min(6, Math.abs(turnRemaining));
        const pivot = step(p, t, delta, 0);
        if (pivot) {
            if (pivot.y - p.y <= .45)
                turnRemaining -= delta;
            return pivot;
        }
        turnRemaining = 0;
        committedDistance = 0;
        escaping = true;
        backOut = 2;
        nextTurn = tick + 2;
    }
    if (!escaping) {
        const moved = step(p, t, 0, advance);
        if (moved) {
            committedDistance = Math.max(0, committedDistance - advance);
            return moved;
        }
        committedDistance = 0;
        blockedAt = p;
        escaping = true;
        backOut = 2;
        nextTurn = tick + 2;
    }
    // Keep backing out of a narrow dead end until there is room to turn.
    // Advancing again after a fixed retreat just repeats the blocked approach.
    return step(p, t, 0, -advance);
}
function actor(t) {
    const e = t.entityId ? world.getEntity(t.entityId) : undefined;
    const type = t.kind === 'coastal_crab' ? COAST.id : 'warland_meteor:' + t.kind;
    if (e?.isValid && e.typeId === type && e.getDynamicProperty(OWNER) === t.token)
        return e;
    return dim().getEntities({ type, location: t.position, maxDistance: 28 }).find(a => a.getDynamicProperty(OWNER) === t.token);
}
function allowed(source, target) {
    const tame = target.getComponent('minecraft:tameable')?.isTamed || target.getComponent('minecraft:is_tamed') !== undefined;
    return canAffectTarget({ valid: source.isValid && target.isValid, self: source.id === target.id, sameDimension: source.dimension.id === target.dimension.id,
        protected: !!tame || smithBlocksCombat(source, target) || isForgeProtected(target) || isSmithPreview(target) || venue.isCombatProtected(target, source) }).allowed;
}
function push(e, center, radius, strength, slow = false) {
    for (const target of dim().getEntities({ location: center, maxDistance: radius, closest: 24 })) {
        if (!target.getComponent('minecraft:health') || !allowed(e, target))
            continue;
        const dx = target.location.x - center.x, dz = target.location.z - center.z, n = Math.hypot(dx, dz);
        target.applyKnockback({ x: n > .01 ? strength * dx / n : strength, z: n > .01 ? strength * dz / n : 0 }, .23);
        if (slow)
            target.addEffect('slowness', 40, { amplifier: 0 });
    }
}
// Contact for the original stomp and bite. Reward and stride pushes stay harmless.
function hitPlayers(mob, center, radius) {
    for (const player of mob.dimension.getPlayers({ location: center, maxDistance: radius })) {
        const mode = player.getGameMode();
        if ((mode === GameMode.Survival || mode === GameMode.Adventure) && allowed(mob, player)) {
            // Entity-attributed damage is suppressed in Peaceful. Contact still uses native armour.
            player.applyDamage(C.strikeDamage, { cause: EntityDamageCause.contact });
        }
    }
}
function pose(e, n, ticks) {
    activePose = n;
    e.setProperty('warland_venue:pose', n);
    poseEnd = system.currentTick + ticks;
}
function dust(p, count) {
    const id = record.trip?.kind === 'astral_centipede' ? 'warland_venue:arena_ciempies' : 'warland_venue:polvo_coloso';
    for (let i = 0; i < count; i++) {
        const angle = i * 2 * Math.PI / count;
        dim().spawnParticle(id, { x: p.x + Math.sin(angle) * 1.4, y: p.y + .15, z: p.z + Math.cos(angle) * 1.4 });
    }
}
function releaseLot(t, e) {
    const count = t.rewards[t.paid];
    t.paid++;
    save(); // Reserve before spawning. Replaying a tick must never duplicate a lot.
    const at = { x: e.location.x - t.dx * 1.7, y: e.location.y + 1.6, z: e.location.z - t.dz * 1.7 };
    const item = dim().spawnItem(new ItemStack(creatures[t.kind].fragment, count), at);
    item.setDynamicProperty(GUARD, Date.now() + 2500);
    item.applyImpulse({ x: -t.dx * .12 + t.dz * .12, y: .18, z: -t.dz * .12 - t.dx * .12 });
    if (t.kind === 'golden_owl')
        dim().spawnParticle('warland_venue:zephyr_wind', at);
    else
        dust(at, 3);
    if (t.kind === 'astral_centipede')
        push(e, e.location, 4, .5, true);
}
function updateRewards(t, e, stage, expired) {
    const ticks = system.currentTick;
    if (!t.closing) {
        const previous = t.owed ?? t.paid;
        const earned = Math.max(previous, stage);
        if (expired || stage === 10) {
            t.closing = true;
            t.owed = Math.min(10, earned + (expired && stage < 10 ? 1 : 0));
            save();
        }
        else if (earned > previous) {
            t.owed = earned;
            save();
        }
    }
    if (releaseAt && ticks >= releaseAt) {
        releaseAt = 0;
        releaseLot(t, e);
    }
    // Leave the shake state between lots so consecutive thresholds restart the clip.
    if (nextShake && ticks >= poseEnd && e.getProperty('warland_venue:pose') === 2) {
        e.setProperty('warland_venue:pose', 0);
        nextShake = ticks + 4;
    }
    if (!releaseAt && ticks >= nextShake && !cast && !(activePose === 3 && ticks < poseEnd) && t.paid < (t.owed ?? t.paid)) {
        pose(e, 2, shakeTicks);
        releaseAt = ticks + releaseTick;
        nextShake = ticks + shakeTicks + 4;
        impactAt = 0;
        dim().playSound('dig.stone', e.location, { volume: .9, pitch: .75 });
    }
    return t.closing && t.paid === t.owed && !releaseAt && ticks >= poseEnd;
}
function beginEnd(t, e) {
    t.phase = 'ending';
    t.endAt = Date.now() + (t.kind === 'astral_centipede' ? 5150 : 4100);
    save();
    pose(e, 4, 120);
    dust(t.position, 6);
}
function checkNeighbors() {
    const cache = new Map();
    return (p) => {
        for (let dx = -1; dx <= 1; dx++)
            for (let dz = -1; dz <= 1; dz++)
                for (let dy = -1; dy <= 1; dy++) {
                    const x = p.x + dx, y = p.y + dy, z = p.z + dz, key = x + ',' + y + ',' + z;
                    let blocked = cache.get(key);
                    if (blocked === undefined) {
                        const b = dim().getBlock({ x, y, z });
                        blocked = !b || isProtectedTerrainBlock(b.typeId) || !!b.getComponent('minecraft:inventory') || b.typeId.endsWith('_door') || b.typeId.endsWith('_trapdoor');
                        cache.set(key, blocked);
                    }
                    if (blocked)
                        return true;
                }
        return false;
    };
}
function keepPlayerExit(p, center, players) {
    return players.some(player => {
        const at = player.location;
        return Math.abs(at.y - p.y) < 4 && Math.hypot(at.x - center.x, at.z - center.z) <= 6 && leaveExit(p.x, p.z, center, at);
    });
}
function formation(t) {
    const at = t.position, d = dim(), players = d.getPlayers({ location: at, maxDistance: 17 });
    const protectedNeighbor = checkNeighbors();
    let best = [];
    // Try the exact resting place first. If too little of it is usable, keep the
    // largest supported patch within sight of the body.
    for (const [ox, oz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
        const center = { x: at.x + ox, y: at.y, z: at.z + oz }, cells = [];
        for (let dx = -3; dx <= 3; dx++)
            for (let dz = -3; dz <= 3; dz++) {
                const r = dx * dx * .95 + dz * dz * .72;
                if (r > 9)
                    continue;
                const x = Math.floor(center.x) + dx, z = Math.floor(center.z) + dz;
                if (excluded(x, z, 1))
                    continue;
                const ground = manualGround(d, x, z, 1);
                if ('reason' in ground || Math.abs(ground.y - at.y) > 5)
                    continue;
                const height = Math.max(1, Math.ceil(3.6 - r * .32));
                for (let j = 0; j < height; j++) {
                    const p = { x, y: ground.y + j, z }, b = d.getBlock(p);
                    if (!b || b.isLiquid || b.isWaterlogged || keepPlayerExit(p, center, players) || protectedNeighbor(p))
                        break;
                    const plant = smallFlora.has(b.typeId);
                    if (!b.isAir && !plant)
                        break;
                    const type = ['minecraft:stone', 'minecraft:andesite', 'minecraft:tuff'][Math.abs(dx * 3 + dz * 7 + j * 2) % 3];
                    cells.push(plant ? { p, type, before: b.typeId, states: b.permutation.getAllStates() } : { p, type });
                }
            }
        if (cells.length > best.length) {
            best = cells;
            t.rockCenter = center;
        }
        if (cells.length >= 18)
            break;
    }
    return best;
}
const ownedCoastStones = (t) => t.coastStones ?? (t.coastStone ? [t.coastStone] : []);
function releaseCoastStone(t) {
    const owned = ownedCoastStones(t);
    if (!owned.length)
        return;
    for (const p of [...owned].reverse()) {
        const block = dim().getBlock(p);
        if (!block)
            throw Error('Pendiente retirar la roca de desembarco.');
        if (block.typeId === coastStoneType)
            block.setType('minecraft:air');
    }
    delete t.coastStone;
    delete t.coastStones;
    save();
}
function placeCoastalOutcrop(t, stone) {
    const d = dim(), protectedNear = checkNeighbors();
    const alongX = Math.abs(t.dx) > Math.abs(t.dz);
    const dx = alongX ? Math.sign(t.dx) : 0, dz = alongX ? 0 : Math.sign(t.dz);
    const rear = { x: stone.x + dx, y: stone.y, z: stone.z + dz };
    const shoulder = { x: rear.x + dz, y: rear.y, z: rear.z - dx };
    const crown = { ...rear, y: rear.y + 1 };
    const owned = [];
    for (const p of [stone, rear, shoulder, crown]) {
        const block = d.getBlock(p);
        const safe = block?.isAir && !excluded(p.x, p.z, 1) && !protectedNear(p) &&
            !d.getPlayers({ location: { x: p.x + .5, y: p.y + .5, z: p.z + .5 }, maxDistance: 2 }).length;
        const supported = p === crown ? owned.includes(rear) : coastStoneSupport(block?.below()?.typeId ?? '');
        if (safe && supported)
            owned.push(p);
        else if (p === stone)
            throw Error('[Venue] Cambió la orilla antes del desembarco. Vuelve a invocarlo.');
    }
    t.coastStones = owned;
    save();
    for (const p of owned)
        d.getBlock(p).setType(coastStoneType);
}
function finish(t) {
    if (t.kind === 'coastal_crab') {
        stopCoastalCamera(t.token);
        releaseCoastStone(t);
    }
    owl = undefined;
    coastal = undefined;
    gorilla = undefined;
    abilities = undefined;
    cast = undefined;
    tunnel = undefined;
    rehearsal = undefined;
    const mob = actor(t);
    if (mob)
        mob.remove();
    if (t.quick && t.cursor)
        record.formation = t.rocks.slice(0, t.cursor);
    delete record.trip;
    save();
    unload();
    announce('Terminó el recorrido del ' + creatures[t.kind].name + '.');
}
function forming(t) {
    const d = dim(), players = d.getPlayers({ location: t.position, maxDistance: 17 });
    const center = t.rockCenter ?? t.position, protectedNeighbor = checkNeighbors();
    for (let n = 0; n < 12 && t.cursor < t.rocks.length; n++) {
        const c = t.rocks[t.cursor], b = d.getBlock(c.p);
        if (!b)
            return;
        const support = b.below();
        if (excluded(c.p.x, c.p.z, 1) || keepPlayerExit(c.p, center, players) || protectedNeighbor(c.p) ||
            (!support || support.isWaterlogged || (!soil.has(support.typeId) && inspectTerrainBlock(support.typeId, 'body_on_surface') !== 'ground')) || (b.typeId !== (c.before ?? 'minecraft:air') && b.typeId !== c.type)) {
            // Drop this column and its unwritten cap. Keep the journal for completed cells.
            t.rocks = t.rocks.filter((cell, i) => i < t.cursor || cell.p.x !== c.p.x || cell.p.z !== c.p.z);
            continue;
        }
        if (b.typeId !== c.type)
            b.setType(c.type);
        t.cursor++;
    }
    save();
    if (t.cursor === t.rocks.length)
        finish(t);
}
function planBurrow(t, target, read) {
    const check = bodyProbe(t.kind, read);
    const remaining = t.distance - (t.manualTravel ?? Math.hypot(t.position.x - t.origin.x, t.position.z - t.origin.z));
    for (const advance of new Set([Math.max(0, Math.min(12, remaining)), 0])) {
        const path = burrowPath({ ...t.position, dx: t.dx, dz: t.dz }, target, advance);
        // Check the emerging head, both full body footprints and the corridor through which it will surface.
        const exit = check(path.exit.x, path.exit.z, path.exit), end = check(path.end.x, path.end.z, path.end);
        if ('reason' in exit || 'reason' in end || Math.abs(exit.y - target.y) > 2)
            continue;
        path.exit.y = target.y;
        path.end.y = end.y;
        let clear = true;
        for (let frame = 0; frame <= 108; frame += 4) {
            const p = burrowAt(path, frame);
            if (excluded(p.x, p.z, 8)) {
                clear = false;
                break;
            }
            if (frame < eruptionTick - 8)
                continue;
            const ground = check(p.x, p.z, p);
            if ('reason' in ground || Math.abs(ground.y - p.y) > 2) {
                clear = false;
                break;
            }
        }
        if (clear)
            return path;
    }
}
function moveBurrow(t, mob, ticks) {
    if (!cast || !tunnel)
        return;
    const p = burrowAt(tunnel, ticks - cast.started);
    mob.teleport({ x: p.x, y: p.y, z: p.z }, { rotation: { x: 0, y: Math.atan2(-p.dx, p.dz) * 180 / Math.PI } });
    if (ticks >= cast.started + cast.duration) {
        // Only commit the route at completion. A reload in the tunnel returns to its journalled entrance.
        t.position = { x: p.x, y: p.y, z: p.z };
        t.clearanceY = p.y;
        if (t.manualTravel !== undefined)
            t.manualTravel = Math.min(t.distance, t.manualTravel + tunnel.advance);
        save();
    }
}
function tryAttack(t, mob, ticks, legacy) {
    if (!abilities || ticks < sharedReady || ticks < nextSearch)
        return;
    const read = groundReader(t.kind);
    const floor = (x, z) => {
        if (excluded(x, z, 0))
            return;
        const g = read(Math.floor(x), Math.floor(z));
        return 'y' in g ? g.y : undefined;
    };
    let request = rehearsal;
    rehearsal = undefined;
    if (request && (!request.player.isValid || request.player.dimension.id !== mob.dimension.id ||
        Math.hypot(request.player.location.x - t.position.x, request.player.location.z - t.position.z) > 18)) {
        if (request.player.isValid)
            request.player.sendMessage('[Venue] Ensayo cancelado al salir del alcance.');
        request = undefined;
    }
    const candidate = (!legacy || !previousNew || request) ? abilities.choose(t, mob, ticks, allowed, floor, request?.name, request?.player.isValid ? request.player.location : undefined) : undefined;
    if (candidate) {
        tunnel = candidate.kind === 'emboscada' && candidate.target ? planBurrow(t, candidate.target, read) : undefined;
        if (candidate.kind !== 'emboscada' || tunnel) {
            cast = candidate;
            abilities.start(cast, ticks);
            sharedReady = ticks + globalAttackTicks;
            previousNew = true;
            const n = cast.kind === 'emboscada' || cast.kind === 'mortero' ? 7 : cast.kind === 'latigazo' ? 6 : cast.side === 1 ? 5 : 6;
            pose(mob, n, cast.duration);
            abilities.render(cast, mob, ticks, allowed);
            return;
        }
    }
    if (request?.player.isValid)
        request.player.sendMessage('[Venue] Sin objetivo o sin suelo seguro para ese ataque. Acércate en terreno abierto.');
    nextSearch = ticks + 10;
    if (!legacy)
        return;
    const cent = t.kind === 'astral_centipede';
    pose(mob, 3, cent ? 36 : 52);
    impactAt = ticks + (cent ? 18 : 26);
    nextAction = ticks + (cent ? 100 : 300);
    sharedReady = ticks + globalAttackTicks;
    previousNew = false;
    if (!cent)
        dust(t.position, 4);
}
async function step() {
    const t = record.trip;
    if (!t || fault || working)
        return;
    working = true;
    try {
        await load(t.position);
        if (cancelled) {
            cancelled = false;
            finish(t);
            return;
        }
        if (t.phase === 'forming') {
            forming(t);
            return;
        }
        const mob = actor(t);
        if (!mob) {
            if (!missingSince)
                missingSince = Date.now();
            if (Date.now() - missingSince > 5000) {
                announce('Se perdió la entidad del recorrido. Se cierra sin repetir recompensas.');
                finish(t);
            }
            return;
        }
        missingSince = 0;
        if (mob.id !== t.entityId) {
            t.entityId = mob.id;
            save();
        }
        if (t.kind === 'gorilla') {
            gorilla ??= new GorillaEncounter(allowed, save, system.currentTick);
            const hp = mob.getComponent('minecraft:health');
            const probe = bodyProbe(t.kind);
            if (gorilla.tick(t, mob, system.currentTick, damageStage(hp.currentValue, hp.effectiveMax), () => releaseLot(t, mob), (x, z, h) => {
                const ground = probe(x, z, h);
                return 'reason' in ground ? undefined : { x, y: ground.y, z };
            }))
                finish(t);
            return;
        }
        if (t.kind === 'golden_owl') {
            owl ??= new OwlEncounter(excluded, allowed, save);
            const hp = mob.getComponent('minecraft:health');
            if (owl.tick(t, mob, system.currentTick, damageStage(hp.currentValue, hp.effectiveMax), () => releaseLot(t, mob)))
                finish(t);
            return;
        }
        if (t.kind === 'coastal_crab') {
            const stone = ownedCoastStones(t)[0];
            if (stone && !t.coastLanding && Math.hypot(t.position.x - stone.x, t.position.z - stone.z) > 9)
                releaseCoastStone(t);
            coastal ??= new CoastalEncounter(excluded, allowed, save);
            if (coastal.tick(t, mob, system.currentTick))
                finish(t);
            return;
        }
        if (t.clearanceY === undefined && t.phase === 'walk') {
            const contacts = contactsAt(t.kind, { ...t.position, dx: t.dx, dz: t.dz }, groundReader(t.kind));
            if (contacts) {
                t.clearanceY = t.position.y;
                t.position = { ...t.position, y: contacts.y };
                mob.teleport(t.position);
                setSupport(mob, contacts);
                save();
            }
        }
        if (t.phase === 'ending') {
            if (mob.getProperty('warland_venue:pose') !== 4)
                pose(mob, 4, 120);
            const remaining = t.endAt - Date.now();
            if (remaining > 0) {
                const visible = t.kind === 'geode_colossus' ? remaining < 3400 : remaining > 2800 && remaining < 4600;
                if (visible)
                    observeColossus(t.kind, mob, { ...mob.location, y: mob.location.y + (t.kind === 'geode_colossus' ? 2 : 1) }, system.currentTick);
                return;
            }
            if (t.kind === 'geode_colossus' && C.petrifyBlocksOnEnd) {
                t.rocks = formation(t);
                if (!t.rocks.length)
                    announce('La petrificación termina sin colocar piedra: el terreno o los ocupantes requieren espacio.');
                t.phase = 'forming';
                save();
                forming(t);
            }
            else
                finish(t);
            return;
        }
        const now = Date.now(), ticks = system.currentTick, health = mob.getComponent('minecraft:health');
        const stage = damageStage(health.currentValue, health.effectiveMax);
        if (!abilities) {
            abilities = new ColossusAbilities(ticks, stage);
            // Pending hits belong to the old script session. Re-anchor before accepting new attacks.
            mob.teleport(t.position, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
            pose(mob, 0, 2);
            sharedReady = ticks + globalAttackTicks;
            nextAction = ticks + 300;
        }
        abilities.observe(t, mob, stage, ticks, allowed);
        if (cast) {
            moveBurrow(t, mob, ticks);
            abilities.render(cast, mob, ticks, allowed);
            if (ticks >= cast.started + cast.duration) {
                cast = undefined;
                tunnel = undefined;
                pose(mob, 0, 2);
            }
        }
        if (updateRewards(t, mob, stage, now >= t.due)) {
            beginEnd(t, mob);
            return;
        }
        const cent = t.kind === 'astral_centipede';
        const head = { x: t.position.x + t.dx * 5, y: t.position.y + .7 + (cent ? (Number(mob.getProperty('warland_venue:contact_26')) + Number(mob.getProperty('warland_venue:contact_27'))) / 32 : 0), z: t.position.z + t.dz * 5 };
        if (impactAt && ticks >= impactAt) {
            impactAt = 0;
            const center = cent ? head : t.position, radius = cent ? 2 : 5;
            dust(center, cent ? 4 : 10);
            hitPlayers(mob, center, radius);
            push(mob, center, radius, cent ? .35 : .82);
        }
        if (!t.closing && !cast && ticks >= poseEnd && t.paid === (t.owed ?? t.paid)) {
            const legacy = ticks >= nextAction && (!cent || dim().getPlayers({ location: head, maxDistance: 3 }).length > 0);
            tryAttack(t, mob, ticks, legacy);
        }
        if (tunnel)
            return;
        if (t.closing || ticks < poseEnd || t.paid < (t.owed ?? 0)) {
            // A scripted launch (for example the spear) must not carry the actor
            // through the stage while its route and attack centre stay anchored.
            const p = mob.location, anchor = t.position;
            if (Math.hypot(p.x - anchor.x, p.y - anchor.y, p.z - anchor.z) > .01) {
                mob.clearVelocity();
                mob.teleport(anchor);
            }
            return;
        }
        if (activePose === 3 || activePose === 2) {
            // Retire the special pose before the next translation is sent.
            activePose = 0;
            mob.setProperty('warland_venue:pose', 0);
            return;
        }
        const progress = t.manualTravel ?? Math.hypot(t.position.x - t.origin.x, t.position.z - t.origin.z);
        // Two simulation ticks per step. Time spent stopped never produces a catch-up jump.
        const advance = Math.max(0, Math.min(t.distance - progress, 100 * t.distance / (t.due - t.start), .32));
        // All route candidates and the committed feet share a column read for this step.
        const read = groundReader(t.kind);
        const moved = advance > 0 ? routeStep(t, advance, read) : undefined;
        if (moved) {
            // Climb during forward travel. Only a newly encountered step higher
            // than the vertical budget requires a short lift before advancing.
            const clearance = t.clearanceY ?? t.position.y;
            if (moved.y - clearance > .45) {
                moved.x = t.position.x;
                moved.z = t.position.z;
                moved.dx = t.dx;
                moved.dz = t.dz;
                moved.y = clearance + .45;
            }
            else
                moved.y = Math.max(moved.y, clearance - .45);
            const contacts = contactsAt(t.kind, moved, read);
            if (!contacts)
                return;
            t.clearanceY = moved.y;
            moved.y = contacts.y;
            setSupport(mob, contacts);
            const travel = Math.hypot(moved.x - t.position.x, moved.z - t.position.z);
            if (t.manualTravel !== undefined)
                t.manualTravel += travel;
            t.dx = moved.dx;
            t.dz = moved.dz;
            t.position = { x: moved.x, y: moved.y, z: moved.z };
            mob.teleport(t.position, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
            if (mob.getProperty('warland_venue:pose') !== (travel ? 1 : 0))
                mob.setProperty('warland_venue:pose', travel ? 1 : 0);
            if (cent && travel && ticks % 10 === 0) {
                dust(head, 1);
                push(mob, head, 1.3, .15);
            }
        }
        else if (mob.getProperty('warland_venue:pose') !== 0)
            mob.setProperty('warland_venue:pose', 0);
        if (now - lastSave > 2000) {
            save();
            lastSave = now;
        }
    }
    catch (error) {
        const message = String(error);
        if (message !== lastWarning) {
            console.warn('[Venue/colosos] ' + message);
            lastWarning = message;
        }
    }
    finally {
        working = false;
    }
}
function permittedOrigin(d, x, z, kind) {
    const y = floorAt(d, x, z);
    if (y === undefined || excluded(x, z, 10))
        return;
    const p = { x, y, z };
    if (d.getBiome(p).id !== creatures[kind].biome)
        return;
    // Sample all columns in the clearing, including blocks immediately below the surface.
    for (let a = -4; a <= 4; a++)
        for (let b = -4; b <= 4; b++) {
            const col = d.getTopmostBlock({ x: Math.floor(x) + a, z: Math.floor(z) + b });
            if (!col || Math.abs(col.y + 1 - y) > 2 || (!soil.has(col.typeId) && !flora.has(col.typeId)) || col.getComponent('minecraft:inventory'))
                return;
            const below = col.below();
            if (!below || (!soil.has(below.typeId) && !flora.has(below.typeId)))
                return;
        }
    return p;
}
async function clearRoute(start, dx, dz, distance, stillScheduled) {
    // Reserve a straight corridor in batches. Streaming areas are exchanged, never accumulated.
    let previous = start.y;
    for (let i = 0; i <= distance; i += 2) {
        if (cancelled || !stillScheduled())
            return false;
        const x = start.x + i * dx, z = start.z + i * dz;
        if (excluded(x, z, 7))
            return false;
        await load({ x, y: previous, z });
        for (const offset of [0, -2, 2]) {
            const y = floorAt(dim(), x - dz * offset, z + dx * offset);
            if (y === undefined || Math.abs(y - previous) > 3)
                return false;
            if (!offset)
                previous = y;
        }
        if (i % 24 === 0)
            await wait();
    }
    return true;
}
async function naturalSite(at, h, kind, stillScheduled) {
    const { dx, dz } = h;
    for (const [ahead, side] of [[12, 0], [22, -8], [22, 8], [33, 0], [15, -18], [15, 18]]) {
        const x = Math.floor(at.x + dx * ahead - dz * side) + .5, z = Math.floor(at.z + dz * ahead + dx * side) + .5;
        await load({ x, y: at.y, z });
        if (cancelled || !stillScheduled())
            throw Error('[Venue] Búsqueda cancelada.');
        const p = permittedOrigin(dim(), x, z, kind);
        if (!p)
            continue;
        const distance = C.routeDistanceBlocks;
        if (!await clearRoute(p, dx, dz, distance, stillScheduled))
            continue;
        await load(p);
        if (cancelled)
            throw Error('[Venue] Búsqueda cancelada.');
        const body = bodyProbe(kind)(x, z, h);
        if (!('reason' in body))
            return { ...p, ...body, dx, dz };
    }
    throw Error('[Venue] No encontré un recorrido natural en el bioma de ' + creatures[kind].name + '.');
}
export async function startColossus(from, kind, quick, mode = 'manual', stillScheduled = () => true) {
    if (riftBusy() || busy() || venue.fault || venue.state.event || venue.isSearching() || smithBusy() || eventSearchBusy())
        throw Error('[Venue] Ya hay un evento o una búsqueda en curso.');
    if (quick && kind === 'geode_colossus' && record.formation?.length)
        throw Error('[Venue] Limpia la formación de prueba anterior desde Colosos errantes.');
    if (from.dimension.id !== dim().id)
        throw Error('[Venue] El recorrido comienza en el Overworld.');
    const at = from.location, look = from.getViewDirection(), angle = Math.atan2(look.z, look.x), forward = { dx: Math.cos(angle), dz: Math.sin(angle) };
    working = true;
    cancelled = false;
    try {
        if (mode === 'manual' && from instanceof Player)
            from.sendMessage('[Venue] Buscando un sitio cercano para ' + creatures[kind].name + '…');
        if (kind === 'gorilla') {
            if (mode === 'automatic' && dim().getBiome(at).id !== creatures.gorilla.biome)
                throw Error('[Venue] El gorila busca una selva.');
            const site = await manualSite(at, forward, kind);
            if (cancelled || !stillScheduled())
                throw Error('[Venue] Búsqueda cancelada.');
            if (mode === 'manual' && from instanceof Player)
                requireVenueOperator(from);
            const now = Date.now(), duration = quick ? C.shortSeconds * 1000 : C.minDurationMinutes * 60000;
            const trip = { kind, token: now + '-' + system.currentTick, entityId: '', origin: site, position: site,
                dx: site.dx, dz: site.dz, distance: quick ? C.shortDistance : C.routeDistanceBlocks, start: now, due: now + duration,
                quick, manualTravel: 0, phase: 'walk', endAt: 0, paid: 0, rewards: [1], rocks: [], cursor: 0 };
            record.trip = trip;
            save();
            let mob;
            try {
                mob = dim().spawnEntity(GORILLA.id, site, quick ? { spawnEvent: 'warland_venue:short' } : undefined);
                mob.setDynamicProperty(OWNER, trip.token);
                mob.setRotation({ x: 0, y: Math.atan2(-trip.dx, trip.dz) * 180 / Math.PI });
                trip.entityId = mob.id;
                save();
            }
            catch (error) {
                if (mob?.isValid)
                    mob.remove();
                delete record.trip;
                save();
                throw error;
            }
            gorilla = new GorillaEncounter(allowed, save, system.currentTick);
            missingSince = 0;
            announce(creatures[kind].name + ' en X ' + Math.floor(site.x) + ', Z ' + Math.floor(site.z) + '. PvP regional a 100 bloques.');
            return;
        }
        if (kind === 'golden_owl') {
            const site = owlSite(dim(), at, forward, mode === 'automatic', excluded);
            await load(site);
            if (cancelled || !stillScheduled())
                throw Error('[Venue] Búsqueda cancelada.');
            if (mode === 'manual' && from instanceof Player)
                requireVenueOperator(from);
            const now = Date.now(), trip = { kind, token: now + '-' + system.currentTick, entityId: '', origin: site, position: site,
                ...forward, distance: quick ? C.shortDistance : 600 + Math.random() * 300, start: now, due: now + (quick ? C.shortSeconds * 1000 : ZEPHYR.minutes * 60000),
                quick, manualTravel: 0, phase: 'walk', endAt: 0, paid: 0, rewards: rewardPlan(Math.random), rocks: [], cursor: 0 };
            record.trip = trip;
            save();
            let e;
            try {
                e = dim().spawnEntity(ZEPHYR.owl, site, quick ? { spawnEvent: 'warland_venue:short' } : undefined);
                e.setDynamicProperty(OWNER, trip.token);
                e.setRotation({ x: 0, y: Math.atan2(-forward.dx, forward.dz) * 180 / Math.PI });
                trip.entityId = e.id;
                save();
            }
            catch (err) {
                if (e?.isValid)
                    e.remove();
                delete record.trip;
                save();
                throw err;
            }
            owl = new OwlEncounter(excluded, allowed, save);
            missingSince = 0;
            announce(creatures[kind].name + ' en X ' + Math.floor(site.x) + ', Z ' + Math.floor(site.z) + '. PvP regional a 100 bloques.');
            return;
        }
        if (kind === 'coastal_crab') {
            const valid = () => !cancelled && stillScheduled();
            const { origin, landing, heading, anchor, stone } = await findCoastalSite(dim(), at, forward, excluded, valid, checkNeighbors());
            await load(origin);
            if (!valid())
                throw Error('[Venue] Búsqueda cancelada.');
            if (mode === 'manual' && from instanceof Player)
                requireVenueOperator(from);
            const start = Date.now(), duration = quick ? C.shortSeconds * 1000 : 60000 * (C.minDurationMinutes + Math.random() * (C.maxDurationMinutes - C.minDurationMinutes));
            const trip = { kind, token: start + '-' + system.currentTick, entityId: '', origin, position: origin, coastLanding: landing, coastAnchor: anchor,
                ...heading, distance: quick ? C.shortDistance : C.routeDistanceBlocks, start, due: start + duration, quick, phase: 'walk',
                endAt: 0, paid: 0, rewards: [1], rocks: [], cursor: 0 };
            record.trip = trip;
            save();
            let mob;
            try {
                if (stone) {
                    placeCoastalOutcrop(trip, stone);
                }
                else {
                    const ground = dim().getBlock({ x: Math.floor(anchor.x), y: anchor.y - 1, z: Math.floor(anchor.z) });
                    if (!ground || !exposedCoastRock.test(ground.typeId) || !ground.above()?.isAir)
                        throw Error('[Venue] Cambió la roca antes del desembarco. Vuelve a invocarlo.');
                }
                mob = dim().spawnEntity(COAST.id, origin, quick ? { spawnEvent: 'warland_venue:short' } : undefined);
                mob.setDynamicProperty(OWNER, trip.token);
                mob.setRotation({ x: 0, y: Math.atan2(-trip.dx, trip.dz) * 180 / Math.PI });
                trip.entityId = mob.id;
                save();
            }
            catch (error) {
                if (mob?.isValid)
                    mob.remove();
                releaseCoastStone(trip);
                delete record.trip;
                save();
                throw error;
            }
            coastal = new CoastalEncounter(excluded, allowed, save);
            startCoastalCamera(trip.token, mob, anchor);
            announce(COAST.name + ' en X ' + Math.floor(origin.x) + ', Z ' + Math.floor(origin.z) + '. Está saliendo del agua.');
            return;
        }
        const site = await (mode === 'manual' ? manualSite(at, forward, kind) : naturalSite(at, forward, kind, stillScheduled));
        if (cancelled || !stillScheduled())
            throw Error('[Venue] Búsqueda cancelada.');
        if (mode === 'manual' && from instanceof Player)
            requireVenueOperator(from);
        const contacts = contactsAt(kind, site, groundReader(kind));
        if (!contacts)
            throw Error('[Venue] Cambió el suelo bajo la criatura. Reintenta la invocación.');
        const { dx, dz, x, z } = site, p = { x, y: contacts.y, z };
        const start = Date.now(), duration = quick ? C.shortSeconds * 1000 : 60000 * (C.minDurationMinutes + Math.random() * (C.maxDurationMinutes - C.minDurationMinutes));
        const t = { kind, token: start + '-' + system.currentTick, entityId: '', origin: p, position: p, clearanceY: site.y, dx, dz, distance: quick ? C.shortDistance : C.routeDistanceBlocks, start, due: start + duration, quick, ...(mode === 'manual' ? { manualTravel: 0 } : {}), phase: 'walk', endAt: 0, paid: 0, rewards: rewardPlan(Math.random), rocks: [], cursor: 0 };
        record.trip = t;
        save();
        const mob = dim().spawnEntity('warland_meteor:' + kind, p);
        try {
            if (quick)
                mob.triggerEvent('warland_venue:short');
            mob.setDynamicProperty(OWNER, t.token);
            t.entityId = mob.id;
            save();
        }
        catch (error) {
            mob.remove();
            throw error;
        }
        if (kind === 'geode_colossus') {
            // 22 px hip-to-hoof, 22 degrees of swing, 1.6 s of planted contact.
            const strideSpeed = 2 * (22 / 16) * Math.sin(22 * Math.PI / 180) / 1.6;
            mob.setProperty('warland_venue:stride_percent', Math.round(100 * Math.min(3, Math.max(.25, t.distance / (duration / 1000) / strideSpeed))));
        }
        setSupport(mob, contacts);
        mob.setRotation({ x: 0, y: Math.atan2(-dx, dz) * 180 / Math.PI });
        pose(mob, kind === 'astral_centipede' ? 5 : 0, kind === 'astral_centipede' ? 65 : 20);
        abilities = new ColossusAbilities(system.currentTick, 0);
        cast = undefined;
        tunnel = undefined;
        rehearsal = undefined;
        sharedReady = system.currentTick + globalAttackTicks;
        nextSearch = 0;
        previousNew = false;
        nextAction = system.currentTick + 300;
        impactAt = 0;
        missingSince = 0;
        nextTurn = 0;
        turnRemaining = 0;
        committedDistance = 0;
        backOut = 0;
        blockedAt = undefined;
        escaping = false;
        releaseAt = 0;
        nextShake = 0;
        const direction = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'este' : 'oeste') : (dz > 0 ? 'sur' : 'norte');
        announce(creatures[kind].name + ' en X ' + Math.floor(x) + ', Z ' + Math.floor(z) + '. Rumbo ' + direction + '. PvP regional a ' + C.pvpRadiusBlocks + ' bloques.');
        return;
    }
    finally {
        working = false;
        if (!record.trip)
            unload();
    }
}
export async function clearColossus() {
    if (fault)
        throw Error('[Venue] Registro incompatible. Revisa el diagnóstico antes de limpiar.');
    if (record.trip || working) {
        cancelled = true;
        return;
    }
    const cells = record.formation;
    if (!cells?.length)
        return;
    working = true;
    try {
        await load(cells[0].p);
        for (const c of cells) {
            const b = dim().getBlock(c.p);
            if (!b)
                throw Error('[Venue] La formación sigue registrada. Reintenta la limpieza.');
            if (b.typeId === c.type)
                b.setPermutation(BlockPermutation.resolve(c.before ?? 'minecraft:air', c.states));
        }
        delete record.formation;
        save();
    }
    finally {
        unload();
        working = false;
    }
}
export async function colossiMenu(p, back) {
    requireVenueOperator(p);
    const shown = record.trip?.token, shownFormation = record.formation, wasSearching = working;
    const idle = !busy(), demo = record.trip?.phase === 'walk' && record.trip.quick && !record.trip.closing;
    const body = fault ? 'Registro pendiente de revisión.' : record.trip ? 'Activo · ' + creatures[record.trip.kind].name :
        wasSearching ? 'Buscando un recorrido…' : 'Invocación manual en el Overworld. Prueba de 1 min o recorrido completo de ' + C.minDurationMinutes + '–' + C.maxDurationMinutes + ' min.';
    const form = new ActionFormData().title('Colosos errantes').body(body);
    const choices = [];
    function option(label, action) { form.button(label); choices.push(action); }
    if (idle)
        for (const kind of ['geode_colossus', 'astral_centipede', 'coastal_crab', 'golden_owl', 'gorilla']) {
            option(creatures[kind].name, kind);
        }
    if (demo && record.trip?.kind !== 'golden_owl')
        option('Ensayar ataque', 'attack');
    if (!fault && (shown || wasSearching || shownFormation?.length))
        option(shown ? 'Retirar coloso' : wasSearching ? 'Cancelar búsqueda' : 'Limpiar formación de prueba', 'cancel');
    option(back ? 'Volver' : 'Cerrar', 'back');
    const r = await showForm(p, form);
    if (!r || r.canceled || r.selection === undefined)
        return;
    requireVenueOperator(p);
    const action = choices[r.selection];
    if (!action)
        return;
    if (action === 'back')
        return back?.();
    if (action === 'attack') {
        const trip = record.trip;
        if (!trip || trip.token !== shown)
            return;
        if (trip.kind === 'gorilla') {
            const names = ['manotazo', 'carga', 'salto'];
            const choice = await showForm(p, new ActionFormData().title('Ensayar ataque del gorila')
                .button('Manotazo lateral').button('Carga de hombro').button('Salto a dos puños'));
            if (!choice || choice.canceled || choice.selection === undefined)
                return;
            requireVenueOperator(p);
            if (record.trip !== trip || !gorilla || trip.closing)
                return;
            if (p.dimension.id !== dim().id || Math.hypot(p.location.x - trip.position.x, p.location.z - trip.position.z) > 18)
                throw Error('[Venue] Acércate a 18 bloques del coloso para ensayar.');
            gorilla.request = names[choice.selection];
            p.sendMessage('[Venue] Ataque solicitado para la próxima pausa disponible.');
            return;
        }
        if (trip.kind === 'coastal_crab') {
            const names = ['sweep', 'charge', 'brine'];
            const choice = await showForm(p, new ActionFormData().title('Ensayar ataque costero')
                .button('Barrido de pinza').button('Carga de costado').button('Chorro de salmuera'));
            if (!choice || choice.canceled || choice.selection === undefined)
                return;
            requireVenueOperator(p);
            if (record.trip !== trip || !coastal || trip.closing)
                return;
            if (p.dimension.id !== dim().id || Math.hypot(p.location.x - trip.position.x, p.location.z - trip.position.z) > 18)
                throw Error('[Venue] Acércate a 18 bloques del coloso para ensayar.');
            coastal.request = names[choice.selection];
            p.sendMessage('[Venue] Ataque solicitado para la próxima pausa disponible.');
            return;
        }
        const cent = trip.kind === 'astral_centipede';
        const options = cent ? ['latigazo', 'emboscada'] : ['desplome', 'mortero'];
        const choice = await showForm(p, new ActionFormData().title('Ensayar ataque').body('El ataque respeta la pausa de combate. Puedes esquivarlo.').button(cent ? 'Latigazo espiral' : 'Desplome lateral').button(cent ? 'Emboscada de arena' : 'Mortero de geoda'));
        if (!choice || choice.canceled || choice.selection === undefined)
            return;
        requireVenueOperator(p);
        if (record.trip !== trip || trip.closing || trip.phase !== 'walk')
            return;
        const name = options[choice.selection];
        if (!name)
            return;
        if (p.dimension.id !== dim().id || Math.hypot(p.location.x - trip.position.x, p.location.z - trip.position.z) > 18)
            throw Error('[Venue] Acércate a 18 bloques del coloso para ensayar.');
        rehearsal = { name, player: p };
        p.sendMessage('[Venue] Ataque solicitado para la próxima pausa disponible.');
        return;
    }
    if (action === 'cancel') {
        if (shown !== record.trip?.token || shownFormation !== record.formation || (!shown && wasSearching !== working))
            throw Error('[Venue] El recorrido cambió. Abre el menú de nuevo.');
        await clearColossus();
        p.sendMessage('[Venue] Retirada solicitada.');
        return;
    }
    const allowShort = action !== 'geode_colossus' || !shownFormation?.length;
    const lengths = new ActionFormData().title(creatures[action].name);
    if (allowShort)
        lengths.button('Prueba de 1 minuto');
    lengths.button('Recorrido completo').button('Volver');
    const length = await showForm(p, lengths);
    if (!length || length.canceled || length.selection === undefined)
        return;
    requireVenueOperator(p);
    if (length.selection === (allowShort ? 2 : 1))
        return colossiMenu(p, back);
    if (busy() || record.formation !== shownFormation)
        throw Error('[Venue] El recorrido cambió. Abre el menú de nuevo.');
    await startColossus(p, action, allowShort && length.selection === 0);
}
const inside = new Set();
function updateAura() {
    if (!record.trip && !inside.size)
        return;
    const here = new Set();
    const trip = record.trip, mob = trip && tunnel ? actor(trip) : undefined;
    const aura = trip && mob ? { ...trip, position: mob.location } : trip;
    for (const p of tickPlayers()) {
        if (inColossusAura(aura, p.location, p.dimension.id)) {
            here.add(p.id);
            if (!inside.has(p.id))
                p.sendMessage('[Venue] Zona del coloso · PvP ' + (world.gameRules.pvp ? 'activo.' : 'desactivado en este mundo.'));
        }
        else if (inside.has(p.id))
            p.sendMessage('[Venue] Has salido de la zona del coloso.');
    }
    inside.clear();
    for (const id of here)
        inside.add(id);
}
export function registerColossi(v) {
    venue = v;
    bindColossusActivity(busy);
    registerCoastalCamera();
    try {
        record = journal.read() ?? { schema: 1 };
        unload();
    }
    catch (error) {
        fault = true;
        console.error('[Venue/colosos] ' + String(error));
        return;
    }
    const shooters = new ColossusAttackers();
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.cancel)
            return;
        capColossusContact(e);
        const mob = e.hurtEntity;
        if (mob.typeId === 'minecraft:item' && Number(mob.getDynamicProperty(GUARD)) > Date.now()) {
            e.cancel = true;
            return;
        }
        const t = record.trip;
        if (!t || mob.id !== t.entityId)
            return;
        const source = shooters.owner(e.damageSource);
        if (t.phase !== 'walk' || t.closing || !(source instanceof Player) || !source.isValid || !allowed(source, mob)) {
            e.cancel = true;
            return;
        }
        const hp = mob.getComponent('minecraft:health').currentValue;
        if (hp <= 1) {
            e.cancel = true;
            return;
        }
        e.damage = Math.min(e.damage, hp - 1);
        shooters.remember(e.damageSource.damagingProjectile, source, system.currentTick);
    });
    world.afterEvents.entityHurt.subscribe(e => {
        if (record.trip?.entityId !== e.hurtEntity.id || e.damage <= 0)
            return;
        const who = shooters.resolve(e.damageSource, system.currentTick);
        if (!(who instanceof Player) || !who.isValid || !e.hurtEntity.isValid)
            return;
        if (owl && Math.hypot(who.location.x - e.hurtEntity.location.x, who.location.z - e.hurtEntity.location.z) > 14)
            owl.ranged(system.currentTick);
        abilities?.noteHit(who.id, !!e.damageSource.damagingProjectile || e.damageSource.cause === EntityDamageCause.projectile, system.currentTick);
    });
    // A replaced player block ceases to belong to a test formation, even if its type matches.
    const release = (p, d) => {
        if (d.id !== dim().id)
            return;
        const journey = record.trip;
        if (journey) {
            const owned = ownedCoastStones(journey), keep = owned.filter(cell => cell.x !== p.x || cell.y !== p.y || cell.z !== p.z);
            if (keep.length !== owned.length) {
                delete journey.coastStone;
                journey.coastStones = keep;
                save();
            }
        }
        if (!record.formation)
            return;
        const rest = record.formation.filter(c => c.p.x !== p.x || c.p.y !== p.y || c.p.z !== p.z);
        if (rest.length !== record.formation.length) {
            record.formation = rest;
            save();
        }
    };
    world.afterEvents.playerBreakBlock.subscribe(e => release(e.block.location, e.dimension));
    world.afterEvents.playerPlaceBlock.subscribe(e => release(e.block.location, e.dimension));
    system.afterEvents.scriptEventReceive.subscribe(e => {
        if (!['warland:spawn_golden_owl', 'warland:spawn_gorilla'].includes(e.id) || e.sourceBlock || !(e.sourceEntity instanceof Player))
            return;
        const p = e.sourceEntity;
        try {
            requireVenueOperator(p);
            void startColossus(p, e.id === 'warland:spawn_gorilla' ? 'gorilla' : 'golden_owl', e.message.trim() === 'short').catch(err => p.sendMessage(String(err)));
        }
        catch (err) {
            p.sendMessage(String(err));
        }
    });
    system.runInterval(() => void step(), 2);
    system.runInterval(updateAura, 20);
}
