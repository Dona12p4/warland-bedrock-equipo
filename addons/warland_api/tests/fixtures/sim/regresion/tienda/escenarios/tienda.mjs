// Caso sintético de regresión: tienda de 8 artículos en un scroll de 40 px; al pulsar se guarda la selección y se reabre.
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'tienda', descripcion: 'Regresión: tienda', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['tienda']);
  },
  async abrir(ctx) {
    let pulsado = '-';
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `tienda: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('tienda', 'Tienda')).body(`pulsado: ${pulsado}`);
      for (let i = 0; i < 8; i++) f.button(`Artículo ${i}`, 'textures/regr/boton');
      f.show(ctx.jugador).then((r) => { if (!r.canceled) { pulsado = r.selection; mostrar(); } }).catch(anotar);
    };
    mostrar();
  },
};
