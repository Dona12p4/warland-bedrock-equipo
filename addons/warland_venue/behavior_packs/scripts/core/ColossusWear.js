// Every threshold is committed at most once; reserve before healing can reduce the apparent wear.
export function rememberWear(t, hp, max, save) {
    if (!t.frenzy || !t.duel || !(max > 0) || !Number.isFinite(max) || !Number.isFinite(hp))
        return;
    const stage = hp <= max * .35 ? 2 : hp <= max * .7 ? 1 : 0;
    const old = t.wear;
    if (!stage || stage <= (old ?? 0))
        return;
    t.wear = stage;
    try {
        save();
    }
    catch (error) {
        t.wear = old;
        throw error;
    }
}
export function exceptionalGeode(kind, frenzy, force, random = Math.random) {
    return kind === 'geode_colossus' && frenzy && (force || random() < .1) ? true : undefined;
}
export function recordFinishTime(t, stage, now, save) {
    if (t.quick || stage !== 10 || t.completedMs !== undefined || t.phase !== 'walk' || t.closing || now >= t.due || now <= t.start)
        return;
    t.completedMs = now - t.start;
    try {
        save();
    }
    catch (error) {
        delete t.completedMs;
        throw error;
    }
}
