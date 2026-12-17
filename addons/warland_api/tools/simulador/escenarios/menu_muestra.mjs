// Escenario: menú de muestra hecho con la SDK de Warland API (muestras/menu_muestra.js).
let muestra_;
let ui_;
// Un rechazo no se traga: queda como error en el registro del simulador (panel y traza).
const anotar = (ctx) => (e) => ctx.sim.registrar('error', {mensaje: `menu_muestra: ${e && e.message ? e.message : String(e)}`});

export default {
  nombre: 'menu_muestra',
  descripcion: 'Menú de muestra con la SDK (inicio, detalle y volver)',
  jugador: {id: 'sim-1', name: 'Jugador'},
  // Ruta propia: el RP de muestra (generado con `npm run ui`, con texturas propias) se suma al registro efectivo.
  rutas: {
    consumidores: [{
      addonId: 'muestra', contractVersion: 1, rpPath: 'tools/simulador/muestras/rp',
      interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: 'muestra_menu.root'}}],
    }],
  },
  pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    // register() va en arranque, nunca en abrir.
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    const muestra = await ctx.simulador.importar('muestras/menu_muestra.js');
    muestra_ = muestra;
    ui_ = warlandUI('muestra');
    muestra.registrarMenuMuestra(ui_, anotar(ctx));
  },
  async abrir(ctx) {
    muestra_.abrirMenuMuestra(ctx.jugador, ui_).catch(anotar(ctx));
  },
};
