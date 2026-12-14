const axes = ['x', 'y', 'z'];
// R3 socket, in Blockbench pixels. The exporter mirrors X: facing south
// (+Z world), the socket at +24.3 in the model is west of the actor.
const socket = { x: 24.3, y: 15, z: -28 };
const quantize = (n) => Math.min(2048, Math.max(-2048, Math.round(4 * n))) || 0;
export function emergenceAnchorLocal(position, bearing, anchor) {
    if (!anchor)
        return { x: 0, y: 0, z: 0 };
    const x = anchor.x - position.x, z = anchor.z - position.z;
    const forward = x * bearing.dx + z * bearing.dz, side = z * bearing.dx - x * bearing.dz;
    return {
        x: quantize(16 * side - socket.x), y: quantize(16 * (anchor.y - position.y) - socket.y),
        z: quantize(-16 * forward - socket.z),
    };
}
/** Transmit relative coordinates in 1/64-block units; large world coordinates never enter Molang. */
export function updateEmergenceAnchor(mob, position, bearing, anchor, age = 0) {
    const elapsed = Math.min(112, Math.max(0, Math.floor(age)));
    if (mob.getProperty('warland_venue:coast_entrance_tick') !== elapsed)
        mob.setProperty('warland_venue:coast_entrance_tick', elapsed);
    const values = emergenceAnchorLocal(position, bearing, anchor);
    for (const axis of axes) {
        const key = 'warland_venue:coast_anchor_' + axis;
        if (mob.getProperty(key) !== values[axis])
            mob.setProperty(key, values[axis]);
    }
}
