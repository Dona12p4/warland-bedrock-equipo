import {system, world} from '@minecraft/server';

// Only explicit gameplay cues use this channel. Group simultaneous notes,
// never the messages (multiple rewards can arrive on the same tick).
const nextNote = new WeakMap();
function formatNotice(text) {
    return '§6[Dios]§f: ' + text.replace(/§[0-9a-v]/gi, '');
}
function ring(player) {
    try {
        const now = system.currentTick;
        if (now < (nextNote.get(player) ?? 0)) return;
        player.playSound('note.pling', {volume: 0.7, pitch: 1});
        nextNote.set(player, now + 20);
    } catch {} // Leaving or muted players must not interrupt delivery to others.
}
export function notifyAction(player, text) {
    try { player.onScreenDisplay.setActionBar('§f' + text); } catch { return; }
    ring(player);
}
export function notifyPlayer(player, text) {
    try { player.sendMessage(formatNotice(text)); } catch { return; }
    ring(player);
}
export function notifyEvent(text) {
    world.sendMessage(formatNotice(text.replace(/^\[Venue\] /, '')));
    for (const player of world.getAllPlayers()) ring(player);
}
