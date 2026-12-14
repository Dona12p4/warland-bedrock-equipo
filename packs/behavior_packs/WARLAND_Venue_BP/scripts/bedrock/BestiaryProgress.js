import { addCompletion, addObservation, bestiarySummary, decodeBestiary, observationKey, species, speciesProgress } from '../core/BestiaryProgress.js';
import { writeConfirmed } from '../core/Persistence.js';
const key = 'warland_venue:bestiary_progress';
export const readBestiaryProgress = (p) => decodeBestiary(p.getDynamicProperty(key));
export const observedSpecies = (p) => species.filter(kind => p.getDynamicProperty(observationKey(kind)) === true);
export const readBestiarySummary = (p) => bestiarySummary(readBestiaryProgress(p), observedSpecies(p));
export function recordColossusCompletion(p, kind, encounterToken, mode) {
    if (!p.isValid)
        return false;
    const progress = readBestiaryProgress(p);
    if (!addCompletion(progress, kind, encounterToken, mode))
        return false;
    writeConfirmed(p, key, JSON.stringify(progress));
    return true;
}
export function recordColossusObservation(p, kind, encounterToken, shared) {
    const progress = readBestiaryProgress(p);
    if (addObservation(progress, kind, encounterToken, shared))
        writeConfirmed(p, key, JSON.stringify(progress));
}
export function hasCompletedBestiary(p) {
    try {
        return p.isValid && bestiarySummary(readBestiaryProgress(p), []).completedSpecies === species.length;
    }
    catch {
        return false;
    }
}
export function recordPerfectDodge(p, kind) {
    const progress = readBestiaryProgress(p), entry = speciesProgress(progress, kind);
    if (entry.perfect)
        return false;
    entry.perfect = true;
    progress.species[kind] = entry;
    writeConfirmed(p, key, JSON.stringify(progress));
    return true;
}
