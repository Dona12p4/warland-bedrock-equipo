import { GameMode, system, world } from '@minecraft/server';
import { COLOSSUS_TOKEN } from '../core/ColossusBeacon.js';
import { COAST } from '../core/CoastalCrab.js';
import { hasOwnedCamera } from './Presentation.js';
import { venuePreferences } from './VenuePreferences.js';
import { eventStar, starCoordinates } from '../core/EventStar.js';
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
    return venuePreferences(p).beacon;
}
// Una muestra viva para todos. Si falta la entidad no hay guía. Devuelve el cuerpo real.
function livePosition(t) {
    if (!t.entityId)
        return;
    try {
        const entity = world.getEntity(t.entityId);
        const type = t.kind === 'coastal_crab' ? COAST.id : 'warland_meteor:' + t.kind;
        if (!entity?.isValid || entity.dimension.id !== 'minecraft:overworld' || entity.typeId !== type ||
            entity.getDynamicProperty(COLOSSUS_TOKEN) !== t.token ||
            !((entity.getComponent('minecraft:health')?.currentValue ?? 0) > 0))
            return;
        const pos = entity.location;
        if (Number.isFinite(pos.x) && Number.isFinite(pos.y) && Number.isFinite(pos.z)) {
            return { position: { x: pos.x, y: pos.y, z: pos.z } };
        }
    }
    catch { /* Unloaded or removed between the read and the position sample. */ }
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
    const pairs = new Map();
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
        const want = !!target && canSeeStar(p) && guideShown(head, target.at, pair?.on && pair.token === target.token || false);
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
        if (!pair || !pair.anchor.entity.isValid || guideAnchorStale(head, pair.anchor.at)) {
            // Nueva ancla a head+5. Si la anterior ya se dibujaba, la nueva nace con star_seed=1 (el cliente arranca con v.vis=1, sin
            // fundido de entrada) y la anterior se solapa unos ticks idéntica en pantalla y se retira de golpe: sin doble ni parpadeo.
            const old = pair && pair.anchor.entity.isValid ? pair : undefined;
            const range = p.dimension.heightRange, at = { x: Math.floor(head.x) + .5, y: Math.min(range.max - 1, Math.max(range.min + 1, head.y + 5)), z: Math.floor(head.z) + .5 };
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
        let target = colossus && eventStar('colossus', { ...t, position: colossus.position }, ms), slug = t?.kind, at = colossus?.position;
        if (!target) {
            const other = otherEvent?.(ms), s = other && guideEmblem(other);
            if (other && s) {
                target = other;
                slug = s;
                at = other.at;
            }
        }
        const species = slug ? emblemIndex(slug) : -1;
        const aim = target && at && species >= 0 && !world.getDynamicProperty('warland:heart_overlay_v1') ? { token: target.token, at, species } : undefined;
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
