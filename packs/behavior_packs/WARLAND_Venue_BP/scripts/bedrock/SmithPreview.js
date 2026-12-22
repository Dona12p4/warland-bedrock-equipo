import { currentVenueSlot, nextVenueSlot, createVenueArea, venueAreaReady } from './AreaRecovery.js';
import { tickPlayers } from './TickPlayers.js';
import { confirmPlacement, checkPreviewPlayer, outline } from './PlacementPreview.js';
import { riftBusy } from '../core/RiftActivity.js';
import { colossiBusy } from '../core/ColossusActivity.js';
import { eventSettings } from './EventSettings.js';
import { SMITH_VISIT as V, SMITH_VISIT_TEXT as T } from '../config/SmithVisit.js';
import { visitAction, inSmithSanctuary, protectedSmithPair } from '../core/SmithVisit.js';
import { system, world, BlockPermutation } from '@minecraft/server';
import { SMITH_PREVIEW as C } from '../config/SmithPreview.js';
import { SMITH_CAMP_BLOCKS as PLAN } from '../config/SmithCampPlan.js';
import { SMITH_PREVIEW_MSG as M } from '../config/SmithPreviewMessages.js';
import { surveySmithCamp, manualSmithSites, smithOutsideExclusions, smithSurface } from '../core/SmithPreviewPlacement.js';
import { Journal } from '../core/Persistence.js';
import { journalTime } from '../core/JournalPages.js';
import { recordVenueEventStart } from './RecentVenueEvents.js';
import { buildCampSlice, cleanCampSlice, validateCamp, sameOwnedCamp } from '../core/SmithCamp.js';
import { requireVenueOperator } from './Permissions.js';
import { eventNotice } from './EventNotice.js';
const journal = new Journal(world, validateCamp, C.journalKey);
let record, npc, loaded = false, busy = false, fault = false, waiting = false;
let notify;
const dim = () => world.getDimension('overworld');
export function isSmithPreview(e) { return e.typeId === C.npc || e.typeId === C.camp; }
/** Solo el NPC de la sesión abierta; limpiar/reconstruir invalida ventanas anteriores. */
export function smithForgeToken(e) {
    if (record?.visit && Date.now() >= record.visit.endsAt)
        return;
    if (fault || busy || !loaded || record?.phase !== 'open' || !e.isValid || e.id !== npc?.id || e.typeId !== C.npc)
        return;
    return e.getDynamicProperty(C.tokenKey) === record.token ? record.token : undefined;
}
function remove(e) { try {
    if (e.isValid && isSmithPreview(e))
        e.remove();
}
catch { } }
function sweep() { for (const d of ['overworld', 'nether', 'the_end'])
    for (const type of [C.npc, C.camp])
        try {
            world.getDimension(d).getEntities({ type }).forEach(remove);
        }
        catch { } }
