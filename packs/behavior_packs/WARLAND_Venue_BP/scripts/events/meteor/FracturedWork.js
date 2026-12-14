import { terrainSamplesForPolicy } from './TerrainPlan.js';
export function drainPlan(steps) {
    let next = steps.next();
    while (!next.done)
        next = steps.next();
    return next.value;
}
/** Copias de RAM acotadas; nunca consultas al mundo. */
export function* copyMapSteps(source) {
    const result = new Map();
    let work = 0;
    for (const [key, value] of source) {
        result.set(key, value);
        if (++work % 32 === 0)
            yield;
    }
    return result;
}
/** Reutiliza la clasificación existente por lotes, sin duplicar sus decisiones. */
export function* terrainPolicySteps(samples, fluidHandoff) {
    if (!fluidHandoff)
        return samples;
    const result = new Map(), batch = new Map();
    for (const [key, value] of samples) {
        batch.set(key, value);
        if (batch.size === 32) {
            for (const [k, v] of terrainSamplesForPolicy(batch, true))
                result.set(k, v);
            batch.clear();
            yield;
        }
    }
    for (const [key, value] of terrainSamplesForPolicy(batch, true))
        result.set(key, value);
    return result;
}
