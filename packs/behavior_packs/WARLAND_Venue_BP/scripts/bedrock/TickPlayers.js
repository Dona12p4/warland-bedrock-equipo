import { system, world } from '@minecraft/server';

let tick = -1, players;
function invalidate() { tick = -1; players = undefined; }
world.afterEvents.playerSpawn.subscribe(invalidate);
world.afterEvents.playerLeave.subscribe(invalidate);

// Read-only membership for interval callbacks in this tick only. Player state stays live.
export function tickPlayers() {
    const now = system.currentTick;
    if (tick !== now) {
        players = world.getAllPlayers();
        tick = now;
    }
    return players;
}
