// Caso sintético de regresión: cuatro botones con sonido propio en button_mappings; solo se comprueba que lo llevan en la lista de dibujo.
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'sonidos', descripcion: 'Regresión: Sonidos', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['sonidos']);
  },
  async abrir(ctx) {
    let estado = '-';
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `sonidos: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('sonidos', 'Sonidos')).body(`ultimo: ${estado}`);
      for (let i = 0; i < 4; i++) f.button(`Sonido ${i}`, 'textures/regr/boton');
      f.show(ctx.jugador).then((r) => { if (!r.canceled) { estado = r.selection; if (r.selection === 0) ctx.jugador.playSound('regr.variado', {volume: 0.6}); mostrar(); } }).catch(anotar);
    };
    mostrar();
  },
};
