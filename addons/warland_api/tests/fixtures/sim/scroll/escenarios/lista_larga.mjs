// Lista de 12 filas dentro de un scroll de 40 px (yMax 80) y «Cerrar» fuera. La interfaz `doble` añade un segundo scroll.
import {escenarioScroll} from './_comun.mjs';

export default escenarioScroll({
  nombre: 'lista_larga', descripcion: 'Prueba: lista larga con scroll', addonId: 'scrollfix', interfaces: ['lista', 'doble', 'raros', 'anidado'],
  rutas: {consumidores: [{addonId: 'scrollfix', contractVersion: 1, rpPath: 'tests/fixtures/sim/scroll/rp', interfaces: [
    {interfaceId: 'lista', design: {kind: 'namespace', control: 'scroll_form.lista'}},
    {interfaceId: 'doble', design: {kind: 'namespace', control: 'scroll_form.doble'}},
    {interfaceId: 'raros', design: {kind: 'namespace', control: 'scroll_form.raros'}},
    {interfaceId: 'anidado', design: {kind: 'namespace', control: 'scroll_form.anidado'}},
  ]}]},
  titulo: 'Lista larga', cuerpo: (e) => `pulsado: ${e.pulsado}`,
});
