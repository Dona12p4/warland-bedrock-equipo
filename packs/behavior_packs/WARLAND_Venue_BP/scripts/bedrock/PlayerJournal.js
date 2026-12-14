import { CommandPermissionLevel, CustomCommandSource, CustomCommandStatus, Player, system } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { beastEntry, bestiary, bestiaryTitle, observationKey, chapters, journalEntry, journalTitle, turnJournal } from '../core/JournalPages.js';
import { eventSettings } from './EventSettings.js';
import { eventSearchBusy } from './EventSchedule.js';
import { colossusJournalStatus } from './Colossi.js';
import { riftJournalStatus } from './VoidRift.js';
import { smithJournalStatus } from './SmithPreview.js';
let calendar;
export function registerAgenda(fn){calendar=fn}
const reading = new Set();
const nextTick = (ticks = 1) => new Promise(done => system.runTimeout(done, ticks));
function currentEvents(v) {
    const phase = v.state.event?.phase;
    let meteor;
    if (v.fault)
        meteor = 'Estado no disponible.';
    else if (phase === 'open' || phase === 'sealed')
        meteor = 'Meteorito en el terreno.';
    else if (phase === 'falling' || phase === 'building')
        meteor = 'Impacto en curso.';
    else if (phase === 'cleaning' || phase === 'rollback' || phase === 'conflict')
        meteor = 'Evento en retirada.';
    else if (phase || v.isSearching())
        meteor = 'Buscando zona de impacto.';
    return { meteor, smith: smithJournalStatus() ?? (eventSearchBusy() ? 'Buscando un claro.' : undefined),
        colossi: colossusJournalStatus(), rift: riftJournalStatus() };
}
export async function openJournal(p, v, section) {
    if (reading.has(p.id))
        return;
    const id = p.id;
    reading.add(id);
    try {
        if(section==='agenda'&&calendar&&!await calendar(p))return;
        let page = { section, index: 0 }, attempts = 0;
        let turnMark = '';
        while (p.isValid) {
            const form = new ActionFormData();
            if (page.section === 'bestiary') {
                const entry = beastEntry(page.index, p.getDynamicProperty(observationKey(bestiary[page.index].kind)) === true);
                form.title(bestiaryTitle + entry.title + turnMark).body(entry.body);
            }
            else {
                const chapter = chapters[page.index];
                const status = journalEntry(chapter.id, eventSettings(), currentEvents(v), v.state.settings.enabled, Date.now());
                form.title(journalTitle + chapter.title + turnMark).body(status + '\n\n' + chapter.activity);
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
            const next = turnJournal(page, answer.selection);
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
    items.registerCustomComponent('warland_venue:read_agenda', { onUse: e => open(e.source, 'agenda') });
    items.registerCustomComponent('warland_venue:read_bestiary', { onUse: e => open(e.source, 'bestiary') });
    commands.registerCommand({ name: 'warland:agenda', description: 'Leer la agenda ilustrada de eventos',
        permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }, origin => {
        const p = origin.sourceEntity;
        if (origin.sourceType !== CustomCommandSource.Entity || origin.sourceBlock || !(p instanceof Player))
            return { status: CustomCommandStatus.Failure, message: 'Este comando se usa como jugador.' };
        open(p, 'agenda');
        return { status: CustomCommandStatus.Success };
    });
}
