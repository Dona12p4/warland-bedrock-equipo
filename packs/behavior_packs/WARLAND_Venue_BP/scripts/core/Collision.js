export function intersectsVoxel(box, p) {
    return ['x', 'y', 'z'].every(k => box.center[k] + Math.abs(box.extent[k]) > p[k] + .001 && box.center[k] - Math.abs(box.extent[k]) < p[k] + .999);
}
export function standsOnVoxel(box, p) {
    const feet = box.center.y - Math.abs(box.extent.y);
    return feet >= p.y + .95 && feet <= p.y + 1.2 && ['x', 'z'].every(k => box.center[k] + Math.abs(box.extent[k]) > p[k] && box.center[k] - Math.abs(box.extent[k]) < p[k] + 1);
}
