// Caso sintético de regresión: tres tarjetas en un scroll y un botón Confirmar fuera de él; el cuerpo refleja la selección.
import {ActionFormData} from '@minecraft/server-ui';

let ui;
export default {
  nombre: 'cosmeticos', descripcion: 'Regresión: Cosméticos', jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    ui = warlandUI('regr');
    ui.register(['cosmeticos']);
  },
  async abrir(ctx) {
    let estado = {marca: '-', hecho: false};
    const anotar = (e) => ctx.sim.registrar('error', {mensaje: `cosmeticos: ${e && e.message ? e.message : String(e)}`});
    const mostrar = () => {
      const f = new ActionFormData().title(ui.title('cosmeticos', 'Cosméticos')).body(`elegido: ${estado.marca}${estado.hecho ? ' (confirmado)' : ''}`);
      for (let i = 0; i < 3; i++) f.button(`Tarjeta ${i}`, 'textures/regr/boton');
      f.button('Confirmar', 'textures/regr/boton');
      f.show(ctx.jugador).then((r) => { if (!r.canceled) { if (r.selection === 3) estado = {...estado, hecho: true}; else estado = {marca: r.selection, hecho: false}; mostrar(); } }).catch(anotar);
    };
    mostrar();
  },
};
