import { colossusShot } from '../core/ColossusShot.js';
import { GORILLA } from '../core/Gorilla.js';
import { ZEPHYR } from '../config/Zephyr.js';
import { revealFX } from './RevealFX.js';
import { clearLens, clearLensTravel, discovered, rememberDiscovery } from './ColossusCameraSpace.js';
import * as mc from '@minecraft/server';
import { traceColossusPath } from './ColossusReach.js';
import { cameraInputAllowed, claimVenueCamera, followsCamera, hasVenueCamera, releaseVenueCamera, showCameraExitHint, usesReducedCameraMotion } from './VenueCamera.js';
import { venuePreferences } from './VenuePreferences.js';
const duration = 80, lookRange = 32, combatWindow = 50, step = 2;
const retryTicks = 16, holdGrace = 40;
export const maxColossusFarewellMs = (duration + retryTicks) * 50;
const focus = { geode_colossus: 2.3, astral_centipede: 1.1, coastal_crab: 1.1, golden_owl: 3.1, gorilla: 1.85 };
let scene, attempted;
let farewell;
let encounter;
let suspendScore;
const fightingUntil = new Map();
const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function quiet(p, dimension, entry, watching = false) {
    if (!p.isValid || !cameraInputAllowed(p) || p.dimension.id !== dimension || (fightingUntil.get(p.id) ?? -1) > mc.system.currentTick ||
        !venuePreferences(p).cinematics || usesReducedCameraMotion(p) || p.isSneaking ||
        (!watching && p.isSprinting) || p.isSwimming || p.isGliding || p.getComponent('minecraft:riding') ||
        (p.getComponent('minecraft:health')?.currentValue ?? 0) < (entry ? 12 : 6))
        return false;
    const mode = p.getGameMode(), creative = mode === mc.GameMode.Creative;
    if (!creative && (p.isFlying || mode !== mc.GameMode.Survival && mode !== mc.GameMode.Adventure))
        return false;
    if (watching)
        return true; // Jump and the inertia of the approach cannot dismiss a live shot.
    if (!creative && !p.isOnGround)
        return false;
    const v = p.getVelocity();
    return creative && p.isFlying || Math.hypot(v.x, v.z) < .29 && Math.abs(v.y) < .2;
}
// Only this spectator sees the RP state. The centipede already has 32
// properties. Its real rear grade stays within -100..100 on the server.
const marker = 'warland_venue:reveal_owner_v1';
const grade = 'warland_venue:grade_rear', reveal = 'warland_venue:reveal';
function releaseGesture(p, mob, prop) {
    if (!p.isValid)
        return;
    try {
        if (mob.isValid)
            p.removePropertyOverrideForEntity(mob, prop);
        p.setDynamicProperty(marker, undefined);
    }
    catch {
        // A transient failure must not remove a later scene of the same player.
        mc.system.run(() => recoverGesture(p));
    }
}
function recoverGesture(p) {
    try {
        if (!p.isValid || scene?.viewers.has(p.id) || farewell?.held.has(p.id))
            return;
        const mark = p.getDynamicProperty(marker);
        if (typeof mark !== 'string')
            return;
        const actor = mc.world.getEntity(mark.slice(1));
        if (actor?.isValid)
            p.removePropertyOverrideForEntity(actor, mark.startsWith('c') ? grade : reveal);
        p.setDynamicProperty(marker, undefined);
    }
    catch { /* A disconnected spectator is recovered on spawn. */ }
}
function startGesture(mob, v, kind, entry) {
    const p = v.player, cent = kind === 'astral_centipede';
    const prop = cent ? grade : reveal;
    const value = entry ? (v.track.air ? 3 : 1) : 2;
    p.setDynamicProperty(marker, (cent ? 'c' : 'r') + mob.id);
    v.override = prop;
    p.setPropertyOverrideForEntity(mob, prop, (cent ? 100 : 0) + value);
}
function openTrack(t, mob, entry, now) {
    const length = Math.hypot(t.dx, t.dz);
    if (!length)
        return;
    const d = mob.dimension, at = mob.location;
    const air = entry && t.kind === 'golden_owl' && mob.getProperty?.(ZEPHYR.pose) === ZEPHYR.poses.indexOf('planeo');
    for (const [side, lift] of [[1, 0], [-1, 0], [1, 2], [-1, 2]])
        try {
            const axis = { dx: t.dx / length, dz: t.dz / length, side, lift };
            const shot = colossusShot(t.kind, entry, 0, at, axis, air);
            if (clearLens(d, shot.location) && !traceColossusPath(d, shot.location, shot.facingLocation))
                return { axis, air, shot, started: now, updated: now };
        }
        catch { /* Another shoulder can have a clear line of sight. */ }
}
function effects(t, mob, v, entry, elapsed) {
    if (v.particles)
        try {
            revealFX(t, mob, v.player, entry, elapsed, v.track.air);
        }
        catch { /* Cosmetic. */ }
}
function removeViewer(current, id, viewer, complete = false) {
    current.viewers.delete(id);
    try {
        viewer.sound?.stop();
    }
    catch { /* Sound may already have finished. */ }
    if (viewer.override) {
        // Keep a terminal take on its last frame until actual removal.
        if (complete && !current.entry && farewell?.token === current.token)
            farewell.held.set(id, { p: viewer.player, mob: current.mob, prop: viewer.override });
        else
            releaseGesture(viewer.player, current.mob, viewer.override);
    }
    try {
        if (viewer.player.isValid)
            releaseVenueCamera(viewer.player, viewer.lease);
    }
    catch { /* Recover the saved camera mark on re-entry. */ }
}
function closeScene() {
    const old = scene;
    if (!old)
        return;
    scene = undefined;
    for (const [id, viewer] of old.viewers)
        removeViewer(old, id, viewer);
}
export function stopColossusExit(token) {
    if (encounter?.token === token) {
        encounter = undefined;
        fightingUntil.clear();
    }
    if (farewell?.token === token) {
        for (const { p, mob, prop } of farewell.held.values())
            releaseGesture(p, mob, prop);
        farewell = undefined;
    }
    if (scene?.token === token)
        closeScene();
}
export function trackColossusExitCombat(t, mob) {
    if (!t.duel || !mob.isValid)
        return;
    if (encounter?.token !== t.token || encounter.actor !== mob.id) {
        if (encounter)
            stopColossusExit(encounter.token);
        closeScene();
        fightingUntil.clear();
        encounter = { token: t.token, actor: mob.id, dimension: mob.dimension.id, center: mob.location, scan: 0, seen: new Set() };
    }
    else
        encounter.center = mob.location;
}
// Share a track only among viewers arriving on the same tick. Radius is
// measured from the actual actor, not from the start of its route.
function invite(t, mob, entry) {
    const active = encounter;
    if (!active || active.token !== t.token)
        return;
    const d = mob.dimension, position = mob.location, now = mc.system.currentTick;
    const target = { ...position, y: position.y + focus[t.kind] };
    let track;
    for (const player of d.getPlayers({ location: position, maxDistance: lookRange }))
        try {
            if (!entry && farewell) {
                if (player.getGameMode() === mc.GameMode.Spectator || farewell.shown.has(player.id) || range(player.location, position) > lookRange ||
                    !venuePreferences(player).cinematics || usesReducedCameraMotion(player))
                    continue;
                // A release in progress or a pillar may block the first frame.
                // Never reclaim a camera the same player has already dismissed.
                farewell.waiting = true;
            }
            if (entry && active.seen.has(player.id))
                continue;
            if (entry && discovered(player, t.token)) {
                active.seen.add(player.id);
                continue;
            }
            if (!quiet(player, d.id, entry) || hasVenueCamera(player) || range(player.location, position) > lookRange ||
                traceColossusPath(d, player.getHeadLocation(), target))
                continue;
            track ??= openTrack(t, mob, entry, now);
            if (!track)
                return;
            const prefs = venuePreferences(player);
            const current = scene ??= { hold: entry && !active.spent, start: now, entry, token: t.token, actor: mob.id, mob, dimension: d.id, viewers: new Map() };
            const lease = claimVenueCamera(player, entry ? 'colossusEntry' : 'colossusExit', t.token, Date.now() + duration * 50);
            if (!lease)
                continue;
            const viewer = { player, lease, track, particles: prefs.particles };
            current.viewers.set(player.id, viewer);
            try {
                // The final owl flight is already playing for everyone. A skip
                // releases only this camera and must never rewind the shared flight.
                if (entry || t.kind !== 'golden_owl')
                    startGesture(mob, viewer, t.kind, entry);
                player.camera.setCamera('minecraft:free', track.shot);
                if (entry) {
                    active.seen.add(player.id);
                    rememberDiscovery(player, t.token);
                    if (current.hold)
                        active.spent = true;
                }
                else
                    farewell?.shown.add(player.id);
                suspendScore?.(player);
                // The property override is delivered on the next tick. Hold the
                // establishing frame and start the sound on that same simulation tick.
                if (prefs.ambient)
                    mc.system.run(() => {
                        try {
                            if (current.viewers.get(player.id) === viewer && player.isValid && followsCamera(player, lease))
                                viewer.sound = player.playSound('warland_venue.' + (entry ? 'entry_' : 'exit_') + t.kind, { volume: .88, loopCount: 0 });
                        }
                        catch { /* A missing sound must not cancel a safe shot. */ }
                    });
                effects(t, mob, viewer, entry, 0);
                showCameraExitHint(player);
            }
            catch (error) {
                removeViewer(current, player.id, viewer);
                if (!current.viewers.size)
                    closeScene();
                if (entry)
                    active.scan = now + 40;
                console.warn('[Venue/cámara] ' + t.kind + ' · ' + String(error));
            }
        }
        catch { /* One invalid viewer must not delay another or prevent cleanup. */ }
}
export function discoverColossus(t, mob, danger) {
    if (!t.duel || t.phase !== 'walk' || t.coastLanding || t.closing || !mob.isValid || danger || Date.now() >= t.due ||
        attempted === t.token) {
        if (scene?.token === t.token && scene.entry)
            closeScene();
        return;
    }
    trackColossusExitCombat(t, mob);
    if (!encounter || mc.system.currentTick < encounter.scan)
        return;
    encounter.scan = mc.system.currentTick + 8;
    try {
        // Late arrivals get their own camera-only presentation; only the first cohort's scene can hold the actor.
        invite(t, mob, true);
    }
    catch { /* Retry only on the next local sample. */ }
}
export function beginColossusExit(t, mob) {
    if (!t.duel || !mob.isValid || attempted === t.token)
        return;
    trackColossusExitCombat(t, mob);
    attempted = t.token;
    closeScene();
    const retries = t.kind === 'golden_owl' ? 0 : retryTicks;
    farewell = { token: t.token, until: mc.system.currentTick + retries, next: mc.system.currentTick + step, shown: new Set(), waiting: false, held: new Map() };
    try {
        invite(t, mob, false);
    }
    catch { /* Never block retirement or rewards on a camera. */ }
}
export function colossusCameraView(p, mob) {
    const viewer = scene?.viewers.get(p.id);
    if (scene?.actor === mob.id && viewer && followsCamera(p, viewer.lease))
        return viewer.track.shot;
}
export function watchingColossus(p) {
    return scene?.viewers.has(p.id) ?? false;
}
// The actor stays damageable. Do not advance AI travel clocks or accumulate
// route distance while the peaceful opening pose owns the stage.
export function holdDiscovery(t, mob) {
    const current = scene;
    if (!current?.entry || current.token !== t.token || current.actor !== mob.id || !mob.isValid ||
        t.coastLanding || t.phase !== 'walk' || t.closing || Date.now() >= t.due)
        return false;
    const now = mc.system.currentTick;
    for (const [id, v] of current.viewers) {
        if (now - v.track.started >= duration || !v.player.isValid || !followsCamera(v.player, v.lease))
            removeViewer(current, id, v);
    }
    if (!current.viewers.size) {
        closeScene();
        return false;
    }
    // One hold per encounter, capped at the first viewer's start + duration + grace. Late viewers keep their own camera.
    if (!current.hold || now >= current.start + duration + holdGrace)
        return false;
    mob.clearVelocity();
    if (!current.held) {
        mob.setRotation({ x: 0, y: Math.atan2(-t.dx, t.dz) * 180 / Math.PI });
        const prop = t.kind === 'golden_owl' ? ZEPHYR.pose : t.kind === 'gorilla' ? GORILLA.pose :
            t.kind === 'coastal_crab' ? 'warland_venue:coast_pose' : 'warland_venue:pose';
        const pose = mob.getProperty(prop);
        if (pose !== 0 && !(t.kind === 'golden_owl' && pose === ZEPHYR.poses.indexOf('planeo')))
            mob.setProperty(prop, 0);
        current.held = true;
    }
    return true;
}
function updateShot(track, entry, mob, t, now) {
    // Follow changes in heading with bounded angular speed, even on a route reversal.
    // A departing actor keeps the bearing of its scripted jump or take-off.
    const origin = mob.location, axis = track.axis;
    if (entry && Math.hypot(t.dx, t.dz) > .001) {
        const yaw = Math.atan2(axis.dx, axis.dz);
        const change = Math.atan2(t.dx * axis.dz - t.dz * axis.dx, t.dx * axis.dx + t.dz * axis.dz);
        const limit = Math.min(.11, .86 / Math.max(1, range(origin, track.shot.location)));
        const angle = yaw + Math.max(-limit, Math.min(limit, change));
        axis.dx = Math.sin(angle);
        axis.dz = Math.cos(angle);
    }
    const frame = colossusShot(t.kind, entry, now - track.started + step - 1, origin, axis, track.air);
    const { location, facingLocation } = frame;
    const previous = track.shot.location;
    if (clearLens(mob.dimension, location) && clearLensTravel(mob.dimension, previous, location) &&
        !traceColossusPath(mob.dimension, location, facingLocation))
        return frame;
    // A stationary revelation can finish from the last clear shoulder.
    // Never teleport the lens across a long gap after an obstacle passes.
    if ((entry || t.kind === 'golden_owl' || range(previous, location) <= 2.7) && clearLens(mob.dimension, previous) &&
        !traceColossusPath(mob.dimension, previous, facingLocation))
        return { location: previous, facingLocation };
}
export function tickColossusExit(t, mob) {
    const now = mc.system.currentTick;
    if (farewell?.token === t.token && now >= farewell.next && now <= farewell.until && t.duel && mob.isValid &&
        encounter?.actor === mob.id && encounter.dimension === mob.dimension.id) {
        farewell.next = now + step;
        farewell.waiting = false;
        try {
            invite(t, mob, false);
        }
        catch { /* One obstructed frame cannot stall the exit. */ }
    }
    const current = scene;
    if (current?.token !== t.token)
        return;
    if (!t.duel || !mob.isValid || mob.id !== current.actor || mob.dimension.id !== current.dimension) {
        closeScene();
        return;
    }
    for (const [id, viewer] of current.viewers)
        try {
            const { player: p, track } = viewer, elapsed = now - track.started;
            if (elapsed >= duration || !followsCamera(p, viewer.lease) || !quiet(p, current.dimension, current.entry, true) ||
                range(p.location, mob.location) > lookRange) {
                removeViewer(current, id, viewer, elapsed >= duration);
                continue;
            }
            if (now - track.updated >= step) {
                const shot = updateShot(track, current.entry, mob, t, now);
                if (!shot)
                    track.failed = true;
                else
                    track.shot = shot;
                track.updated = now;
            }
            if (track.failed) {
                removeViewer(current, id, viewer);
                continue;
            }
            if (elapsed > 0) {
                if (track.updated === now)
                    p.camera.setCamera('minecraft:free', { ...track.shot, easeOptions: {
                            easeTime: step / 20, easeType: mc.EasingType.Linear
                        } });
                effects(t, mob, viewer, current.entry, elapsed);
            }
        }
        catch {
            removeViewer(current, id, viewer);
        }
    if (!current.viewers.size)
        closeScene();
}
export function isColossusExitPlaying(token) {
    return scene?.token === token && !scene.entry && scene.viewers.size > 0;
}
export function discoveringColossus(token) {
    return scene?.token === token && scene.entry && scene.viewers.size > 0;
}
// True only while the first cohort's scene can still hold the actor (camera-only scenes and the grace cap excluded).
export function holdingDiscovery(token) {
    return scene?.token === token && scene.entry && scene.hold && scene.viewers.size > 0 && mc.system.currentTick < scene.start + duration + holdGrace;
}
export function holdColossusExit(t, mob) {
    beginColossusExit(t, mob);
    tickColossusExit(t, mob);
    return isColossusExitPlaying(t.token) || !!(farewell?.token === t.token && farewell.waiting && mc.system.currentTick < farewell.until);
}
export function registerColossusExits(recoveredClosingToken, suspend) {
    suspendScore = suspend;
    attempted = recoveredClosingToken;
    const mark = (entity, active, bossHit = false, window = combatWindow) => {
        if (!(entity instanceof mc.Player) || !entity.isValid || entity.dimension.id !== active.dimension ||
            range(entity.location, active.center) > lookRange + 8)
            return;
        // Striking the giant is not PvP and must not veto its farewell.
        // Keep any independent protection from a recent hit, including PvP.
        if (!bossHit)
            fightingUntil.set(entity.id, Math.max(fightingUntil.get(entity.id) ?? 0, mc.system.currentTick + window));
        else
            active.seen.add(entity.id);
        const current = scene, viewer = current?.viewers.get(entity.id);
        if (current && viewer && (!bossHit || current.entry))
            removeViewer(current, entity.id, viewer);
    };
    mc.world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource }) => {
        const active = encounter;
        if (!active)
            return;
        if (hurtEntity.id === active.actor && scene?.entry)
            closeScene();
        try {
            mark(hurtEntity, active, false, damageSource.damagingEntity instanceof mc.Player ? combatWindow : 12);
            const bossHit = hurtEntity.id === active.actor;
            if (damageSource.damagingEntity instanceof mc.Player) {
                mark(damageSource.damagingEntity, active, bossHit);
                return;
            }
            const projectile = damageSource.damagingProjectile;
            if (projectile?.isValid)
                mark(projectile.getComponent('minecraft:projectile')?.owner, active, bossHit);
        }
        catch { /* A projectile may be invalid by the time the hit is confirmed. */ }
    });
    for (const p of mc.world.getAllPlayers())
        recoverGesture(p);
    mc.world.afterEvents.playerSpawn.subscribe(({ player }) => recoverGesture(player));
    mc.world.afterEvents.playerLeave.subscribe(({ playerId }) => {
        fightingUntil.delete(playerId);
        scene?.viewers.delete(playerId);
        farewell?.held.delete(playerId);
    });
}
