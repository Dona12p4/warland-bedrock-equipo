import { generateLoadedCandidates } from './LoadedSites.js';
import { generateDistantCandidates } from './DistantSites.js';
export const RANDOM_LIMITS = { checksPerTick: 8, maxSites: 4, timeoutMs: 120_000, sceneRadius: 32 };
export function sceneChunks(center) {
    const result = [], r = RANDOM_LIMITS.sceneRadius;
    for (let x = Math.floor((center.x - r) / 16); x <= Math.floor((center.x + r) / 16); x++)
        for (let z = Math.floor((center.z - r) / 16); z <= Math.floor((center.z + r) / 16); z++)
            result.push({ x: x * 16 + 8, y: 64, z: z * 16 + 8 });
    return result;
}
/** Seleccionar no carga chunks. El adaptador cede cada tick y mantiene el evento separado. */
export class LoadedSearch {
    mode;
    index = 0;
    chunks;
    chunkIndex = 0;
    candidates;
    attempts = 0;
    deadline;
    constructor(players, now, random = Math.random, mode = 'loaded') {
        this.mode = mode;
        this.candidates = mode === 'distant' ? generateDistantCandidates(players, random) : generateLoadedCandidates(players, random);
        this.deadline = now + RANDOM_LIMITS.timeoutMs;
    }
    next(isLoaded, now) {
        if (now > this.deadline || this.attempts >= RANDOM_LIMITS.maxSites)
            return { kind: 'exhausted' };
        if (this.mode === 'distant') {
            const center = this.candidates[this.index++];
            if (!center)
                return { kind: 'exhausted' };
            this.attempts++;
            return { kind: 'site', center };
        }
        for (let checks = 0; checks < RANDOM_LIMITS.checksPerTick; checks++) {
            const center = this.candidates[this.index];
            if (!center)
                return { kind: 'exhausted' };
            this.chunks ??= sceneChunks(center);
            if (!isLoaded(this.chunks[this.chunkIndex])) {
                this.index++;
                this.chunks = undefined;
                this.chunkIndex = 0;
                continue;
            }
            this.chunkIndex++;
            if (this.chunkIndex === this.chunks.length) {
                this.attempts++;
                this.index++;
                this.chunks = undefined;
                this.chunkIndex = 0;
                return { kind: 'site', center };
            }
        }
        return { kind: 'pending' };
    }
}
