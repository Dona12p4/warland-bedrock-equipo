import { COLOSSUS_GEAR_CONFIG as C } from '../config/ColossusGear.js';
export const suits = ['geode', 'chitin', 'astral_light', 'astral_dark'];
const pieces = ['helmet', 'chestplate', 'leggings', 'boots'];
export function completeSuit(ids) {
    return suits.find(suit => ids.length === 4 && pieces.every((piece, i) => ids[i] === 'warland_meteor:' + suit + '_' + piece));
}
export function fistDecision(landed, sneaking, ready) {
    const finisher = ready && (sneaking || landed >= 2);
    return { damage: finisher ? C.geode.finisher : C.geode.punch, finisher, next: finisher ? 0 : Math.min(2, landed + 1) };
}
/** Remove only the new outward velocity measured across the hit, retaining input and vertical velocity. */
export function resistedImpulse(before, after, source, victim) {
    const x = victim.x - source.x, z = victim.z - source.z, n = Math.hypot(x, z);
    if (n < .01)
        return;
    const delta = ((after.x - before.x) * x + (after.z - before.z) * z) / n;
    if (delta <= .015)
        return;
    const counter = -Math.min(1.5, delta) * C.geode.knockbackReduction / n;
    return { x: x * counter, y: 0, z: z * counter };
}
export function trailColor(id) {
    const colors = /snow|ice/.test(id) ? [208, 219, 223] : /red_sand|terracotta/.test(id) ? [174, 95, 61] :
        /sand/.test(id) ? [219, 191, 132] : /grass|moss|podzol/.test(id) ? [103, 131, 66] :
            /dirt|mud|clay/.test(id) ? [133, 97, 68] : /deepslate|basalt|obsidian/.test(id) ? [70, 69, 78] : [139, 135, 128];
    return { red: colors[0] / 255, green: colors[1] / 255, blue: colors[2] / 255 };
}
export function astralDarkMultiplier(light, wounded) {
    const darkness = 1 - Math.min(15, Math.max(0, light)) / 15;
    return 1 + darkness * C.astral.darknessMax + (wounded ? C.astral.darkWound : 0);
}
