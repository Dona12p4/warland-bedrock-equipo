/** Marcas de la animación R4 en el reloj retemporizado de cada carrete (ticks). */
const timings = [
    { fire: 17, latch: 21, pull: 23, stopPull: 72, retrieve: 74, seated: 79, end: 85 },
    { fire: 13, latch: 16, pull: 18, stopPull: 59, retrieve: 61, seated: 65, end: 70 },
    { fire: 8, latch: 10, pull: 12, stopPull: 47, retrieve: 48, seated: 51, end: 55 },
];
export const hookTiming = (rank) => timings[rank];
export const hookReach = (rank) => [25, 32, 40][rank];
export const MOLT_HOOK = {
    item: 'warland_venue:molt_hook',
    tip: 'warland_venue:molt_hook_tip',
    gestureCooldown: 'warland_venue:molt_hook_reel',
    reuseKey: 'warland_venue:molt_hook_ready',
    range: hookReach(0), minRange: 2, maxActive: 24, headOutside: 6 / 16,
    ...timings[0],
};
export const hookDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const cap = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const ease = (n) => { n = cap(n, 0, 1); return n * n * (3 - 2 * n); };
export function hookExtension(age, c = timings[0]) {
    return ease((age - c.fire) / (c.latch - c.fire)) * (1 - ease((age - c.retrieve) / (c.seated - c.retrieve)));
}
/** Misma convención que la rotación de Bedrock: yaw 0 hacia +Z, pitch positivo abajo. */
export function tetherPose(wrist, anchor, extension) {
    const dx = anchor.x - wrist.x, dy = anchor.y - wrist.y, dz = anchor.z - wrist.z;
    const span = Math.hypot(dx, dy, dz);
    if (span < .01 || !Number.isFinite(span) || !(extension > 0))
        return;
    // El origen de la punta R4 está en la base del diente de ~8 px.
    // Mantener 6 px delante de la pared para que se vea la pinza una vez clavada.
    const length = Math.min(1, extension) * Math.max(0, span - MOLT_HOOK.headOutside), k = length / span;
    return { position: { x: wrist.x + dx * k, y: wrist.y + dy * k, z: wrist.z + dz * k }, length,
        yaw: -Math.atan2(dx, dz) * 180 / Math.PI, pitch: -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI };
}
/** Pasar por fuera del bloque antes de subir. En un techo continuo se para por debajo. */
export function hookDestination(at, normal, top, edge, low = false) {
    if (top && (normal.y !== -1 || edge)) {
        const end = { x: top.x, y: top.y + .12, z: top.z };
        if (normal.y === 1)
            return { end };
        const lip = { x: edge?.x ?? at.x + normal.x * .84, y: top.y + (low ? .14 : .65), z: edge?.z ?? at.z + normal.z * .84 };
        return normal.y === -1 ? { end, lip, low, under: { ...lip, y: at.y - 2.16 } } : { end, lip, low };
    }
    return { end: { x: at.x + normal.x * .77, y: at.y - (normal.y < 0 ? 2.04 : 1.02), z: at.z + normal.z * .77 } };
}
export function hookPace(at, dest, timing) {
    const points = [at, ...(dest.under ? [dest.under] : []), ...(dest.lip ? [dest.lip] : []), dest.end];
    let distance = 0;
    for (let i = 1; i < points.length; i++)
        distance += hookDistance(points[i - 1], points[i]);
    return cap(distance * 1.42 / (timing.stopPull - timing.pull - 7), .75, 2.35);
}
export function hookAtLedge(at, dest, clearedUnder) {
    return !!dest.lip && (!dest.under || clearedUnder) && at.y >= dest.end.y - .62 &&
        Math.hypot(at.x - dest.lip.x, at.z - dest.lip.z) < .95;
}
export function hookPull(at, velocity, dest, clearedLip, onGround, pace = .75, clearedUnder = false) {
    let goal = dest.end;
    if (dest.under && !clearedUnder) {
        if (Math.hypot(at.x - dest.under.x, at.z - dest.under.z) < .27 && at.y < dest.under.y + .48)
            clearedUnder = true;
        else
            goal = dest.under;
    }
    if (goal === dest.end && dest.lip) {
        if (at.y >= dest.end.y + (dest.low ? -.085 : .10) && (!dest.low || at.y <= dest.end.y + .07) && Math.hypot(at.x - dest.lip.x, at.z - dest.lip.z) < 1.35)
            clearedLip = true;
        if (!clearedLip)
            goal = dest.lip;
    }
    const dx = goal.x - at.x, dy = goal.y - at.y, dz = goal.z - at.z, planar = Math.hypot(dx, dz);
    if (goal === dest.end && planar < .32 && Math.abs(dy) < .35)
        return { clearedLip, clearedUnder };
    // Seguir cada tramo con el cuerpo físico. Al entrar bajo una plataforma mantener
    // la cabeza por debajo; en la cornisa ganar altura antes de cruzar horizontalmente.
    const arch = goal === dest.under || dest.low && planar < 2 ? 0 : Math.min(.55, Math.max(0, planar - 1.3) * .12);
    const climb = dy + arch, span = Math.hypot(planar, climb), gain = Math.min(.48, pace / Math.max(.01, span));
    const ax = dx * gain - velocity.x, az = dz * gain - velocity.z;
    const limit = cap(pace * .45, .32, .86), factor = Math.min(1, limit / (Math.hypot(ax, az) || 1));
    // Desde la mitad superior del bloque impulsar primero hacia arriba, manteniendo
    // el cuerpo junto al borde. Sólo al despejarlo pasa el objetivo al centro.
    const mantle = goal === dest.lip && hookAtLedge(at, dest, clearedUnder);
    const wantedY = mantle && !dest.low ? Math.max(.37, climb * gain) : climb * gain;
    const ay = cap(wantedY - velocity.y + .082, -limit, limit);
    return { clearedLip, clearedUnder, impulse: { x: ax * factor, y: onGround ? Math.max(0, ay) : ay, z: az * factor } };
}
