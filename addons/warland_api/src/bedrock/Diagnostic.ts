// Diagnóstico de Warland API (0.2.0): informe en texto plano con un ActionForm vanilla y sonda del enrutador.
//
//   /scriptevent warland_ui:diag      ejecutado por un jugador (ScriptEventSource.Entity)
//
// 0.1.3 retira del RP distribuido el JSON UI del diagnóstico (scroll_view a mano; sospechoso del cuelgue
// del cliente en 0.1.2). El título NO lleva marca ni tokens, de modo que el enrutador lo manda al respaldo
// (Cajero/vanilla) y no hay sesión de la SDK. Solo lee el estado del coordinador; no concede nada.
// 0.1.7: el título lleva el literal de sonda '[WLUI1|warland_ui|diagnostic]' y el texto 'WLUI-SONDA'. Esa marca no
// está registrada como ruta, así que el formulario sigue cayendo en el respaldo vanilla; 'WLUI-SONDA' muestra
// encima el panel `warland_ui_sonda` del enrutador, cuyas etiquetas A..F dicen qué literales reconoce el cliente.
// 0.2.0: misma marca y título; la sonda pasa a ser de rutas (control negativo, filtros exactos, rejilla perezosa).
import { Player, ScriptEventSource, system } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { diagnosticBody } from '../core/diagnostic.js';
import type { DiagnosticInfo } from '../core/diagnostic.js';
import type { Wired } from '../core/wire.js';

const COMMAND_ID = 'warland_ui:diag';
const PROTOCOL_VERSION = 1;
const VERSION = '0.2.3';
export const DIAG_PROBE_TITLE = '[WLUI1|warland_ui|diagnostic]WLUI-SONDA Warland UI';

export function registerDiagnostic(wired: Wired): void {
  const read = (player: Player): DiagnosticInfo => {
    const snapshot = wired.coordinator.snapshot();
    return {
      version: VERSION, protocolVersion: PROTOCOL_VERSION, registered: snapshot.registered,
      session: snapshot.sessions.find((s) => s.playerId === player.id), errors: wired.errors(), now: Date.now(),
    };
  };

  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    // Único origen aceptado, solo para este id: un jugador que ejecuta el comando.
    if (ev.id !== COMMAND_ID || ev.sourceType !== ScriptEventSource.Entity) return;
    const player = ev.sourceEntity;
    if (!(player instanceof Player)) return;
    const form = new ActionFormData().title(DIAG_PROBE_TITLE).body(diagnosticBody(read(player))).button('Cerrar');
    void form.show(player).catch(() => undefined);
  });
}
