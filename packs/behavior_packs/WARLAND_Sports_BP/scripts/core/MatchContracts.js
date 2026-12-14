export function sameMatchField(a, b) {
    return a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z;
}
