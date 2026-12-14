import { tickPlayers } from './TickPlayers.js';
import { riftBusy } from '../core/RiftActivity.js';
import { colossiBusy } from '../core/ColossusActivity.js';
import { world, system, BlockTypes, BlockVolume } from '@minecraft/server';
import { eventSettings, saveEventSettings } from './EventSettings.js';
import { countMeteor, smithDue, afterScheduledVisit, eligibleSpecies, speciesLabels } from '../core/EventSchedule.js';
import { smithBusy, createSmithPreview } from './SmithPreview.js';
import { SMITH_VISIT as C, SMITH_VISIT_TEXT as T } from '../config/SmithVisit.js';
import { clearPreviewSite, smithMarginTypes, smithOutsideExclusions, smithSurface } from '../core/SmithPreviewPlacement.js';
import { requireVenueOperator } from './Permissions.js';
let searching = false, cancelled = false, lastTry = 0;
const wait = () => new Promise(resolve => system.runTimeout(resolve, 1));
export const eventSearchBusy = () => searching;
export function cancelSmithSearch() { cancelled = true; }
const dimension = () => world.getDimension('overworld');
function removeArea() { try {
    if (world.tickingAreaManager.hasTickingArea(C.searchArea))
        world.tickingAreaManager.removeTickingArea(C.searchArea);
}
catch { } }
let marginTypes;
/** Four native slab queries at most; a detached or unloaded parcel is never accepted. */
async function safeSmithMargin(d, a, keepSearching) {
    const types = marginTypes ??= smithMarginTypes.filter(id => BlockTypes.get(id));
    for (let start = -16; start <= 16; start += 9) {
        if (!keepSearching())
            return false;
        const from = { x: a.x + start, y: a.y - 2, z: a.z - 16 }, to = { x: a.x + Math.min(16, start + 8), y: a.y + 3, z: a.z + 16 };
        try {
            if (d.containsBlock(new BlockVolume(from, to), { excludeTypes: types }, false))
                return false;
        }
        catch {
            return false;
        }
        if (start + 9 <= 16)
            await wait();
    }
    return true;
}
/** Sin despeje ni teletransporte: una escena temporal, candidatos finitos y lecturas por tandas. */
export async function searchSmith(v, short = false) {
    if (riftBusy() || colossiBusy() || searching || smithBusy() || v.state.event || v.isSearching())
        throw Error('[Venue] Termina el evento o la búsqueda actual antes de buscar al Herrero.');
    if (!eventSettings().visits)
        throw Error('[Venue] Activa Visitas del herrero.');
    searching = true;
    cancelled = false;
    try {
        const d = dimension(), spawn = world.getDefaultSpawnLocation();
        for (let n = 0; n < C.maxCandidates && !cancelled; n++) {
            if (v.state.event || v.isSearching() || !eventSettings().visits)
                break;
            const angle = Math.random() * Math.PI * 2, radius = Math.sqrt(200 ** 2 + Math.random() * (800 ** 2 - 200 ** 2));
            const x = Math.round(spawn.x + Math.cos(angle) * radius), z = Math.round(spawn.z + Math.sin(angle) * radius);
            const distance = Math.hypot(x - spawn.x, z - spawn.z);
            if (distance < 200 || distance > 800 || !smithOutsideExclusions(x, z, v.state.settings.exclusions))
                continue;
            removeArea();
            const options = { dimension: d, from: { x: x - 17, y: 0, z: z - 17 }, to: { x: x + 17, y: 0, z: z + 17 } };
            if (!world.tickingAreaManager.hasCapacity(options))
                throw Error('[Venue] Sin capacidad de carga para buscar al Herrero.');
            await world.tickingAreaManager.createTickingArea(C.searchArea, options);
            await wait();
            let top;
            try {
                top = d.getTopmostBlock({ x, z });
            }
            catch {
                continue;
            }
            if (!top || top.isLiquid)
                continue;
            const read = (p) => d.getBlock(p);
            const a = smithSurface({ x, y: top.location.y + 1, z }, read);
            if (!a || !clearPreviewSite(a, read))
                continue;
            const current = () => !cancelled && !v.state.event && !v.isSearching() && eventSettings().visits && smithOutsideExclusions(x, z, v.state.settings.exclusions);
            if (!await safeSmithMargin(d, a, current) || !current())
                continue;
            removeArea(); // Hand off the available ticking-area slot to the camp.
            await createSmithPreview(d, a, { short, minutes: eventSettings().smithMinutes });
            saveEventSettings(afterScheduledVisit(eventSettings(), Date.now()));
            return;
        }
        if (!cancelled)
            world.sendMessage(T.searchFail);
        saveEventSettings({ ...eventSettings(), nextSmith: Date.now() + 600000 });
    }
    finally {
        removeArea();
        searching = false;
    }
}
export async function requestSmithSearch(p, v, short = false) { requireVenueOperator(p); p.sendMessage('[Venue] Buscando claro a 200–800 bloques del spawn. Puedes cancelar desde Herrero.'); await searchSmith(v, short); }
export function scheduleSummary() {
    const s = eventSettings(), now = Date.now();
    const eta = s.nextColossi > now ? 'en ' + Math.ceil((s.nextColossi - now) / 60000) + ' min' : 'pendiente de jugadores y terreno apto';
    return [
        'Meteorito · ' + (s.meteorAuto ? s.meteorHours + ' h' : 'apagado'),
        'Herrero · ' + (!s.visits || !s.smithAuto ? 'apagado' : s.smithMode === 'hours' ? s.smithHours + ' h' : s.completed + '/' + s.smithMeteors + ' impactos') + ' · estancia ' + s.smithMinutes + ' min',
        'Grietas · ' + (s.riftAuto ? s.riftHours + ' h · ' + (s.nextRift > now ? 'en ' + Math.ceil((s.nextRift - now) / 60000) + ' min' : 'pendiente de jugadores y terreno apto') : 'apagado'),
        'Colosos · ' + (s.colossiAuto ? s.colossiHours + ' h · ' + speciesLabels[s.colossiSpecies] + ' · ' + eta : 'apagado'),
    ].join('\n');
}
export function updateSchedule(p, patch, riftTrial = false) {
    requireVenueOperator(p);
    const old = eventSettings(), s = { ...old, ...patch };
    if (s.smithHours !== old.smithHours || s.smithAuto !== old.smithAuto || s.smithMode !== old.smithMode || s.smithMeteors !== old.smithMeteors) {
        s.nextSmith = s.smithMode === 'meteors' ? Date.now() : Math.round(Date.now() + s.smithHours * 3600000);
        s.completed = 0;
    }
    if (s.meteorHours !== old.meteorHours || s.meteorAuto !== old.meteorAuto)
        s.nextMeteor = Math.round(Date.now() + s.meteorHours * 3600000);
    if (s.colossiAuto !== old.colossiAuto || s.colossiHours !== old.colossiHours || s.colossiSpecies !== old.colossiSpecies)
        s.nextColossi = Math.round(Date.now() + s.colossiHours * 3600000);
    if (riftTrial && !s.riftAuto)
        throw Error('[Venue] Activa la aparición automática para ensayar la grieta.');
    if (riftTrial)
        s.nextRift = Date.now() + 60000;
    else if (s.riftHours !== old.riftHours || s.riftAuto !== old.riftAuto)
        s.nextRift = Math.round(Date.now() + s.riftHours * 3600000);
    saveEventSettings(s);
    if (!s.visits)
        cancelSmithSearch();
    p.sendMessage('[Venue] Programación guardada.');
}
export function registerEventSchedule(v, startColossus, startRift) {
    removeArea();
    try {
        eventSettings();
    }
    catch (error) {
        console.warn('[Venue/programación] ' + String(error));
        return;
    }
    system.runInterval(() => {
        try {
            let s = eventSettings();
            const e = v.state.event;
            if (e?.hadImpact && ['sealed', 'open'].includes(e.phase)) {
                const next = { ...s, seen: [...s.seen] };
                if (countMeteor(next, e.id)) {
                    saveEventSettings(next);
                    s = next;
                }
            }
            if (riftBusy() || colossiBusy() || v.fault || v.state.event || v.isSearching() || searching || smithBusy() || !tickPlayers().length || Date.now() - lastTry < 10000)
                return;
            const now = Date.now();
            if (smithDue(s, now)) {
                lastTry = now;
                void searchSmith(v).catch(error => { saveEventSettings({ ...eventSettings(), nextSmith: Date.now() + 600000 }); console.warn('[Venue/herrero] ' + String(error)); });
                return;
            }
            if (s.meteorAuto && now >= s.nextMeteor && v.state.settings.enabled) {
                // Reservar antes de iniciar: no duplicar una caída tras una recarga intermedia.
                saveEventSettings({ ...s, nextMeteor: Math.round(now + s.meteorHours * 3600000) });
                lastTry = now;
                try {
                    v.startRandom();
                }
                catch (error) {
                    console.warn('[Venue/programación] ' + String(error));
                }
                return;
            }
            if (s.riftAuto && now >= s.nextRift) {
                const players = dimension().getPlayers();
                const origin = players[Math.floor(Math.random() * players.length)];
                if (origin) {
                    const reserved = Math.round(now + s.riftHours * 3600000);
                    saveEventSettings({ ...s, nextRift: reserved });
                    lastTry = now;
                    const current = () => { const live = eventSettings(); return live.riftAuto && live.nextRift === reserved && live.riftHours === s.riftHours; };
                    void startRift(origin, current).catch(error => {
                        if (current())
                            saveEventSettings({ ...eventSettings(), nextRift: Date.now() + 600000 });
                        console.warn('[Venue/grietas] ' + String(error));
                    });
                    return;
                }
            }
            if (!s.colossiAuto || now < s.nextColossi)
                return;
            const d = dimension(), eligible = d.getPlayers().flatMap(player => {
                const kind = eligibleSpecies(d.getBiome(player.location).id, s.colossiSpecies);
                return kind && (kind !== 'golden_owl' || player.location.y >= 110) ? [{ player, kind }] : [];
            });
            const origin = eligible[Math.floor(Math.random() * eligible.length)];
            if (!origin)
                return;
            const reserved = Math.round(now + s.colossiHours * 3600000);
            saveEventSettings({ ...s, nextColossi: reserved });
            lastTry = now;
            const current = () => { const live = eventSettings(); return live.colossiAuto && live.nextColossi === reserved && live.colossiSpecies === s.colossiSpecies && live.colossiHours === s.colossiHours; };
            void startColossus(origin.player, origin.kind, false, 'automatic', current).catch(error => {
                if (current())
                    saveEventSettings({ ...eventSettings(), nextColossi: Date.now() + 600000 });
                console.warn('[Venue/colosos] ' + String(error));
            });
        }
        catch (error) {
            console.warn('[Venue/programación] ' + String(error));
        }
    }, 100);
}
