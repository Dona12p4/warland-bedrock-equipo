// Caso sintético de regresión: ocho criaturas con una imagen que no existe; el simulador avisa de la textura.
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'bestiario', descripcion: 'Regresión: Bestiario', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['bestiario']);
  },
  async abrir(ctx) {
    let estado = 0;
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `bestiario: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('bestiario', 'Bestiario')).body(`vistas: ${estado}`);
      for (let i = 0; i < 8; i++) f.button(`Criatura ${i}`, 'textures/regr/no_existe');
      f.show(ctx.jugador).then((r) => { if (!r.canceled) { estado += 1; mostrar(); } }).catch(anotar);
    };
    mostrar();
  },
};
