/** IDs nativos: Bedrock representa la hierba doble con sea_grass_type. */
export const aquaticPlant = (type) => type === 'minecraft:seagrass' || type === 'minecraft:kelp';
export function plantWater(value) {
    return aquaticPlant(value.type) && value.waterlogged === true && !value.protected && value.terrainSafety === 'ordinary'
        ? { type: 'minecraft:water', states: { liquid_depth: 0 } } : undefined;
}
/** Cambios nativos tras perder soporte o cortar la punta del kelp. Solo los
 * estados propios conocidos; jamás aire, lava, inventarios ni otros bloques. */
export function naturalAquaticChange(before, current) {
    if (!plantWater(before) || current.protected)
        return false;
    if (!current.preserve && (current.type === 'minecraft:water' || current.type === 'minecraft:flowing_water'))
        return true;
    if (!plantWater(current) || before.type !== current.type)
        return false;
    if (before.type === 'minecraft:kelp')
        return [before, current].every(v => Object.keys(v.states).length === 1 &&
            Number.isInteger(v.states.kelp_age) && Number(v.states.kelp_age) >= 0 && Number(v.states.kelp_age) <= 25);
    return Object.keys(before.states).length === 1 && Object.keys(current.states).length === 1 &&
        before.states.sea_grass_type === 'double_bot' && current.states.sea_grass_type === 'default';
}
