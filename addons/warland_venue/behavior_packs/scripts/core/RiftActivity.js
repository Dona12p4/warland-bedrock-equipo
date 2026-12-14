let busy = () => false;
let combat = (_victim, _attacker) => false;
export const riftBusy = () => busy();
export const riftBlocksCombat = (victim, attacker) => combat(victim, attacker);
export function bindRiftActivity(read, protection) { busy = read; combat = protection; }
// Se consulta solo al iniciar el gesto, antes de reservar la recarga del tótem.
let ownsSneak = (_player) => false;
export function bindRiftSneak(read) { ownsSneak = read; }
export const riftOwnsSneak = (player) => ownsSneak(player);
