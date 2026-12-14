export function liquidKind(type) {
    if (type === 'minecraft:water' || type === 'minecraft:flowing_water')
        return 'water';
    if (type === 'minecraft:lava' || type === 'minecraft:flowing_lava')
        return 'lava';
}
/** Solo flujo del mismo líquido; jamás permite sustituir agua por lava o bloques ajenos. */
export function sameLiquid(a, b) {
    const kind = liquidKind(a.type);
    return kind !== undefined && kind === liquidKind(b.type);
}
