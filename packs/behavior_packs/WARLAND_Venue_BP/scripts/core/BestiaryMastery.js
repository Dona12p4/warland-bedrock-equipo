import { speciesProgress } from './BestiaryProgress.js';
import { creatures } from './Colossi.js';
import { bestiary } from './JournalPages.js';
export const masteryTitle = 'Maestría de Warland · ';
export function formatRecord(ms) {
    if (ms === undefined)
        return 'Sin marca';
    const seconds = Math.floor(ms / 1000);
    return Math.floor(seconds / 60) + ' min ' + String(seconds % 60).padStart(2, '0') + ' s';
}
export function masteryLines(progress, kind) {
    const e = speciesProgress(progress, kind);
    return ['Recorridos completos · ' + (e.full ?? 0), 'Ensayos · ' + (e.practice ?? 0), 'Mejor tiempo · ' + formatRecord(e.bestMs)];
}
export function masteryPages(progress) {
    const pages = [];
    for (const { kind } of bestiary) {
        const e = speciesProgress(progress, kind);
        const add = (title, label) => pages.push({
            title: masteryTitle + title,
            body: [label, ...masteryLines(progress, kind)].join('\n')
        });
        if (e.perfect)
            add(creatures[kind].name, 'Esquiva perfecta');
        if (e.exceptional && kind === 'geode_colossus')
            add('Geoda excepcional', 'Variante descubierta');
    }
    return pages;
}
