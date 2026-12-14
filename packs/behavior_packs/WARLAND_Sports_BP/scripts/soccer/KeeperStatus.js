import { tickPlayers } from '../bedrock/TickPlayers.js';
import { ActionBar } from "../core/ActionBar.js";
import { system, world } from "@minecraft/server";
import { hasActiveGloves, hasGloves } from "./GoalkeeperSystem.js";
// Track transitions only; a reminder every tick would obscure the power bar.
const lastArea = new Map();
export function updateKeeperStatus(players) {
    const present = new Set();
    for (const player of players) {
        present.add(player.id);
        try {
            if (!hasGloves(player)) {
                lastArea.delete(player.id);
                continue;
            }
            const active = hasActiveGloves(player);
            const previous = lastArea.get(player.id);
            if (!active && previous !== false) {
                ActionBar.show(player, "§eGuantes inactivos §7· Entra en tu área de portería");
            }
            lastArea.set(player.id, active);
        }
        catch { /* Retry a transient unloaded player or area on the next scan. */ }
    }
    for (const id of lastArea.keys())
        if (!present.has(id))
            lastArea.delete(id);
}
system.runInterval(() => updateKeeperStatus(tickPlayers()), 20);
