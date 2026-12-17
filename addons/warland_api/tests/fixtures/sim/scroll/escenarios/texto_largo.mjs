// Texto de 12 líneas dentro de un scroll de 40 px (yMax 80), sin botones dentro del contenido.
import {escenarioScroll} from './_comun.mjs';

export default escenarioScroll({
  nombre: 'texto_largo', descripcion: 'Prueba: texto largo con scroll', addonId: 'scrollfix', interfaces: ['texto'],
  rutas: {consumidores: [{addonId: 'scrollfix', contractVersion: 1, rpPath: 'tests/fixtures/sim/scroll/rp', interfaces: [
    {interfaceId: 'texto', design: {kind: 'namespace', control: 'scroll_form.texto'}},
  ]}]},
  titulo: 'Texto largo', filas: 0, cuerpo: () => Array.from({length: 12}, (_, i) => `Linea ${i + 1}`).join('\n'),
});
