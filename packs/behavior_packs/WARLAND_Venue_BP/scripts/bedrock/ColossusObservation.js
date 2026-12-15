import { GameMode } from '@minecraft/server';
import { creatures } from '../core/Colossi.js';
import { observationKey } from '../core/BestiaryProgress.js';
import { recordColossusObservation } from './BestiaryProgress.js';
import { colossusCameraView } from './ColossusExit.js';
import { coastalCameraView } from './CoastalCamera.js';
import { isColossusTarget } from './ColossusReach.js';
let nextSample = 0;
let nextWarning = 0;
let observedVisit;
function warn(tick, error) {
    if (tick >= nextWarning) {
        nextWarning = tick + 200;
        console.warn('[Venue/bestiario] ' + String(error));
    }
}
// Called exclusively during the visible part of an encounter animation.
export function observeColossus(kind, mob, target, tick) {
    if (tick < nextSample)
        return;
    nextSample = tick + 6;
    const key = observationKey(kind), d = mob.dimension;
    try {
        const token = mob.getDynamicProperty('warland_venue:colossus_token');
        if (typeof token === 'string' && observedVisit?.token !== token)
            observedVisit = { token, seen: new Set(), shared: new Set(), notes: new Set() };
        const visit = typeof token === 'string' ? observedVisit : undefined;
        const players = d.getPlayers({ location: target, maxDistance: 40 });
        const witnesses = new Set();
        const seekGroup = visit && players.length >= 2 && players.some(p => !visit.shared.has(p.id));
        if (visit)
            for (const p of players)
                try {
                    if (!seekGroup && visit.seen.has(p.id))
                        continue;
                    if (isColossusTarget(p) && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0)
                        witnesses.add(p.id);
                }
                catch (error) {
                    warn(tick, error);
                }
        const shared = !!visit && witnesses.size >= 2 && Array.from(witnesses).some(id => !visit.shared.has(id));
        const visible = new Map();
        for (const p of players) {
            try {
                // Spectator cameras may see the performance without
                // participating. Do not consume the first actual sight.
                if (p.getGameMode() === GameMode.Spectator)
                    continue;
                const id = p.id, track = witnesses.has(id);
                const noteKnown = visit?.notes.has(id) || p.getDynamicProperty(key) === true;
                if (noteKnown)
                    visit?.notes.add(id);
                if (noteKnown && (!track || (!shared && visit?.seen.has(id))))
                    continue;
                const shot = coastalCameraView(p, mob) ?? colossusCameraView(p, mob);
                const eye = shot?.location ?? p.getHeadLocation();
                const aim = shot?.facingLocation;
                const look = aim ? { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z } : p.getViewDirection();
                const x = target.x - eye.x, y = target.y - eye.y, z = target.z - eye.z, n = Math.hypot(x, y, z);
                if (n < .1 || x * look.x + y * look.y + z * look.z < .82 * n * Math.hypot(look.x, look.y, look.z))
                    continue;
                if (d.getBlockFromRay(eye, { x: x / n, y: y / n, z: z / n }, { maxDistance: Math.max(.05, n - .25), includePassableBlocks: false, includeLiquidBlocks: false }))
                    continue;
                if (track)
                    visible.set(id, p);
                if (!noteKnown) {
                    p.setDynamicProperty(key, true);
                    visit?.notes.add(id);
                    firstDiscovery(p,kind);
                }
            }
            catch (error) {
                warn(tick, error);
            }
        }
        if (visit) {
            const together = shared && visible.size >= 2;
            for (const [id, p] of visible) {
                if (visit.seen.has(id) && (!together || visit.shared.has(id)))
                    continue;
                try {
                    recordColossusObservation(p, kind, visit.token, together);
                    visit.seen.add(id);
                    if (together)
                        visit.shared.add(id);
                }
                catch (error) {
                    warn(tick, error);
                }
            }
        }
    }
    catch (error) {
        warn(tick, error);
    }
}

// Only the player who saw it, once per persistent species and account.
let onDiscovery;
export function registerDiscoveryListener(listener){onDiscovery=listener;}
export function firstDiscovery(p,kind){
 if(onDiscovery)return onDiscovery(p,kind);
 // Standalone Venue has no WARLAND resource pack.
 try{p.onScreenDisplay.setActionBar('§6✦ §eBestiario desbloqueado  §f'+creatures[kind].name)}catch{}
 try{p.playSound('random.levelup',{volume:.52,pitch:1.16})}catch{}
}
