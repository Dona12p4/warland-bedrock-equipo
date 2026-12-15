import { system, world, type Player } from "@minecraft/server";

let tick = -1, players: Player[] | undefined;
function invalidate(): void { tick = -1; players = undefined; }
world.afterEvents.playerSpawn.subscribe(invalidate);
world.afterEvents.playerLeave.subscribe(invalidate);

// Membresía de solo lectura para callbacks de intervalo dentro de un mismo tick. El estado de cada jugador sigue vivo.
export function tickPlayers(): Player[] {
  const now = system.currentTick;
  if (tick !== now || !players) {
    players = world.getAllPlayers();
    tick = now;
  }
  return players;
}
