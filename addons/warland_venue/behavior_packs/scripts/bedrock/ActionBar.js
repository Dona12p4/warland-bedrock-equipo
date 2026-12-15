import { system } from '@minecraft/server';
import { showEquipmentHint } from './EquipmentHud.js';
// Orden visual compartido. El núcleo se actualiza cada 10 ticks y el regreso cada 20.
const hold = { secondary: 0, weapon: 5, result: 8, defense: 12, exit: 22 };
const rank = { secondary: 0, weapon: 1, result: 2, defense: 3, exit: 4 };
const last = new WeakMap();
const pending = new Map();
const expiring = new Map();
let batch = false;
function display(p, notice) {
    const { kind, text, expiresAt } = notice, now = system.currentTick, old = last.get(p);
    if (expiresAt !== undefined && now >= expiresAt)
        return false;
    if (old && now < old.until && rank[old.kind] > rank[kind])
        return false;
    const until = Math.min(now + hold[kind], expiresAt ?? Infinity);
    if (old && old.text === text && old.kind === kind && old.expiresAt === expiresAt && now - old.sent < 20) {
        old.until = until;
        return true;
    }
    try {
        if (!showEquipmentHint(p, text))
            return false;
        last.set(p, { ...notice, sent: now, until });
        if (expiresAt === undefined)
            expiring.delete(p.id);
        else
            expiring.set(p.id, p);
        return true;
    }
    catch {
        return false;
    } // Un aviso fallido no interrumpe el juego.
}
export function actionBar(p, kind, text, expiresAt) {
    if (expiresAt !== undefined && system.currentTick >= expiresAt)
        return false;
    const notice = { kind, text, expiresAt };
    if (!batch)
        return display(p, notice);
    const previous = pending.get(p.id);
    if (previous && system.currentTick < (previous.notice.expiresAt ?? Infinity) && rank[previous.notice.kind] > rank[kind])
        return false;
    const old = last.get(p);
    if (old && system.currentTick < old.until && rank[old.kind] > rank[kind])
        return false;
    pending.set(p.id, { player: p, notice });
    return true;
}
export function registerActionBar() {
    if (batch)
        return;
    batch = true;
    system.runInterval(() => {
        for (const { player, notice } of pending.values())
            if (player.isValid)
                display(player, notice);
        pending.clear();
        // Only expire a timed message if it is still the last Venue message.
        // A weapon or an exit notice delivered this tick always takes precedence.
        for (const [id, player] of expiring) {
            const expiry = last.get(player)?.expiresAt;
            if (player.isValid && expiry !== undefined && system.currentTick < expiry)
                continue;
            expiring.delete(id);
            if (expiry === undefined)
                continue;
            last.delete(player);
            // Send a non-empty blank payload so a client ignoring empty text replaces the prior cue.
            if (player.isValid)
                try {
                    showEquipmentHint(player, ' ');
                }
                catch { /* Left this frame. */ }
        }
    }, 1);
}
// A cancelled encounter must never clear another event's action bar.
export function clearNotice(p, text) {
    if (pending.get(p.id)?.notice.text === text)
        pending.delete(p.id);
    if (last.get(p)?.text !== text)
        return;
    last.delete(p);
    expiring.delete(p.id);
    try {
        showEquipmentHint(p, ' ');
    }
    catch { /* disconnected */ }
}
