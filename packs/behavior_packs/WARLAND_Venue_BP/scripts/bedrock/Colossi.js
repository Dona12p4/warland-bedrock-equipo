import { journalStartup } from './JournalStartup.js';
import { currentVenueSlot, nextVenueSlot, createVenueArea } from './AreaRecovery.js';
import {eventNotice} from './EventNotice.js';
import { tickPlayers } from './TickPlayers.js';
import { COLOSSUS_TOKEN as OWNER } from '../core/ColossusBeacon.js';
import { registerEventGuide } from './EventGuide.js';
import { eligibleSpecies } from '../core/EventSchedule.js';
import { findRemoteColossus, remoteDistance } from '../core/RemoteColossus.js';
import { recordPerfectDodge } from './BestiaryProgress.js';
import { exceptionalGeode, rememberWear, recordFinishTime } from '../core/ColossusWear.js';
import { frenzyVisual } from '../core/FrenzyReserve.js';
import { FrenzySession } from './FrenzySession.js';
import { LandCombination } from './LandCombination.js';
import { ambushStride } from '../core/LandCombination.js';
import { ColossusHealth, colossusDamageLimit, acceptsColossusHit } from '../core/ColossusHealth.js';
import { syncLandHitbox, landBody } from './LandHitbox.js';
import { ColossusAudit } from '../core/ColossusAudit.js';
import { monitorEncounter } from './ColossusAudit.js';
import { ColossusPursuit, footworkTicks } from '../core/ColossusPursuit.js';
import { duelProperty } from '../core/DuelPhase.js';
import { holdDiscovery, watchingColossus, isColossusExitPlaying, maxColossusFarewellMs, discoverColossus, discoveringColossus, holdingDiscovery, trackColossusExitCombat, registerColossusExits, beginColossusExit, holdColossusExit, stopColossusExit, tickColossusExit } from './ColossusExit.js';
import { trialSignals } from './TrialSignals.js';
import { ColossusScore } from './ColossusScore.js';
import { journalTime } from '../core/JournalPages.js';
import { markFinalist, recoverFinalist, settleEncounter } from './ColossusResults.js';
import { recordVenueEventStart } from './RecentVenueEvents.js';
import { hasPendingImpact } from './InventoryImpact.js';
import { hasRiftLootTransaction } from './RiftLoot.js';
import { bindTrophyDelivery } from './ColossusTrophies.js';
import { hasPendingRiftAnvil } from './RiftAnvilTransaction.js';
import { venuePreferences } from './VenuePreferences.js';
import { showCombatCue } from './ColossusCues.js';
import { actionBar } from './ActionBar.js';
import { GorillaEncounter } from './Gorilla.js';
import { GORILLA } from '../core/Gorilla.js';
import { observeColossus } from './ColossusObservation.js';
import { ColossusAttackers } from './ColossusAttackers.js';
import { OwlEncounter, owlSite, recoverOwlGrip } from './GoldenOwl.js';
import { ZEPHYR } from '../config/Zephyr.js';
import { registerCoastalCamera, startCoastalCamera, stopCoastalCamera } from './CoastalCamera.js';
import { CoastalEncounter, findCoastalSite, coastStoneType, coastStoneSupport, exposedCoastRock } from './CoastalCrab.js';
import { COAST } from '../core/CoastalCrab.js';
import { riftBusy } from '../core/RiftActivity.js';
import { ColossusAbilities, capColossusContact, dealLandContact } from './ColossusAbilities.js';
import { canStartLandContact, colossusContactClear, colossusWarningRing, isColossusTarget, traceColossusPath } from './ColossusReach.js';
import { centipedeBite, flatDistanceSquared, geodeStomp, legacyColossusContact } from '../core/ColossusReach.js';
import { abilityTiming, globalAttackTicks, offset } from '../core/ColossusAbilities.js';
import { burrowPath, burrowAt, followBurrowTerrain, eruptionTick } from '../core/ColossusBurrow.js';
import { ColossusCombat, centipedeTailSource, colossusRetaliationRange, beyondRetaliation, geodeStompFacing, landCounterAttack } from '../core/ColossusCombat.js';
import { groundContacts } from '../core/ColossusContacts.js';
import { supportOffset } from '../core/ColossusHeights.js';
import { leaveExit, turn } from '../core/ColossusSummon.js';
import { inspectTerrainBlock, isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { terrainReader, probeBody, bodySize, manualGround, soil, findLandSite } from './ColossusPlacement.js';
import { bindColossusActivity } from '../core/ColossusActivity.js';
import { world, system, Player, EntityDamageCause, ItemStack, BlockPermutation } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { showForm } from './Forms.js';
import { Journal } from '../core/Persistence.js';
import { smallFlora, creatures, damageStage, inColossusAura, rewardPlan, validateColossi } from '../core/Colossi.js';
import { COLOSSI as C } from '../config/Colossi.js';
import { canAffectTarget } from '../equipment/CombatPolicy.js';
import { smithBlocksCombat, smithBusy, isSmithPreview } from './SmithPreview.js';
import { canDescribeArmor, isForgeProtected } from './Forge.js';
import { eventSearchBusy } from './EventSchedule.js';
import { requireVenueOperator } from './Permissions.js';
const score = new ColossusScore(venuePreferences, watchingColossus);
const dim = () => world.getDimension('overworld');
const GUARD = 'warland_venue:fragment_guard';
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
let encounterCombat;
let legacyConnected = false;
let counterStomp = false, stompReturn;
function combatFor(t) {
    if (encounterCombat?.token !== t.token) {
        const state = new ColossusCombat(t.duel === true);
        encounterCombat = { token: t.token, state, pursuit: new ColossusPursuit(), chain: new LandCombination(),
            session: new FrenzySession(t, state, system.currentTick) };
    }
    if (t.duel && venue?.state.settings.diagnostics)
        encounterCombat.audit ??= new ColossusAudit(system.currentTick);
    else
        encounterCombat.audit = undefined;
    return encounterCombat.state;
}
let rehearsal;
const shakeTicks = 28, releaseTick = 18;
const areas = ['warland_venue_colossi_a', 'warland_venue_colossi_b'];
export function colossusJournalStatus(now = Date.now()) {
    if (fault)
        return 'Estado no disponible.';
    const trip = record.trip;
    if (trip) {
        const running = trip.phase === 'walk' && !trip.closing;
        const end = running ? trip.due : trip.endAt;
        const clock = end > now ? ' · ' + journalTime(end, now) : '';
        return (running ? 'En ruta · ' + creatures[trip.kind].name : 'Recorrido finalizando') + clock;
    }
    if (working)
        return 'Buscando un recorrido.';
}
const busy = () => fault || working || !!record.trip;
const save = () => journal.write(record);
const announce = (text) => eventNotice('[Venue] ' + text);
const wait = () => new Promise(resolve => system.runTimeout(resolve, 1));
function unload() {
    owl?.cancelGrip();
    for (const key of areas)
        if (world.tickingAreaManager.hasTickingArea(currentVenueSlot(key)))
            world.tickingAreaManager.removeTickingArea(currentVenueSlot(key));
    tile = '';
}
async function load(p) {
    const x = Math.floor(p.x / 16), z = Math.floor(p.z / 16), key = x + ',' + z;
    if (key === tile && world.tickingAreaManager.hasTickingArea(currentVenueSlot(areas[areaSlot])))
        return;
    const m = world.tickingAreaManager, next = 1 - areaSlot, name = nextVenueSlot(m, areas[next]);
    if (m.hasTickingArea(name))
        m.removeTickingArea(name);
    const options = { dimension: dim(), from: { x: (x - 1) * 16, y: 0, z: (z - 1) * 16 }, to: { x: (x + 2) * 16 - 1, y: 0, z: (z + 2) * 16 - 1 } };
    if (!m.hasCapacity(options))
        throw Error('Sin capacidad para cargar el tramo.');
    await createVenueArea(m, name, options);
    await wait();
    const old = currentVenueSlot(areas[areaSlot]);
    if (m.hasTickingArea(old))
        m.removeTickingArea(old);
    areaSlot = next;
    tile = key;
}
function excluded(x, z, margin) {
    return venue.state.settings.exclusions.some(a => ['minecraft:overworld', 'overworld'].includes(a.dimension) && x + margin >= a.min.x && x - margin <= a.max.x && z + margin >= a.min.z && z - margin <= a.max.z);
}
function groundReader(kind) { return terrainReader(kind, dim()); }
function bodyProbe(kind, read = groundReader(kind)) { return probeBody(kind, read, excluded); }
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
async function searchLand(at, forward, kind, remote, stillScheduled) {
    const site = await findLandSite(dim(), kind, at, forward, remote, { load, wait, excluded,
        current: () => !cancelled && stillScheduled(), tick: () => system.currentTick,
        diagnostics: stats => { if (venue?.state.settings.diagnostics)
            console.warn('[Venue emplazamiento] ' + kind + ' ' + JSON.stringify(stats)); } });
    return site;
}
function manualSite(at, forward, kind, stillScheduled = () => true) {
    return searchLand(at, forward, kind, false, stillScheduled);
}
let nextTurn = 0, turnRemaining = 0, committedDistance = 0, backOut = 0, escaping = false;
let blockedAt;
function routeStep(t, advance, read, pursuitAngle, reverse = false) {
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
    if (t.manualTravel === undefined && !t.duel)
        return step(p, t, 0, advance);
    if (reverse && !escaping)
        return step(p, t, 0, -advance);
    if (pursuitAngle !== undefined && !escaping && Math.abs(turnRemaining) < .01 && committedDistance <= 0) {
        // Steering is a preference. A single failed swept-body probe gives the
        // native route search and any active escape manoeuvre priority.
        const chased = step(p, t, pursuitAngle, advance);
        if (chased) {
            turnRemaining = 0;
            committedDistance = 0;
            nextTurn = tick;
            return chased;
        }
    }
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
    const t = record.trip;
    if (t?.duel && source.id === t.entityId && (cancelled || !acceptsColossusHit(t, Date.now())))
        return false;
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
// Contact follows the jaws or the planted front feet, including the current support pose.
function legacyShape(t, mob, cent) {
    if (cent) {
        const y = (Number(mob.getProperty('warland_venue:contact_26')) + Number(mob.getProperty('warland_venue:contact_27'))) / 32;
        return { base: offset(t.position, t, centipedeBite.head, 0, y), tip: offset(t.position, t, centipedeBite.tips, 0, y), reach: centipedeBite };
    }
    const y = (Number(mob.getProperty('warland_venue:contact_0')) + Number(mob.getProperty('warland_venue:contact_1'))) / 32;
    return { base: t.position, tip: offset(t.position, t, geodeStomp.front, 0, y), reach: geodeStomp };
}
function legacyAttack(t, mob, cent, strongPush = false) {
    const { base, tip, reach } = legacyShape(t, mob, cent), d = mob.dimension;
    const radius = reach.radius;
    const maxDistance = Math.hypot(radius + Math.hypot(base.x - tip.x, base.z - tip.z), reach.vertical + Math.abs(base.y - tip.y));
    const source = { ...base, y: base.y + (cent ? .8 : 1.1) };
    const pushStrength = cent ? .35 : strongPush ? 1.15 : .82;
    const options = { location: tip, maxDistance };
    for (const player of d.getPlayers(options)) {
        if (!isColossusTarget(player) || !legacyColossusContact(player.location, base, tip, cent) ||
            !allowed(mob, player) || !colossusContactClear(d, source, player))
            continue;
        // Entity-attributed damage is suppressed in Peaceful. Contact still uses native armour.
        if (dealLandContact(player, source, encounterCombat?.state))
            legacyConnected = true;
        if (!player.isValid || !player.getComponent('minecraft:health')?.currentValue)
            continue;
        const x = player.location.x - tip.x, z = player.location.z - tip.z, n = Math.hypot(x, z);
        player.applyKnockback({ x: pushStrength * (n > .01 ? x / n : t.dx), z: pushStrength * (n > .01 ? z / n : t.dz) }, .23);
    }
    dust(tip, cent ? 4 : 10);
    for (const target of d.getEntities({ ...options, excludeTypes: ['minecraft:player'], closest: 24 })) {
        const p = target.location;
        if (!legacyColossusContact(p, base, tip, cent) || !target.getComponent('minecraft:health') || !allowed(mob, target) ||
            traceColossusPath(d, source, { ...p, y: p.y + .55 }))
            continue;
        const x = p.x - tip.x, z = p.z - tip.z, n = Math.max(.01, Math.hypot(x, z));
        target.applyKnockback({ x: pushStrength * x / n, z: pushStrength * z / n }, .23);
    }
    return true;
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
function releaseLot(t, e, limit = 1) {
    const end = Math.min(t.paid + limit, t.owed ?? t.paid + 1, t.rewards.length);
    if (end <= t.paid)
        return;
    const count = t.rewards.slice(t.paid, end).reduce((total, amount) => total + amount, 0);
    t.paid = end;
    save(); // Reserve before spawning. Replaying a tick must never duplicate a lot.
    const at = { x: e.location.x - t.dx * 1.7, y: e.location.y + 1.6, z: e.location.z - t.dz * 1.7 };
    const item = dim().spawnItem(new ItemStack(creatures[t.kind].fragment, count), at);
    item.setDynamicProperty(GUARD, Date.now() + 2500);
    item.applyImpulse({ x: -t.dx * .12 + t.dz * .12, y: .18, z: -t.dz * .12 - t.dx * .12 });
    if (t.kind === 'golden_owl')
        dim().spawnParticle('warland_venue:owl_wind', at);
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
        releaseLot(t, e, t.duel ? 3 : 1);
    }
    // Leave the shake state between lots so consecutive thresholds restart the clip.
    if (nextShake && ticks >= poseEnd && e.getProperty('warland_venue:pose') === 2) {
        e.setProperty('warland_venue:pose', 0);
        nextShake = ticks + (t.duel && !t.closing ? 56 : 4);
    }
    if (t.duel && t.closing && ticks >= poseEnd)
        nextShake = Math.min(nextShake, ticks);
    const frenzy = encounterCombat?.state.frenzy;
    // Do not interrupt a shake already playing. Bank any new thresholds until
    // the pending sequence has resolved instead of playing multiple shakes first.
    if ((t.closing || !frenzy?.active && frenzy?.state !== 'pending') && !releaseAt && ticks >= nextShake && !cast && !encounterCombat?.chain.occupied && !(activePose === 3 && ticks < poseEnd) && t.paid < (t.owed ?? t.paid)) {
        pose(e, 2, shakeTicks);
        // A payout can occupy the entire recovery. Preserve a short turn before the next wind-up.
        if (!t.closing && t.duel && encounterCombat?.state.presentation.ready)
            sharedReady = Math.max(sharedReady, poseEnd + footworkTicks);
        releaseAt = ticks + releaseTick;
        nextShake = ticks + shakeTicks + 4;
        impactAt = 0;
        counterStomp = false;
        dim().playSound('dig.stone', e.location, { volume: .9, pitch: .75 });
    }
    return t.closing && t.paid === t.owed && !releaseAt && ticks >= poseEnd;
}
function beginEnd(t, e) {
    awardCompletions(t);
    t.phase = 'ending';
    t.endAt = Date.now() + (t.kind === 'astral_centipede' ? 5150 : 4100);
    save();
    pose(e, 4, 120);
    dust(t.position, 6);
    if (t.duel)
        beginColossusExit(t, e);
    score.finish(t, e, system.currentTick, 'ended');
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
function awardCompletions(t) {
    settleEncounter(world, t, () => world.getAllPlayers());
}
function finish(t, natural = false) {
    owl?.cancelGrip();
    const mob = actor(t);
    if (natural && t.duel && !t.coastLanding && mob?.isValid && (t.kind === 'gorilla' || t.kind === 'coastal_crab') &&
        (t.phase !== 'ending' || Date.now() < t.endAt) && holdColossusExit(t, mob)) {
        if (t.phase !== 'ending') {
            t.closing = true;
            t.owed ??= t.paid;
            t.phase = 'ending';
            t.endAt = Date.now() + maxColossusFarewellMs;
            save();
            score.finish(t, mob, system.currentTick, 'ended');
        }
        return;
    }
    stopColossusExit(t.token);
    if (natural && !t.coastLanding)
        awardCompletions(t);
    if (t.kind === 'coastal_crab') {
        stopCoastalCamera(t.token);
        releaseCoastStone(t);
    }
    if (encounterCombat?.token === t.token && encounterCombat.audit && venue?.state.settings.diagnostics)
        console.warn('[Venue diagnóstico] ' + t.kind + ' ' + JSON.stringify(encounterCombat.audit.report(natural || t.phase === 'ending' || t.phase === 'forming')));
    encounterCombat?.session.clear();
    owl = undefined;
    coastal = undefined;
    gorilla = undefined;
    abilities = undefined;
    cast = undefined;
    tunnel = undefined;
    rehearsal = undefined;
    encounterCombat = undefined;
    counterStomp = false;
    stompReturn = undefined;
    score.finish(t, mob, system.currentTick, natural ? 'ended' : 'cancelled');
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
function planBurrow(t, target, read, linked = false) {
    const check = bodyProbe(t.kind, read);
    const remaining = t.distance - (t.manualTravel ?? Math.hypot(t.position.x - t.origin.x, t.position.z - t.origin.z));
    for (const advance of new Set([linked ? ambushStride(t.position, t, target, remaining) : Math.max(0, Math.min(12, remaining)), 0])) {
        const path = burrowPath({ ...t.position, dx: t.dx, dz: t.dz }, target, advance);
        // Check the emerging head, both full body footprints and the corridor through which it will surface.
        const exit = check(path.exit.x, path.exit.z, path.exit), end = check(path.end.x, path.end.z, path.end);
        if ('reason' in exit || 'reason' in end || Math.abs(exit.y - target.y) > 2)
            continue;
        path.exit.y = target.y;
        path.end.y = end.y;
        let clear = true;
        const stride = flatDistanceSquared(target, t.position) > 18 ** 2 ? 2 : 4;
        if (t.frenzy) {
            if (followBurrowTerrain(path, stride, (p, tick) => {
                if (excluded(p.x, p.z, 8) || !dim().isChunkLoaded(p))
                    return;
                if (tick >= eruptionTick - 8 && 'reason' in check(p.x, p.z, p))
                    return;
                return contactsAt(t.kind, p, read);
            }))
                return path;
            continue;
        }
        for (let frame = 0; frame <= 108; frame += stride) {
            const p = burrowAt(path, frame);
            if (excluded(p.x, p.z, 8) || !dim().isChunkLoaded(p)) {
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
    const age = Math.min(cast.duration, ticks - cast.started), p = burrowAt(tunnel, age);
    const support = tunnel.supports?.[age];
    if (support)
        setSupport(mob, support);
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
function retaliationTargets(t, mob, combat, ticks) {
    const players = [], at = mob.location;
    for (const id of combat.participantIds(ticks)) {
        let p;
        try {
            p = world.getEntity(id);
        }
        catch { /* Despawned during the entity query. */ }
        if (!(p instanceof Player) || !isColossusTarget(p) || p.dimension.id !== mob.dimension.id ||
            !allowed(mob, p)) {
            combat.forgetParticipant(id);
            continue;
        }
        if (!beyondRetaliation(p.location, at))
            players.push(p);
    }
    // Retain the last physical land pose, which may differ from the route
    // while burrowing. Pattern reads have a shorter expiry than participation.
    combat.trackGroup({ kind: t.kind, position: at, dx: t.dx, dz: t.dz, ...landBody(mob), owl: owl?.bodyProfile }, players, ticks, encounterCombat?.audit);
    return players;
}
function landReaction(t, mob, ticks, phase, combat, attackers) {
    const cent = t.kind === 'astral_centipede', at = t.position, d = mob.dimension;
    const source = { ...at, y: at.y + 1.05 }, stomp = cent ? undefined : legacyShape(t, mob, false);
    let selected, nearest = Infinity;
    for (const p of attackers) {
        const point = p.location, range = flatDistanceSquared(point, at), pattern = combat.pattern(p.id, point, ticks, phase, at);
        const cost = combat.targetCost(p.id, range);
        if (!pattern || cost >= nearest)
            continue;
        const shot = pattern === 'ranged' && range >= 7 ** 2;
        const horizon = shot ? (cent ? 30 : 58) : (cent ? 28 : 32);
        const lead = combat.lead(p.id, point, ticks, horizon, shot ? (cent ? 7.5 : 12) : 7.5, shot ? undefined : at);
        const ahead = flatDistanceSquared(lead, at) <= colossusRetaliationRange ** 2 ? lead : point;
        const kind = landCounterAttack(pattern, ahead, at, t, stomp, true);
        if (!kind)
            continue;
        if (kind === 'latigazo' && flatDistanceSquared(ahead, at) > 5.5 ** 2) {
            const segment = centipedeTailSource(ahead, at, t);
            if (!segment || !colossusContactClear(d, { ...segment, y: segment.y + .85 }, p, ahead) ||
                ahead !== point && !colossusContactClear(d, { ...segment, y: segment.y + .85 }, p))
                continue;
        }
        else if (!colossusContactClear(d, source, p, ahead) ||
            ahead !== point && !colossusContactClear(d, source, p, point))
            continue;
        selected = { kind, player: p, point: ahead };
        nearest = cost;
    }
    return selected;
}
function faceRearStomp(t, mob, point, read) {
    const bearing = geodeStompFacing(point, t.position, t);
    if (!bearing)
        return true;
    const check = bodyProbe(t.kind, read), angle = Math.atan2(t.dx * bearing.dz - t.dz * bearing.dx, t.dx * bearing.dx + t.dz * bearing.dz) * 180 / Math.PI;
    const sample = (h) => check(t.position.x, t.position.z, h);
    for (const fraction of [.33, .66, 1])
        if ('reason' in sample(turn(t, angle * fraction)))
            return false;
    const support = contactsAt(t.kind, { ...t.position, ...bearing }, read);
    if (!support || Math.abs(support.y - t.position.y) > 1.25)
        return false;
    stompReturn = { dx: t.dx, dz: t.dz };
    t.dx = bearing.dx;
    t.dz = bearing.dz;
    t.position = { ...t.position, y: support.y };
    mob.teleport(t.position, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
    setSupport(mob, support);
    return true;
}
function restoreStompFacing(t, mob) {
    if (!stompReturn)
        return;
    const h = stompReturn;
    stompReturn = undefined;
    const support = contactsAt(t.kind, { ...t.position, ...h }, groundReader(t.kind));
    if (!support || Math.abs(support.y - t.position.y) > 1.25)
        return;
    t.dx = h.dx;
    t.dz = h.dz;
    t.position = { ...t.position, y: support.y };
    mob.teleport(t.position, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
    setSupport(mob, support);
}
function landRecovery(combat, now, connected) {
    if (!combat.presentation.ready || !encounterCombat) {
        combat.openRecovery(now, 32);
        return;
    }
    // Keep attack and movement clocks separate. Walk along the terrain-safe route after the opening.
    sharedReady = Math.max(sharedReady, encounterCombat.pursuit.recover(combat, now, connected));
}
// A launch from player equipment cannot displace the actor from a locked wind-up.
function holdLandPosition(t, mob) {
    const p = mob.location, anchor = t.position;
    if (Math.hypot(p.x - anchor.x, p.y - anchor.y, p.z - anchor.z) > .01) {
        mob.clearVelocity();
        mob.teleport(anchor);
    }
}
function landSequence(t, mob, now, combat, attackers, start) {
    const chain = encounterCombat?.chain;
    if (!chain)
        return false;
    const context = {
        t, mob, now, combat, attackers, allowed,
        pose: walking => {
            const n = walking ? 1 : 0;
            if (mob.getProperty('warland_venue:pose') !== n || activePose !== n)
                pose(mob, n, 0);
        },
        recovery: connected => landRecovery(combat, now, connected),
        // A stationary whip needs support at the existing feet. The burrow
        // still validates its full exit, travel corridor and arrival footprint.
        supported: () => {
            if (excluded(t.position.x, t.position.z, 8))
                return false;
            const contacts = contactsAt(t.kind, { ...t.position, dx: t.dx, dz: t.dz }, groundReader(t.kind));
            return !!contacts && Math.abs(contacts.y - t.position.y) <= 1.25;
        },
        step: (angle, distance) => {
            if (distance > 0 && (t.manualTravel ?? 0) + distance > t.distance)
                return false;
            const read = groundReader(t.kind), h = turn(t, angle), mid = turn(t, angle / 2);
            const { length, width } = bodySize(t.kind);
            const padding = distance / 2 + 2 * Math.hypot(length, width) * Math.sin(Math.abs(angle) * Math.PI / 720);
            const center = offset(t.position, h, distance / 2, 0), dest = offset(t.position, h, distance, 0);
            const footprint = bodyProbe(t.kind, read)(center.x, center.z, mid, padding);
            if ('reason' in footprint)
                return false;
            const support = contactsAt(t.kind, { ...dest, ...h }, read);
            if (!support || Math.abs(support.y - t.position.y) > .65)
                return false;
            dest.y = support.y;
            mob.teleport(dest, { rotation: { x: 0, y: Math.atan2(-h.dx, h.dz) * 180 / Math.PI } });
            setSupport(mob, support);
            t.position = dest;
            t.dx = h.dx;
            t.dz = h.dz;
            t.clearanceY = footprint.y + supportOffset(footprint, distance / 2);
            if (t.manualTravel !== undefined)
                t.manualTravel += distance;
            return true;
        },
        cast: (kind, aim, commit) => {
            if (!abilities)
                return false;
            const read = groundReader(t.kind);
            const next = abilities.sequence(t, mob, now, (x, z) => {
                if (excluded(x, z, 0))
                    return;
                const ground = read(Math.floor(x), Math.floor(z));
                if ('y' in ground)
                    return ground.y;
            }, kind, aim, combat);
            if (!next)
                return false;
            if (kind === 'emboscada') {
                if (!next.target)
                    return false;
                tunnel = planBurrow(t, next.target, read, true);
                if (!tunnel)
                    return false;
            }
            if (commit && !commit()) {
                tunnel = undefined;
                return false;
            }
            next.frenzy = !!commit;
            cast = next;
            abilities.start(next, now);
            previousNew = true;
            sharedReady = now + 80;
            pose(mob, kind === 'fracture' ? 3 : kind === 'emboscada' ? 7 : kind === 'latigazo' ? 6 : next.side === 1 ? 5 : 6, next.duration);
            abilities.render(next, mob, now, allowed, combat);
            return true;
        }
    };
    if (start && combat.frenzy.state === 'pending')
        return chain.announce(context);
    if (start)
        return chain.start(context);
    chain.tick(context);
    return true;
}
function tryAttack(t, mob, ticks, legacy, phase, combat, attackers) {
    if (!abilities || ticks < sharedReady || ticks < nextSearch || ticks < combat.recoveryUntil)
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
    if (!request && combat.presentation.ready && landSequence(t, mob, ticks, combat, attackers, true))
        return;
    let response = request ? undefined : landReaction(t, mob, ticks, phase, combat, attackers);
    if (response?.kind === 'stomp' && !faceRearStomp(t, mob, response.point, read))
        response = { ...response, kind: 'mortero' };
    // An expired cooldown must not take priority over ranged abilities if
    // nobody can actually be hit by the jaw/hoof in the new orientation.
    const cent = t.kind === 'astral_centipede';
    if (legacy || response?.kind === 'stomp') {
        const shape = legacyShape(t, mob, cent);
        legacy = canStartLandContact(mob.dimension, shape.base, shape.tip, cent, p => allowed(mob, p), response?.kind === 'stomp' ? response.player : undefined);
    }
    const forced = request?.name ?? (response?.kind === 'stomp' ? undefined : response?.kind);
    let candidate;
    if (response?.kind === 'stomp' ? combat.enraged : (forced || !legacy || !previousNew)) {
        candidate = abilities.choose(t, mob, ticks, allowed, floor, forced, request?.player.location ?? response?.point, request ? undefined : combat);
    }
    if (candidate) {
        tunnel = candidate.kind === 'emboscada' && candidate.target ? planBurrow(t, candidate.target, read) : undefined;
        if (candidate.kind === "emboscada" && !tunnel && candidate.backup)
            candidate = candidate.backup;
        if (candidate.kind !== 'emboscada' || tunnel) {
            cast = candidate;
            abilities.start(cast, ticks);
            previousNew = true;
            sharedReady = ticks + (request ? globalAttackTicks : combat.enraged ? 80 : [globalAttackTicks, 118, 96][phase]);
            cast.manual = !!request;
            if (response) {
                combat.focus(response.player.id);
                combat.counter(response.player.id, ticks + (cast.fracture ? 26 : abilityTiming[cast.kind].impact));
                cast.counter = true;
            }
            const n = cast.fracture ? 3 : cast.tail ? 5 : cast.kind === 'emboscada' || cast.kind === 'mortero' ? 7 : cast.kind === 'latigazo' ? 6 : cast.side === 1 ? 5 : 6;
            pose(mob, n, cast.duration);
            abilities.render(cast, mob, ticks, allowed, combat);
            return;
        }
    }
    if (response?.kind !== 'stomp')
        response = undefined;
    if (request?.player.isValid)
        request.player.sendMessage('[Venue] Sin objetivo o sin suelo seguro para ese ataque. Acércate en terreno abierto.');
    nextSearch = ticks + (response ? 10 : [10, 8, 6][phase]);
    if (!legacy) {
        restoreStompFacing(t, mob);
        return;
    }
    const duration = cent ? 36 : 52;
    legacyConnected = false;
    pose(mob, 3, duration);
    impactAt = ticks + (cent ? 18 : 26);
    nextAction = ticks + (cent ? [100, 88, 72][phase] : [300, 220, 165][phase]);
    sharedReady = ticks + (combat.enraged ? 80 : [globalAttackTicks, 118, 96][phase]);
    previousNew = false;
    counterStomp = !!response;
    if (response) {
        combat.focus(response.player.id);
        combat.counter(response.player.id, impactAt);
        const { base, tip } = legacyShape(t, mob, false);
        colossusWarningRing(mob.dimension, base, geodeStomp.radius, 'desplome_aviso');
        colossusWarningRing(mob.dimension, tip, geodeStomp.radius, 'desplome_aviso');
    }
    else if (!cent)
        dust(legacyShape(t, mob, false).tip, 4);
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
            stopColossusExit(t.token);
            forming(t);
            return;
        }
        const mob = actor(t);
        if (!mob) {
            if (!missingSince) {
                stopColossusExit(t.token);
                stopCoastalCamera(t.token);
                owl?.cancelGrip();
                missingSince = Date.now();
                score.reset();
                encounterCombat?.chain.cancel();
            }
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
        // The last molt/drop is complete. Keep the actor and loaded area for
        // this shot only, without advancing attacks or booking another payout.
        if (t.phase === 'ending' && (t.kind === 'gorilla' || t.kind === 'coastal_crab')) {
            finish(t, true);
            return;
        }
        const combat = combatFor(t);
        const attackers = t.kind === 'golden_owl' && !combat.trial ? [] : retaliationTargets(t, mob, combat, system.currentTick);
        const health = mob.getComponent('minecraft:health'), stage = Math.max(t.frenzyStage ?? 0, damageStage(health.currentValue, health.effectiveMax));
        if (t.frenzy)
            rememberWear(t, health.currentValue, health.effectiveMax, save);
        if (!t.quick)
            recordFinishTime(t, stage, Date.now(), save);
        if (t.duel)
            trackColossusExitCombat(t, mob);
        const phase = combat.presentation, tick = system.currentTick;
        if (combat.trial) {
            const occupied = t.kind === 'golden_owl' ? owl?.occupied : t.kind === 'coastal_crab' ? coastal?.occupied :
                t.kind === 'gorilla' ? gorilla?.occupied : encounterCombat?.chain.occupied || !!cast || !!impactAt || !!releaseAt || (activePose === 2 || activePose === 3) && tick < poseEnd;
            phase.step(stage, tick, combat.frenzy.active || !!occupied || !!t.coastLanding || tick < combat.recoveryUntil, t.phase !== 'walk' || !!t.closing || Date.now() >= t.due);
        }
        const audit = encounterCombat?.audit;
        if (t.frenzy)
            encounterCombat?.session.prepare(t, mob, health, attackers, tick, allowed, save, audit);
        audit?.sample(tick, health.currentValue, health.effectiveMax, Date.now() >= t.due);
        const previouslyBroken = combat.frenzy.state === 'broken';
        if (t.duel) {
            const danger = stage === 10 || attackers.length > 0 || phase.roaring || combat.frenzy.active || !!cast || !!impactAt || !!releaseAt ||
                !!encounterCombat?.chain.occupied || !!gorilla?.occupied || !!coastal?.occupied || !!owl?.occupied;
            discoverColossus(t, mob, danger);
        }
        if (phase.roaring)
            mob.clearVelocity();
        else if (!t.duel || !holdDiscovery(t, mob)) {
            if (combat.trial)
                monitorEncounter(audit, () => advanceEncounter(t, mob, combat, attackers, health, stage), combat, () => record.trip === t && !cancelled && stage < 10 && acceptsColossusHit(t, Date.now()));
            else
                advanceEncounter(t, mob, combat, attackers, health, stage);
        }
        if (audit)
            audit.action(gorilla?.activeAttack ?? coastal?.activeAttack ?? owl?.activeAttack ?? encounterCombat?.chain.action ??
                (cast?.fracture ? 'fractura' : cast?.kind ?? (impactAt ? (t.kind === 'geode_colossus' ? 'pisada' : 'mordida') : undefined)));
        if (t.duel && mob.isValid) {
            if (!cast && !encounterCombat?.chain.occupied && !impactAt && activePose !== 3 && !gorilla?.occupied && !coastal?.occupied && !owl?.occupied)
                combat.discardCancelledAction();
            syncLandHitbox(t, mob);
        }
        if (combat.trial && record.trip === t && mob.isValid) {
            if (t.frenzy && !previouslyBroken && combat.frenzy.state === 'broken' && !t.closing && Date.now() < t.due) {
                const target = attackers.find(p => p.id === combat.frenzy.target);
                try {
                    if (target && isColossusTarget(target) && allowed(mob, target) && (target.getComponent('minecraft:health')?.currentValue ?? 0) > 0 &&
                        recordPerfectDodge(target, t.kind))
                        target.sendMessage('[Bestiario] Esquiva perfecta · Nueva lámina de maestría al final del libro.');
                }
                catch (error) {
                    console.warn('[Venue/bestiario] ' + String(error));
                }
            }
            const special = t.kind === 'golden_owl' ? owl?.special : t.kind === 'coastal_crab' ? coastal?.special :
                t.kind === 'gorilla' ? gorilla?.special : !!cast?.fracture || !!cast?.trail;
            const accent = t.frenzy ? encounterCombat?.session.signal(mob, tick, audit) ?? 0 : 0;
            const visual = frenzyVisual(t, accent === 3 && special ? 3 : phase.visual(!!special), accent);
            if (mob.getProperty(duelProperty) !== visual)
                mob.setProperty(duelProperty, visual);
            if (discoveringColossus(t.token) && (cast || impactAt || releaseAt || gorilla?.occupied || coastal?.occupied || owl?.occupied ||
                combat.frenzy.active || t.closing || t.phase !== 'walk'))
                discoverColossus(t, mob, true);
            tickColossusExit(t, mob);
            if (t.phase !== 'walk' || t.closing || Date.now() >= t.due)
                score.finish(t, mob, system.currentTick, 'ended');
            else {
                const cue = combat.cue(stage, tick);
                if (cue && !t.coastLanding && combat.frenzy.state !== 'broken')
                    try {
                        trialSignals(mob, t.kind, attackers, cue, combat, tick);
                    }
                    catch (error) {
                        console.warn('[Venue/duelo] ' + String(error));
                    }
                if (cue)
                    try {
                        showCombatCue(mob, t.kind, cue, system.currentTick);
                    }
                    catch (error) {
                        console.warn('[Venue/colosos] Aviso de combate omitido ' + String(error));
                    }
                const key = t.kind === 'gorilla' ? GORILLA.pose : t.kind === 'golden_owl' ? ZEPHYR.pose :
                    t.kind === 'coastal_crab' ? 'warland_venue:coast_pose' : 'warland_venue:pose';
                const poseId = Number(mob.getProperty(key));
                score.tick(t, mob, system.currentTick, { enraged: phase.ready || phase.roaring,
                    fighting: attackers.length > 0, telegraph: combat.changedPose(poseId) || cue === 'phase' });
            }
        }
    }
    catch (error) {
        stopColossusExit(t.token);
        stopCoastalCamera(t.token);
        owl?.cancelGrip();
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
function advanceEncounter(t, mob, combat, attackers, health, stage) {
    const range = t.kind === 'golden_owl' ? 36 : t.kind === 'gorilla' || t.kind === 'coastal_crab' ? 14 : 19;
    const samples = new Map(attackers.map(p => [p.id, { id: p.id, location: p.location }]));
    for (const p of mob.dimension.getPlayers({ location: mob.location, maxDistance: range })) {
        if (isColossusTarget(p))
            samples.set(p.id, { id: p.id, location: p.location });
    }
    combat.observe(system.currentTick, samples.values(), t.position);
    if (t.kind === 'gorilla') {
        gorilla ??= new GorillaEncounter(allowed, save, system.currentTick);
        const probe = bodyProbe(t.kind);
        if (gorilla.tick(t, mob, system.currentTick, stage, () => releaseLot(t, mob), (x, z, h, lift) => {
            const ground = probe(x, z, h, 0, lift);
            return 'reason' in ground ? undefined : { x, y: ground.y, z };
        }, combat, attackers, combat.enraged))
            finish(t, true);
        return;
    }
    if (t.kind === 'golden_owl') {
        owl ??= new OwlEncounter(excluded, allowed, save);
        const wasWalking = t.phase === 'walk';
        if (owl.tick(t, mob, system.currentTick, stage, () => releaseLot(t, mob), combat, attackers, holdingDiscovery(t.token)))
            finish(t, true);
        else if (t.phase === 'ending') {
            if (wasWalking)
                awardCompletions(t);
            if (t.duel && wasWalking)
                beginColossusExit(t, mob);
        }
        return;
    }
    if (t.kind === 'coastal_crab') {
        const stone = ownedCoastStones(t)[0];
        if (stone && !t.coastLanding && Math.hypot(t.position.x - stone.x, t.position.z - stone.z) > 9)
            releaseCoastStone(t);
        coastal ??= new CoastalEncounter(excluded, allowed, save);
        if (coastal.tick(t, mob, system.currentTick, combat, attackers, health))
            finish(t, true);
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
        // A late viewer can start up to 16 ticks after the first unobstructed shot.
        if (remaining > -(maxColossusFarewellMs - 4000) && isColossusExitPlaying(t.token))
            return;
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
    const now = Date.now(), ticks = system.currentTick, phase = combat.phase(stage);
    if (!abilities) {
        abilities = new ColossusAbilities(ticks, stage);
        // Pending hits belong to the old script session. Re-anchor before accepting new attacks.
        mob.teleport(t.position, { rotation: { x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI } });
        pose(mob, 0, 2);
        sharedReady = ticks + 54;
        nextAction = ticks + 300;
    }
    const chain = encounterCombat?.chain;
    if (t.duel && (stage >= 10 || !acceptsColossusHit(t, now))) {
        // Resolve the earned batches even when the timer interrupts an attack.
        // A shake in flight owns releaseAt and must finish exactly once.
        chain?.cancel();
        combat.endGuard();
        combat.discardCancelledAction();
        rehearsal = undefined;
        cast = undefined;
        tunnel = undefined;
        impactAt = 0;
        counterStomp = false;
        legacyConnected = false;
        if (activePose !== 2 && activePose !== 0)
            pose(mob, 0, 0);
        restoreStompFacing(t, mob);
        holdLandPosition(t, mob);
        if (updateRewards(t, mob, stage, now >= t.due))
            beginEnd(t, mob);
        return;
    }
    const f = combat.frenzy;
    if ((cast?.frenzy || chain?.furious) && !f.active) {
        cast = undefined;
        tunnel = undefined;
        chain?.cancel();
        holdLandPosition(t, mob);
        pose(mob, 0, 0);
        mob.setRotation({ x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI });
    }
    abilities.observe(t, mob, stage, ticks, allowed);
    if (cast) {
        moveBurrow(t, mob, ticks);
        abilities.render(cast, mob, ticks, allowed, combat);
        if (ticks >= cast.started + cast.duration) {
            if (!cast.manual) {
                abilities.complete(cast);
                if (!chain?.afterAmbush(ticks, !!cast.connected, combat)) {
                    if (cast.frenzy)
                        f.finish(ticks);
                    else
                        landRecovery(combat, ticks, !!cast.connected);
                }
            }
            cast = undefined;
            tunnel = undefined;
            pose(mob, 0, 2);
        }
    }
    if (chain?.occupied && !cast) {
        holdLandPosition(t, mob);
        landSequence(t, mob, ticks, combat, attackers, false);
        return;
    }
    if (f.active) {
        if (!tunnel)
            holdLandPosition(t, mob);
        if (f.state === 'ready' && !landSequence(t, mob, ticks, combat, attackers, true))
            f.cancel(ticks);
        return;
    }
    if (stompReturn && ticks >= poseEnd)
        restoreStompFacing(t, mob);
    if (updateRewards(t, mob, stage, now >= t.due)) {
        restoreStompFacing(t, mob);
        beginEnd(t, mob);
        return;
    }
    const cent = t.kind === 'astral_centipede';
    const head = { x: t.position.x + t.dx * 5, y: t.position.y + .7 + (cent ? (Number(mob.getProperty('warland_venue:contact_26')) + Number(mob.getProperty('warland_venue:contact_27'))) / 32 : 0), z: t.position.z + t.dz * 5 };
    if (impactAt && ticks >= impactAt) {
        impactAt = 0;
        legacyAttack(t, mob, cent, counterStomp);
        counterStomp = false;
    }
    else if (counterStomp && ticks % 8 < 2) {
        const { base, tip } = legacyShape(t, mob, false);
        colossusWarningRing(mob.dimension, base, geodeStomp.radius, 'desplome_aviso');
        colossusWarningRing(mob.dimension, tip, geodeStomp.radius, 'desplome_aviso');
    }
    if (activePose === 3 && ticks >= poseEnd) {
        landRecovery(combat, ticks, legacyConnected);
        pose(mob, 0, 0);
    }
    if (!t.closing && !cast && ticks >= poseEnd && ticks >= combat.recoveryUntil && !releaseAt) {
        if (f.state === 'pending') {
            // While waiting for sight or footing, keep pursuing the same
            // attacker below. Never start another cast over a queued frenzy.
            if (!impactAt && landSequence(t, mob, ticks, combat, attackers, true))
                return;
        }
        else {
            const legacy = ticks >= nextAction && ticks >= sharedReady && ticks >= nextSearch;
            tryAttack(t, mob, ticks, legacy, phase, combat, attackers);
        }
    }
    if (tunnel || chain?.occupied)
        return;
    if (t.closing || ticks < poseEnd || ticks < combat.recoveryUntil || (!t.duel && t.paid < (t.owed ?? 0))) {
        holdLandPosition(t, mob);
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
    const pursued = f.state === 'pending' ? attackers.filter(p => p.id === f.target) : attackers;
    const pursuit = t.duel && !rehearsal ? encounterCombat?.pursuit.steer(t, ticks, combat, pursued, p => colossusContactClear(mob.dimension, { ...t.position, y: t.position.y + 1.05 }, p)) : undefined;
    const moved = advance > 0 ? routeStep(t, advance, read, pursuit?.angle, pursuit?.reverse) : undefined;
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
function naturalSite(at, h, kind, stillScheduled) {
    return searchLand(at, h, kind, true, stillScheduled);
}
async function prepareOrigin(kind, at, forward, quick, current) {
    if (!quick)
        await load(at);
    if (!current())
        throw Error('[Venue] Búsqueda cancelada.');
    if (kind === 'coastal_crab') {
        const coast = await findCoastalSite(dim(), at, forward, excluded, current, checkNeighbors());
        await load(coast.origin);
        return { kind, origin: coast.origin, coast };
    }
    if (kind === 'golden_owl') {
        const origin = owlSite(dim(), at, forward, !quick, excluded);
        await load(origin);
        return { kind, origin, forward };
    }
    const origin = await (quick ? manualSite(at, forward, kind, current) : naturalSite(at, forward, kind, current));
    return { kind, origin };
}
function naturalOrigin(spot) {
    const d = dim(), { origin, kind } = spot;
    if (!d.isChunkLoaded(origin) || excluded(origin.x, origin.z, 6))
        return false;
    const valid = (p) => eligibleSpecies(d.getBiome(p).id, kind) === kind;
    if (kind === 'coastal_crab') {
        const { landing, anchor } = spot.coast;
        return !excluded(landing.x, landing.z, 4) && !excluded(anchor.x, anchor.z, 2) &&
            (valid(origin) || valid(landing)) && !checkNeighbors()(landing);
    }
    if (kind === 'golden_owl' && checkNeighbors()(origin))
        return false;
    return valid(origin);
}
async function remoteOrigin(choice, players, current) {
    const d = dim();
    return findRemoteColossus(choice, {
        players, current, wait, tick: () => system.currentTick,
        locate: ({ at, biome }) => d.calculateClosestBiomeFromSeed(at, biome, { boundingSize: { x: 2048, y: 128, z: 2048 } }),
        prepare: async (kind, center, valid) => {
            if (excluded(center.x, center.z, 5))
                return;
            const angle = Math.random() * Math.PI * 2;
            const spot = await prepareOrigin(kind, center, { dx: Math.cos(angle), dz: Math.sin(angle) }, false, valid);
            if (valid() && naturalOrigin(spot))
                return spot;
        }
    });
}
export async function startColossus(from, choice, trial, mode = 'manual', stillScheduled = () => true, forceExceptional = false) {
    const quick = trial === true && mode === 'manual', duel = true, frenzy = true;
    const guide = quick ? '' : ' Busca su emblema al mirar hacia el coloso.';
    if (quick && choice === 'biome')
        throw Error('[Venue] Elige una criatura para la prueba.');
    if (forceExceptional && (!quick || choice !== 'geode_colossus'))
        throw Error('[Venue] Solo puedes forzar la variante en la prueba de 1 minuto de Geoda.');
    if (riftBusy() || busy() || venue.fault || venue.state.event || venue.isSearching() || smithBusy() || eventSearchBusy())
        throw Error('[Venue] Ya hay un evento o una búsqueda en curso.');
    if (quick && choice === 'geode_colossus' && record.formation?.length)
        throw Error('[Venue] Limpia la formación de prueba anterior desde Colosos errantes.');
    const overworld = from.dimension;
    if (overworld.id !== dim().id)
        throw Error('[Venue] El recorrido comienza en el Overworld.');
    const at = from.location, look = from.getViewDirection(), angle = Math.atan2(look.z, look.x), forward = { dx: Math.cos(angle), dz: Math.sin(angle) };
    working = true;
    cancelled = false;
    try {
        if (mode === 'manual' && from instanceof Player)
            from.sendMessage(quick && choice !== 'biome' ?
                '[Venue] Buscando un sitio cercano para ' + creatures[choice].name + '…' :
                '[Venue] Buscando un hábitat a 256 bloques o más de todos…');
        const current = () => !cancelled && stillScheduled();
        // Reread the initial dimension even if the initiating player travels elsewhere.
        const players = () => overworld.getPlayers().map(p => p.location);
        const spot = quick && choice !== 'biome' ? await prepareOrigin(choice, at, forward, true, current) :
            await remoteOrigin(choice, players, current);
        if (!current())
            throw Error('[Venue] Búsqueda cancelada.');
        if (mode === 'manual' && from instanceof Player)
            requireVenueOperator(from);
        const { kind } = spot;
        if (!quick) {
            const live = players();
            if (!remoteDistance(spot.origin, live) || !naturalOrigin(spot) ||
                kind === 'coastal_crab' && (!remoteDistance(spot.coast.landing, live) || !remoteDistance(spot.coast.anchor, live)))
                throw Error('[Venue] El hábitat o la distancia de los jugadores cambió durante la búsqueda.');
        }
        if (kind === 'gorilla') {
            const site = spot.origin;
            const now = Date.now(), duration = quick ? C.shortSeconds * 1000 : C.minDurationMinutes * 60000;
            const trip = { kind, duel, frenzy, frenzyCycles: 0, token: now + '-' + system.currentTick, entityId: '', origin: site, position: site,
                dx: site.dx, dz: site.dz, distance: quick ? C.shortDistance : C.routeDistanceBlocks, start: now, due: now + duration,
                quick, manualTravel: 0, phase: 'walk', endAt: 0, paid: 0, rewards: [1], rocks: [], cursor: 0 };
            record.trip = trip;
            save();
            let mob;
            try {
                mob = dim().spawnEntity(GORILLA.id, site, quick ? { spawnEvent: 'warland_venue:short' } : undefined);
                mob.triggerEvent('warland_venue:duel_body');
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
            recordVenueEventStart('colossi', trip.token, kind);
            announce(creatures[kind].name + ' ha aparecido.' + guide + ' PvP regional a ' + C.pvpRadiusBlocks + ' bloques.');
            return;
        }
        if (kind === 'golden_owl') {
            const { origin: site, forward } = spot;
            const now = Date.now(), trip = { kind, duel, frenzy, frenzyCycles: 0, token: now + '-' + system.currentTick, entityId: '', origin: site, position: site,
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
            recordVenueEventStart('colossi', trip.token, kind);
            announce(creatures[kind].name + ' ha aparecido.' + guide + ' PvP regional a ' + C.pvpRadiusBlocks + ' bloques.');
            return;
        }
        if (kind === 'coastal_crab') {
            const { origin, landing, heading, anchor, stone } = spot.coast;
            const start = Date.now(), duration = quick ? C.shortSeconds * 1000 : 60000 * (C.minDurationMinutes + Math.random() * (C.maxDurationMinutes - C.minDurationMinutes));
            const trip = { kind, duel, frenzy, frenzyCycles: 0, token: start + '-' + system.currentTick, entityId: '', origin, position: origin, coastLanding: landing, coastAnchor: anchor,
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
                mob.triggerEvent('warland_venue:duel_body');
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
            startCoastalCamera(trip.token, mob, anchor, trip.duel === true);
            recordVenueEventStart('colossi', trip.token, kind);
            announce(COAST.name + ' está saliendo del agua.' + guide);
            return;
        }
        const site = spot.origin;
        const contacts = contactsAt(kind, site, groundReader(kind));
        if (!contacts)
            throw Error('[Venue] Cambió el suelo bajo la criatura. Reintenta la invocación.');
        const { dx, dz, x, z } = site, p = { x, y: contacts.y, z };
        const start = Date.now(), duration = quick ? C.shortSeconds * 1000 : 60000 * (C.minDurationMinutes + Math.random() * (C.maxDurationMinutes - C.minDurationMinutes));
        const exceptional = exceptionalGeode(kind, !!frenzy, forceExceptional);
        const t = { kind, duel, frenzy, frenzyCycles: 0, exceptional, token: start + '-' + system.currentTick, entityId: '', origin: p, position: p, clearanceY: site.y, dx, dz, distance: quick ? C.shortDistance : C.routeDistanceBlocks, start, due: start + duration, quick, manualTravel: 0, phase: 'walk', endAt: 0, paid: 0, rewards: rewardPlan(Math.random), rocks: [], cursor: 0 };
        record.trip = t;
        save();
        let mob;
        try {
            mob = dim().spawnEntity('warland_meteor:' + kind, p);
            if (quick)
                mob.triggerEvent('warland_venue:short');
            mob.setDynamicProperty(OWNER, t.token);
            t.entityId = mob.id;
            save();
        }
        catch (error) {
            if (mob?.isValid)
                mob.remove();
            delete record.trip;
            save();
            throw error;
        }
        if (kind === 'geode_colossus') {
            // 22 px hip-to-hoof, 22 degrees of swing, 1.6 s of planted contact.
            const strideSpeed = 2 * (22 / 16) * Math.sin(22 * Math.PI / 180) / 1.6;
            mob.setProperty('warland_venue:stride_percent', Math.round(100 * Math.min(3, Math.max(.25, t.distance / (duration / 1000) / strideSpeed))));
        }
        setSupport(mob, contacts);
        mob.setRotation({ x: 0, y: Math.atan2(-dx, dz) * 180 / Math.PI });
        if (exceptional)
            mob.setProperty(duelProperty, 120);
        if (duel)
            syncLandHitbox(t, mob);
        pose(mob, kind === 'astral_centipede' ? 5 : 0, kind === 'astral_centipede' ? 65 : 20);
        abilities = new ColossusAbilities(system.currentTick, 0);
        cast = undefined;
        tunnel = undefined;
        rehearsal = undefined;
        sharedReady = system.currentTick + (duel ? 66 : globalAttackTicks);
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
        recordVenueEventStart('colossi', t.token, kind);
        announce((t.exceptional ? 'Geoda excepcional' : creatures[kind].name) + ' ha aparecido.' + guide + ' PvP regional a ' + C.pvpRadiusBlocks + ' bloques.');
        return;
    }
    catch (error) {
        // Native chunk errors can embed exact world positions. Only relay known Venue messages.
        if (error instanceof Error && error.message.startsWith('[Venue]'))
            throw error;
        console.warn('[Venue/búsqueda de colosos] ' + String(error));
        throw Error('[Venue] No se pudo iniciar el recorrido. Vuelve a intentarlo.');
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
        if (record.trip) {
            stopColossusExit(record.trip.token);
            stopCoastalCamera(record.trip.token);
        }
        return;
    }
    const cells = record.formation;
    if (!cells?.length)
        return;
    working = true;
    try {
        await load(cells[0].p);
        // Player block events replace the ownership list while load waits.
        // Use only the entries still owned at the time of the actual write.
        for (const c of record.formation ?? []) {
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
    const body = fault ? 'Registro pendiente de revisión.' : record.trip ? 'Activo · ' + creatures[record.trip.kind].name +
        (record.trip.quick ? ' · Prueba de 1 minuto' : ' · Recorrido completo') + (record.trip.exceptional ? ' · Excepcional' : '') :
        wasSearching ? 'Buscando un recorrido…' : 'Invocación manual en el Overworld. Prueba de 1 min o recorrido completo de ' + C.minDurationMinutes + '–' + C.maxDurationMinutes + ' min.';
    const form = new ActionFormData().title('WL / Colosos errantes').body(body);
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
        if (encounterCombat?.state.frenzy.active)
            throw Error('[Venue] Espera a que termine el frenesí.');
        const trip = record.trip;
        if (!trip || trip.token !== shown)
            return;
        if (trip.kind === 'gorilla') {
            const names = ['manotazo', 'carga', 'salto'];
            const choice = await showForm(p, new ActionFormData().title('WL / Ensayar ataque del gorila')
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
            const choice = await showForm(p, new ActionFormData().title('WL / Ensayar ataque costero')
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
        const choice = await showForm(p, new ActionFormData().title('WL / Ensayar ataque').body('El ataque respeta la pausa de combate. Puedes esquivarlo.').button(cent ? 'Latigazo espiral' : 'Desplome lateral').button(cent ? 'Emboscada de arena' : 'Mortero de geoda'));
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
    const cleanup = action === 'geode_colossus' && !!shownFormation?.length;
    const lengths = new ActionFormData().title('WL / ' + creatures[action].name);
    lengths.body((cleanup ? 'La prueba corta limpiará la formación anterior.\n' : '') + 'Prueba cercana. Recorrido completo en su hábitat, a 256–2048 bloques del jugador más cercano.\nDorado · fase II. Rojo · frenesí. Verde · contraataca.')
        .button('Prueba de 1 minuto').button('Recorrido completo').button('Volver');
    const length = await showForm(p, lengths);
    if (!length || length.canceled || length.selection === undefined)
        return;
    requireVenueOperator(p);
    if (length.selection === 2)
        return colossiMenu(p, back);
    if (busy() || record.formation !== shownFormation)
        throw Error('[Venue] El recorrido cambió. Abre el menú de nuevo.');
    if (cleanup && length.selection === 0) {
        await clearColossus();
        requireVenueOperator(p);
        if (!p.isValid || busy() || record.formation?.length)
            return;
    }
    await startColossus(p, action, length.selection === 0);
}
const inside = new Set();
function updateAura() {
    if (!record.trip && !inside.size) {
        score.syncZone(undefined, []);
        return;
    }
    const audience = [];
    const here = new Set();
    const trip = record.trip, mob = trip && tunnel ? actor(trip) : undefined;
    const aura = trip && mob ? { ...trip, position: mob.location } : trip;
    for (const p of tickPlayers()) {
        if (inColossusAura(aura, p.location, p.dimension.id)) {
            here.add(p.id);
            audience.push(p);
            if (!inside.has(p.id))
                p.sendMessage('[Venue] Zona del coloso · PvP ' + (world.gameRules.pvp ? 'activo.' : 'desactivado en este mundo.'));
        }
        else if (inside.has(p.id))
            p.sendMessage('[Venue] Has salido de la zona del coloso.');
    }
    score.syncZone(trip, audience);
    inside.clear();
    for (const id of here)
        inside.add(id);
}
const previousHealth = new ColossusHealth();
// Install before Venue's equipment modifiers. Only the current actor is sampled.
export function registerColossusHealth() {
    world.beforeEvents.entityHurt.subscribe(e => {
        const t = record.trip;
        if (!t || e.cancel || e.hurtEntity.id !== t.entityId || !acceptsColossusHit(t, Date.now()))
            return;
        const hp = e.hurtEntity.getComponent('minecraft:health');
        if (hp)
            previousHealth.capture(e, hp.currentValue, e.damage);
    });
}
export function registerColossi(v, otherEvent) {
    registerEventGuide(() => fault ? undefined : record.trip, otherEvent);
    bindTrophyDelivery(p => !v.fault && !v.state.event && !hasPendingRiftAnvil(p) && !hasPendingImpact(p) && !hasRiftLootTransaction(p) && canDescribeArmor(p));
    venue = v;
    bindColossusActivity(busy);
    registerCoastalCamera();
    // Observers arm once, even if the persistent state is briefly unavailable.
    // Only a confirmed read may resume the trip or register its farewell.
    journalStartup(() => journal.read(), saved => {
        record = saved ?? { schema: 1 };
        fault = false;
        try { unload(); } catch (error) { console.warn('[Venue/zonas] ' + String(error)); }
        registerColossusExits(record.trip?.phase === 'ending' ? record.trip.token : undefined, p => score.suspend(p));
    }, (error, retrying) => {
        if (!fault || !retrying) console.warn('[Venue/colosos] ' + String(error));
        fault = true;
    });
    const recover = (p) => {
        try {
            recoverOwlGrip(p);
        }
        catch (error) {
            console.warn('[Venue/búho] ' + String(error));
        }
        score.recover(p);
        try {
            recoverFinalist(world, p);
        }
        catch (error) {
            console.warn('[Venue/bestiario] ' + String(error));
        }
    };
    world.afterEvents.playerSpawn.subscribe(e => recover(e.player));
    for (const p of world.getAllPlayers())
        recover(p);
    const shooters = new ColossusAttackers(), distantNotice = new WeakMap();
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.cancel)
            return;
        capColossusContact(e);
        const mob = e.hurtEntity;
        // Unknown health and ownership must not turn a reload into a free kill.
        if (fault && (mob.typeId.startsWith('warland_meteor:') || mob.typeId === COAST.id) &&
            mob.getDynamicProperty(OWNER)) {
            e.cancel = true;
            return;
        }
        if (mob.typeId === 'minecraft:item' && Number(mob.getDynamicProperty(GUARD)) > Date.now()) {
            e.cancel = true;
            return;
        }
        const t = record.trip;
        if (!t || mob.id !== t.entityId)
            return;
        const source = shooters.owner(e.damageSource);
        if ((t.duel && cancelled) || !acceptsColossusHit(t, Date.now()) || !(source instanceof Player) || !source.isValid || (t.duel && !isColossusTarget(source)) || !allowed(source, mob)) {
            e.cancel = true;
            return;
        }
        const hp = previousHealth.before(e);
        if (hp === undefined || hp <= 1) {
            e.cancel = true;
            return;
        }
        const combat = combatFor(t);
        const far = combat.trial && (!!e.damageSource.damagingProjectile || e.damageSource.cause === EntityDamageCause.projectile) &&
            beyondRetaliation(source.location, mob.location);
        const amount = colossusDamageLimit(hp, combat.incomingDamage(source.id, e.damage, system.currentTick, far));
        if (!amount) {
            e.cancel = true;
            return;
        }
        e.damage = amount;
        encounterCombat?.audit?.incoming(hp, e.damage);
        shooters.remember(e.damageSource.damagingProjectile, source, system.currentTick);
    });
    world.afterEvents.entityHurt.subscribe(e => {
        const t = record.trip;
        if (t?.entityId !== e.hurtEntity.id || e.damage <= 0 || t.phase !== 'walk' || t.closing)
            return;
        if (encounterCombat?.audit && e.hurtEntity.isValid)
            encounterCombat.audit.acceptedHit(e.hurtEntity.getComponent("minecraft:health").currentValue);
        const who = shooters.resolve(e.damageSource, system.currentTick);
        if (!(who instanceof Player) || !who.isValid || !e.hurtEntity.isValid)
            return;
        const ranged = !!e.damageSource.damagingProjectile || e.damageSource.cause === EntityDamageCause.projectile;
        if (owl && flatDistanceSquared(who.location, e.hurtEntity.location) > 14 ** 2)
            owl.ranged(system.currentTick);
        const hitAt = e.hurtEntity.location, position = who.location;
        const far = beyondRetaliation(position, hitAt);
        if (t.duel && ranged && far && system.currentTick >= (distantNotice.get(who) ?? 0)) {
            distantNotice.set(who, system.currentTick + 60);
            actionBar(who, 'result', 'Daño reducido · acércate a 32 bloques');
        }
        if (isColossusTarget(who) && !far) {
            combatFor(t).hit(who.id, position, ranged, system.currentTick, t.position);
            if (t.frenzy && !cancelled && Date.now() < t.due && (e.damageSource.cause === EntityDamageCause.entityAttack ||
                e.damageSource.cause === EntityDamageCause.projectile) && allowed(e.hurtEntity, who))
                encounterCombat?.session.hit(who.id, system.currentTick, encounterCombat.audit);
            const hp = e.hurtEntity.getComponent('minecraft:health');
            if (hp && hp.currentValue <= hp.effectiveMax * .5)
                markFinalist(world, who, t.token);
        }
        abilities?.noteHit(who.id, ranged, system.currentTick);
    });
    // A replaced player block ceases to belong to a test formation, even if its type matches.
    const release = (p, d) => {
        if (d.id !== dim().id)
            return;
        const journey = record.trip;
        if (journey) {
            // During petrification, completed cells have not yet moved into
            // record.formation. Drop the edited cell and any unwritten cap
            // above it, without moving the cursor past an unprocessed rock.
            if (journey.phase === 'forming' && journey.rocks.some(({ p: at }) => at.x === p.x && at.y === p.y && at.z === p.z)) {
                const cursor = journey.cursor;
                let released = 0;
                const rocks = journey.rocks.filter(({ p: at }, index) => {
                    if (at.x !== p.x || at.z !== p.z || at.y < p.y) return true;
                    if (index >= cursor) return false;
                    if (at.y !== p.y) return true;
                    released++;
                    return false;
                });
                if (rocks.length !== journey.rocks.length) {
                    journey.rocks = rocks;
                    journey.cursor -= released;
                    save();
                }
            }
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
        if (!['warland:spawn_golden_owl', 'warland:spawn_gorilla', 'warland:spawn_geode_exceptional'].includes(e.id) || e.sourceBlock || !(e.sourceEntity instanceof Player))
            return;
        const p = e.sourceEntity;
        try {
            requireVenueOperator(p);
            const spawn = e.id === 'warland:spawn_geode_exceptional' ? startColossus(p, 'geode_colossus', true, 'manual', undefined, true) :
                startColossus(p, e.id === 'warland:spawn_gorilla' ? 'gorilla' : 'golden_owl', e.message.trim() === 'short');
            void spawn.catch(err => p.sendMessage(String(err)));
        }
        catch (err) {
            p.sendMessage(String(err));
        }
    });
    system.runInterval(() => void step(), 2);
    system.runInterval(updateAura, 20);
}
