/** Paso Umbrío: el coste temporal es persistente; el movimiento nunca se reanuda
 * al cargar. La cadencia de ataque se lee del BP, no se duplica aquí. */
export const SHADOW = {
    id: 'warland_meteor:shadow_daggers', component: 'warland_venue:shadow_daggers',
    cooldownKey: 'warland_venue:shadow_step_cd', windowMs: 5000, cooldownMs: 12000,
    distance: 4, dashTicks: 12, invisibleTicks: 20, maxActive: 32,
    initialGroundImpulse: .45, initialCoastImpulse: .39, groundImpulse: .30,
    maxGroundSpeed: .85, maxCoastSpeed: .55, groundRetention: .6, cruiseSpeed: .55,
    particle: 'warland_venue:shadow_step',
};
export const SHADOW_TEXT = {
    blocked: '§7Paso Umbrío: camino bloqueado.',
    interrupted: '§7Paso Umbrío interrumpido.',
    failed: '§cPaso Umbrío no disponible.',
    riding: '§7Baja de la montura para usar Paso Umbrío.',
    active: '§5Paso Umbrío',
};
export function shadowHudText(seconds, status) {
    return `${status ?? '§5Paso Umbrío'} §8· ${seconds > 0 ? `§7${seconds} s` : '§dListo §8· §7Usar'}`;
}
/** El yaw sigue definido mirando al cénit/nadir; no normalizar un vector XZ casi nulo. */
export function shadowHeading(yaw) {
    if (!Number.isFinite(yaw))
        return;
    const angle = yaw * Math.PI / 180;
    return { x: -Math.sin(angle), y: 0, z: Math.cos(angle) };
}
/** Unión conservadora del volumen corporal antes/después del paso: incluye
 * también esquinas laterales, no solo el rayo de los ojos. Un bloque desconocido
 * o descargado detiene el paso. Los límites impiden consultas sin acotar. */
export function sweptCells(body, delta) {
    if (![...Object.values(body.center), ...Object.values(body.extent), ...Object.values(delta)].every(Number.isFinite) ||
        Object.values(body.extent).some(x => x <= 0 || x > 2) || Math.hypot(delta.x, delta.y, delta.z) > .501)
        throw Error('Volumen de Paso Umbrío incompatible');
    const lo = {}, hi = {};
    for (const axis of ['x', 'y', 'z']) {
        lo[axis] = Math.floor(body.center[axis] - body.extent[axis] + Math.min(0, delta[axis]) + .001);
        hi[axis] = Math.floor(body.center[axis] + body.extent[axis] + Math.max(0, delta[axis]) - .001);
    }
    if ((hi.x - lo.x + 1) * (hi.y - lo.y + 1) * (hi.z - lo.z + 1) > 128)
        throw Error('Volumen de Paso Umbrío demasiado grande');
    const cells = [];
    for (let x = lo.x; x <= hi.x; x++)
        for (let y = lo.y; y <= hi.y; y++)
            for (let z = lo.z; z <= hi.z; z++)
                cells.push({ x, y, z });
    return cells;
}
// Solo excepciones sin colisión. Escaleras, losas, puertas, vallas y nieve se
// tratan conservadoramente como obstáculos completos; no se infieren por nombre.
const PASSABLE = new Set([
    'short_grass', 'tallgrass', 'tall_grass', 'fern', 'large_fern', 'deadbush', 'dead_bush',
    'seagrass', 'tall_seagrass', 'kelp', 'vine', 'glow_lichen', 'hanging_roots',
    'dandelion', 'poppy', 'blue_orchid', 'allium', 'azure_bluet', 'red_tulip', 'orange_tulip',
    'white_tulip', 'pink_tulip', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley',
    'sunflower', 'lilac', 'rose_bush', 'peony', 'red_flower', 'yellow_flower', 'double_plant',
    'brown_mushroom', 'red_mushroom', 'crimson_fungus', 'warped_fungus', 'crimson_roots', 'warped_roots',
    'nether_sprouts', 'weeping_vines', 'twisting_vines', 'sugar_cane', 'reeds',
    'torch', 'wall_torch', 'soul_torch', 'soul_wall_torch', 'redstone_torch', 'unlit_redstone_torch',
    'wheat', 'carrots', 'potatoes', 'beetroot', 'nether_wart', 'melon_stem', 'pumpkin_stem',
].map(id => 'minecraft:' + id));
export function passableForShadow(block) {
    return !!block && (block.isAir || block.isLiquid || PASSABLE.has(block.typeId));
}
/** La recarga antigua de 5 s conserva su vencimiento y nunca abre una ventana. */
export function shadowPhase(cd, time) {
    if (!cd || time >= cd.expires)
        return { phase: 'ready', seconds: 0 };
    const end = cd.started + SHADOW.windowMs;
    if (cd.expires - end === SHADOW.cooldownMs && time < end)
        return { phase: 'active', seconds: Math.ceil((end - time) / 1000) };
    return { phase: 'cooldown', seconds: Math.ceil((cd.expires - time) / 1000) };
}
const ICE = new Set(['minecraft:ice', 'minecraft:packed_ice', 'minecraft:blue_ice', 'minecraft:frosted_ice']);
/** La velocidad sostenida no demuestra hielo: también puede venir de correr.
 * Consultar el apoyo real; sin datos suficientes solo se permite el arranque. */