const value = (b) => ({ type: b.typeId, states: b.permutation.getAllStates() });
const overlaps = (p, c) => Math.abs(p.location.x - (c.x + .5)) < .85 && Math.abs(p.location.z - (c.z + .5)) < .85 && p.location.y < c.y + 1 && p.location.y + 1.8 > c.y;
const port = {
    read: p => { const b = dim().getBlock(p); if (!b)
        throw Error('Chunk no disponible'); return value(b); },
    write: (p, v) => { const b = dim().getBlock(p); if (!b)
        throw Error('Chunk no disponible'); b.setPermutation(BlockPermutation.resolve(v.type, v.states)); },
    occupiedInventory: p => { const b = dim().getBlock(p); if (!b)
        throw Error('Chunk no disponible'); const c = b.getComponent('minecraft:inventory')?.container; return !!c && c.emptySlotsCount < c.size; },
    save: r => {
        try { journal.write(r); }
        catch (error) {
            // Never reissue a write whose journal commit is uncertain.
            fault = true;
            if (loaded) unload();
            throw error;
        }
    },
};
async function load(anchor) {
    const m = world.tickingAreaManager;
    const slot = nextVenueSlot(m, C.area);
    if (!venueAreaReady(m, slot)) {
        const opts = { dimension: dim(), from: { x: anchor.x - 4, y: anchor.y - 1, z: anchor.z - 4 }, to: { x: anchor.x + 4, y: anchor.y + 4, z: anchor.z + 4 } };
        if (!m.hasCapacity(opts))
            throw Error('Sin capacidad de carga temporal');
        await createVenueArea(m, slot, opts);
    }
    loaded = true;
}
function unload() { loaded = false; try {
    if (world.tickingAreaManager.hasTickingArea(currentVenueSlot(C.area)))
        world.tickingAreaManager.removeTickingArea(currentVenueSlot(C.area));
}
catch { } }
export function clearSmithPreview() {
    if (fault)
        throw Error(M.journal);
    if (busy)
        throw Error(M.busy);
    if (record && record.phase !== 'idle') {
        record.phase = 'cleaning';
        // Never leave a merchant alive after its visit ends, even if the
        // journal cannot acknowledge the transition. Do not edit terrain
        // after a failed commit.
        try { port.save(record); } finally { removeNpc(); }
        waiting = false;
        cleanupTick = cleanupFailures = 0;
        recoveryTick = recoveryFailures = 0;
        if (!loaded && !busy) {
            recoveryTick = 0;
            restoreVisit();
        }
    }
    else {
        removeNpc();
        unload();
        notify?.(M.removed);
        notify = undefined;
    }
}
function removeNpc() { if (npc)
    remove(npc); npc = undefined; sweep(); }
