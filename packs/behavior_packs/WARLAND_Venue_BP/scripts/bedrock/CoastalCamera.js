import { venuePreferences } from './VenuePreferences.js';
import { clearLens, clearLensTravel, rememberDiscovery } from './ColossusCameraSpace.js';
import * as mc from '@minecraft/server';
import { COAST } from '../core/CoastalCrab.js';
import { usesReducedCameraMotion, cameraInputAllowed, claimVenueCamera, followsCamera, releaseVenueCamera, showCameraExitHint } from './VenueCamera.js';
const RADIUS = 32, STEP = 4;
let scene;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function release(s, p, lease) {
    s.viewers.delete(p.id);
    releaseVenueCamera(p, lease);
}
export function stopCoastalCamera(token) {
    const old = scene;
    if (!old || old.token !== token)
        return;
    scene = undefined;
    for (const { player, lease } of old.viewers.values())
        if (player.isValid)
            release(old, player, lease);
}
function ease(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
}
function trialViewer(p, watching = false) {
    return !usesReducedCameraMotion(p) && venuePreferences(p).cinematics &&
        !p.isGliding && !p.isSwimming && !p.getComponent('minecraft:riding') &&
        (!p.isFlying || p.getGameMode() === mc.GameMode.Creative) && (watching || !p.isSprinting) &&
        (p.getComponent('minecraft:health')?.currentValue ?? 0) >= 12;
}
function pose(mob, anchor, side, lift, tick) {
    const separation = Math.hypot(anchor.x - mob.x, anchor.z - mob.z);
    // In trials the claw catches the rock on the early hold, then the body
    // pulls itself ashore. Ease the aim back to the eyes before releasing.
    if (tick !== undefined) {
        const catchRock = ease((tick - 4) / 25), land = ease((tick - 38) / 52);
        const weight = .39 + .15 * catchRock - .36 * land;
        const width = 5.65 + Math.min(7, separation) * .45 - .48 * land;
        const facingLocation = { x: mob.x + (anchor.x - mob.x) * weight,
            y: mob.y + (anchor.y - mob.y) * weight + .75 + .33 * land, z: mob.z + (anchor.z - mob.z) * weight };
        return { facingLocation, location: { x: facingLocation.x + side.x * width,
                y: Math.max(anchor.y, mob.y + 1) + 2.9 + lift - .48 * land, z: facingLocation.z + side.z * width } };
    }
    const width = 5.5 + Math.min(6, separation) * .46;
    const facingLocation = { x: mob.x * .58 + anchor.x * .42, y: mob.y * .58 + anchor.y * .42 + .68, z: mob.z * .58 + anchor.z * .42 };
    return { facingLocation, location: { x: facingLocation.x + side.x * width,
            y: Math.max(anchor.y, mob.y + 1) + 2.8 + lift, z: facingLocation.z + side.z * width } };
}
function visible(d, from, to) {
    const n = distance(from, to);
    if (n < .45)
        return true;
    return !d.getBlockFromRay(from, { x: (to.x - from.x) / n, y: (to.y - from.y) / n, z: (to.z - from.z) / n }, { maxDistance: n - .32, includePassableBlocks: false, includeLiquidBlocks: false });
}
function clearShot(d, shot, mob, anchor) {
    try {
        const at = shot.location;
        return clearLens(d, at) &&
            visible(d, at, { ...anchor, y: anchor.y + .45 }) && visible(d, at, { ...mob, y: mob.y + 1.12 });
    }
    catch {
        return false;
    }
}
export function startCoastalCamera(token, mob, anchor, trial = false) {
    if (scene?.token === token || !mob.isValid)
        return;
    if (scene)
        stopCoastalCamera(scene.token);
    const d = mob.dimension, from = mob.location, dx = anchor.x - from.x, dz = anchor.z - from.z, n = Math.hypot(dx, dz);
    if (n < .5)
        return;
    const side = { x: dz / n, z: -dx / n };
    const shots = [side, { x: -side.x, z: -side.z }].flatMap(s => [0, 2.4].map(lift => ({ side: s, lift, shot: pose(from, anchor, s, lift, trial ? 0 : undefined) })));
    const chosen = shots.find(s => clearShot(d, s.shot, from, anchor));
    if (!chosen)
        return;
    const setup = { trial, token, mob, dimension: d, anchor: { ...anchor }, side: chosen.side, lift: chosen.lift, start: mc.system.currentTick, lastPose: chosen.shot, viewers: new Map() };
    for (const p of d.getPlayers({ location: from, maxDistance: RADIUS })) {
        try {
            if (p.isSneaking || (trial ? !trialViewer(p) : usesReducedCameraMotion(p)) || Math.abs(p.location.y - anchor.y) > 12 ||
                (p.getComponent('minecraft:health')?.currentValue ?? 0) <= 0 ||
                !visible(d, p.getHeadLocation(), { ...anchor, y: anchor.y + 1 }))
                continue;
            const lease = claimVenueCamera(p, 'coast', token, Date.now() + (COAST.lengths.emerge + 10) * 50);
            if (!lease)
                continue;
            try {
                p.camera.setCamera('minecraft:free', chosen.shot);
                setup.viewers.set(p.id, { player: p, lease });
                rememberDiscovery(p, token);
                showCameraExitHint(p);
            }
            catch {
                release(setup, p, lease);
            }
        }
        catch { /* Un espectador inválido no interrumpe el desembarco. */ }
    }
    if (setup.viewers.size)
        scene = setup;
}
export function coastalCameraView(p, mob) {
    const viewer = scene?.viewers.get(p.id);
    if (scene?.mob.id === mob.id && viewer && followsCamera(p, viewer.lease))
        return scene.lastPose;
}
function tick() {
    const now = mc.system.currentTick;
    const s = scene;
    if (!s)
        return;
    if (!s.viewers.size || !s.mob.isValid || s.mob.dimension.id !== s.dimension.id || now - s.start > COAST.lengths.emerge + 10) {
        stopCoastalCamera(s.token);
        return;
    }
    const body = s.mob.location, shot = pose(body, s.anchor, s.side, s.lift, s.trial ? now - s.start : undefined);
    if (!clearShot(s.dimension, shot, body, s.anchor) || s.trial && !clearLensTravel(s.dimension, s.lastPose.location, shot.location)) {
        stopCoastalCamera(s.token);
        return;
    }
    const moved = distance(shot.facingLocation, s.lastPose.facingLocation) > .01 || distance(shot.location, s.lastPose.location) > .01;
    for (const [id, { player: p, lease }] of s.viewers) {
        try {
            if (!followsCamera(p, lease)) {
                s.viewers.delete(id);
                continue;
            }
            if (!cameraInputAllowed(p) || p.isSneaking || (s.trial && !trialViewer(p, true)) || p.dimension.id !== s.dimension.id || distance(p.location, s.anchor) > RADIUS + 8) {
                release(s, p, lease);
                continue;
            }
            if (moved)
                p.camera.setCamera('minecraft:free', { ...shot, easeOptions: { easeTime: STEP / 20, easeType: mc.EasingType.Linear } });
        }
        catch {
            if (p.isValid)
                release(s, p, lease);
            else
                s.viewers.delete(id);
        }
    }
    if (moved)
        s.lastPose = shot;
}
export function registerCoastalCamera() {
    const releaseViewer = (p) => {
        const s = scene, viewer = s?.viewers.get(p.id);
        if (s && viewer && p.isValid)
            release(s, p, viewer.lease);
    };
    mc.world.afterEvents.playerLeave.subscribe(e => scene?.viewers.delete(e.playerId));
    mc.world.afterEvents.playerDimensionChange.subscribe(e => releaseViewer(e.player));
    mc.world.afterEvents.entityHurt.subscribe(e => { if (e.hurtEntity instanceof mc.Player)
        releaseViewer(e.hurtEntity); });
    mc.world.afterEvents.entityDie.subscribe(e => {
        if (e.deadEntity instanceof mc.Player)
            releaseViewer(e.deadEntity);
        if (scene?.mob.id === e.deadEntity.id)
            stopCoastalCamera(scene.token);
    });
    mc.system.runInterval(tick, STEP);
}
