import { masteryLines, masteryPages } from '../core/BestiaryMastery.js';
import { system } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { bestiarySummary, observationGoal, observationKey, speciesProgress } from '../core/BestiaryProgress.js';
import { bestiary } from '../core/JournalPages.js';
import { creatures } from '../core/Colossi.js';
import { observedSpecies, readBestiaryProgress } from './BestiaryProgress.js';
import { claimTrophy, hasPendingTrophy } from './ColossusTrophies.js';
const reading = new Set();
const icon = (kind) => 'textures/ui/warland_venue/trophy_' + kind;
const nextTick = () => new Promise(done => system.run(done));
async function show(p, form) {
    for (let attempt = 0; attempt < 4 && p.isValid; attempt++) {
        const response = await form.show(p);
        if (response.cancelationReason !== FormCancelationReason.UserBusy)
            return response;
        if (attempt < 3)
            await new Promise(done => system.runTimeout(done, 5));
    }
    if (p.isValid)
        p.sendMessage('[Bestiario] Cierra la otra pantalla y vuelve a abrir el progreso.');
}
export async function openBestiaryProgress(p) {
    if (!p.isValid || reading.has(p.id))
        return;
    const id = p.id;
    reading.add(id);
    try {
        while (p.isValid) {
            const notes = observedSpecies(p), progress = readBestiaryProgress(p), summary = bestiarySummary(progress, notes);
            const menu = new ActionFormData().title('WL / Mi progreso · Colosos').body([
                'Maestría · ' + masteryPages(progress).length + ' láminas al final del libro',
                'Notas ' + summary.notes + '/' + bestiary.length + ' · Encuentros ' + summary.completed,
                'Colección ' + Math.floor(100 * summary.completedSpecies / bestiary.length) + ' % · ' + summary.completedSpecies + '/' + bestiary.length + ' especies',
                'Individual ' + Math.min(summary.notes, observationGoal) + '/' + observationGoal + ' · Descubre notas de tres especies.',
                'En equipo ' + Math.min(summary.sharedSpecies, observationGoal) + '/' + observationGoal + ' · Observa tres especies con otro jugador al mismo tiempo.'
            ].join('\n'));
            for (const { kind } of bestiary)
                menu.button(creatures[kind].name, icon(kind));
            menu.button('Cerrar');
            const choice = await show(p, menu);
            if (!p.isValid || !choice || choice.canceled || choice.selection === undefined)
                return;
            const page = bestiary[choice.selection];
            if (!page)
                return;
            await nextTick();
            if (!p.isValid)
                return;
            const entry = speciesProgress(readBestiaryProgress(p), page.kind);
            const observed = p.getDynamicProperty(observationKey(page.kind)) === true;
            const pending = entry.completed > 0 && hasPendingTrophy(p, page.kind);
            const form = new ActionFormData().title('WL / ' + creatures[page.kind].name + ' · Progreso').body([
                'Nota ' + (observed ? 'descubierta.' : 'por descubrir.'),
                'Observaciones registradas ' + entry.observations + ' · En equipo ' + entry.shared,
                'Encuentros acumulados · ' + entry.completed,
                ...masteryLines(progress, page.kind),
                ...(entry.completed > (entry.full ?? 0) + (entry.practice ?? 0) ? ['El total incluye registros anteriores sin clasificar.'] : []),
                'El récord requiere completar el recorrido por vida antes del límite.',
                entry.perfect ? 'Esquiva perfecta · Lámina desbloqueada.' : 'Sobrevive a una ruptura perfecta como objetivo para ganar la lámina.',
                ...(page.kind === 'geode_colossus' ? [entry.exceptional ? 'Geoda excepcional · Lámina desbloqueada.' : 'Completa un encuentro con la variante excepcional para descubrir su lámina.'] : []),
                ...(entry.completed ? [] : ['Trofeo · En supervivencia o aventura, acierta a 32 bloques o menos cuando le quede la mitad de vida o menos. Deja que termine el encuentro.']),
                page.hint
            ].join('\n'));
            if (pending)
                form.button('Reclamar trofeo', icon(page.kind));
            form.button('Volver').button('Cerrar');
            const answer = await show(p, form);
            if (!p.isValid || !answer || answer.canceled)
                return;
            if (pending && answer.selection === 0) {
                if (hasPendingTrophy(p, page.kind))
                    claimTrophy(p, page.kind);
                return;
            }
            if (answer.selection !== (pending ? 1 : 0))
                return;
            await nextTick();
        }
    }
    finally {
        reading.delete(id);
    }
}
