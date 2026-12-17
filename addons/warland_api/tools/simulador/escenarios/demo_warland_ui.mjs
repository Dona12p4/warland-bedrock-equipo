// Escenario: la interfaz demo del propio Warland API (banco de pruebas `warland_ui:test`).
// Abre `abrir player 0` como jugador; el formulario trae el único botón "Cerrar".
// La "vuelta" a la demo es reabrirla con el campo "Disparar" del panel del navegador (emite como el jugador: sourceType Entity, igual que /scriptevent).
export default {
  nombre: 'demo_warland_ui',
  descripcion: 'Demo de Warland API (banco warland_ui:test)',
  interfaces: ['warland_ui/demo'],
  jugador: {id: 'sim-1', name: 'Jugador'},
  async abrir(ctx) {
    const {ScriptEventSource} = await ctx.simulador.importar('mc/server.js');
    ctx.emitirScriptEvent('warland_ui:test', 'abrir player 0', {
      sourceType: ScriptEventSource.Entity,
      sourceEntity: ctx.jugador,
    });
    const ok = await ctx.sim.esperarHasta(() => {
      const f = ctx.formularios.formularioAbierto(ctx.jugador.id);
      return !!f && String(f.titulo).includes('WLUI-SONDA Demo de Warland UI');
    }, 60);
    if (!ok) throw new Error('la demo de Warland API no abrió su formulario en 60 ticks');
  },
};
