import { contactAlong, flatDistanceSquared } from './ColossusReach.js';
import { abilityTiming } from './ColossusAbilities.js';
export const GORILLA = {
    id: 'warland_meteor:gorilla', totem: 'warland_meteor:primordial_totem',
    pose: 'warland_venue:gorilla_pose', cooldown: 140, rewardStage: 8,
    attacks: {
        manotazo: { pose: 2, ticks: 44, impact: 18, radius: 3.65, power: abilityTiming.latigazo.power, cap: abilityTiming.latigazo.damage },
        carga: { pose: 3, ticks: 56, impact: 19, radius: 2.6, power: abilityTiming.emboscada.power, cap: abilityTiming.emboscada.damage },
        salto: { pose: 4, ticks: 60, impact: 34, radius: 3.5, power: abilityTiming.desplome.power, cap: abilityTiming.desplome.damage }
    }
};
export const gorillaCycle = ['manotazo', 'carga', 'salto'];
export const gorillaMaxHop = 2.25;
export const gorillaRock = { impact: 42, radius: 1.5, range: 16, height: 6, catchUp: 4 };
export function gorillaRockImpact(from, to, extended) {
    const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const launch = GORILLA.attacks.manotazo.impact;
    return extended ? Math.max(gorillaRock.impact, launch + Math.ceil(distance / .7)) : gorillaRock.impact;
}
export const gorillaShock = { reach: 6.6, radius: 1.5, vertical: 1.9, ledge: 3.2 };
const chargeTravel = 4, leapTravel = 1, verticalReach = 2.5;
export function gorillaActivationRange(attack) {
    const travel = attack === 'carga' ? chargeTravel : attack === 'salto' ? leapTravel : 0;
    return GORILLA.attacks[attack].radius + travel;
}
export function gorillaCanStart(attack, p, from) {
    return Math.abs(p.y - from.y) <= verticalReach && flatDistanceSquared(p, from) <= gorillaActivationRange(attack) ** 2;
}
const clamp = (n) => Math.max(0, Math.min(1, n));
export function gorillaCharge(age) {
    const u = clamp((age - 13) / 27);
    return chargeTravel * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
}
export function gorillaLeap(age, travel = leapTravel) {
    const u = clamp((age - 15.2) / 18.8);
    return { along: travel * u, height: 35 / 16 * 4 * u * (1 - u) };
}
export function gorillaHit(name, p, center, dx, dz) {
    const x = p.x - center.x, z = p.z - center.z;
    if (Math.abs(p.y - center.y) > verticalReach || x * x + z * z > GORILLA.attacks[name].radius ** 2)
        return false;
    return name === 'salto' || x * dx + z * dz >= -.2;
}
export function gorillaContact(attack, p, from, to, heading) {
    const center = attack === 'carga' ? contactAlong(p, from, to) : to;
    return gorillaHit(attack, p, center, heading.dx, heading.dz) ? center : undefined;
}
