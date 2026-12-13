/** Límite cooperativo: completa una unidad indivisible antes de ceder.
 * No promete interrumpir una unidad que por sí sola tarde más que el margen. */
export function advancePlan(job, steps, milliseconds, now = Date.now) {
    const until = now() + milliseconds;
    for (let i = 0; i < steps; i++) {
        const next = job.next();
        if (next.done)
            return next;
        if (now() >= until)
            break;
    }
    return { done: false, value: undefined };
}
