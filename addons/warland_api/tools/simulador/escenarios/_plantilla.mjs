// Plantilla de escenario del simulador de menús (los archivos que empiezan por "_" no se listan).
//
// Cómo usarla:
//   1. Copia este archivo a tools/simulador/escenarios/<nombre>.mjs (el nombre del archivo = `nombre` de abajo).
//   2. Rellena los campos marcados como obligatorios y borra los comentarios que no necesites.
//   3. Ejecuta:  npm run simular -- <nombre>               (navegador, http://127.0.0.1:<puerto>)
//                npm run simular -- --headless <nombre>    (sin navegador, traza JSON; ideal para IAs y pruebas)
//
// Reglas que conviene recordar (detalle en tools/simulador/README.md):
//   * El escenario es ISOMORFO: corre en Node y en el navegador. No uses `fs` ni rutas de disco en los imports;
//     importa solo con ctx.importar / ctx.wlui.importar / ctx.simulador.importar. Para una ruta fuera del
//     repositorio usa rutaExterna('carpeta/relativa') (solo lectura).
//   * register() de la SDK va en `arranque`, NUNCA en `abrir` (convención: el ack llega en el tick que se avanza tras `arranque`).
//   * Un proceso por escenario: no hay "recargar" en caliente; "Reiniciar" del navegador recarga la página.
//   * Lo específico de un addon vive aquí, nunca dentro de tools/simulador/ (salvo muestras/).
//   * No modifiques el addon que simulas: el simulador solo lo lee.
// import {rutaExterna} from '../rutas.mjs';   // descomenta si el addon vive fuera de warland_api/

export default {
  // OBLIGATORIO. Texto único; por convención igual al nombre del archivo (sin .mjs). Para `npm run simular -- <nombre>` solo se aceptan letras, números, _ y -.
  nombre: 'mi_escenario',

  // Opcional. Una línea que se muestra en la lista de escenarios.
  descripcion: 'Qué demuestra este escenario',

  // Opcional. Interfaces del registro real que este escenario cubre, como '<addonId>/<interfaceId>' (ids en minúsculas,
  // dígitos y _). `npm run simular -- --listar` las usa para decir qué interfaces siguen sin escenario; las de
  // rutas.consumidores se cuentan solas.
  // interfaces: ['mi_addon/menu'],

  // OBLIGATORIO. El jugador simulado.
  //   id: obligatorio (texto). name: nombre visible (opcional). dimension: p. ej. 'minecraft:overworld' (opcional).
  //   También opcionales: propiedades ({clave: valor}, dynamic properties) e inventario (lista de ItemStack).
  jugador: {id: 'sim-1', name: 'Jugador'},

  // Opcional. El código REAL (ya compilado) del addon que quieres abrir. Debe existir en disco: si la ruta
  // no existe, el simulador falla nombrando el campo y la ruta. Compila el addon antes (su build.py o tsc).
  //   scripts: carpeta con los .js del BP (habilita ctx.importar('ruta/relativa.js')).
  //   rp:      resource pack del addon (opcional; en F1 solo se valida que exista; el enrutador sale del registro, no de este campo).
  // addon: {scripts: rutaExterna('mi_addon/addon/BP/scripts'), rp: rutaExterna('mi_addon/addon/RP')},

  // Opcional. Estado inicial del mundo simulado.
  //   propiedades: dynamic properties del mundo ({clave: valor}).
  //   tick: reloj visible inicial (system.currentTick y ticks del log); se aplica ANTES del arranque como desplazamiento,
  //         sin mover los temporizadores, así el SDK no cae en modo degradado.
  // mundo: {propiedades: {clave: 'valor'}, tick: 0},

  // Opcional. Dibujo con JSON UI: consumidores extra para el registro efectivo (como en registro/consumidores.json;
  // `rpPath` relativo a warland_api/) y RP de addons ya registrados que se leen de otra carpeta (`rp: {addonId: ruta}`).
  // rutas: {consumidores: [{addonId: 'mi_addon', contractVersion: 1, rpPath: 'ruta/al/rp', interfaces: [{interfaceId: 'menu', design: {kind: 'namespace', control: 'mi_menu.root'}}]}]},
  // Opcional. Pantalla simulada: preset ('pc-1080p' por defecto) y escalaGui (entero 1 a 4; por defecto el del preset).
  // pantalla: {preset: 'pc-1080p', escalaGui: 2},

  // Opcional. Se ejecuta una vez, antes de `abrir`, con el BP real de Warland API ya cargado y 1 tick avanzado.
  // Aquí se registran las interfaces del addon con la SDK.
  async arranque(ctx) {
    // const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');   // SDK de Warland API (BP real)
    // const ui = warlandUI('mi_addon');                                 // id de tu addon
    // ui.register([...]);                                               // tus interfaces
    // const modulo = await ctx.importar('bedrock/MiMenu.js');           // código del addon (necesita addon.scripts)
  },

  // OBLIGATORIO. Abre el menú. ctx trae:
  //   ctx.jugador            el jugador simulado (API de Player simulada)
  //   ctx.sim                el estado del simulador (tick, log, registrar(tipo, datos), esperarHasta(fn, ticks))
  //   ctx.emitirScriptEvent  (id, mensaje, {sourceType, sourceEntity}) dispara un scriptevent
  //   ctx.formularios        helpers de formularios: (es el módulo mc/server-ui.js) formularioAbierto(playerId), responder(playerId, indice, formId), cerrar(playerId)
  //   ctx.importar / ctx.wlui.importar / ctx.simulador.importar   (ver arriba)
  async abrir(ctx) {
    // Si la función de apertura solo termina al cerrar el menú, NO la esperes con await y anota su rechazo:
    //   miApertura(ctx.jugador).catch((e) => ctx.sim.registrar('error', {mensaje: String(e && e.message || e)}));
  },
};
