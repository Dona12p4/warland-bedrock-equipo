// Caso sintético de regresión: tablón de 8 misiones en un scroll de 40 px; al pulsar se anota la elegida y se reabre.
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'misiones', descripcion: 'Regresión: Misiones', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['misiones']);
  },
  async abrir(ctx) {
    let estado = '-';
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `misiones: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('misiones', 'Misiones')).body(`pulsado: ${estado}`);
      for (let i = 0; i < 8; i++) f.button(`Misión ${i}`, 'textures/regr/boton');
      f.show(ctx.jugador).then((r) => { if (!r.canceled) { estado = r.selection; mostrar(); } }).catch(anotar);
    };
    mostrar();
  },
};
