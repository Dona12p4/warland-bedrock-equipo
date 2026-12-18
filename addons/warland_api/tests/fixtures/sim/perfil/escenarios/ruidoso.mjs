// Escenario de prueba del perfilado: escribe en consola al cargar
import {escenarioScroll} from '../../scroll/escenarios/_comun.mjs';
console.log('RUIDO');
export default escenarioScroll({
  nombre: 'ruidoso', descripcion: 'Prueba: escribe en consola al cargar', addonId: 'scrollfix', interfaces: ['lista'],
  rutas: {consumidores: [{addonId: 'scrollfix', contractVersion: 1, rpPath: 'tests/fixtures/sim/scroll/rp', interfaces: [
    {interfaceId: 'lista', design: {kind: 'namespace', control: 'scroll_form.lista'}},
  ]}]},
  titulo: 'Lista larga', cuerpo: (e) => `pulsado: ${e.pulsado}`,
});
