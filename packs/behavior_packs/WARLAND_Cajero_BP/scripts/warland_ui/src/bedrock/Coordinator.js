// Adaptador Bedrock del coordinador: implementa Host con la API estable de @minecraft/server.
import { ScriptEventSource, system, world } from '@minecraft/server';
// bootId corto y distinto en cada carga del script (forma parte de sessionId).
export function newBootId() {
    return `b${Date.now().toString(36).slice(-8)}${Math.floor(Math.random() * 36).toString(36)}`;
}
export function createBedrockHost() {
    return {
        sendEvent: (id, message) => { system.sendScriptEvent(id, message); },
        onEvent: (handler) => {
            system.afterEvents.scriptEventReceive.subscribe((ev) => {
                // Solo orígenes de script; un /scriptevent de jugador (Entity, Block, NPCDialogue) no es de confianza.
                handler(ev.id, ev.message, ev.sourceType === ScriptEventSource.Server);
            });
        },
        onPlayerLeave: (handler) => { world.afterEvents.playerLeave.subscribe((ev) => handler(ev.playerId)); },
        everyTicks: (ticks, fn) => { system.runInterval(fn, ticks); },
        isOnline: (playerId) => world.getAllPlayers().some((p) => p.id === playerId),
        now: () => Date.now(),
    };
}
