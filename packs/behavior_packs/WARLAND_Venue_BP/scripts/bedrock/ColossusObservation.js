import { creatures } from '../core/Colossi.js';
import { observationKey } from '../core/JournalPages.js';
import { coastalCameraView } from './CoastalCamera.js';
let nextSample = 0;
let nextWarning = 0;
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
        for (const p of d.getPlayers({ location: target, maxDistance: 40 })) {
            try {
                if (p.getDynamicProperty(key) === true)
                    continue;
                const shot = coastalCameraView(p, mob);
                const eye = shot?.location ?? p.getHeadLocation();
                const aim = shot?.facingLocation;
                const look = aim ? { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z } : p.getViewDirection();
                const x = target.x - eye.x, y = target.y - eye.y, z = target.z - eye.z, n = Math.hypot(x, y, z);
                if (n < .1 || x * look.x + y * look.y + z * look.z < .82 * n * Math.hypot(look.x, look.y, look.z))
                    continue;
                if (d.getBlockFromRay(eye, { x: x / n, y: y / n, z: z / n }, { maxDistance: Math.max(.05, n - .25), includePassableBlocks: false, includeLiquidBlocks: false }))
                    continue;
                p.setDynamicProperty(key, true);
                p.sendMessage('[Bestiario] Nueva nota · ' + creatures[kind].name);
            }
            catch (error) {
                warn(tick, error);
            }
        }
    }
    catch (error) {
        warn(tick, error);
    }
}
