let busy = () => false;
let combat = (_victim, _attacker) => false;
export const riftBusy = () => busy();
export const riftBlocksCombat = (victim, attacker) => combat(victim, attacker);
export function bindRiftActivity(read, protection) { busy = read; combat = protection; }
