// Escenario de prueba del cambio de preset: reutiliza el RP propio del caso `bestiario` (scroll con ramas $touch y una textura que no existe).
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'preset_touch', descripcion: 'Prueba: preset táctil', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  rutas: {consumidores: [{addonId: 'regr', contractVersion: 1, rpPath: 'tests/fixtures/sim/regresion/bestiario/rp', interfaces: [
    {interfaceId: 'bestiario', design: {kind: 'namespace', control: 'regr_bestiario.principal'}},
  ]}]},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['bestiario']);
  },
  async abrir(ctx) {
    const f = new ActionFormData().title(ui.title('bestiario', 'Bestiario')).body('preset');
    for (let i = 0; i < 8; i++) f.button(`Criatura ${i}`, 'textures/regr/no_existe');
    f.show(ctx.jugador).catch(() => {});
  },
};
