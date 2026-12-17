// Escenario sintético de desplazamiento (solo pruebas): formulario de `filas` botones «Fila n» (más «Cerrar» si `cerrar`).
// Al responder se reabre el mismo formulario con el mismo título. El estado se expone en globalThis.__scrollfix
// (`abrir()` reabre tras cerrar(); `titulo`, `interfaz` y `filas` se pueden cambiar entre aperturas).
import {ActionFormData} from '@minecraft/server-ui';

export function escenarioScroll({nombre, descripcion, addonId, interfaces, rutas, titulo, cuerpo, cerrar = true, icono, filas = 12}) {
  const estado = {titulo, interfaz: interfaces[0], filas, pulsado: '-', abrir: () => {}};
  let ui;
  return {
    nombre, descripcion, jugador: {id: 'sim-1', name: 'Jugador'}, pantalla: {preset: 'pc-1080p'}, ...(rutas ? {rutas} : {}),
    async arranque(ctx) {
      const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
      ui = warlandUI(addonId);
      ui.register(interfaces);
      globalThis.__scrollfix = estado;
    },
    async abrir(ctx) {
      const anotar = (e) => ctx.sim.registrar('error', {mensaje: `${nombre}: ${e && e.message ? e.message : String(e)}`});
      const mostrar = () => {
        const f = new ActionFormData().title(ui.title(estado.interfaz, estado.titulo)).body(cuerpo(estado));
        for (let i = 0; i < (filas ? 12 : 0); i++) f.button(i < estado.filas ? `Fila ${i}` : '', icono);
        if (cerrar) f.button('Cerrar');
        f.show(ctx.jugador).then((r) => { if (!r.canceled) { estado.pulsado = r.selection; mostrar(); } }).catch(anotar);
      };
      estado.abrir = mostrar;
      mostrar();
    },
  };
}
