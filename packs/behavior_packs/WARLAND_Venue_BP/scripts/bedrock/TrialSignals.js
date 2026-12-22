import { creatures } from '../core/Colossi.js';
import { trialCombat } from '../core/ColossusCombat.js';
import { actionBar } from './ActionBar.js';
// The unified pack coordinates this title with the other HUD channels.
let announcePhase = (player,title,options) => player.onScreenDisplay.setTitle(title,options);
export function registerPhaseTitle(presenter) { announcePhase = presenter; }
const openingText = '§aContraataca ahora';
const soloText = openingText + ' · +' + Math.round((trialCombat.openingMultiplier - 1) * 100) + ' %';
export function trialSignals(mob, kind, attackers, cue, combat, tick) {
    const d = mob.dimension;
    if (cue === 'phase') {
        for (const p of d.getPlayers({ location: mob.location, maxDistance: 40 })) {
            try {
                announcePhase(p, '§6FASE II', { subtitle: creatures[kind].name + ' · 50 %', fadeInDuration: 2, stayDuration: 23, fadeOutDuration: 6 });
            }
            catch { /* El aviso del mundo permanece. */ }
        }
    }
    if (cue === 'opening')
        for (const p of attackers) {
            const expiry = combat.openingUntil(p.id, tick);
            if (expiry !== undefined)
                actionBar(p, 'defense', attackers.length === 1 ? soloText : openingText, expiry);
        }
}
