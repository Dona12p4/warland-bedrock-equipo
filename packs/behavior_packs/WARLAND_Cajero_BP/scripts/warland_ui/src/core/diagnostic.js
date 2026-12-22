// Formulario de diagnóstico de Warland API: lógica pura (sin @minecraft/*). El adaptador Bedrock
// (src/bedrock/Diagnostic.ts) solo abre el formulario y reenvía la selección. Es también el ejemplo de
// uso del protocolo de tokens: lo que aquí se arma con titleWithTokens/roleLabel/slotLabel lo reconoce el
// JSON UI que genera `npm run ui` a partir de registro/ui/warland_ui_diagnostic.ui.json.
//
// Mapa de botones del formulario (índice = orden en que el script añade los botones; `regionRanges`
// y la descripción comparten esta única fuente, y una prueba lo comprueba):
//   0-2   tabs     pestañas Resumen / Consumidores / Sesión      -> {kind:'tab'}
//   3     actions  rol primary   "Actualizar"                    -> {kind:'refresh'}
//   4     actions  rol secondary "Cerrar"                        -> {kind:'close'}
//   5-7   tiles    canales 0-2 (consumidores, sesión, errores)   -> {kind:'refresh'} (informativos)
//   8-23  mapa     16 casillas, una por consumidor registrado    -> {kind:'refresh'} (informativas)
//   24    cierre   la X del backBar (DIAG_CLOSE_INDEX)           -> {kind:'close'}
// Pulsar cualquier botón cierra el formulario de Bedrock, por eso los informativos reabren la misma pestaña.
import { regionRanges, roleLabel, slotLabel, stripCodes, titleWithTokens } from '../../sdk/tokens.js';
export const DIAG_ADDON_ID = 'warland_ui';
export const DIAG_INTERFACE_ID = 'diagnostic';
export const DIAG_TAB_FLAG = 'tab';
export const DIAG_TABS = ['resumen', 'consumidores', 'sesion'];
export const DIAG_REGIONS = [
    { id: 'tabs', count: 3 }, { id: 'actions', count: 2 }, { id: 'tiles', count: 3 }, { id: 'mapa', count: 16 },
];
// La X del backBar es un botón más, justo después de la última región.
export const DIAG_CLOSE_INDEX = DIAG_REGIONS.reduce((sum, r) => sum + r.count, 0);
export const DIAG_ICON = 'textures/items/book_normal'; // icono vanilla de cada consumidor registrado
const TAB_TEXT = { resumen: 'Resumen', consumidores: 'Consumidores', sesion: 'Sesión' };
const CELL_TEXT_MAX = 12;
const RANGES = regionRanges(DIAG_REGIONS);
export function diagnosticBody(info) {
    const lines = [`Warland API ${stripCodes(info.version)}`, `protocolVersion ${info.protocolVersion}`, `Consumidores registrados: ${info.registered.length}`];
    for (const c of info.registered) {
        const interfaces = c.interfaces.length > 0 ? c.interfaces.map(stripCodes).join(', ') : 'sin interfaces';
        lines.push(`- ${stripCodes(c.addonId)}: ${interfaces} (contrato ${c.contractVersion})`);
    }
    const s = info.session;
    if (s === undefined)
        lines.push('Sesión: sin sesión activa');
    else {
        const lease = info.now === undefined ? `lease hasta ${s.leaseUntil} ms` : `lease caduca en ${Math.max(0, Math.round((s.leaseUntil - info.now) / 1000))} s`;
        lines.push(`Sesión: propietario ${stripCodes(s.owner)}, interfaz ${stripCodes(s.interfaceId)}`);
        lines.push(`Pila: ${s.stack.map(stripCodes).join(' > ')} (generación ${s.generation}, ${lease})`);
    }
    lines.push(`Errores internos: ${info.errors}`);
    return lines.join('\n');
}
export function diagnosticLabels(info, tab) {
    const buttons = [];
    for (const t of DIAG_TABS)
        buttons.push({ text: TAB_TEXT[t] });
    buttons.push({ text: roleLabel('primary', 'Actualizar') }, { text: roleLabel('secondary', 'Cerrar') });
    buttons.push({ text: slotLabel('0', String(info.registered.length)) }, { text: slotLabel('1', info.session === undefined ? 'No' : 'Sí') }, { text: slotLabel('2', String(info.errors)) });
    for (let k = 0; k < RANGES.mapa.count; k++) {
        const c = info.registered[k];
        buttons.push(c === undefined ? { text: '' } : { text: stripCodes(c.addonId).slice(0, CELL_TEXT_MAX), icon: DIAG_ICON });
    }
    buttons.push({ text: '' }); // cierre (X del backBar): sin texto
    return {
        title: titleWithTokens(DIAG_ADDON_ID, DIAG_INTERFACE_ID, 'Diagnóstico de Warland API', [[DIAG_TAB_FLAG, tab]]),
        body: diagnosticBody(info),
        buttons,
    };
}
// Un índice fuera del formulario cierra: nunca reabre nada por un valor inesperado.
export function diagnosticSelection(index) {
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > DIAG_CLOSE_INDEX)
        return { kind: 'close' };
    const tabs = RANGES.tabs;
    if (index >= tabs.first && index < tabs.first + tabs.count)
        return { kind: 'tab', tab: DIAG_TABS[index - tabs.first] };
    const actions = RANGES.actions;
    if (index === actions.first)
        return { kind: 'refresh' };
    if (index === actions.first + 1 || index === DIAG_CLOSE_INDEX)
        return { kind: 'close' };
    return { kind: 'refresh' };
}
