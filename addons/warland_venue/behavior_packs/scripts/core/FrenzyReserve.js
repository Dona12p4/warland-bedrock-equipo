import { damageStage } from './Colossi.js';
import { acceptsColossusHit } from './ColossusHealth.js';
// Announcement, approach, full clips, pause, repositioning and 60 exposed ticks.
export const frenzyBudget = {
    geode_colossus: 280, astral_centipede: 320, coastal_crab: 274, golden_owl: 320, gorilla: 280
};
// The coastal attack can omit repositioning, never the 88-tick charge or opening.
export function retainsCoastalFinish(t, now) {
    return t.kind !== 'coastal_crab' || t.due - now >= 148 * 50;
}
export function enoughFrenzyTime(t, now) {
    return t.due - now >= 50 * frenzyBudget[t.kind];
}
/** Synchronous write-ahead reservation. The encounter remains consumed if the
 * native heal fails after the confirmed checkpoint. No speculative payouts. */
export const frenzyHealingLimit = 5;
export function reserveFrenzy(t, hp, save, clock) {
    const now = clock(), cycles = t.frenzyCycles, previous = t.frenzyStage, ready = t.frenzyReadyAt;
    if (!t.duel || !t.frenzy || !acceptsColossusHit(t, now))
        return;
    if (cycles === undefined ? previous !== undefined : cycles > 0 && (ready === undefined || now < ready))
        return;
    const before = hp.currentValue, max = hp.effectiveMax, stage = damageStage(before, max);
    if (!Number.isFinite(before) || !Number.isFinite(max) || max <= 0 || stage >= 10 || cycles === undefined && stage < 5)
        return;
    t.frenzyStage = Math.max(previous ?? 0, stage);
    if (cycles !== undefined) {
        t.frenzyCycles = cycles + 1;
        delete t.frenzyReadyAt;
    }
    try {
        save();
    }
    catch (error) {
        t.frenzyStage = previous;
        t.frenzyCycles = cycles;
        t.frenzyReadyAt = ready;
        throw error;
    }
    if (!acceptsColossusHit(t, clock()))
        return;
    if (cycles !== undefined && cycles >= frenzyHealingLimit)
        return 0;
    const target = Math.min(t.frenzyStage >= 5 ? max * .5 : max, before + max * .02);
    if (target <= before || !hp.setCurrentValue(target))
        return 0;
    return Math.max(0, hp.currentValue - before);
}
// The centipede cannot allocate another client property. The low twenty
// values retain the old phase and gesture, +20 means the eyes are red.
export function frenzyVisual(t, base, accent) {
    if (!t.duel || !t.frenzy)
        return base;
    // Only a live wind-up or attack can illuminate the eyes. Both old
    // checkpoint fields are irrelevant on restart, irrespective of outcome.
    const red = accent === 2 || accent === 3;
    return base + 4 * accent + (red ? 20 : 0) + 40 * (t.wear ?? 0) + (t.exceptional ? 120 : 0);
}
