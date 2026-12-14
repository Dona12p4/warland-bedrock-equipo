/** El césped y la tierra se convierten entre sí durante el sondeo/impacto.
 * Solo permutaciones vanilla observadas: dirt_type=normal en tierra y césped
 * sin estados. No acepta tierra gruesa, estados ajenos ni otros materiales,
 * inventarios ni una roca ajena. El diario conserva lo observado antes de escribir. */
export function naturalSoilChange(before, current) {
    const soil = (v) => (v.type === 'minecraft:dirt' || v.type === 'minecraft:grass_block') &&
        !v.protected && !v.preserve && (!v.terrainSafety || v.terrainSafety === 'ordinary') &&
        (Object.keys(v.states).length === 0 || (v.type === 'minecraft:dirt' && Object.keys(v.states).length === 1 && v.states.dirt_type === 'normal'));
    return soil(before) && soil(current);
}
export const isVanillaLeaf = (type) => /^minecraft:(?:leaves2?|.*_leaves)$/.test(type);
/** Cambios nativos de hojas, sin admitir otra especie, persistencia ni datos protegidos. */
export function naturalLeafChange(before, current) {
    if (!isVanillaLeaf(before.type) || before.protected || before.preserve || current.protected || current.preserve)
        return false;
    // No restaurar después una hoja natural que ya desapareció antes de nuestra escritura.
    if (current.type === 'minecraft:air')
        return before.states.persistent_bit === false && Object.keys(current.states).length === 0;
    if (current.type !== before.type || typeof before.states.update_bit !== 'boolean' || typeof current.states.update_bit !== 'boolean')
        return false;
    const keys = Object.keys(before.states).filter(k => k !== 'update_bit'), other = Object.keys(current.states).filter(k => k !== 'update_bit');
    return keys.length === other.length && keys.every(k => Object.hasOwn(current.states, k) && before.states[k] === current.states[k]);
}
/** Una enredadera nativa puede perder caras al retirarse un apoyo. Solo admite
 * reducción de bits certificados, nunca crecimiento, inventarios ni otros datos. */
export function naturalVineChange(before, current) {
    if (before.type !== 'minecraft:vine' || before.terrainSafety !== 'ordinary' || before.protected || current.protected)
        return false;
    const valid = (b) => Object.keys(b.states).length === 1 && Number.isInteger(b.states.vine_direction_bits) && Number(b.states.vine_direction_bits) >= 0 && Number(b.states.vine_direction_bits) <= 15;
    if (!valid(before))
        return false;
    if (current.type === 'minecraft:air')
        return !current.preserve && Object.keys(current.states).length === 0;
    if (current.type !== before.type || current.terrainSafety !== 'ordinary' || !valid(current))
        return false;
    const old = Number(before.states.vine_direction_bits), now = Number(current.states.vine_direction_bits);
    return (old & now) === now;
}
/** Permite registrar edad y hojas del mismo tallo certificado antes del fill. */
export function naturalBambooChange(before, current) {
    const certified = (b) => b.type === 'minecraft:bamboo' && b.terrainSafety === 'ordinary' && !b.protected && !b.waterlogged &&
        Object.keys(b.states).length === 3 && typeof b.states.age_bit === 'boolean' &&
        ['no_leaves', 'small_leaves', 'large_leaves'].some(size => size === b.states.bamboo_leaf_size) &&
        (b.states.bamboo_stalk_thickness === 'thin' || b.states.bamboo_stalk_thickness === 'thick');
    return certified(before) && certified(current) && before.states.bamboo_stalk_thickness === current.states.bamboo_stalk_thickness &&
        (before.states.age_bit === false || current.states.age_bit === true);
}
