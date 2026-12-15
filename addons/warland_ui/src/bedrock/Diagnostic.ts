// Consumidor de diagnóstico de Warland UI: formulario `diagnostic` del propio addon. Es el ejemplo de uso
// de la SDK para los creadores de addons: registra la interfaz, define la página, atiende la selección y
// CIERRA la sesión al terminar (si no, el coordinador la mantiene hasta que caduca el lease).
//
//   /scriptevent warland_ui:diag      ejecutado por un jugador (ScriptEventSource.Entity)
//
// El diagnóstico no concede nada: "Actualizar" solo reabre y vuelve a leer el estado del coordinador.
// Qué hace cada botón lo decide `diagnosticSelection` (src/core/diagnostic.ts, mapa de índices documentado allí).
import { Player, ScriptEventSource, system } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { warlandUI } from '../../sdk/bedrock.js';
import { DIAG_TABS, DIAG_ADDON_ID, DIAG_INTERFACE_ID, diagnosticLabels, diagnosticSelection } from '../core/diagnostic.js';
import type { DiagTab, DiagnosticInfo } from '../core/diagnostic.js';
import type { Wired } from '../core/wire.js';

const COMMAND_ID = 'warland_ui:diag';
const PAGE = 'main';
const PROTOCOL_VERSION = 1;
const VERSION = '0.1.2';

const asTab = (data: unknown): DiagTab => {
  const tab = (data as { tab?: unknown } | undefined)?.tab;
  return (DIAG_TABS as readonly unknown[]).includes(tab) ? (tab as DiagTab) : 'resumen';
};

export function registerDiagnostic(wired: Wired): void {
  const ui = warlandUI(DIAG_ADDON_ID);
  ui.register([DIAG_INTERFACE_ID]); // la SDK difiere el envío al tick siguiente (ejecución temprana)

  const read = (player: Player): DiagnosticInfo => {
    const snapshot = wired.coordinator.snapshot();
    return {
      version: VERSION, protocolVersion: PROTOCOL_VERSION, registered: snapshot.registered,
      session: snapshot.sessions.find((s) => s.playerId === player.id), errors: wired.errors(), now: Date.now(),
    };
  };

  ui.page(DIAG_INTERFACE_ID, PAGE, (player, data) => {
    const labels = diagnosticLabels(read(player), asTab(data));
    // Los botones se añaden en el orden de DIAG_REGIONS (+ la X): el índice es el contrato con el JSON UI.
    const form = new ActionFormData().title(labels.title).body(labels.body);
    for (const b of labels.buttons) {
      if (b.icon === undefined) form.button(b.text);
      else form.button(b.text, b.icon);
    }
    return form;
  });

  ui.onSelect(DIAG_INTERFACE_ID, PAGE, (player, selection, ctx) => {
    const choice = diagnosticSelection(selection);
    if (choice.kind === 'close') { ui.close(player); return; }
    // Pestaña nueva, o la misma si es "Actualizar"/informativo: reabre (nada que autorizar).
    const tab = choice.kind === 'tab' ? choice.tab : asTab(ctx.data);
    void ui.open(player, DIAG_INTERFACE_ID, PAGE, { tab });
  });

  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    // Único origen no-script aceptado, solo para este id: un jugador que ejecuta el comando.
    if (ev.id !== COMMAND_ID || ev.sourceType !== ScriptEventSource.Entity) return;
    const player = ev.sourceEntity;
    if (!(player instanceof Player)) return;
    void ui.open(player, DIAG_INTERFACE_ID, PAGE, { tab: 'resumen' });
  });
}
