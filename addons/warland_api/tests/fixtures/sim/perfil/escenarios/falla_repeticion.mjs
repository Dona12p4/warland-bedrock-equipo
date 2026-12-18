// Escenario de prueba del perfilado: falla solo al relanzarse
import {escenarioScroll} from '../../scroll/escenarios/_comun.mjs';
if (process.argv.includes('--_repeticion')) process.exit(3);
export default escenarioScroll({
  nombre: 'falla_repeticion', descripcion: 'Prueba: falla solo al relanzarse', addonId: 'scrollfix', interfaces: ['lista'],
  rutas: {consumidores: [{addonId: 'scrollfix', contractVersion: 1, rpPath: 'tests/fixtures/sim/scroll/rp', interfaces: [
    {interfaceId: 'lista', design: {kind: 'namespace', control: 'scroll_form.lista'}},
  ]}]},
  titulo: 'Lista larga', cuerpo: (e) => `pulsado: ${e.pulsado}`,
});
