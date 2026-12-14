import { naturalAquaticChange } from './AquaticPlants.js';
import { sameBlock } from './Types.js';
import { sameLiquid } from './Fluids.js';
import { naturalBambooChange, naturalLeafChange, naturalVineChange, naturalSoilChange } from './Vegetation.js';
import { clearPendingLimit } from './GroupedClear.js';
const progressKind = (e) => e.groupedClear ? 'formation_v4' : e.fluidHandoff ? 'formation_v3' : e.contactDestruction ? 'formation_v2' : 'formation_v1';
/** Solo cursor, intención y rebases ya inspeccionados; el plan original permanece en la base. */
export function formationProgress(e, rebases) {
    if (!e.formationV2 || !e.adaptiveCrater || !['falling', 'building'].includes(e.phase))
        throw Error('formation-progress-phase');
    if (!Number.isInteger(e.cursor) || e.cursor < 0 || e.pendingEnd < e.cursor || e.pendingEnd > e.cursor + 1 || e.pendingEnd > e.cells.length)
        throw Error('formation-progress-cursor');
    if (e.fluidHandoff && (!Number.isSafeInteger(e.clearCursor) || !Number.isSafeInteger(e.clearPendingEnd) || e.clearPendingEnd < e.clearCursor || e.clearPendingEnd > e.clearCursor + clearPendingLimit(e) || e.clearPendingEnd > (e.clearPlan?.indices.length ?? 0)))
        throw Error('formation-progress-clear');
    return { kind: progressKind(e), eventId: e.id, phase: e.phase, cursor: e.cursor, pendingEnd: e.pendingEnd, hadWrites: e.hadWrites, rebases: [...rebases], ...(e.contactDestruction ? { sceneElapsed: e.sceneElapsed } : {}), ...(e.fluidHandoff ? { clearCursor: e.clearCursor, clearPendingEnd: e.clearPendingEnd } : {}) };
}
export function applyFormationProgress(state, value) {
    const e = state.event, p = value;
    if (!p || !e || p.kind !== progressKind(e) || !e.formationV2 || !e.adaptiveCrater || p.eventId !== e.id || p.phase !== e.phase || !['falling', 'building'].includes(e.phase))
        throw Error('formation-progress-event');
    if (e.contactDestruction && (!Number.isSafeInteger(p.sceneElapsed) || p.sceneElapsed < (e.sceneElapsed ?? 0) || p.sceneElapsed > 10000))
        throw Error('formation-progress-clock');
    if (!Number.isSafeInteger(p.cursor) || p.cursor < e.cursor || !Number.isSafeInteger(p.pendingEnd) || p.pendingEnd < p.cursor || p.pendingEnd > p.cursor + 1 || p.pendingEnd > e.cells.length || typeof p.hadWrites !== 'boolean' || e.hadWrites && !p.hadWrites)
        throw Error('formation-progress-cursor');
    if (!Array.isArray(p.rebases) || p.rebases.length > e.cells.length)
        throw Error('formation-progress-rebases');
    const clearIndices = e.clearPlan?.indices ?? [];
    if (e.fluidHandoff && (!Number.isSafeInteger(p.clearCursor) || p.clearCursor < (e.clearCursor ?? 0) || !Number.isSafeInteger(p.clearPendingEnd) || p.clearPendingEnd < p.clearCursor || p.clearPendingEnd > p.clearCursor + clearPendingLimit(e) || p.clearPendingEnd > clearIndices.length))
        throw Error('formation-progress-clear');
    if (e.groupedClear && p.clearPendingEnd < (e.clearPendingEnd ?? 0))
        throw Error('formation-progress-clear-intent');
    if (!e.fluidHandoff && (p.clearCursor !== undefined || p.clearPendingEnd !== undefined))
        throw Error('formation-progress-clear');
    const rebaseClearWindow = new Set(e.fluidHandoff ? clearIndices.slice(e.clearCursor ?? 0, p.clearPendingEnd) : []);
    const seen = new Set();
    for (const pair of p.rebases) {
        if (!Array.isArray(pair) || pair.length !== 2)
            throw Error('formation-progress-rebase');
        const [index, before] = pair, cell = e.cells[index];
        const groupedRebase = rebaseClearWindow.has(index);
        if (!Number.isSafeInteger(index) || (!(index >= e.cursor && index < p.pendingEnd) && !groupedRebase) || seen.has(index) || !cell || !before || typeof before.type !== 'string' || !before.states || typeof before.states !== 'object' || Array.isArray(before.states) || before.protected)
            throw Error('formation-progress-rebase');
        const certifiedPlant = e.fluidHandoff && (naturalVineChange(cell.before, before) || e.aquaticPlants && naturalAquaticChange(cell.before, before) ||
            e.groupedClear && groupedRebase && naturalBambooChange(cell.before, before));
        if (before.preserve && !(before.terrainSafety === 'ordinary' && certifiedPlant))
            throw Error('formation-progress-rebase');
        const target = groupedRebase ? cell.intermediate : cell.after;
        if (!certifiedPlant && !naturalLeafChange(cell.before, before) && !(e.fluidHandoff && naturalSoilChange(cell.before, before)) && !(target.type === 'minecraft:air' && sameBlock(before, target)) && !sameLiquid(before, target))
            throw Error('formation-progress-foreign');
        cell.before = before;
        seen.add(index);
    }
    // El prefijo confirmado es contiguo. La ventana incierta se concilia al recargar.
    for (let i = e.cursor; i < p.cursor; i++)
        e.cells[i].touched = true;
    if (e.fluidHandoff) {
        for (let i = e.clearCursor ?? 0; i < p.clearCursor; i++)
            e.cells[clearIndices[i]].cleared = true;
        e.clearCursor = p.clearCursor;
        e.clearPendingEnd = p.clearPendingEnd;
    }
    e.cursor = p.cursor;
    e.pendingEnd = p.pendingEnd;
    e.hadWrites = p.hadWrites;
    if (e.contactDestruction)
        e.sceneElapsed = p.sceneElapsed;
}
