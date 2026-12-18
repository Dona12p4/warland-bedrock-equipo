// Escenario del humo de sonido en la página: RP propio (copia del caso 5b `sonidos` con regr.pulsar en un .wav PCM sintético) (regr.pulsar existe; regr.grave no tiene definición).
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'sonido_pagina', descripcion: 'Prueba: sonido en la página', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  rutas: {consumidores: [{addonId: 'regr', contractVersion: 1, rpPath: 'tests/fixtures/sim/sonido/rp', interfaces: [
    {interfaceId: 'sonidos', design: {kind: 'namespace', control: 'regr_sonidos.principal'}},
  ]}]},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['sonidos']);
  },
  async abrir(ctx) {
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `sonido_pagina: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('sonidos', 'Sonidos')).body('sonido');
      for (let i = 0; i < 4; i++) f.button(`Sonido ${i}`, 'textures/regr/boton');
      f.show(ctx.jugador).then((r) => {
        if (r.canceled) return;
        if (r.selection === 0) ctx.jugador.playSound('regr.variado', {volume: 0.6});
        if (r.selection === 2) ctx.jugador.playSound('regr.grave');
        mostrar();
      }).catch(anotar);
    };
    mostrar();
  },
};
