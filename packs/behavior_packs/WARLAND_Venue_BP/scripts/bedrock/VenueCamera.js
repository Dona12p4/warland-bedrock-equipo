import { lockColossusControls, restoreColossusControls, retryColossusControls } from './ColossusControls.js';
import { venuePreferences } from './VenuePreferences.js';
import * as mc from '@minecraft/server';
import { MSG } from '../config/Messages.js';
import { PRESENTATION } from '../config/Constants.js';
const markers = {
    colossusEntry: 'warland_venue:colossus_entry_camera',
    colossusExit: 'warland_venue:colossus_exit_camera',
    meteor: 'warland_venue:camera_until',
    coast: 'warland_venue:coast_camera',
    herald: 'warland_venue:herald_camera',
    dive: 'warland_venue:chitin_dive_camera'
};
const sources = Object.keys(markers);
const reducedMotion = 'warland_venue:reduced_camera_motion';
const leases = new Map();
const returning = new Map();
const colossus = (s) => s === 'colossusEntry' || s === 'colossusExit' || s === 'coast';
const watching = new Map();
const jumpGrace = 6;
const heldJump = new Map();
export function cameraInputAllowed(p) {
    return !p.inputPermissions || p.inputPermissions.isPermissionCategoryEnabled(mc.InputPermissionCategory.Camera);
}
export function cameraLease(p) { return leases.get(p.id); }
export function hasVenueCamera(p, source) {
    return source !== undefined ? p.getDynamicProperty(markers[source]) !== undefined :
        leases.has(p.id) || sources.some(kind => p.getDynamicProperty(markers[kind]) !== undefined);
}
function reservesCamera(p, lease) {
    return p.isValid && leases.get(p.id) === lease && p.getDynamicProperty(markers[lease.source]) === lease.value;
}
export function followsCamera(p, lease) {
    return !returning.has(p.id) && reservesCamera(p, lease);
}
export function claimVenueCamera(p, source, value, expires) {
    if (!p.isValid || hasVenueCamera(p) || !cameraInputAllowed(p) || (source !== 'dive' && !venuePreferences(p).cinematics))
        return;
    const lease = { source, value, expires, claimedTick: mc.system.currentTick };
    if (colossus(source)) {
        const armed = p.inputInfo?.getButtonState(mc.InputButton.Jump) !== mc.ButtonState.Pressed;
        if (!lockColossusControls(p))
            return;
        try {
            p.setDynamicProperty(markers[source], value);
            const until = mc.system.currentTick + Math.ceil(Math.max(0, expires - Date.now()) / 50);
            watching.set(p.id, { player: p, lease, armed, until });
        }
        catch {
            restoreColossusControls(p);
            return;
        }
    }
    else
        p.setDynamicProperty(markers[source], value);
    leases.set(p.id, lease);
    return lease;
}
export function extendMeteorCamera(p, lease, until) {
    if (lease.source !== 'meteor' || !followsCamera(p, lease))
        return;
    lease.expires = until;
    p.setDynamicProperty(markers.meteor, until);
    lease.value = until;
}
export function showCameraExitHint(p) {
    try {
        p.sendMessage(watching.has(p.id) ? '[Venue] Para salir de la toma, suelta Saltar y vuelve a pulsarlo.' : '[Venue] Salir de la toma: mantén pulsado Saltar.');
    }
    catch { /* Aviso visual opcional. */ }
}
function beginReturn(p, lease, quiet, retry, settled = false) {
    if (!reservesCamera(p, lease))
        return false;
    const pending = returning.get(p.id);
    if (pending && !retry)
        return true;
    if (colossus(lease.source))
        restoreColossusControls(p);
    heldJump.delete(p.id);
    returning.set(p.id, { next: mc.system.currentTick + (settled ? 0 : 1), attempts: 0, successes: 0, quiet });
    return true;
}
export function releaseVenueCamera(p, lease, quiet = true, settled = false) {
    beginReturn(p, lease, quiet, false, settled);
}
function forget(p) {
    if (watching.delete(p.id))
        restoreColossusControls(p);
    leases.delete(p.id);
    returning.delete(p.id);
    heldJump.delete(p.id);
}
function recoverMarker(p, source) {
    const value = p.getDynamicProperty(markers[source]);
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean')
        return;
    const lease = { source, value, expires: 0, claimedTick: mc.system.currentTick };
    leases.set(p.id, lease);
    if (colossus(source))
        watching.set(p.id, { player: p, lease, armed: true, until: mc.system.currentTick });
    return lease;
}
export function requestOwnCameraReturn(p) {
    if (!p.isValid)
        return false;
    let lease = leases.get(p.id);
    if (!lease)
        for (const source of sources) {
            lease = recoverMarker(p, source);
            if (lease)
                break;
        }
    return lease !== undefined && beginReturn(p, lease, false, true);
}
export function recoverVenueCamera(p, source) {
    if (!p.isValid || leases.has(p.id))
        return;
    restoreColossusControls(p);
    const saved = source ?? sources.find(kind => hasVenueCamera(p, kind));
    if (saved === undefined)
        return;
    const lease = recoverMarker(p, saved);
    if (!lease)
        return;
    if (source === undefined) {
        // On entry there is no live lease. Remove duplicate marks left by older releases.
        for (const kind of sources)
            if (kind !== saved && hasVenueCamera(p, kind))
                p.setDynamicProperty(markers[kind], undefined);
    }
    beginReturn(p, lease, true, false);
}
export const usesReducedCameraMotion = (p) => p.getDynamicProperty(reducedMotion) === true;
export function setReducedCameraMotion(p, enabled) { p.setDynamicProperty(reducedMotion, enabled ? true : undefined); }
export function tickVenueCamera(p, exit = requestOwnCameraReturn) {
    const lease = leases.get(p.id);
    if (!lease)
        return;
    if (!reservesCamera(p, lease)) {
        forget(p);
        return;
    }
    const tick = mc.system.currentTick;
    const press = heldJump.get(p.id);
    if (press?.lease === lease && tick - press.since >= 12)
        exit(p);
    let pending = returning.get(p.id);
    const viewer = watching.get(p.id);
    const endScene = viewer && (tick >= viewer.until || sources.some(s => s !== lease.source && hasVenueCamera(p, s)));
    if (!pending && (endScene || Date.now() >= lease.expires || !cameraInputAllowed(p))) {
        releaseVenueCamera(p, lease);
        pending = returning.get(p.id);
    }
    if (!pending || tick < pending.next)
        return;
    if (sources.some(source => source !== lease.source && hasVenueCamera(p, source))) {
        // Another owner is marked. Never send a stale clear over its view.
        p.setDynamicProperty(markers[lease.source], undefined);
        forget(p);
        return;
    }
    if (!cameraInputAllowed(p)) {
        pending.next = tick + 10;
        return;
    }
    pending.attempts++;
    try {
        if (pending.attempts % 3 === 2 && p.runCommand('camera @s clear').successCount < 1)
            throw Error('camera clear');
        if (pending.attempts % 3 !== 2)
            p.camera.clear();
        pending.successes++;
        if (pending.successes >= 2) {
            p.setDynamicProperty(markers[lease.source], undefined);
            forget(p);
            if (!pending.quiet)
                p.sendMessage(MSG.cameraReturned);
            return;
        }
    }
    catch { /* Keep the same lease and try the API again if a command was denied. */ }
    const interval = lease.source === 'coast' ? 5 : PRESENTATION.cameraReturnInterval;
    if (pending.attempts >= PRESENTATION.cameraReturnAttempts) {
        pending.next = Infinity;
        p.sendMessage(MSG.cameraReturnFailed);
    }
    else
        pending.next = tick + interval;
}
export function registerVenueCamera() {
    // Independent of the meteor presentation loop and actor movement.
    mc.system.runInterval?.(() => {
        retryColossusControls();
        for (const [id, { player, lease }] of watching) {
            if (!player.isValid) {
                watching.delete(id);
                continue;
            }
            try {
                tickVenueCamera(player);
            }
            catch {
                if (leases.get(id) === lease)
                    restoreColossusControls(player);
            }
        }
    }, 2);
    const recover = (p) => {
        const lease = leases.get(p.id);
        mc.system.run(() => {
            try {
                if (!p.isValid)
                    return;
                if (lease)
                    beginReturn(p, lease, true, true);
                else
                    recoverVenueCamera(p);
            }
            catch { /* A player who left will recover the saved mark upon rejoining. */ }
        });
    };
    for (const p of mc.world.getAllPlayers())
        recover(p);
    mc.world.afterEvents.playerSpawn.subscribe(({ player }) => recover(player));
    mc.world.afterEvents.playerLeave.subscribe(({ playerId }) => {
        watching.delete(playerId);
        leases.delete(playerId);
        returning.delete(playerId);
        heldJump.delete(playerId);
    });
    mc.world.afterEvents.playerDimensionChange?.subscribe(({ player }) => recover(player));
    mc.world.afterEvents.playerButtonInput?.subscribe(({ player, button, newButtonState }) => {
        if (button !== mc.InputButton.Jump)
            return;
        const lease = leases.get(player.id), viewer = watching.get(player.id);
        if (viewer && viewer.lease === lease) {
            if (newButtonState !== mc.ButtonState.Pressed) {
                viewer.armed = true;
                return;
            }
            const rescue = viewer.armed && mc.system.currentTick - lease.claimedTick >= jumpGrace;
            viewer.armed = false;
            if (rescue)
                requestOwnCameraReturn(player);
            return;
        }
        if (newButtonState !== mc.ButtonState.Pressed) {
            heldJump.delete(player.id);
            return;
        }
        if (lease && followsCamera(player, lease) && mc.system.currentTick > lease.claimedTick)
            heldJump.set(player.id, { lease, since: mc.system.currentTick });
    });
}
