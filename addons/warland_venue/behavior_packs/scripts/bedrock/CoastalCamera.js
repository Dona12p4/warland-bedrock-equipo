import * as mc from '@minecraft/server';
import { COAST } from '../core/CoastalCrab.js';
const TOKEN = 'warland_venue:coast_camera';
const RADIUS = 32, STEP = 4;
let scene;
const waiting = new Map();
export const hasCoastalCamera = (p) => typeof p.getDynamicProperty(TOKEN) === 'string';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Todos estos propietarios tienen prioridad. La máquina de garra también bloquea entrada de cámara. */
function namedOwner(p) {
    return p.getDynamicProperty('warland_venue:camera_until') !== undefined ||
        p.getDynamicProperty('warland_venue:chitin_dive_camera') !== undefined ||
        p.getDynamicProperty('warland_venue:herald_camera') !== undefined;
}
const cameraInput = (p) => p.inputPermissions.isPermissionCategoryEnabled(mc.InputPermissionCategory.Camera);
const otherOwner = (p) => namedOwner(p) || !cameraInput(p);
function release(p, token) {
    if (scene?.token === token)
        scene.viewers.delete(p.id);
    if (!p.isValid || p.getDynamicProperty(TOKEN) !== token || waiting.get(p.id)?.token === token)
        return;
    // Nunca mezclar el último setCamera del seguimiento con clear en el mismo tick.
    waiting.set(p.id, { p, token, tries: 0, successes: 0, next: mc.system.currentTick + 1 });
}
function returnCameras(now) {
    for (const [id, job] of waiting) {
        if (job.next > now)
            continue;
        const p = job.p;
        try {
            if (!p.isValid || p.getDynamicProperty(TOKEN) !== job.token) {
                waiting.delete(id);
                continue;
            }
            if (namedOwner(p)) {
                // Un dueño identificable tomó el control. Soltar sólo nuestra marca.
                p.setDynamicProperty(TOKEN, undefined);
                waiting.delete(id);
                continue;
            }
            if (!cameraInput(p)) {
                // Puede ser la máquina de garra o una restricción temporal. No borrar nuestra
                // marca sin haber devuelto la vista: reintentar cuando vuelva el control.
                job.next = now + 10;
                continue;
            }
            job.tries++;
            if (job.tries % 3 === 2) {
                if (p.runCommand('camera @s clear').successCount < 1)
                    throw Error('camera clear');
            }
            else
                p.camera.clear();
            job.successes++;
            if (job.successes >= 2) {
                p.setDynamicProperty(TOKEN, undefined);
                waiting.delete(id);
            }
            // Dejar terminar el ease cliente antes de confirmar con otro envío.
            else
                job.next = now + STEP + 1;
        }
        catch {
            job.next = now + Math.min(40, 2 + job.tries * 2);
        }
    }
}
export function releasePlayerCoastalCamera(p) {
    if (!p.isValid)
        return;
    const token = p.getDynamicProperty(TOKEN);
    if (typeof token === 'string')
        release(p, token);
}
export function stopCoastalCamera(token) {
    const old = scene;
    if (!old || old.token !== token)
        return;
    scene = undefined;
    for (const p of old.viewers.values())
        release(p, token);
}
function pose(mob, anchor, side, lift) {
    const separation = Math.hypot(anchor.x - mob.x, anchor.z - mob.z);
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
        return d.isChunkLoaded(at) && d.getBlock(at)?.isAir && d.getBlock({ ...at, y: at.y + .45 })?.isAir &&
            visible(d, at, { ...anchor, y: anchor.y + .45 }) && visible(d, at, { ...mob, y: mob.y + 1.12 });
    }
    catch {
        return false;
    }
}
export function startCoastalCamera(token, mob, anchor) {
    if (scene?.token === token || !mob.isValid)
        return;
    if (scene)
        stopCoastalCamera(scene.token);
    const d = mob.dimension, from = mob.location, dx = anchor.x - from.x, dz = anchor.z - from.z, n = Math.hypot(dx, dz);
    if (n < .5)
        return;
    const side = { x: dz / n, z: -dx / n };
    const shots = [side, { x: -side.x, z: -side.z }].flatMap(s => [0, 2.4].map(lift => ({ side: s, lift, shot: pose(from, anchor, s, lift) })));
    const chosen = shots.find(s => clearShot(d, s.shot, from, anchor));
    if (!chosen)
        return;
    const setup = { token, mob, dimension: d, anchor: { ...anchor }, side: chosen.side, lift: chosen.lift, start: mc.system.currentTick, lastPose: chosen.shot, viewers: new Map() };
    for (const p of d.getPlayers({ location: from, maxDistance: RADIUS })) {
        try {
            if (hasCoastalCamera(p) || otherOwner(p) || p.isSneaking || Math.abs(p.location.y - anchor.y) > 12 ||
                (p.getComponent('minecraft:health')?.currentValue ?? 0) <= 0 ||
                !visible(d, p.getHeadLocation(), { ...anchor, y: anchor.y + 1 }))
                continue;
            p.setDynamicProperty(TOKEN, token);
            p.camera.setCamera('minecraft:free', chosen.shot);
            setup.viewers.set(p.id, p);
        }
        catch {
            release(p, token);
        }
    }
    if (setup.viewers.size)
        scene = setup;
}
export function coastalCameraView(p, mob) {
    if (scene?.mob.id === mob.id && scene.viewers.has(p.id) && p.getDynamicProperty(TOKEN) === scene.token)
        return scene.lastPose;
}
function tick() {
    const now = mc.system.currentTick;
    returnCameras(now);
    const s = scene;
    if (!s)
        return;
    if (!s.viewers.size || !s.mob.isValid || s.mob.dimension.id !== s.dimension.id || now - s.start > COAST.lengths.emerge + 10) {
        stopCoastalCamera(s.token);
        return;
    }
    const body = s.mob.location, shot = pose(body, s.anchor, s.side, s.lift);
    if (!clearShot(s.dimension, shot, body, s.anchor)) {
        stopCoastalCamera(s.token);
        return;
    }
    const moved = distance(shot.facingLocation, s.lastPose.facingLocation) > .01 || distance(shot.location, s.lastPose.location) > .01;
    for (const [id, p] of s.viewers) {
        try {
            if (!p.isValid || p.getDynamicProperty(TOKEN) !== s.token) {
                s.viewers.delete(id);
                continue;
            }
            if (otherOwner(p) || p.isSneaking || p.dimension.id !== s.dimension.id || distance(p.location, s.anchor) > RADIUS + 8) {
                release(p, s.token);
                continue;
            }
            if (moved)
                p.camera.setCamera('minecraft:free', { ...shot, easeOptions: { easeTime: STEP / 20, easeType: mc.EasingType.Linear } });
        }
        catch {
            release(p, s.token);
        }
    }
    if (moved)
        s.lastPose = shot;
}
export function registerCoastalCamera() {
    const restore = (p) => mc.system.run(() => {
        if (p.isValid && (!scene || !scene.viewers.has(p.id)))
            releasePlayerCoastalCamera(p);
    });
    for (const p of mc.world.getAllPlayers())
        restore(p);
    mc.world.afterEvents.playerSpawn.subscribe(({ player }) => restore(player));
    mc.world.afterEvents.playerLeave.subscribe(e => { scene?.viewers.delete(e.playerId); waiting.delete(e.playerId); });
    mc.world.afterEvents.playerDimensionChange.subscribe(e => releasePlayerCoastalCamera(e.player));
    mc.world.afterEvents.entityHurt.subscribe(e => { if (e.hurtEntity instanceof mc.Player)
        releasePlayerCoastalCamera(e.hurtEntity); });
    mc.world.afterEvents.entityDie.subscribe(e => {
        if (e.deadEntity instanceof mc.Player)
            releasePlayerCoastalCamera(e.deadEntity);
        if (scene?.mob.id === e.deadEntity.id)
            stopCoastalCamera(scene.token);
    });
    mc.system.runInterval(tick, STEP);
}
