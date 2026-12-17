// Menú de muestra de Warland API para el simulador (ejemplo propio, no de un addon ajeno).
// Páginas: `inicio` (0 "Ver detalle", 1 "Cerrar") y `detalle` (0 "Información", 1 "Volver").
// El botón "volver" de `detalle` es el índice 1, texto "Volver" (ver VOLVER más abajo).
// El índice de VOLVER debe coincidir con el buttonIndex del backBar de menu_muestra.ui.json (lo verifica
// tests/sim_muestras.test.js contra el comportamiento observado).
// Solo usa la API pública de la SDK: ui.page / ui.onSelect / ui.open / ui.push / ui.back / ui.close.
import {ActionFormData} from '@minecraft/server-ui';

export const VOLVER = Object.freeze({indice: 1, texto: 'Volver'});

/** Registra el addon y las páginas. `alError` recibe los rechazos de push (el escenario los anota en el registro). Debe llamarse desde `arranque` (el register se envía un tick después). */
export function registrarMenuMuestra(ui, alError = (e) => { throw e; }) {
  ui.register(['menu']);
  ui.page('menu', 'inicio', () => new ActionFormData()
    .title(ui.title('menu', 'Menú de muestra'))
    .body('Bienvenido al menú de muestra.')
    .button('Ver detalle')
    .button('Cerrar'));
  ui.page('menu', 'detalle', () => new ActionFormData()
    .title(ui.title('menu', 'Detalle'))
    .body('Página de detalle.')
    .button('Información')
    .button(VOLVER.texto));
  ui.onSelect('menu', 'inicio', (player, seleccion) => {
    if (seleccion === 0) ui.push(player, 'detalle').catch(alError);
    else ui.close(player);
  });
  ui.onSelect('menu', 'detalle', (player, seleccion) => {
    if (seleccion === VOLVER.indice) ui.back(player);
  });
}

/** Abre el menú (`ui` ya registrado con registrarMenuMuestra). */
export function abrirMenuMuestra(jugador, ui) {
  return ui.open(jugador, 'menu', 'inicio');
}
