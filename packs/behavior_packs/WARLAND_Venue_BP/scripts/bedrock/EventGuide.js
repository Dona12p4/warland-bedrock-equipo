import { GameMode, system, world } from '@minecraft/server';
import { livePosition } from './ColossusBeacon.js';
import { createStarTracker } from './EventStars.js';
import { hasOwnedCamera } from './Presentation.js';
import { venuePreferences } from './VenuePreferences.js';
import { eventStar, starCoordinates, starInView } from '../core/EventStar.js';
import { emblemIndex, guideAnchorStale, guideEmblem, guideRetired, guideSeed, guideShown, GUIDE_FADE_TICKS, GUIDE_HANDOFF_TICKS, GUIDE_RECHECK_TICKS } from '../core/EventGuide.js';
const ANCHOR = 'warland_venue:event_star', SEED = 'warland_venue:star_seed', ON = 'warland_venue:star_on', SPECIES = 'warland_venue:star_species';
const hidden = ['warland_lobby_gate', 'warland_past_film', 'warland_lobby_cinematic', 'warland_past_arrival'];
// Quién puede ver una guía: mismas reglas de ocultación que la estrella de 0.1.181.
export function canSeeStar(p) {
    if (!(p.isValid && p.dimension.id === 'minecraft:overworld' &&
        p.getGameMode() !== GameMode.Spectator && (p.getComponent('minecraft:health')?.currentValue ?? 0) > 0 &&
        !hasOwnedCamera(p) && !hidden.some(tag => p.hasTag(tag)) &&
        !p.getDynamicProperty('warland:devour_recovery')))
        return false;
    const prefs = venuePreferences(p);
    return prefs.beacon && prefs.particles;
}
const kill = (a, p) => {
    // Primero se quita la entidad: así el cliente no ve `star_on` a 0 (y no empieza a fundir) antes de desaparecer.
    try {
        if (a.entity.isValid)
            a.entity.remove();
    }
    catch { /* Ya retirada. */ }
    try {
        if (p.isValid) {
            p.removePropertyOverrideForEntity(a.entity, ON);
            p.removePropertyOverrideForEntity(a.entity, SPECIES);
        }
    }
    catch { /* Ya salió. */ }
};
function release(pair) {
    if (!pair)
        return;
    kill(pair.anchor, pair.p);
    for (const r of pair.retiring)
        kill(r.anchor, pair.p);
}
function send(pair, on) {
    pair.p.setPropertyOverrideForEntity(pair.anchor.entity, SPECIES, pair.species);
    pair.p.setPropertyOverrideForEntity(pair.anchor.entity, ON, on ? 1 : 0);
}
// Guía por jugador. Prioridad idéntica a la estrella anterior: el coloso en caminata y, si no hay, el evento que
// aporta `otherEvent` (meteorito, grieta o herrero, ya ordenados en main.ts). Nunca se guían dos objetivos a la vez.
export function registerEventGuide(read, otherEvent) {
    const pairs = new Map(), nearby = createStarTracker();
    const clear = (id) => { release(pairs.get(id)); pairs.delete(id); };
    world.afterEvents.playerLeave.subscribe(({ playerId }) => clear(playerId));
    function update(p, target) {
        const tick = system.currentTick;
        let pair = pairs.get(p.id);
        if (pair && pair.p !== p) {
            clear(p.id);
            pair = undefined;
        }
        if (pair) {
            pair.retiring = pair.retiring.filter(r => { if (!guideRetired(tick, r.until))
                return true; kill(r.anchor, p); return false; });
        }
        const head = p.getHeadLocation();
        const ray = target && canSeeStar(p) && starInView(head,p.getViewDirection(),target.at);
        if (!ray || !p.dimension.isChunkLoaded(target.at)) { if (pair) clear(p.id); return; }
        const want = guideShown(head, target.at, !!pair?.on && pair.token === target.token);
        if (!want) nearby.tick(target, [p]);
        else if (p.dimension.getBlockFromRay(head,ray.direction,{maxDistance:ray.distance-.5,includeLiquidBlocks:false,includePassableBlocks:false})) { if (pair) clear(p.id); return; }
        if (!want) {
            if (!pair)
                return;
            for (const r of pair.retiring)
                kill(r.anchor, p); // un relevo a medias no debe quedar encendido sin fundido
            pair.retiring = [];
            if (pair.on) {
                pair.on = false;
                pair.offAt = tick + GUIDE_FADE_TICKS;
                try {
                    p.setPropertyOverrideForEntity(pair.anchor.entity, ON, 0);
                }
                catch {
                    clear(p.id);
                    return;
                }
            }
            if (tick >= pair.offAt || !pair.anchor.entity.isValid)
                clear(p.id);
            else if (tick >= pair.renew) {
                pair.anchor.entity.triggerEvent('warland_venue:renew');
                pair.renew = tick + 200;
            }
            return;
        }
        if (!pair || !pair.anchor.entity.isValid || pair.token !== target.token || guideAnchorStale(target.at, pair.anchor.at)) {
            const old = pair && pair.anchor.entity.isValid ? pair : undefined;
            const at = { ...target.at }; // Ancla física en el evento, nunca sobre el jugador.
            const entity = p.dimension.spawnEntity(ANCHOR, at);
            entity.setProperty(SEED, guideSeed(!!old && old.on));
            entity.setRotation({ x: 0, y: 0 }); // un giro aleatorio del cuerpo invertiría el rumbo que calcula Molang
            const retiring = old ? [...old.retiring, { anchor: old.anchor, until: tick + GUIDE_HANDOFF_TICKS }] : [];
            pair = { anchor: { entity, at }, p, on: false, token: '', species: target.species, values: {}, renew: tick + 200, recheck: 0, offAt: 0, retiring };
            pairs.set(p.id, pair);
        }
        const next = starCoordinates(target.at);
        for (const k of Object.keys(next)) {
            if (pair.values[k] !== next[k]) {
                pair.anchor.entity.setProperty('warland_venue:star_' + k, next[k]);
                pair.values[k] = next[k];
            }
        }
        // Bedrock puede recibir el primer paquete de la entidad después del sobreescrito privado: se reenvía al poco y cada 4 s.
        if (!pair.on || pair.token !== target.token || pair.species !== target.species || tick >= pair.recheck) {
            const fresh = !pair.on || pair.token !== target.token;
            pair.species = target.species;
            pair.token = target.token;
            pair.on = true;
            send(pair, true);
            pair.recheck = tick + (fresh ? 8 : GUIDE_RECHECK_TICKS);
        }
        if (tick >= pair.renew) {
            pair.anchor.entity.triggerEvent('warland_venue:renew');
            for (const r of pair.retiring)
                try {
                    r.anchor.entity.triggerEvent('warland_venue:renew');
                }
                catch { /* Ya retirada. */ }
            pair.renew = tick + 200;
        }
    }
    system.runInterval(() => {
        const t = read(), ms = Date.now(), colossus = t && t.phase === 'walk' && !t.closing && ms < t.due ? livePosition(t) : undefined;
        let target = colossus && eventStar('colossus', { ...t, position: colossus }, ms), slug = t?.kind, at = colossus;
        if (!target) {
            const other = otherEvent?.(ms), s = other && guideEmblem(other);
            if (other && s) {
                target = other;
                slug = s;
                at = other.at;
            }
        }
        const species = slug ? emblemIndex(slug) : -1;
        const aim = target && at && species >= 0 && !world.getDynamicProperty('warland:heart_overlay_v1') ? { token: target.token, at, species, style: target.style } : undefined;
        const seen = new Set();
        for (const p of world.getAllPlayers()) {
            try {
                if (!p.isValid)
                    continue;
                seen.add(p.id);
                update(p, aim);
            }
            catch {
                clear(p.id); /* Un observador puede salir o descargar este chunk durante el tick. */
            }
        }
        for (const k of [...pairs.keys()])
            if (!seen.has(k))
                clear(k);
    }, 4);
}
