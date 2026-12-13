import { abilityTiming } from './ColossusAbilities.js';
export const GORILLA = {
    id: 'warland_meteor:gorilla', totem: 'warland_meteor:primordial_totem',
    pose: 'warland_venue:gorilla_pose', cooldown: 140, rewardStage: 8,
    attacks: {
        manotazo: { pose: 2, ticks: 44, impact: 18, radius: 3, power: abilityTiming.latigazo.power, cap: abilityTiming.latigazo.damage },
        carga: { pose: 3, ticks: 56, impact: 19, radius: 2.2, power: abilityTiming.emboscada.power, cap: abilityTiming.emboscada.damage },
        salto: { pose: 4, ticks: 60, impact: 34, radius: 3.5, power: abilityTiming.desplome.power, cap: abilityTiming.desplome.damage }
    }
};
const clamp = (n) => Math.max(0, Math.min(1, n));
export function gorillaCharge(age) {
    const u = clamp((age - 13) / 27);
    return 4 * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
}
export function gorillaLeap(age) {
    const u = clamp((age - 15.2) / 18.8);
    return { along: u, height: 35 / 16 * 4 * u * (1 - u) };
}
export function gorillaHit(name, p, center, dx, dz) {
    const x = p.x - center.x, z = p.z - center.z;
    if (Math.abs(p.y - center.y) > 2.5 || Math.hypot(x, z) > GORILLA.attacks[name].radius)
        return false;
    return name === 'salto' || x * dx + z * dz >= -.2;
}