function fail(error) { console.warn(`[Venue/herrero] ${String(error)}`); notify?.(M.pending); }
async function findSmithSite(d, sites, exclusions, check) {
    const read = (p) => d.getBlock(p);
    let firstIssue = '';
    for (const site of sites) {
        check?.(site);
        let issue = 'La parcela toca una zona reservada.';
        if (smithOutsideExclusions(site.x, site.z, exclusions())) {
            const surface = smithSurface(site, read);
            issue = 'No hay suelo apto a esta altura.';
            if (surface) {
                const terrain = surveySmithCamp(surface, read);
                if (typeof terrain === 'string')
                    issue = terrain;
                else {
                    const cells = [...terrain.map(c => c.p), ...PLAN.map(c => ({ x: surface.x + c.x, y: surface.y + c.y, z: surface.z + c.z }))];
                    if (!d.getPlayers({ location: surface, maxDistance: 9 }).some(player => cells.some(p => overlaps(player, p))))
                        return surface;
                    issue = 'Hay un jugador en una posición que ocupará el campamento.';
                }
            }
        }
        firstIssue ||= issue;
        await new Promise(resolve => system.run(resolve));
    }
    throw Error('[Venue] Sin claro cercano. ' + firstIssue);
}
export async function createSmithPreview(d, position, visitOptions, manual, confirm) {
    if (riftBusy())
        throw Error('[Venue] Hay una grieta en curso.');
    if (colossiBusy())
        throw Error('[Venue] Hay un recorrido de colosos en curso.');
    if (fault)
        throw Error(M.journal);
    if (busy || record && record.phase !== 'idle')
        throw Error(M.exists);
    if (d.id !== 'minecraft:overworld')
        throw Error(M.overworld);
    let anchor = { x: Math.floor(position.x), y: Math.floor(position.y), z: Math.floor(position.z) };
    busy = true;
    try {
        if (manual)
            anchor = await findSmithSite(d, manual.sites, () => manual.exclusions);
        await load(anchor);
        confirm?.();
        const terrain = surveySmithCamp(anchor, p => d.getBlock(p));
        if (typeof terrain === 'string')
            throw Error('[Venue] ' + terrain);
        // One final permutation per position, even if a furnishing replaces a raised block.
        const targets = new Map();
        for (const change of terrain)
            targets.set(JSON.stringify(change.p), change);
        for (const c of PLAN) {
            const p = { x: anchor.x + c.x, y: anchor.y + c.y, z: anchor.z + c.z };
            targets.set(JSON.stringify(p), { p, type: c.type, states: c.states });
        }
        const cells = Array.from(targets.values(), ({ p, type, states }) => {
            const b = d.getBlock(p);
            if (!b || b.getComponent('minecraft:inventory'))
                throw Error(M.blocked);
            const after = BlockPermutation.resolve(type, states);
            return { p, before: value(b), after: { type: after.type.id, states: after.getAllStates() } };
        });
        if (d.getPlayers({ location: anchor, maxDistance: 9 }).some(p => cells.some(c => overlaps(p, c.p))))
            throw Error(M.occupied);
        const id = `${Date.now()}-${system.currentTick}`;
        const duration = visitOptions ? (visitOptions.short ? V.shortMs : visitOptions.minutes * 60000) : 0;
        const pending = { schema: 1, phase: 'building', token: id, anchor, cells, next: 0, cleaned: [], ...(visitOptions ? { visit: { id, endsAt: Date.now() + duration, durationMs: duration, announced: false, warned: false, short: visitOptions.short } } : {}) };
        journal.write(pending);
        record = pending;
    }
    catch (e) {
        if (!record || record.phase === 'idle')
            unload();
        throw e;
    }
    finally {
        busy = false;
    }
}
function placeNearPlayer(p, exclusions, visit) {
    const sites = manualSmithSites(p.location, p.getViewDirection());
    return createSmithPreview(p.dimension, sites[0], visit, { sites, exclusions });
}
export async function openSmithPreview(p, exclusions) {
    requireVenueOperator(p);
    await placeNearPlayer(p, exclusions, eventSettings().visits ? { short: false, minutes: eventSettings().smithMinutes } : undefined);
    notify = text => { if (p.isValid)
        p.sendMessage(text); };
    p.sendMessage(M.building);
}
export async function previewSmithParcel(p, exclusions, available) {
    const sites = manualSmithSites(p.location, p.getViewDirection());
    const check = (center) => {
        checkPreviewPlayer(p, center);
        if (!available() || riftBusy() || colossiBusy())
            throw Error(M.duringEvent);
    };
    check(sites[0]);
    if (smithBusy())
        throw Error(M.exists);
    const d = p.dimension, surface = await findSmithSite(d, sites, exclusions, check);
    const recheck = () => {
        check(surface);
        if (!smithOutsideExclusions(surface.x, surface.z, exclusions()))
            throw Error('[Venue] La parcela toca una zona reservada.');
    };
    const points = outline({ x: surface.x - C.radius, y: surface.y, z: surface.z - C.radius }, { x: surface.x + C.radius, y: surface.y, z: surface.z + C.radius }, () => surface.y);
    if (!await confirmPlacement(p, 'Parcela del herrero', surface, points))
        return;
    recheck();
    const settings = eventSettings();
    await createSmithPreview(d, surface, settings.visits ? { short: false, minutes: settings.smithMinutes } : undefined, undefined, recheck);
    notify = text => { if (p.isValid)
        p.sendMessage(text); };
    p.sendMessage(M.building);
}
export function closeSmithPreview(p) { requireVenueOperator(p); notify = text => { if (p.isValid)
    p.sendMessage(text); }; clearSmithPreview(); }