export function shadowGroundBoost(surface) {
    return surface.onGround && !surface.inWater && !surface.flying && !surface.gliding && !!surface.blocks?.length && surface.blocks.length <= 16 && surface.blocks.every(id => typeof id === 'string' && id.startsWith('minecraft:') && !ICE.has(id));
}
/** Arranque aditivo: correr no lo consume antes de activarlo. En suelo ordinario
 * se compensan parcialmente las pérdidas estimadas durante un máximo de12ticks.
 * El recorrido4 retira nuevos aportes, sin frenar inercia ni movimiento ajeno.
 * Aire, agua y hielo conservan un único impulso inicial, sin amplificar su cola.
 */
export function shadowMotion(origin, current, direction, travelled, tick, velocity, boostGround, previousHeading) {
    if (![...Object.values(origin), ...Object.values(current), ...Object.values(direction), ...Object.values(velocity), travelled].every(Number.isFinite) ||
        travelled < 0 || !Number.isSafeInteger(tick) || tick < 0 || tick >= SHADOW.dashTicks || Math.abs(Math.hypot(direction.x, direction.z) - 1) > .001 || direction.y !== 0)
        return { kind: 'stop', reason: 'invalid' };
    const remaining = Math.min(SHADOW.distance - travelled, SHADOW.distance - Math.hypot(current.x - origin.x, current.z - origin.z));
    if (remaining <= .001)
        return { kind: 'stop', reason: 'distance' };
    const forward = velocity.x * direction.x + velocity.z * direction.z;
    const lateral = Math.hypot(velocity.x - forward * direction.x, velocity.z - forward * direction.z);
    // On a chained turn, the previous dash can explain momentum sideways or behind
    // the new heading. Allow its forward component to coast; foreign impulses still stop the dash.
    const carried = previousHeading && tick < 5 ? Math.min(SHADOW.maxGroundSpeed, Math.max(0, velocity.x * previousHeading.x + velocity.z * previousHeading.z)) : 0;
    const rx = velocity.x - carried * (previousHeading?.x ?? 0), rz = velocity.z - carried * (previousHeading?.z ?? 0);
    const residualForward = rx * direction.x + rz * direction.z;
    if (residualForward < -.08 || Math.hypot(rx - residualForward * direction.x, rz - residualForward * direction.z) > .35 || Math.hypot(velocity.x, velocity.z) > 1.25)
        return { kind: 'stop', reason: 'external' };
    const limit = boostGround ? SHADOW.maxGroundSpeed : SHADOW.maxCoastSpeed;
    const room = Math.max(0, Math.sqrt(Math.max(0, limit * limit - lateral * lateral)) - forward);
    let amount = 0;
    if (tick === 0)
        amount = Math.min(boostGround ? SHADOW.initialGroundImpulse : SHADOW.initialCoastImpulse, room, remaining);
    else if (boostGround) {
        const target = Math.min(remaining, tick < 8 ? SHADOW.cruiseSpeed : Math.max(0, (11 - tick) * .15));
        amount = Math.max(0, Math.min(SHADOW.groundImpulse, room, target - SHADOW.groundRetention * forward));
    }
    const impulse = { x: direction.x * amount, y: 0, z: direction.z * amount };
    const predicted = { x: velocity.x + impulse.x, y: 0, z: velocity.z + impulse.z }, length = Math.hypot(velocity.x + impulse.x, velocity.z + impulse.z);
    const lookahead = length > .001 ? { x: predicted.x * Math.min(.5, length) / length, y: 0, z: predicted.z * Math.min(.5, length) / length } : { x: direction.x * .1, y: 0, z: direction.z * .1 };
    return { kind: 'move', impulse, lookahead };
}
