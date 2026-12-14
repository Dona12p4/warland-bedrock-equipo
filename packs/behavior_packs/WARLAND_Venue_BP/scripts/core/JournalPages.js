import { creatures } from './Colossi.js';
export { observationKey } from './BestiaryProgress.js';
export const chapters = [
    { id: 'meteor', title: 'Meteorito', activity: 'Explora la zona del impacto y busca las vetas lilas entre la corteza.' },
    { id: 'smith', title: 'Herrero Nómada', activity: 'Visita el campamento. Lleva tu equipo, los materiales de mejora y polvo de blaze.' },
    { id: 'colossi', title: 'Colosos errantes', activity: 'Fabrica el bestiario con libro y pluma.\nÁbrelo agachado para ver tu progreso.' },
    { id: 'rift', title: 'Grietas del Vacío', activity: 'Durante la defensa, agáchate junto al cristal dañado para repararlo.' },
];
export const journalTitle = 'Agenda de Warland · ';
export const bestiaryTitle = 'Bestiario de Warland · ';
export const bestiary = [
    { kind: 'geode_colossus', description: 'Rinoceronte de roca y musgo.', note: 'Combina el fragmento con amatista.',
        hint: 'Busca al coloso en la sabana. Quédate en un lugar con vista despejada.' },
    { kind: 'astral_centipede', description: 'Placas cobrizas entre la arena.', note: 'Mezcla el fragmento con polvo de blaze.',
        hint: 'Sigue su recorrido por el desierto y mira hacia el cuerpo cuando esté a la vista.' },
    { kind: 'coastal_crab', description: 'Dos pinzas desiguales y coraza turquesa.', note: 'Pinza y dos hilos forman un gancho.',
        hint: 'Mira desde la orilla en el tramo donde se ve el cuerpo y la roca cercana.' },
    { kind: 'golden_owl', description: 'Plumas de pizarra y runas de viento.', note: 'Sus plumas forman el Paño del Céfiro.',
        hint: 'Busca en las cumbres y levanta la vista cuando el búho alce el vuelo.' },
    { kind: 'gorilla', description: 'Lomo plateado entre lianas.', note: 'Anda sobre nudillos. Su tótem reúne al grupo.',
        hint: 'Observa desde un claro de la selva para que las hojas dejen la vista libre.' },
];
export const observationMark = ' ✎';
export function turnJournal(page, button, unlocked = 0) {
    if (button !== 0 && button !== 2)
        return;
    const total = page.section === 'bestiary' ? bestiary.length + unlocked : chapters.length;
    return { section: page.section, index: (page.index + (button === 0 ? -1 : 1) + total) % total };
}
export function beastEntry(index, observed = false) {
    const page = bestiary[index], creature = creatures[page.kind];
    return { title: creature.name + (observed ? observationMark : ''), body: { rawtext: [
                { text: page.description + '\nBotín · ' }, { translate: 'item.' + creature.fragment + '.name' },
                { text: '\n' + (observed ? page.note : 'Por descubrir\nMíralo actuar de cerca.') }
            ] } };
}
export function journalTime(at, now) {
    const seconds = Math.max(0, Math.ceil((at - now) / 1000));
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
    return [h ? h + ' h' : '', m ? m + ' min' : '', s || (!h && !m) ? s + ' s' : ''].filter(Boolean).join(' ');
}
function nextAttempt(at, now) {
    return at > now ? 'Intento en ' + journalTime(at, now) + '.' : 'A la espera de condiciones.';
}
export function journalEntry(id, s, live, meteorEnabled, now) {
    if (live[id])
        return live[id];
    switch (id) {
        case 'meteor': return s.meteorAuto && meteorEnabled ? nextAttempt(s.nextMeteor, now) : 'Sin fecha programada.';
        case 'colossi': return s.colossiAuto ? nextAttempt(s.nextColossi, now) : 'Sin fecha programada.';
        case 'rift': return s.riftAuto ? nextAttempt(s.nextRift, now) : 'Apertura manual.';
        case 'smith': {
            if (!s.visits || !s.smithAuto)
                return 'Sin fecha programada.';
            const remaining = Math.max(0, s.smithMeteors - s.completed);
            if (s.smithMode === 'meteors' && remaining)
                return remaining === 1 ? 'Falta 1 meteorito.' : 'Faltan ' + remaining + ' meteoritos.';
            return nextAttempt(s.nextSmith, now);
        }
    }
}
