import { journalStartup } from './JournalStartup.js';
import { currentVenueSlot, nextVenueSlot, createVenueArea, venueAreaReady } from './AreaRecovery.js';
import { actionBar } from './ActionBar.js';
import { isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { checkPreviewPlayer, confirmPlacement, coords, outline } from './PlacementPreview.js';
import { riftTrialMenu } from './RiftTrialMenu.js';
import { registerTrialBooks } from './RiftBookTrial.js';
import { retireLegacyTrialChests } from './RiftTrialChestRetirement.js';
import { RIFT_EXPLORATION_CHESTS, RIFT_SEAL_SWITCH, RIFT_SEAL_DOOR, RIFT_HERALD_GATE_Z } from '../config/RiftFootprint.js';
import { bindRiftActivity, bindRiftSneak } from '../core/RiftActivity.js';
import { world, system, Player, BlockTypes, BlockVolume, StructureSaveMode, Direction, GameMode, EasingType } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { requireVenueOperator } from './Permissions.js';
import { showForm } from './Forms.js';
import { MSG } from '../config/Messages.js';
import { readGuarded, writeConfirmed } from '../core/Persistence.js';
import { journalTime } from '../core/JournalPages.js';
import { recordVenueEventStart } from './RecentVenueEvents.js';
import { onRiftReturnPad, withinRepairRadius, VOID_RIFT_CONFIG as C, offset, contains, chamberBounds, surfaceBounds, landing, floorCenter, candidates, surveyRiftSurface, findRiftExit } from '../core/RiftLayout.js';
import { createRiftWave, enterRiftWave, startRiftWave, tickRiftWave, clearRiftWave, registerRiftWave, recordHeraldDeath, RIFT_WAVE } from './RiftWave.js';
import { cameraLease, claimVenueCamera, followsCamera, releaseVenueCamera, showCameraExitHint } from './VenueCamera.js';
import { HERALD_ENTRANCE as entrance } from '../config/HeraldEntrance.js';
import { giveKineticTestBoots } from './KineticLeap.js';
import { qualifies, registerRiftParticipation } from './RiftParticipation.js';
import { openRiftChest, closeRiftChest, forgetRiftChest } from './RiftChest.js';
import { recoverPendingRiftLoot } from './RiftLoot.js';
import { eventNotice } from './EventNotice.js';
let active, working = false, fault = false;
let checkingVisits = false;
const deferredVisits = new WeakMap();
const dim = () => world.getDimension('overworld');
const inWorld = (id) => id === 'minecraft:overworld';
const manager = () => world.structureManager;
const backup = (r, part) => 'warland_venue:backup_' + r.id + '_' + part;
const say = (message) => eventNotice('[Grieta] ' + message);
const pause = () => new Promise(res => system.run(res));
function save(r) { writeConfirmed(world, C.journal, JSON.stringify(r)); }
export function riftJournalStatus(now = Date.now()) {
    if (fault)
        return 'Estado no disponible.';
    if (active?.phase === 'open')
        return now >= active.ends ? 'Fisura cerrándose.' : 'Fisura abierta. Cierre en ' + journalTime(active.ends, now) + '.';
    if (active?.phase === 'reward')
        return now >= active.ends ? 'Regreso en curso.' : 'Reparto de botín. Regreso en ' + journalTime(active.ends, now) + '.';
    if (active)
        return active.phase === 'building' || active.phase === 'saving' ? 'Apertura en curso.' : 'Fisura cerrándose.';
    if (working)
        return 'Buscando una parcela.';
}
export const riftBusy = () => working || !!active || fault;
export const riftForStar = () => fault ? undefined : active;
const inside = (p) => !!active && contains(p, chamberBounds(active.s));
function protectedBlock(b) { return inWorld(b.dimension.id) && !!active && (inside(b.location) || contains(b.location, surfaceBounds(active.s, active.band))); }
export function riftBlocksCombat(target, source) {
    return target instanceof Player && source instanceof Player && inWorld(target.dimension.id) &&
        (inside(target.location) || inWorld(source.dimension.id) && inside(source.location));
}
const closeBackoff = new WeakMap();
function unload() {
    const m = world.tickingAreaManager;
    if (m.hasTickingArea(currentVenueSlot(C.area)))
        m.removeTickingArea(currentVenueSlot(C.area));
}
async function load(s, searching = false) {
    const m = world.tickingAreaManager;
    const slot = nextVenueSlot(m, C.area);
    if (!venueAreaReady(m, slot)) {
        const b = chamberBounds(s), options = { dimension: dim(), from: b.min, to: { ...b.max, y: Math.max(70, s.y + 4) } };
        if (!m.hasCapacity(options)) {
            if (searching)
                return false;
            throw Error('Sin capacidad para cargar la cámara.');
        }
        await createVenueArea(m, slot, options);
    }
    await pause();
    return true;
}
let storageCandidates;
function storedBlock(bounds) {
    const d = dim(), volume = new BlockVolume(bounds.min, bounds.max);
    // Native filtering skips ordinary vanilla terrain, including all colours of wool.
    // For custom blocks inspect the actual component instead of rejecting the namespace.
    const types = storageCandidates ??= BlockTypes.getAll().map(b => b.id).filter(id => isProtectedTerrainBlock(id) || !id.startsWith('minecraft:'));
    const filter = { includeTypes: types };
    if (!d.containsBlock(volume, filter))
        return;
    for (const position of d.getBlocks(volume, filter).getBlockLocationIterator()) {
        const block = d.getBlock(position);
        if (!block)
            throw Error('Chunk no disponible durante la inspección.');
        if (isProtectedTerrainBlock(block.typeId) || block.getComponent('minecraft:inventory'))
            return block;
    }
}
function clearOfPlayers(s, band) {
    const cb = chamberBounds(s), sb = surfaceBounds(s, band);
    return dim().getPlayers().every(p => !contains(p.location, cb, 1) && !contains(p.location, sb, 1));
}
function support(x, z) {
    const d = dim(), top = d.getTopmostBlock({ x, z });
    if (!top || top.y + 3 >= d.heightRange.max)
        return;
    return d.getBlockFromRay({ x: x + .5, y: top.y + 1.5, z: z + .5 }, { x: 0, y: -1, z: 0 }, { includeLiquidBlocks: true, includePassableBlocks: false, maxDistance: 16 })?.block;
}
function ground(x, z) {
    const base = support(x, z);
    return base && offset(base.location, 0, 1, 0);
}
const hazardousExit = new Set(['minecraft:powder_snow', 'minecraft:magma', 'minecraft:cactus', 'minecraft:fire', 'minecraft:soul_fire',
    'minecraft:sweet_berry_bush', 'minecraft:wither_rose', 'minecraft:pointed_dripstone', 'minecraft:portal', 'minecraft:end_portal']);
function exitGround(x, z) {
    const b = support(x, z);
    if (!b || b.isLiquid || hazardousExit.has(b.typeId) || isProtectedTerrainBlock(b.typeId) || b.getComponent('minecraft:inventory'))
        return;
    const feet = b.above(), head = b.above(2);
    if (!feet || !head || feet.isLiquid || head.isLiquid || hazardousExit.has(feet.typeId) || hazardousExit.has(head.typeId))
        return;
    return feet.location;
}
const siteRejection = {
    ground: 'suelo o altura inadecuados', relief: 'desnivel o huecos en la fisura', exit: 'sin salida segura',
    occupied: 'jugadores o entidades en la zona', surface: 'contenedor en superficie',
    chamber: 'contenedor bajo tierra', excluded: 'zona excluida', capacity: 'sin capacidad para cargar la parcela',
};
// Read-only probe. The caller pins the chamber chunks before checking the whole volume.
export function inspectRiftSite(x, z, blocked) {
    const center = ground(x, z), d = dim();
    if (!center)
        return 'ground';
    const survey = surveyRiftSurface(center, ground);
    if (!survey)
        return 'relief';
    const { s, band } = survey;
    if (s.y < 8 || s.y + band.above >= d.heightRange.max)
        return 'ground';
    const exit = findRiftExit(s, exitGround);
    if (!exit)
        return 'exit';
    if (!clearOfPlayers(s, band))
        return 'occupied';
    const c = chamberBounds(s);
    for (const [reason, bounds] of [['surface', surfaceBounds(s, band)], ['chamber', c]]) {
        const storage = storedBlock(bounds);
        if (storage) {
            blocked?.(storage);
            return reason;
        }
    }
    if (d.getEntities({ location: c.min, volume: { x: 32, y: 25, z: 37 } }).length)
        return 'occupied';
    return { ...survey, exit };
}
function build(r, columns) {
    const d = dim(), b = surfaceBounds(r.s), y = r.s.y;
    // Survey, both backups and placement happen synchronously in the same tick.
    for (const { x: i, z: j, y: height } of columns) {
        for (let k = height; k < y; k++)
            d.setBlockType({ x: i, y: k, z: j }, k === y - 1 ? 'minecraft:grass_block' : 'minecraft:dirt');
        // Clear the footprint above the landing plane, including tall surface vegetation.
        for (let k = Math.max(y + 2, height + 1); k >= y; k--) {
            const block = d.getBlock({ x: i, y: k, z: j });
            if (block && !block.isAir)
                block.setType('minecraft:air');
        }
    }
    manager().place(C.structures.chamber, d, chamberBounds(r.s).min, { includeEntities: false });
    manager().place(C.structures.surface, d, b.min, { includeEntities: false });
}
// Only emit at occupied scenes. Cosmetic failures must never close a live visit.
const wispOrigins = [[-3.2, 1.06], [-1.1, .32], [.55, -.70], [2.85, -1.08], [1.53, .49], [-2, 0]];
let warnedPresentation = false;
function present(effect) {
    try {
        effect();
    }
    catch (error) {
        if (!warnedPresentation) {
            warnedPresentation = true;
            console.warn('[Venue/grieta/presentación] ' + String(error));
        }
    }
}
function releaseEntrance(p) {
    if (!p.isValid)
        return;
    const lease = cameraLease(p);
    if (lease?.source === 'herald')
        releaseVenueCamera(p, lease);
}
function showEntrance(p, r) {
    const lease = claimVenueCamera(p, 'herald', r.id, Date.now() + entrance.end * 50);
    if (!lease)
        return;
    const c = floorCenter(r.s), z = RIFT_HERALD_GATE_Z;
    try {
        // Three-quarter angle keeps the tip visible against the stone face.
        p.camera.setCamera('minecraft:free', { location: offset(c, 2.4, 2.35, z + 5.8), facingLocation: offset(c, .15, 1.8, z + 1) });
        showCameraExitHint(p);
        system.runTimeout(() => present(() => {
            if (active === r && r.phase === 'open' && followsCamera(p, lease))
                p.camera.setCamera('minecraft:free', { location: offset(c, 2.8, 2.35, z + 7.4),
                    facingLocation: offset(c, .5, 1.65, z + entrance.landingFromGate),
                    easeOptions: { easeTime: (entrance.end - entrance.breach - 5) / 20, easeType: EasingType.InOutSine } });
        }), entrance.breach);
    }
    catch (error) {
        releaseVenueCamera(p, lease);
        throw error;
    }
    finally {
        system.runTimeout(() => {
            if (p.isValid)
                present(() => releaseVenueCamera(p, lease));
        }, entrance.end);
    }
}
const nextPortalPulse = new Map();
function soundPortal(r, online) {
    const source = offset(r.s, 0, -.4, 0);
    for (const player of online) {
        const at = player.location;
        if (Math.hypot(at.x - source.x, at.y - source.y, at.z - source.z) > 24)
            continue;
        if (system.currentTick < (nextPortalPulse.get(player.id) ?? 0))
            continue;
        player.playSound('warland_venue.rift_pulse', { location: source, volume: .9 });
        nextPortalPulse.set(player.id, system.currentTick + 80);
    }
}
function ambience(r, online, step) {
    soundPortal(r, online);
    if (online.some(p => contains(p.location, surfaceBounds(r.s), 18))) {
        const [x, z] = wispOrigins[step % wispOrigins.length];
        dim().spawnParticle('warland_venue:rift_wisp', offset(r.s, x, -.45, z));
    }
    if (online.some(p => inside(p.location))) {
        const angle = step * Math.PI / 5;
        const pos = offset(floorCenter(r.s), 1.15 * Math.cos(angle), 4 + .5 * Math.sin(angle * 2), -1 + 1.15 * Math.sin(angle));
        dim().spawnParticle('warland_venue:core_glint', pos);
        if (step % 18 === 0)
            dim().playSound('chime.amethyst_block', pos, { volume: .55, pitch: .94 });
    }
}
function isLatch(b, r) {
    if (b.typeId !== 'minecraft:stone_button' || !inWorld(b.dimension.id))
        return false;
    const at = offset(floorCenter(r.s), ...RIFT_SEAL_SWITCH);
    return b.x === at.x && b.y === at.y && b.z === at.z;
}
function revealSeal(center) {
    const base = offset(center, ...RIFT_SEAL_DOOR), d = dim();
    const lower = d.getBlock(base), upper = lower?.above();
    if (!lower || !upper)
        return;
    const seam = 'minecraft:cracked_deepslate_bricks';
    if (![lower, upper].every(b => b.isAir || b.typeId === seam) || lower.isAir && upper.isAir)
        return;
    lower.setType('minecraft:air');
    upper.setType('minecraft:air');
    present(() => d.playSound('tile.piston.out', base, { volume: .9, pitch: .72 }));
}
function ticket(p) {
    return readGuarded('Grieta/boleto', () => {
        const t = p.getDynamicProperty(C.returnKey);
        if (t === undefined)
            return undefined;
        if (typeof t !== 'string')
            throw Error('Boleto incompatible');
        const v = JSON.parse(t);
        if (v === null)
            return undefined;
        const point = (q) => !!q && typeof q === 'object' && ['x', 'y', 'z'].every(k => Number.isFinite(q[k]));
        if (!v || typeof v !== 'object' || !point(v.s) || !point(v.exit) || typeof v.id !== 'string')
            throw Error('Boleto no válido');
        // Only a generated exit may be used. Keep unreadable tickets for review.
        const { s, exit } = v;
        if (!v.id || ![s.x, s.y, s.z, exit.y].every(Number.isSafeInteger) || s.y < 8 || s.y >= dim().heightRange.max ||
            !findRiftExit(s, (x, z) => x + .5 === exit.x && z + .5 === exit.z ? { x, y: exit.y, z } : undefined))
            throw Error('Salida del boleto no válida');
        return v;
    });
}
// Last resort for a visitor buried by a restored backup. Never move terrain.
function restoredExit(p, site, localGround, travel) {
    if (fault || active?.id === site.id || (active && contains(p.location, chamberBounds(active.s), 1)))
        return false;
    const d = dim(), x = Math.floor(p.location.x), y = Math.floor(p.location.y), z = Math.floor(p.location.z);
    const surface = localGround(x, z);
    if (!surface || Math.abs(surface.y - site.s.y) > 4)
        return false;
    return (d.getBlock({ x, y, z })?.isSolid || d.getBlock({ x, y: y + 1, z })?.isSolid) &&
        d.getBlock(offset(surface, 0, -1, 0))?.isSolid && d.getBlock(surface)?.isAir &&
        d.getBlock(offset(surface, 0, 1, 0))?.isAir && travel(offset(surface, .5, 0, .5));
}
function returnPlayer(p, site, reconnect = false) {
    if (!reconnect) {
        present(() => closeRiftChest(p));
        present(() => releaseEntrance(p));
    }
    const d = dim();
    const localGround = (x, z) => {
        try { return d.isChunkLoaded({ x, y: site.s.y, z }) ? exitGround(x, z) : undefined; }
        catch { return undefined; } // An adjacent chunk can unload during the probe.
    };
    const exit = site.exit, recorded = localGround(Math.floor(exit.x), Math.floor(exit.z));
    const travel = (to) => {
        if (reconnect && active && active.id !== site.id && contains(to, surfaceBounds(active.s, active.band), 1))
            return false;
        return p.tryTeleport(to, { dimension: d, checkForBlocks: true });
    };
    const returned = recorded && Math.abs(recorded.y - site.s.y) <= 4 && travel(offset(recorded, .5, 0, .5));
    if (!returned && !findRiftExit(site.s, localGround, travel) &&
        !(reconnect && restoredExit(p, site, localGround, travel)))
        throw Error('La salida está obstruida.');
    p.setDynamicProperty(C.returnKey, undefined);
}
const retryVisitors = new WeakMap();
function insideOldRoom(p, t) {
    return inWorld(p.dimension.id) && contains(p.location, chamberBounds(t.s), 1);
}
function shouldLeave(t) {
    return active?.id !== t.id || !visitOpen(active) || Date.now() >= active.ends;
}
function waitingVisitor(p) {
    const pending = retryVisitors.get(p);
    if (!pending || !p.isValid || !insideOldRoom(p, pending.site) || !shouldLeave(pending.site) ||
        p.getComponent('minecraft:health')?.currentValue <= 0)
        return;
    const rt = ticket(p);
    if (rt.ok && rt.value && JSON.stringify(rt.value) === pending.key)
        return pending;
}
function scheduleExit(p, pending) {
    if (pending.scheduled) return;
    pending.scheduled = true;
    system.runTimeout(() => {
        if (retryVisitors.get(p) !== pending) return;
        pending.scheduled = false;
        if (!waitingVisitor(p)) {
            retryVisitors.delete(p);
            return;
        }
        resumeVisitor(p, pending.site, pending);
    }, pending.attempts <= 10 ? 4 : 40);
}
function resumeVisitor(p, site, pending) {
    try {
        returnPlayer(p, site, true);
        retryVisitors.delete(p);
    }
    catch (error) {
        if (!pending) {
            pending = { site, key: JSON.stringify(site), attempts: 0, scheduled: false };
            retryVisitors.set(p, pending);
            present(() => actionBar(p, 'exit', 'Buscando una salida segura…'));
        }
        // After the initial burst only renewed suffocation or a fresh spawn wakes us.
        if (++pending.attempts <= 16)
            scheduleExit(p, pending);
        else if (pending.attempts === 17)
            report(error);
    }
}
function restoreVisit(p, spawned) {
    if (checkingVisits) {
        deferredVisits.set(p, spawned || deferredVisits.get(p) === true);
        return;
    }
    if (!p.isValid || p.getComponent('minecraft:health')?.currentValue <= 0)
        return;
    const rt = ticket(p);
    if (!rt.ok) {
        p.sendMessage(MSG.riftTicketUnreadable);
        return;
    }
    const t = rt.value;
    if (!t) return;
    if (!insideOldRoom(p, t)) {
        // Only a real respawn is enough to discard a visitor's ticket here.
        if (spawned) p.setDynamicProperty(C.returnKey, undefined);
        return;
    }
    if (shouldLeave(t) && !waitingVisitor(p)) {
        present(() => closeRiftChest(p));
        resumeVisitor(p, t);
    }
}
function recoverLoot(p) {
    try {
        const result = recoverPendingRiftLoot(p);
        if (result)
            p.sendMessage('[Grieta] ' + result.message);
    }
    catch (error) {
        report(error);
    }
}
const visitOpen = (r) => r.phase === 'open' || r.phase === 'reward';
const rewardChest = (r) => offset(floorCenter(r.s), 0, 1, 1);
function prepareRewardChest(r) {
    clearRiftWave(dim(), floorCenter(r.s), r.id, true);
    const at = rewardChest(r);
    const chest = dim().getBlock(at);
    if (!chest)
        throw Error('No se pudo cargar la grada del cofre.');
    if (chest.typeId !== 'minecraft:chest')
        chest.setType('minecraft:chest');
}
function startRewards(r, players) {
    r.phase = 'reward';
    r.ends = Date.now() + C.rewardSeconds * 1000;
    save(r);
    prepareRewardChest(r);
    say((r.wave.heraldKilled ? 'Heraldo derrotado.' : 'Purificación completada.') +
        ' Cofre Astral Sellado junto al cristal. Regreso en ' + C.rewardSeconds + ' s.');
    for (const p of players)
        present(() => p.sendMessage(qualifies(r, p)
            ? '[Grieta] Toca el cofre junto al cristal para recoger tu botín personal.'
            : '[Grieta] Este cofre requiere ' + C.participationMinDamage + ' PV de daño a enemigos de la grieta.'));
}
function enter(p, r) {
    if (active !== r || !visitOpen(r) || !inWorld(p.dimension.id) || !contains(p.location, surfaceBounds(r.s), 5))
        return;
    if (r.phase === 'reward' && (!qualifies(r, p) || Date.now() >= r.ends))
        return;
    writeConfirmed(p, C.returnKey, JSON.stringify({ id: r.id, exit: r.exit, s: r.s }));
    if (!p.tryTeleport(landing(r.s), { dimension: dim(), facingLocation: offset(floorCenter(r.s), 0, 3, -1), checkForBlocks: true })) {
        p.setDynamicProperty(C.returnKey, undefined);
        p.sendMessage('[Grieta] Entrada obstruida.');
        return;
    }
    if (r.phase === 'reward') {
        p.sendMessage('[Grieta] El cofre personal está junto al cristal.');
        return;
    }
    enterRiftWave(r.wave);
    save(r);
    present(() => p.playSound('warland_venue.rift_cross', { volume: .75 }));
    p.sendMessage('[Grieta] Estás en la galería. Para salir, vuelve a esta plataforma y agáchate. Toca el cristal para adelantar la oleada. Durante la defensa, agáchate junto al cristal para repararlo.');
}
function finish(r) {
    const d = dim();
    if (r.phase === 'building' || visitOpen(r)) {
        r.phase = 'closing';
        save(r);
    }
    if (r.phase === 'closing') {
        for (const p of world.getAllPlayers())
            if (cameraLease(p)?.value === r.id)
                present(() => releaseEntrance(p));
        for (const p of d.getPlayers())
            if (inside(p.location) || contains(p.location, surfaceBounds(r.s, r.band), 1))
                returnPlayer(p, r);
        // A partial backup must never trigger a partial terrain rewrite.
        // Evacuation above stays available even when restoration must wait.
        const c = chamberBounds(r.s);
        const parts = [['chamber', c], ['surface', surfaceBounds(r.s, r.band)]].map(([key, bounds]) => {
            const structure = manager().get(backup(r, key));
            if (!structure)
                throw Error('Falta el respaldo ' + key);
            return { structure, bounds };
        });
        clearRiftWave(d, floorCenter(r.s), r.id);
        for (const e of d.getEntities({ location: c.min, volume: { x: 32, y: 25, z: 37 } }))
            if (!(e instanceof Player))
                e.teleport(r.exit);
        for (const { structure, bounds } of parts)
            manager().place(structure, d, bounds.min, { includeEntities: false });
        r.phase = 'discard';
        save(r);
    }
    // saving is before the first write to terrain; discard is after both restorations.
    for (const key of ['chamber', 'surface'])
        if (manager().get(backup(r, key)))
            manager().delete(backup(r, key));
    unload();
    world.setDynamicProperty(C.journal, undefined);
    active = undefined;
    nextPortalPulse.clear();
}
let available = () => false, excluded = () => true;
export async function openRift(p, mode = 'all') {
    return placeRift(p, mode, () => requireVenueOperator(p), true);
}
export async function openScheduledRift(p, current) {
    return placeRift(p, 'all', () => {
        if (!current())
            throw Error('Cambió la programación de la grieta.');
    }, false);
}
function inspectFixedRift(x, z) {
    let detail = '';
    const site = inspectRiftSite(x, z, b => { detail = ' · ' + b.typeId + ' en ' + coords(b.location); });
    if (typeof site === 'string')
        throw Error('[Grieta] Parcela rechazada: ' + siteRejection[site] + detail + '.');
    return site;
}
function samePoint(a, b) { return a.x === b.x && a.y === b.y && a.z === b.z; }
export async function inspectPreviewRift(p) {
    requireVenueOperator(p);
    if (!inWorld(p.dimension.id))
        throw Error('Abre la grieta desde el Overworld.');
    if (riftBusy() || !available())
        throw Error('Termina primero el evento o la búsqueda en curso.');
    const sites = candidates(p.location, p.getViewDirection());
    working = true;
    try {
        let firstIssue = '';
        for (const point of sites) {
            checkPreviewPlayer(p, point);
            if (!available())
                throw Error('[Grieta] La parcela dejó de estar disponible.');
            if (excluded(point)) {
                firstIssue ||= 'zona excluida';
                continue;
            }
            if (!await load(point, true))
                throw Error('[Grieta] Sin capacidad para cargar la parcela.');
            checkPreviewPlayer(p, point);
            let detail = '';
            const site = inspectRiftSite(point.x, point.z, b => { detail = ' · ' + b.typeId + ' en ' + coords(b.location); });
            if (typeof site === 'string') {
                firstIssue ||= siteRejection[site] + detail;
                unload();
                continue;
            }
            const bounds = surfaceBounds(site.s);
            const edge = outline(bounds.min, bounds.max, (x, z) => Math.max(site.s.y, (dim().getTopmostBlock({ x, z })?.y ?? site.s.y - 1) + 1));
            return { site, edge };
        }
        throw Error('[Grieta] Sin parcela cercana. Primer motivo: ' + firstIssue + '.');
    }
    finally {
        unload();
        working = false;
    }
}
export async function openPreviewedRift(p, site) {
    return placeRift(p, 'all', () => checkPreviewPlayer(p, site.s), false, site);
}
async function previewRiftParcel(p) {
    const { site, edge } = await inspectPreviewRift(p);
    if (await confirmPlacement(p, 'Parcela de la grieta', site.s, edge, site.exit))
        await openPreviewedRift(p, site);
}
async function placeRift(p, mode, authorize, notifySearch, fixed) {
    const checkOrigin = () => {
        authorize();
        if (!p.isValid || !inWorld(p.dimension.id))
            throw Error('Abre la grieta desde el Overworld.');
    };
    checkOrigin();
    if (riftBusy() || !available())
        throw Error('Termina primero el evento o la búsqueda en curso.');
    working = true;
    try {
        if (notifySearch)
            p.sendMessage('[Grieta] Buscando una superficie despejada cerca de ti…');
        const rejected = new Map();
        const reject = (reason) => rejected.set(reason, (rejected.get(reason) ?? 0) + 1);
        const sites = fixed ? [fixed.s] : candidates(p.location, p.getViewDirection());
        for (const [index, point] of sites.entries()) {
            if (index > 0 && index % 4 === 0)
                await pause();
            checkOrigin();
            if (excluded(point)) {
                reject('excluded');
                continue;
            }
            // An already-loaded unsuitable centre needs no temporary ticking area.
            if (!fixed && dim().isChunkLoaded(point) && !ground(point.x, point.z)) {
                reject('ground');
                continue;
            }
            if (!await load(point, true)) {
                reject('capacity');
                continue;
            }
            const site = fixed ? inspectFixedRift(point.x, point.z) : inspectRiftSite(point.x, point.z);
            if (typeof site === 'string') {
                reject(site);
                unload();
                continue;
            }
            if (fixed && (!samePoint(fixed.s, site.s) || !samePoint(fixed.exit, site.exit) || site.columns.some((c, i) => c.y !== fixed.columns[i]?.y)))
                throw Error('[Grieta] Cambió el relieve o la salida. Previsualiza la parcela otra vez.');
            checkOrigin();
            if (!available())
                throw Error('Cambió la disponibilidad durante la búsqueda. Inténtalo de nuevo.');
            if (excluded(site.s)) {
                reject('excluded');
                unload();
                continue;
            }
            const r = { s: site.s, band: site.band, exit: site.exit, id: Date.now().toString(36), phase: 'saving', ends: Date.now() + C.maxEventDurationMinutes * 60000, wave: createRiftWave(mode) };
            save(r);
            active = r;
            const m = manager(), d = dim();
            for (const [key, b] of [['chamber', chamberBounds(r.s)], ['surface', surfaceBounds(r.s, r.band)]]) {
                m.createFromWorld(backup(r, key), d, b.min, b.max, { includeEntities: false, saveMode: StructureSaveMode.World });
            }
            r.phase = 'building';
            save(r);
            build(r, site.columns);
            r.phase = 'open';
            save(r);
            recordVenueEventStart('rift', r.id);
            say('Abierta en ' + [r.s.x, r.s.y, r.s.z].join(', ') + '. Baja al centro de la fisura para entrar.');
            return;
        }
        const summary = [...rejected].sort((a, b) => b[1] - a[1]).map(([reason, count]) => siteRejection[reason] + ' (' + count + ')').join(', ');
        throw Error('Sin parcela despejada. Motivos: ' + summary + '. Prueba desde otra zona.');
    }
    catch (e) {
        if (active)
            finish(active);
        else
            unload();
        throw e;
    }
    finally {
        working = false;
    }
}
async function closeRift(p) {
    requireVenueOperator(p);
    if (!active || working)
        throw Error('La grieta está ocupada o cerrada.');
    working = true;
    try {
        await load(active.s);
        finish(active);
        say('Grieta cerrada. Terreno restaurado.');
    }
    finally {
        working = false;
    }
}
export async function riftMenu(p, back) {
    requireVenueOperator(p);
    const current = active, form = new ActionFormData().title('WL / Grietas del Vacío');
    const actions = [];
    const add = (label, action) => { form.button(label); actions.push(action); };
    const checkSession = () => { if (active !== current)
        throw Error('El estado de la grieta cambió. Abre de nuevo el menú.'); };
    if (current) {
        form.body('Activa en ' + [current.s.x, current.s.y, current.s.z].join(', '));
        add('Cerrar y restaurar', async () => { checkSession(); await closeRift(p); });
    }
    else {
        add('Abrir grieta cerca de mí', async () => { checkSession(); await openRift(p); });
        add('Previsualizar aquí', async () => { checkSession(); await previewRiftParcel(p); });
        add('Ensayar oleadas', async () => {
            const modes = [['first', 'Oleada 1'], ['second', 'Oleada 2'], ['third', 'Oleada 3'], ['fourth', 'Heraldo · oleada 4'], ['firstThree', 'Recorrido · oleadas 1–3']];
            const trial = new ActionFormData().title('WL / Ensayar oleadas');
            for (const [, label] of modes)
                trial.button(label);
            trial.button('Volver');
            const r = await showForm(p, trial);
            if (!r || r.canceled || r.selection === undefined)
                return;
            requireVenueOperator(p);
            if (r.selection === modes.length)
                return riftMenu(p, back);
            const mode = modes[r.selection]?.[0];
            if (mode) {
                checkSession();
                await openRift(p, mode);
            }
        });
    }
    add('Libros de Warland', () => riftTrialMenu(p));
    add('Recibir botas de prueba', () => { giveKineticTestBoots(p); });
    if (back)
        add('Volver', back);
    const r = await showForm(p, form);
    if (!r || r.canceled || r.selection === undefined)
        return;
    requireVenueOperator(p);
    await actions[r.selection]?.();
}
function report(e) { console.warn('[Venue/grieta] ' + String(e)); }
const adjacent = { [Direction.Up]: [0, 1, 0], [Direction.Down]: [0, -1, 0], [Direction.North]: [0, 0, -1], [Direction.South]: [0, 0, 1], [Direction.East]: [1, 0, 0], [Direction.West]: [-1, 0, 0] };
function releaseDeferredVisits() {
    if (!checkingVisits) return;
    checkingVisits = false;
    const players = world.getAllPlayers();
    for (const p of players) {
        if (!deferredVisits.has(p)) continue;
        const spawned = deferredVisits.get(p);
        deferredVisits.delete(p);
        system.run(() => restoreVisit(p, spawned));
    }
}
function readRiftStartup() {
    const raw = world.getDynamicProperty(C.journal);
    if (raw === undefined) return;
    const r = typeof raw === 'string' && JSON.parse(raw);
    const point = p => p && [p.x, p.y, p.z].every(Number.isFinite);
    if (!point(r?.s) || !point(r.exit) || typeof r.id !== 'string' || !r.id ||
        !['saving', 'building', 'open', 'reward', 'closing', 'discard'].includes(r.phase))
        throw Error('Diario de grieta incompatible.');
    if (r.band !== undefined && (!r.band || !Number.isInteger(r.band.below) || !Number.isInteger(r.band.above) ||
        r.band.below < 3 || r.band.below > 7 || r.band.above < 3 || r.band.above > 8))
        throw Error('Límites de respaldo de grieta incompatibles.');
    // A failed confirmation may already have committed. Read the persisted
    // phase again on retry instead of writing an old snapshot twice.
    if (r.phase === 'open' || (r.phase === 'reward' && !(Number.isFinite(r.ends) && Date.now() < r.ends))) {
        r.phase = 'closing';
        save(r);
    }
    return r;
}
function resumeRift(r) {
    active = r;
    fault = false;
    releaseDeferredVisits();
    if (!r) {
        try { unload(); } catch (error) { report(error); }
        return;
    }
    if (r.phase !== 'reward') return;
    working = true;
    const close = () => {
        r.phase = 'closing';
        try { save(r); } catch (error) { report(error); }
    };
    void load(r.s).then(() => {
        if (active !== r || r.phase !== 'reward') return;
        if (Date.now() >= r.ends) close();
        else prepareRewardChest(r);
    }).catch(error => {
        report(error);
        if (active === r && r.phase === 'reward') close();
    }).finally(() => { working = false; });
}
export function registerVoidRift(isAvailable, isExcluded) {
    available = isAvailable;
    excluded = isExcluded;
    bindRiftActivity(riftBusy, riftBlocksCombat);
    journalStartup(readRiftStartup, resumeRift, (error, retrying) => {
        if (!fault || !retrying) report(error);
        fault = true;
        if (retrying) checkingVisits = true;
        else releaseDeferredVisits();
    });
    // BDS projects health using the incoming damage before the Heraldo's group resistance.
    // Capture that pair first so a finishing hit credits only the health actually lost.
    registerRiftParticipation(() => active?.phase === 'open' && active.wave.phase === 'defending' ? active : undefined, save);
    registerRiftWave();
    for (const p of world.getAllPlayers()) {
        present(() => releaseEntrance(p));
        recoverLoot(p);
        // A script reload can leave visitors connected without another spawn event.
        system.run(() => restoreVisit(p, false));
    }
    world.afterEvents.playerDimensionChange.subscribe(({ player }) => present(() => releaseEntrance(player)));
    world.afterEvents.entityHurt.subscribe(({ hurtEntity }) => {
        if (hurtEntity instanceof Player)
            present(() => releaseEntrance(hurtEntity));
    });
    world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
        const r = active;
        if (r?.phase === 'open' && deadEntity.typeId === RIFT_WAVE.herald && recordHeraldDeath(r.wave, deadEntity.id))
            save(r);
    });
    system.afterEvents.scriptEventReceive.subscribe(e => {
        if (e.id === 'warland:spawn_void_rift' && e.sourceEntity instanceof Player && !e.sourceBlock) {
            const p = e.sourceEntity;
            void openRift(p).catch(err => p.sendMessage('[Grieta] ' + String(err)));
        }
    });
    world.beforeEvents.entityHurt.subscribe(e => {
        if (e.damageSource.cause === 'suffocation' && e.hurtEntity instanceof Player) {
            if (checkingVisits) {
                const rt = ticket(e.hurtEntity);
                if (rt.ok && rt.value && insideOldRoom(e.hurtEntity, rt.value)) {
                    e.cancel = true;
                    return;
                }
            }
            const pending = waitingVisitor(e.hurtEntity);
            if (pending) {
                e.cancel = true;
                scheduleExit(e.hurtEntity, pending);
                return;
            }
        }
        if (!active || !(e.hurtEntity instanceof Player))
            return;
        const source = e.damageSource;
        const attacker = source.damagingProjectile?.getComponent('minecraft:projectile')?.owner ?? source.damagingEntity;
        if (riftBlocksCombat(e.hurtEntity, attacker))
            e.cancel = true;
    });
    world.beforeEvents.playerBreakBlock.subscribe(e => { if (protectedBlock(e.block))
        e.cancel = true; });
    world.beforeEvents.explosion.subscribe(e => { if (active)
        e.setImpactedBlocks(e.getImpactedBlocks().filter(b => !protectedBlock(b))); });
    world.afterEvents.buttonPush.subscribe(({ block, source }) => {
        const r = active;
        if (r?.phase === 'open' && source instanceof Player && inside(source.location) && isLatch(block, r))
            revealSeal(floorCenter(r.s));
    });
    world.beforeEvents.playerInteractWithBlock.subscribe(e => {
        const r = active;
        if (!r || !inWorld(e.player.dimension.id))
            return;
        const b = e.block, p = e.player;
        if (r.phase === 'open' && !p.isSneaking && inside(p.location) && isLatch(b, r))
            return;
        const [x, y, z] = adjacent[e.blockFace];
        if (!protectedBlock(b) && !protectedBlock(b.offset({ x, y, z }) ?? b))
            return;
        e.cancel = true;
        if (!e.isFirstEvent || !visitOpen(r))
            return;
        const at = b.location, g = landing(r.s), c = floorCenter(r.s);
        system.run(() => {
            if (!p.isValid || r !== active || !visitOpen(r) || !inWorld(p.dimension.id) || working)
                return;
            const canOpen = () => p.isValid && active === r && visitOpen(r) && !working && Date.now() < r.ends &&
                inWorld(p.dimension.id) && inside(p.location) && p.getGameMode() !== GameMode.Spectator &&
                Math.hypot(p.location.x - at.x - .5, p.location.y - at.y - .5, p.location.z - at.z - .5) <= 7;
            try {
                if (contains(at, surfaceBounds(r.s)) && Math.abs(at.x - r.s.x) <= 4 && Math.abs(at.z - r.s.z) <= 3) {
                    enter(p, r);
                    return;
                }
                if (!inside(p.location))
                    return;
                if (Math.abs(at.x + .5 - g.x) <= 2 && Math.abs(at.z + .5 - g.z) <= 2 && Math.abs(at.y - g.y) <= 2) {
                    returnPlayer(p, r);
                    return;
                }
                if (b.typeId === 'minecraft:chest' && Date.now() < r.ends && p.getGameMode() !== GameMode.Spectator) {
                    for (const type of ['provisions', 'materials']) {
                        const [dx, dy, dz] = RIFT_EXPLORATION_CHESTS[type];
                        if (at.x === c.x + dx && at.y === c.y + dy && at.z === c.z + dz) {
                            void openRiftChest(p, r.id, type, canOpen);
                            return;
                        }
                    }
                }
                if (r.phase === 'reward') {
                    const chest = rewardChest(r);
                    if (at.x !== chest.x || at.y !== chest.y || at.z !== chest.z || Date.now() >= r.ends)
                        return;
                    if (p.getGameMode() === GameMode.Spectator || !qualifies(r, p)) {
                        p.sendMessage('[Grieta] Este cofre requiere ' + C.participationMinDamage + ' PV de daño a enemigos de la grieta.');
                        return;
                    }
                    void openRiftChest(p, r.id, 'altar', () => canOpen() && r.phase === 'reward' && qualifies(r, p));
                    return;
                }
                if (Math.abs(at.x - c.x) <= 3 && Math.abs(at.z - c.z + 1) <= 3 && at.y <= c.y + 5) {
                    startRiftWave(r.wave);
                    save(r);
                    return;
                }
            }
            catch (err) {
                p.sendMessage('[Grieta] ' + String(err));
            }
        });
    });
    registerTrialBooks();
    retireLegacyTrialChests();
    world.beforeEvents.playerInteractWithEntity.subscribe(e => {
        const r = active;
        if (!r || r.phase !== 'open' || e.target.typeId !== 'warland_venue:ancient_crystal' || !inWorld(e.player.dimension.id) || !inside(e.player.location))
            return;
        e.cancel = true;
        system.run(() => { if (active === r && r.phase === 'open') {
            startRiftWave(r.wave);
            save(r);
        } });
    });
    world.afterEvents.playerSpawn.subscribe(({ player: p }) => system.run(() => {
        if (!p.isValid)
            return;
        present(() => releaseEntrance(p));
        recoverLoot(p);
        retryVisitors.delete(p);
        restoreVisit(p, true);
    }));
    let ambienceStep = 0;
    const canLeavePad = new Set();
    const usedPad = new WeakMap();
    bindRiftSneak(p => {
        if (usedPad.get(p) === system.currentTick)
            return true;
        const r = active;
        if (!r || !visitOpen(r) || !inWorld(p.dimension.id) || !inside(p.location))
            return false;
        if (onRiftReturnPad(p.location, landing(r.s)))
            return true;
        const wave = r.wave;
        if (r.phase !== 'open' || wave.phase !== 'defending' || !wave.coreId ||
            (wave.repairSpent ?? 0) >= C.waves.repair.budgetHp)
            return false;
        const core = world.getEntity(wave.coreId);
        if (!core?.isValid || !withinRepairRadius(p.location, core.location))
            return false;
        const hp = core.getComponent('minecraft:health')?.currentValue;
        return hp !== undefined && hp > 0 && hp < RIFT_WAVE.maxHealth;
    });
    world.afterEvents.playerLeave.subscribe(({ playerId }) => { forgetRiftChest(playerId); canLeavePad.delete(playerId); nextPortalPulse.delete(playerId); });
    system.runInterval(() => {
        const r = active;
        if (!r || working || fault)
            return;
        if (!visitOpen(r) || Date.now() >= r.ends) {
            const previous = closeBackoff.get(r);
            if (previous && system.currentTick < previous.next) return;
            working = true;
            void load(r.s).then(() => {
                finish(r);
                closeBackoff.delete(r);
                say('La grieta se ha cerrado.');
            }).catch(error => {
                const count = (previous?.count ?? 0) + 1;
                closeBackoff.set(r, {count, next: system.currentTick + Math.min(1200, 40 * 2 ** Math.min(count - 1, 5))});
                if (count === 1 || count % 10 === 0) report(error);
                // No backup is deleted on failure. Players keep their return
                // record and occupied chunks stay loaded by their occupants.
                try { unload(); } catch (failure) { report(failure); }
            }).finally(() => { working = false; });
            return;
        }
        try {
            const online = dim().getPlayers(), g = landing(r.s);
            for (const p of online) {
                const at = p.location;
                if (Math.abs(at.x - r.s.x) < 3.5 && Math.abs(at.z - r.s.z) < 2.5 && at.y < r.s.y - .3 && at.y >= r.s.y - 3) {
                    canLeavePad.delete(p.id);
                    enter(p, r);
                    continue;
                }
                if (!inside(at) || p.getGameMode() === GameMode.Spectator) {
                    present(() => releaseEntrance(p));
                    if (!inside(at))
                        continue;
                }
                const onPad = onRiftReturnPad(at, g);
                if (!onPad || !p.isSneaking)
                    canLeavePad.add(p.id);
                else if (canLeavePad.delete(p.id)) {
                    usedPad.set(p, system.currentTick);
                    returnPlayer(p, r);
                }
            }
            const players = online.filter(p => inside(p.location) && p.getGameMode() !== GameMode.Spectator);
            present(() => ambience(r, online, ambienceStep++));
            if (r.phase === 'reward') {
                if (players.length && ambienceStep % 2 === 0)
                    present(() => {
                        dim().spawnParticle('warland_venue:core_glint', offset(rewardChest(r), .5, 1.1, .5));
                    });
                const remaining = Math.max(0, Math.ceil((r.ends - Date.now()) / 1000));
                for (const p of players)
                    present(() => actionBar(p, 'exit', 'Cofre Astral Sellado · Regreso en ' + remaining + ' s'));
                return;
            }
            const before = JSON.stringify(r.wave);
            const previousHerald = r.wave.heraldId;
            const result = tickRiftWave(r.wave, dim(), floorCenter(r.s), r.id, players);
            // Persist the terminal wave and its reward deadline in the same journal write.
            if (!result && before !== JSON.stringify(r.wave))
                save(r);
            if (!previousHerald && r.wave.heraldId)
                for (const p of players)
                    present(() => showEntrance(p, r));
            if (result) {
                if (result === 'victory' && r.wave.round === 4) {
                    present(() => {
                        const gem = offset(floorCenter(r.s), 0, 3.5, -1);
                        for (let i = 0; i < 12; i++) {
                            const angle = i * Math.PI / 6;
                            dim().spawnParticle('warland_venue:core_glint', offset(gem, 2 * Math.cos(angle), 0, 2 * Math.sin(angle)));
                        }
                        dim().playSound('chime.amethyst_block', gem, { volume: 1.4, pitch: 1.2 });
                    });
                    startRewards(r, players);
                }
                else {
                    r.phase = 'closing';
                    save(r);
                    say(result === 'victory' ? 'Cristal defendido. Regreso a la superficie.' : 'El cristal colapsó. Regreso a la superficie.');
                }
            }
        }
        catch (e) {
            report(e);
            r.phase = 'closing';
            save(r);
        }
    }, 10);
}
