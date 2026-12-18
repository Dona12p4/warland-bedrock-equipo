// Escenario de prueba del perfilado: la traza depende del pid
import {escenarioScroll} from '../../scroll/escenarios/_comun.mjs';

export default escenarioScroll({
  nombre: 'no_determinista', descripcion: 'Prueba: la traza depende del pid', addonId: 'scrollfix', interfaces: ['lista'],
  rutas: {consumidores: [{addonId: 'scrollfix', contractVersion: 1, rpPath: 'tests/fixtures/sim/scroll/rp', interfaces: [
    {interfaceId: 'lista', design: {kind: 'namespace', control: 'scroll_form.lista'}},
  ]}]},
  titulo: `Lista ${process.pid}`, cuerpo: (e) => `pulsado: ${e.pulsado}`,
});
