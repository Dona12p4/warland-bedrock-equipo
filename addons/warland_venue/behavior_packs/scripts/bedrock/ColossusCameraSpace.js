// Keep the near plane clear even when the centre of the lens is just outside a wall.
export function clearLens(d, p) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z))
        return false;
    const x0 = Math.floor(p.x - .32), x1 = Math.floor(p.x + .32);
    const z0 = Math.floor(p.z - .32), z1 = Math.floor(p.z + .32);
    const y0 = Math.floor(p.y - .24), y1 = Math.floor(p.y + .45);
    try {
        for (let x = x0; x <= x1; x++) {
            for (let z = z0; z <= z1; z++) {
                if (!d.isChunkLoaded({ x, y: p.y, z }))
                    return false;
                for (let y = y0; y <= y1; y++)
                    if (!d.getBlock({ x, y, z })?.isAir)
                        return false;
            }
        }
        return true;
    }
    catch {
        return false;
    }
}
// Both endpoints have their own clearance checks. Sample the space crossed by
// the eased lens too. An unexpected jump is cause to give control back.
export function clearLensTravel(d, from, to) {
    const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z;
    const steps = Math.ceil(Math.hypot(x, y, z) / .45);
    if (!Number.isFinite(steps) || steps > 6)
        return false;
    for (let i = 1; i < steps; i++) {
        const u = i / steps;
        if (!clearLens(d, { x: from.x + x * u, y: from.y + y * u, z: from.z + z * u }))
            return false;
    }
    return true;
}
// One bounded entry per player. Rejoining cannot replay a scene already seen.
const discoveryKey = 'warland_venue:seen_colossus_camera';
export const discovered = (player, token) => player.getDynamicProperty(discoveryKey) === token;
export function rememberDiscovery(player, token) { player.setDynamicProperty(discoveryKey, token); }
