function vegetation(block) {
    const id = block.typeId;
    return id === "minecraft:short_grass" || id === "minecraft:tall_grass" || id === "minecraft:grass" || id.endsWith("_flower") || id === "minecraft:dandelion" || id === "minecraft:poppy" || id === "minecraft:fern" || id === "minecraft:large_fern" || id === "minecraft:dead_bush";
}
export function isDiscGround(block) {
    return !!block && !block.isAir && !block.isLiquid && !vegetation(block);
}
export function isDiscWall(block) {
    return !!block && isDiscGround(block) && block.typeId !== "minecraft:snow_layer";
}
/** Surface height only when the disc is close enough to land. */
export function landingSurface(dimension, p) {
    let y = Math.floor(p.y - 0.2);
    let below = dimension.getBlock({ x: Math.floor(p.x), y, z: Math.floor(p.z) });
    if (isDiscGround(below) && y < Math.floor(p.y)) {
        const upper = dimension.getBlock({ x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) });
        if (upper?.typeId === "minecraft:snow_layer") {
            below = upper;
            y = Math.floor(p.y);
        }
    }
    if (!isDiscGround(below))
        return null;
    const surface = y + (below?.typeId === "minecraft:snow_layer" ? 0.125 : 1);
    return p.y <= surface + 0.2 ? surface : null;
}
