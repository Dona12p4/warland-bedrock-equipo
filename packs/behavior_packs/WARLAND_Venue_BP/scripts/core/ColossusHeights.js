// Fit the signed grade along the direction of travel. A rigid body has one
// grade. The segmented body can bend over a crest or into a hollow.
function grade(cells) {
    if (cells.length < 2)
        return 0;
    let sum = 0, heights = 0, squares = 0, cross = 0;
    const base = cells[0].y;
    for (const { along, y } of cells) {
        sum += along;
        heights += y - base;
        squares += along * along;
        cross += along * (y - base);
    }
    const variance = squares - sum * sum / cells.length;
    const slope = variance > .01 ? (cross - sum * heights / cells.length) / variance : 0;
    return Math.round(100 * Math.max(-1, Math.min(1, slope)));
}
export function supportOffset(profile, along) {
    return along * (along < 0 ? profile.rear : profile.front) / 100;
}
export function fitSupport(cells, segmented, halfCell) {
    if (!cells.length)
        return;
    const key = (x, z) => x + ',' + z;
    const grid = new Map(cells.map(c => [key(c.x, c.z), c]));
    const radius = (c) => c.radius2 ?? c.along * c.along;
    const center = cells.reduce((a, b) => radius(a) < radius(b) ? a : b);
    // Trace the shelf supporting the centre. A low pocket beside the tail
    // can be spanned, but a vertical face rising into the body is an obstacle.
    const supported = [center], seen = new Set([center]);
    for (let i = 0; i < supported.length; i++) {
        const c = supported[i];
        for (const id of [key(c.x - 1, c.z), key(c.x + 1, c.z), key(c.x, c.z - 1), key(c.x, c.z + 1)]) {
            const neighbor = grid.get(id);
            if (neighbor && !seen.has(neighbor) && Math.abs(neighbor.y - c.y) <= 2) {
                supported.push(neighbor);
                seen.add(neighbor);
            }
        }
    }
    if (supported.length < cells.length / 2)
        return;
    const rear = grade(segmented ? supported.filter(c => c.along <= 0) : supported);
    const front = segmented ? grade(supported.filter(c => c.along >= 0)) : rear;
    const profile = { rear, front, y: -Infinity };
    for (const c of supported) {
        const lo = c.along - halfCell, hi = c.along + halfCell;
        const underside = Math.min(supportOffset(profile, lo), supportOffset(profile, hi), lo < 0 && hi > 0 ? 0 : Infinity);
        profile.y = Math.max(profile.y, c.y - underside);
    }
    for (const c of cells) {
        if (!seen.has(c) && c.y > profile.y + supportOffset(profile, c.along) - 1)
            return;
    }
    return profile;
}
