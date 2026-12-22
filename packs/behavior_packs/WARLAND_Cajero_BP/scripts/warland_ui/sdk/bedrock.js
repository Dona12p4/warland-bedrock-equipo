// Enlace Bedrock de la SDK de Warland UI (@minecraft/server 2.12.0, @minecraft/server-ui 2.0.0).
// COPIA este directorio (protocol.ts, runtime.ts, bedrock.ts, tokens.ts, VERSION) tal cual a tu addon; `verify`
// detecta copias divergentes. Solo importa de ./ y de @minecraft/*.
//
// Uso:
//   const ui = warlandUI('miaddon');
//   ui.register(['menu']); // seguro en el nivel superior del script: el envío real se difiere al tick siguiente
//   ui.page('menu', 'portada', (p, d) => new ActionFormData().title(ui.title('menu', 'Mi menú')).button('Entrar'));
//   ui.onSelect('menu', 'portada', (p, i) => { /* revalidar siempre aquí: nada se concede por el menú */ });
//   ui.open(player, 'menu', 'portada');
//
// Llama a warlandUI() una sola vez por addon (cada llamada suscribe sus propios eventos).
// IMPORTANTE: llama siempre a ui.close(player) al terminar. Si no, el coordinador mantiene la sesión
// hasta que caduca el lease (60 s) y bloquea otros menús de ese jugador.
import { ScriptEventSource, system, world } from '@minecraft/server';
import { createWarlandUI } from './runtime.js';
const EVENT_PREFIX = 'warland_ui:';
export function warlandUI(addonId) {
    let counter = 0;
    const ports = {
        sendEvent: (id, message) => { system.sendScriptEvent(id, message); },
        onEvent: (handler) => {
            system.afterEvents.scriptEventReceive.subscribe((event) => {
                if (!event.id.startsWith(EVENT_PREFIX))
                    return;
                // Solo un script (no un /scriptevent de jugador o bloque) puede ser coordinador.
                handler(event.id, event.message, event.sourceType === ScriptEventSource.Server);
            });
        },
        after: (ticks, fn) => { system.runTimeout(fn, ticks); },
        every: (ticks, fn) => {
            const handle = system.runInterval(fn, ticks);
            return () => { system.clearRun(handle); };
        },
        show: async (player, form) => {
            const response = await form.show(player);
            const reason = response.cancelationReason;
            if (!response.canceled)
                return { canceled: false, selection: response.selection };
            return { canceled: true, cancelationReason: reason === 'UserBusy' ? 'UserBusy' : 'UserClosed' };
        },
        // Nunca lanza: un jugador inválido (desconectado) devuelve ''.
        playerId: (player) => { try {
            return player.isValid ? player.id : '';
        }
        catch {
            return '';
        } },
        isValid: (player) => { try {
            return player.isValid;
        }
        catch {
            return false;
        } },
        newRequestId: () => { counter += 1; return `${addonId}-${system.currentTick}-${counter}`; },
        warn: (message) => { console.warn(message); },
    };
    const ui = createWarlandUI(addonId, ports);
    // El jugador sale: se descarta la sesión local y su referencia al Player.
    world.afterEvents.playerLeave.subscribe((event) => { ui.forgetPlayer(event.playerId); });
    return ui;
}
