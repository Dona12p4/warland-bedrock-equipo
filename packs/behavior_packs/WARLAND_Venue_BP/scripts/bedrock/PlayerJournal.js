import { masteryPages } from '../core/BestiaryMastery.js';
import { CommandPermissionLevel, CustomCommandSource, CustomCommandStatus, Player, system } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { beastEntry, bestiary, bestiaryTitle, observationKey, chapters, journalEntry, journalTime, journalTitle, turnJournal } from '../core/JournalPages.js';
import { eventSettings } from './EventSettings.js';
import { eventSearchBusy } from './EventSchedule.js';
import { colossusJournalStatus } from './Colossi.js';
import { riftJournalStatus } from './VoidRift.js';
import { smithJournalStatus } from './SmithPreview.js';
import { openCameraOptions } from './CameraOptions.js';
import { readBestiaryProgress, readBestiarySummary } from './BestiaryProgress.js';
import { openBestiaryProgress } from './BestiaryMenu.js';
let calendar;
export function registerAgenda(fn) { calendar = fn; }
const reading = new Set();
const nextTick = (ticks = 1) => new Promise(done => system.runTimeout(done, ticks));
function currentEvent(v, id, now) {
    if (id === 'smith')
        return smithJournalStatus(now) ?? (eventSearchBusy() ? 'Buscando un claro.' : undefined);
    if (id === 'colossi')
        return colossusJournalStatus(now);
    if (id === 'rift')
        return riftJournalStatus(now);
    if (v.fault)
        return 'Estado no disponible.';
    const e = v.state.event, phase = e?.phase;
    if (e?.phase === 'sealed' && e.sealUntil !== undefined)
        return 'Meteorito sellado. Abre en ' + journalTime(e.sealUntil, now) + '.';
    if (e?.phase === 'open' && e.expiresAt !== undefined)
        return 'Impacto abierto. Cierre en ' + journalTime(e.expiresAt, now) + '.';
    if (phase === 'open' || phase === 'sealed')
        return 'Meteorito en el terreno.';
    if (phase === 'falling' || phase === 'building')
        return 'Impacto en curso.';
    if (phase === 'cleaning' || phase === 'rollback' || phase === 'conflict')
        return 'Evento en retirada.';
    if (phase || v.isSearching())
        return 'Buscando zona de impacto.';
}
function colossiReading(p) {
    try {
        const progress = readBestiarySummary(p);
        return 'Notas ' + progress.notes + '/' + bestiary.length + ' · Encuentros ' + progress.completed;
    }
    catch {
        return 'Progreso no disponible.';
    }
}
export async function openJournal(p, v, section) {
    if (reading.has(p.id))
        return;
    const id = p.id;
    reading.add(id);
    try {
        if (section === 'agenda' && calendar && !await calendar(p))
            return;
        let page = { section, index: 0 }, attempts = 0;
        let turnMark = '';
        let mastery = [];
        if (section === 'bestiary')
            try {
                mastery = masteryPages(readBestiaryProgress(p));
            }
            catch {
                p.sendMessage('[Bestiario] Maestría no disponible. Se conservan tus notas.');
            }
        while (p.isValid) {
            const form = new ActionFormData();
            if (page.section === 'bestiary') {
                const illustration = mastery[page.index - bestiary.length];
                if (illustration)
                    form.title(illustration.title + turnMark).body(illustration.body);
                else {
                    const entry = beastEntry(page.index, p.getDynamicProperty(observationKey(bestiary[page.index].kind)) === true);
                    form.title(bestiaryTitle + entry.title + turnMark).body(entry.body);
                }
            }
            else {
                const chapter = chapters[page.index];
                const now = Date.now();
                const status = currentEvent(v, chapter.id, now) ?? journalEntry(chapter.id, eventSettings(), {}, v.state.settings.enabled, now);
                const details = chapter.id === 'colossi' ? '\n' + colossiReading(p) : '';
                form.title(journalTitle + chapter.title + turnMark).body(status + details + '\n\n' + chapter.activity);
            }
            form.button('Anterior').button('Cerrar').button('Siguiente');
            const answer = await form.show(p);
            if (answer.cancelationReason === FormCancelationReason.UserBusy) {
                if (++attempts >= 8) {
                    if (p.isValid)
                        p.sendMessage('[Venue] Cierra la otra pantalla y vuelve a abrir el libro.');
                    return;
                }
                await nextTick(5);
                continue;
            }
            if (answer.canceled || answer.selection === undefined)
                return;
            const next = turnJournal(page, answer.selection, mastery.length);
            if (!next)
                return;
            attempts = 0;
            turnMark = answer.selection === 0 ? ' ‹' : ' ›';
            page = next;
            await nextTick();
        }
    }
    finally {
        reading.delete(id);
    }
}
export function registerJournal(commands, items, venue) {
    const open = (p, section) => system.run(() => {
        const v = venue();
        if (!p.isValid || !v)
            return;
        void openJournal(p, v, section).catch(error => { console.warn('[Venue/agenda] ' + String(error)); if (p.isValid)
            p.sendMessage('[Venue] No se pudo abrir el libro.'); });
    });
    items.registerCustomComponent('warland_venue:read_agenda', { onUse: e => {
            const p = e.source;
            if (p.isSneaking)
                system.run(() => { if (p.isValid)
                    void openCameraOptions(p); });
            else
                open(p, 'agenda');
        } });
    items.registerCustomComponent('warland_venue:read_bestiary', { onUse: e => {
            const p = e.source;
            if (!p.isSneaking) {
                open(p, 'bestiary');
                return;
            }
            system.run(() => {
                if (p.isValid)
                    void openBestiaryProgress(p).catch(error => {
                        console.warn('[Venue/bestiario] ' + String(error));
                        if (p.isValid)
                            p.sendMessage('[Bestiario] No se pudo abrir el progreso.');
                    });
            });
        } });
    commands.registerCommand({ name: 'warland:agenda', description: 'Leer la agenda ilustrada de eventos',
        permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }, origin => {
        const p = origin.sourceEntity;
        if (origin.sourceType !== CustomCommandSource.Entity || origin.sourceBlock || !(p instanceof Player))
            return { status: CustomCommandStatus.Failure, message: 'Este comando se usa como jugador.' };
        open(p, 'agenda');
        return { status: CustomCommandStatus.Success };
    });
}
