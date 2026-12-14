// Adaptación del localizador de Advanced Waypoints 8.2, Endermen76428.
// Ancla efímera por observador. Solo el cliente dueño ve la estrella.
// El punto lejano nunca necesita una entidad, una búsqueda de bloques ni un área activa.
import {GameMode, system, world} from '@minecraft/server';
import {farFromEvent, starCoordinates} from '../core/EventStar.js';
import {hasOwnedCamera} from './Presentation.js';
import {venuePreferences} from './VenuePreferences.js';

const id = 'warland_venue:event_star', view = 'warland_venue:star_view';
const hidden = ['warland_lobby_gate','warland_past_film','warland_lobby_cinematic','warland_past_arrival'];
function canSee(p) {
    return p.isValid && p.dimension.id === 'minecraft:overworld' &&
        p.getGameMode() !== GameMode.Spectator && p.getComponent('minecraft:health')?.currentValue > 0 &&
        !hasOwnedCamera(p) && !hidden.some(tag => p.hasTag(tag)) &&
        !p.getDynamicProperty('warland:devour_recovery') && venuePreferences(p).beacon;
}
function release(pair) {
    if (!pair) return;
    try { if (pair.p.isValid) pair.p.removePropertyOverrideForEntity(pair.anchor,view); } catch {}
    try { if (pair.anchor.isValid) pair.anchor.remove(); } catch {}
}
function needsNewAnchor(pair, p, head) {
    if (!pair?.anchor.isValid || pair.p !== p) return true;
    const a = pair.anchor.location;
    return (head.x-a.x)**2 + (head.y-a.y)**2 + (head.z-a.z)**2 > 20*20;
}
export function createStarTracker() {
    const tracked = new Map();
    function clear(key) {
        release(tracked.get(key));
        tracked.delete(key);
    }
    function update(p, target, next) {
        let pair = tracked.get(p.id);
        if (!canSee(p)) return clear(p.id);
        const head = p.getHeadLocation();
        if (!farFromEvent(head,target.at,pair?.token === target.token)) return clear(p.id);
        if (needsNewAnchor(pair,p,head)) {
            clear(p.id);
            const loc = {x:Math.floor(head.x)+.5, y:Math.min(p.dimension.heightRange.max-1,Math.max(p.dimension.heightRange.min+1,head.y+5)), z:Math.floor(head.z)+.5};
            const anchor = p.dimension.spawnEntity(id,loc);
            pair = {anchor,p,values:{},renew:system.currentTick+200};
            tracked.set(p.id,pair);
            // Un giro aleatorio del cuerpo invertiría el rumbo que calcula Molang.
            anchor.setRotation({x:0,y:0});
        }
        for (const k of Object.keys(next)) {
            if (pair.values[k] !== next[k])
                pair.anchor.setProperty('warland_venue:star_'+k,next[k]);
        }
        pair.values = next;
        // Bedrock may receive the first entity packet after the private override.
        if (pair.token !== target.token || !pair.confirmed || system.currentTick >= pair.recheck) {
            pair.confirmed = pair.token === target.token;
            pair.recheck = system.currentTick + 80;
            p.setPropertyOverrideForEntity(pair.anchor,view,target.style);
            pair.token = target.token;
        }
        if (system.currentTick >= pair.renew) {
            pair.anchor.triggerEvent('warland_venue:renew');
            pair.renew = system.currentTick+200;
        }
    }
    let lastWarning = -1000;
    return {
        clear,
        visible: p => tracked.has(p.id),
        tick(target, players) {
            const seen = new Set();
            if (target && !world.getDynamicProperty('warland:heart_overlay_v1')) {
                const next = starCoordinates(target.at);
                for (const p of players) {
                    if (!p.isValid) continue;
                    seen.add(p.id);
                    try { update(p,target,next); }
                    catch (err) {
                        clear(p.id);
                        if (system.currentTick-lastWarning>600) {
                            console.warn('[Venue/estrella] '+String(err));
                            lastWarning=system.currentTick;
                        }
                    }
                }
            }
            for (const key of tracked.keys()) if (!seen.has(key)) clear(key);
        }
    };
}
