export const canopyBlocks = new Set(['minecraft:web', 'minecraft:sweet_berry_bush', 'minecraft:mud', 'minecraft:powder_snow']);
/** Compensación horizontal limitada al input actual; el motor conserva las colisiones. */
export function canopyImpulse(input, yaw, velocity) {
    const n = Math.hypot(input.x, input.y);
    if (n < .05)
        return;
    const r = yaw * Math.PI / 180, amount = Math.min(1, n) * .215;
    const x = (input.x * Math.cos(r) - input.y * Math.sin(r)) / n;
    const z = (input.x * Math.sin(r) + input.y * Math.cos(r)) / n;
    const along = velocity.x * x + velocity.z * z;
    const force = Math.min(.16, Math.max(0, amount - along));
    if (force < .005)
        return;
    return { x: x * force, y: 0, z: z * force };
}