function protectedPoint(p, dimension) {
    return !!record && record.phase !== 'idle' && dimension === 'minecraft:overworld' && Math.abs(p.x - record.anchor.x) <= 3 && Math.abs(p.z - record.anchor.z) <= 3 && p.y >= record.anchor.y - 1 && p.y <= record.anchor.y + 3;
}
function spawnNpc() {
    if (!record)
        return;
    npc = dim().spawnEntity(C.npc, { x: record.anchor.x + .5 + C.npcOffset.x, y: record.anchor.y + C.npcOffset.y, z: record.anchor.z + .5 + C.npcOffset.z });
    npc.setRotation({ x: 0, y: 180 });
    npc.setDynamicProperty(C.tokenKey, record.token);
}
// A stale entity handle is not proof that the actor disappeared. Only
// reconcile actors carrying this confirmed visit token, and only on recovery.
function recoverMerchant(current) {
    const peers = current.token ? dim().getEntities({ type: C.npc }).filter(e =>
        e.isValid && e.typeId === C.npc && e.getDynamicProperty(C.tokenKey) === current.token) : [];
    if (!peers.length) {
        spawnNpc();
        return;
    }
    let previousId;
    try { previousId = npc?.id; } catch { /* stale handle */ }
    const original = peers.find(e => e.id === previousId);
    if (peers.length > 1 && !original)
        throw Error('Hay varios Herreros con el mismo registro de visita.');
    for (const e of peers) {
        if (original && e.id !== original.id) e.remove();
    }
    npc = original ?? peers[0];
}
export function smithVisitId(e) { return smithForgeToken(e) ? record?.visit?.id : undefined; }
export function smithJournalStatus(now = Date.now()) {
    if (fault)
        return 'Estado no disponible.';
    if (record?.phase === 'open') {
        if (record.visit && now >= record.visit.endsAt)
            return 'Visita terminada. Retirando el campamento.';
        if (busy || !loaded || !npc?.isValid) return 'Esperando al Herrero.';
        return record.visit ? 'Campamento abierto. Cierre en ' + journalTime(record.visit.endsAt, now) + '.' : 'Campamento abierto.';
    }
    if (record?.phase === 'building')
        return 'Campamento en preparación.';
    if (record?.phase === 'cleaning')
        return 'Visita terminada.';
}
export function smithBusy() { return busy || fault || !!record && record.phase !== 'idle'; }
export const smithForStar = () => fault || !loaded ? undefined : record;
export function smithCampStatus() { return record && record.phase !== 'idle' ? `${record.phase} · ${record.anchor.x}, ${record.anchor.y}, ${record.anchor.z}${record.visit ? ` · ${Math.max(0, Math.ceil((record.visit.endsAt - Date.now()) / 60000))} min restantes` : ' · manual anterior'}` : 'Sin campamento'; }
export function smithSanctuaryAnchor() { return record?.visit && record.phase !== 'idle' ? record.anchor : undefined; }
export function smithBlocksCombat(a, b) { return protectedSmithPair(smithSanctuaryAnchor(), a, b); }
export async function shortSmithVisit(p, exclusions) { requireVenueOperator(p); if (!eventSettings().visits)
    throw Error('[Venue] Activa Visitas del herrero.'); await placeNearPlayer(p, exclusions, { short: true, minutes: 3 }); p.sendMessage('[Venue] Visita de prueba: 3 minutos, 2 forjas por jugador y aviso al quedar 1 minuto.'); }
