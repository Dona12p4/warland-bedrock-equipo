import {system,world,type Player} from '@minecraft/server';

let tick=-1,players:Player[]|undefined;
function invalidate(){tick=-1;players=undefined;}
world.afterEvents.playerSpawn.subscribe(invalidate);
world.afterEvents.playerLeave.subscribe(invalidate);

// Lista de solo lectura para los intervalos de este tick. El estado de cada jugador sigue vivo.
export function tickPlayers():Player[]{
  const now=system.currentTick;
  if(tick!==now){players=world.getAllPlayers();tick=now;}
  return players!;
}