let recoveryTick = 0, recoveryFailures = 0;
let cleanupTick = 0, cleanupFailures = 0;
function restoreVisit() {
    if (!record || record.phase === 'idle' || busy || fault) return;
    busy = true;
    const current = record, previous = npc;
    load(current.anchor).then(() => {
        // Recheck the visit after waiting for capacity. An expired record
        // must go through cleanup without spawning a fresh merchant.
        if (record !== current || current.phase !== 'open') {
            recoveryTick = recoveryFailures = 0;
            return;
        }
        if ((!current.visit || Date.now() < current.visit.endsAt) &&
            current.cells.every(c => sameOwnedCamp(value(dim().getBlock(c.p)), c.after))) {
            recoverMerchant(current);
        } else {
            current.phase = 'cleaning';
            port.save(current);
        }
        recoveryTick = recoveryFailures = 0;
    }).catch(error => {
        // A loaded area may still have unreadable cells. An entity might
        // also have spawned just before rotation or token setup failed.
        if (npc && npc !== previous) {
            remove(npc);
            npc = previous;
        }
        if (loaded) unload();
        if (fault) { fail(error); return; }
        recoveryFailures++;
        recoveryTick = system.currentTick + Math.min(400, 40 * 2 ** Math.min(recoveryFailures - 1, 4));
        if (recoveryFailures === 1 || recoveryFailures % 10 === 0) fail(error);
    }).finally(() => busy = false);
}
function tick() {
    if (recoveryTick && !busy && !fault && system.currentTick >= recoveryTick) {
        recoveryTick = 0;
        restoreVisit();
        return;
    }
    if (fault || busy || !loaded || !record || record.phase === 'idle' || system.currentTick < cleanupTick)
        return;
    try {
        if (record.visit && ['building', 'open'].includes(record.phase) && Date.now() >= record.visit.endsAt) {
            eventNotice(T.closing);
            clearSmithPreview();
            return;
        }
        if (record.phase === 'building') {
            const players = dim().getPlayers({ location: record.anchor, maxDistance: 9 });
            buildCampSlice(record, { ...port, blockedByPlayer: c => players.some(p => overlaps(p, c)) });
            if (record.phase === 'open') {
                spawnNpc();
                recordVenueEventStart('smith', record.token);
                notify?.(M.placed);
                notify = undefined;
            }
        }
        else if (record.phase === 'open') {
            if (!npc?.isValid) {
                // Respawn through the same guarded path as a recovered visit.
                // Keep the existing deadline and quota when a spawn fails.
                restoreVisit();
                return;
            }
            if (record.visit) {
                const action = visitAction(record.visit, Date.now());
                if (action === 'announce') {
                    record.visit.announced = true;
                    journal.write(record);
                    world.sendMessage(`§f[Venue] El Herrero ha llegado a ${record.anchor.x}, ${record.anchor.y}, ${record.anchor.z}. Estancia: ${Math.round(record.visit.durationMs / 60000)} minutos. Santuario: 15 bloques.`);
                    for (const p of world.getAllPlayers())
                        try {
                            p.playSound('random.anvil_land', { volume: .35, pitch: 1 });
                        }
                        catch { }
                }
                else if (action === 'warn') {
                    record.visit.warned = true;
                    journal.write(record);
                    eventNotice(record.visit.short ? T.shortWarning : T.warning);
                }
            }
        }
        else if (record.phase === 'cleaning') {
            const result = cleanCampSlice(record, port);
            cleanupFailures = cleanupTick = 0;
            if (result.done) {
                waiting = false;
                unload();
                notify?.(M.removed);
                notify = undefined;
            }
            else if (result.waiting && record.next - record.cleaned.length <= 6) {
                // Keep the original container and allow access until the
                // owner empties it. Re-read before each possible restoration.
                cleanupTick = system.currentTick + 100;
                if (waiting) return;
                waiting = true;
                if (notify)
                    notify(M.contents);
                else
                    world.sendMessage(M.contents);
            }
        }
    }
    catch (e) {
        if (fault) {
            fail(e);
            return;
        }
        if (record.phase === 'cleaning') {
            cleanupFailures++;
            cleanupTick = system.currentTick + Math.min(1200, 40 * 2 ** Math.min(cleanupFailures - 1, 5));
            if (cleanupFailures === 1 || cleanupFailures % 10 === 0) fail(e);
            return;
        }
        fail(e);
        if (record.phase === 'building' || record.phase === 'open') {
            record.phase = 'cleaning';
            try { port.save(record); }
            catch (error) { fail(error); }
            finally { removeNpc(); }
        }
    }
}
export function registerSmithPreview() {
    sweep();
    world.setDynamicProperty(C.sessionKey, undefined);
    try {
        record = journal.read();
        if (record && record.phase !== 'idle') {
            const resume = record.visit && record.phase === 'open' && Date.now() < record.visit.endsAt;
            if (!resume) {
                record.phase = 'cleaning';
                journal.write(record);
            }
            restoreVisit();
        }
        else
            unload();
    }
    catch (e) {
        fault = true;
        fail(e);
    }
    world.afterEvents.entityLoad.subscribe(({ entity }) => { if (isSmithPreview(entity))
        system.run(() => { if (entity.isValid && entity.id !== npc?.id)
            remove(entity); }); });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (isSmithPreview(e.hurtEntity)) {
            e.cancel = true;
            return;
        }
        const direct = e.damageSource.damagingEntity;
        const source = direct?.typeId === 'minecraft:player' ? direct : (e.damageSource.damagingProjectile ?? direct)?.getComponent('minecraft:projectile')?.owner;
        if (source && smithBlocksCombat(source, e.hurtEntity))
            e.cancel = true;
    });
    world.beforeEvents.playerBreakBlock.subscribe(e => { if (protectedPoint(e.block.location, e.block.dimension.id))
        e.cancel = true; });
    world.beforeEvents.itemUse.subscribe(e => {
        // Impide iniciar focos de daño/fluido y pesca dentro del santuario; no toca armas ni su forja.
        if (inSmithSanctuary(smithSanctuaryAnchor(), e.source) && /^(minecraft:)(lava_bucket|water_bucket|flint_and_steel|fire_charge|fishing_rod|splash_potion|lingering_potion)$/.test(e.itemStack.typeId))
            e.cancel = true;
    });
    world.beforeEvents.playerInteractWithBlock.subscribe(e => {
        if (record?.visit && record.phase !== 'idle' && e.block.dimension.id === 'minecraft:overworld' && Math.abs(e.block.location.x - record.anchor.x) <= 16 && Math.abs(e.block.location.z - record.anchor.z) <= 16 && Math.abs(e.block.location.y - record.anchor.y) <= 5 && e.itemStack && /piston|lava_bucket|water_bucket|flint_and_steel|fire_charge/.test(e.itemStack.typeId)) {
            e.cancel = true;
            return;
        }
        if (protectedPoint(e.block.location, e.block.dimension.id) && !(waiting && record?.phase === 'cleaning' && e.block.getComponent('minecraft:inventory')))
            e.cancel = true;
    });
    world.beforeEvents.explosion.subscribe(e => {
        if (!record || record.phase === 'idle' || e.dimension.id !== 'minecraft:overworld')
            return;
        const blocks = e.getImpactedBlocks(), kept = blocks.filter(b => !protectedPoint(b.location, b.dimension.id));
        if (kept.length !== blocks.length)
            e.setImpactedBlocks(kept);
    });
    system.runInterval(tick, 1);
    const entered = new Set();
    world.afterEvents.playerLeave.subscribe(e => entered.delete(e.playerId));
    system.runInterval(() => {
        const anchor = smithSanctuaryAnchor();
        if (!anchor) {
            entered.clear();
            return;
        }
        for (const p of tickPlayers()) {
            const inside = inSmithSanctuary(anchor, p);
            if (inside && !entered.has(p.id)) {
                p.sendMessage(T.sanctuary);
                entered.add(p.id);
            }
            else if (!inside)
                entered.delete(p.id);
        }
        // Proyectiles de jugadores y anzuelos no atraviesan el santuario. Consulta acotada.
        for (const e of dim().getEntities({ location: anchor, maxDistance: V.radius + 3, closest: 64 }))
            try {
                const owner = e.getComponent('minecraft:projectile')?.owner;
                if (e.typeId === 'minecraft:fishing_hook' || owner?.typeId === 'minecraft:player')
                    if (inSmithSanctuary(anchor, e))
                        e.remove();
            }
            catch { }
    }, 2);
}
