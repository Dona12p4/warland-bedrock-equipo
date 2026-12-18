// Ejecución sin navegador con traza JSON. Siempre en un proceso hijo propio por escenario
// (el singleton `sim` y los módulos cacheados no se reejecutan en el mismo proceso).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

import {SIN_PERFIL} from './perfil/perfilador.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const MAX_TICKS_FORMULARIO = 60;


const resumen = (e) => ({id: e.id, titulo: e.titulo, cuerpo: e.cuerpo, botones: e.botones.map((b) => ({...b}))});

export async function ejecutarHeadless(nombre, {pasos, dir, router = {}, pantalla, hermetico = false, perfilador = SIN_PERFIL} = {}) {
  await import('./node_registro.mjs'); // antes de cualquier otro import: instala el hook de @minecraft/*
  const {cargarEscenario, crearEntornoNode} = await import('./escenario.mjs');
  const {ejecutarEscenario} = await import('./arranque.js');
  const {cargarMetricas, metricasConAnchos} = await import('./render/fuente.js');
  const {cargarRecursosUi} = await import('./render/recursos.mjs');
  const {crearEntornoRender} = await import('./render/entorno.js');
  const {renderizarFormulario, textosVisibles, cajasVisibles} = await import('./render/motor.js');
  const {espacioUi} = await import('./render/pantalla.js');
  const {buscarBoton, fueraDeVista, inspeccionar} = await import('./render/inspector.js');
  const {formatearInspeccion} = await import('./render/inspeccion_texto.js');
  const entrada = await import('./render/entrada.js');
  const {instruccionesDibujo} = await import('./web/dibujo_modelo.js');
  const {puntoDeBoton} = await import('./recorrido/objetivo.js');
  const {sim} = await import('./mc/nucleo.js');
  const ui = await import('./mc/server-ui.js');
  const {abrirFuentesDeEscenario} = await import('./animacion/fuentes_criaturas.mjs');
  const {resolverSonidoUi} = await import('./animacion/paquete.mjs');
  const {localizarCliente} = await import('./render/cliente_vanilla.mjs');

  // Errores que escapan del addon: quedan en la traza (no matan el proceso con su traza propia).
  const alRechazo = (e) => sim.registrar('error', {mensaje: `promesa rechazada sin capturar: ${e && e.message ? e.message : String(e)}`, pila: e && e.stack});
  const alExcepcion = (e) => sim.registrar('error', {mensaje: `excepción sin capturar: ${e && e.message ? e.message : String(e)}`, pila: e && e.stack});
  process.on('unhandledRejection', alRechazo);
  process.on('uncaughtException', alExcepcion);

  perfilador.iniciar();
  let restaurarTicks = () => {};
  const formularios = [];
  const dibujos = [];
  try {
    const escenario = await cargarEscenario(nombre, dir ? {dir} : {});
    const tabla = entrada.crearDesplazamiento();
    let tituloPrevio;
    sim.forms.alAbrir = (abierto) => {
      formularios.push(resumen(abierto));
      // Política única: otro título sin marca vacía el desplazamiento; el mismo lo conserva (también tras cerrar()).
      const t = entrada.quitarMarca(abierto.titulo);
      if (tituloPrevio !== undefined && t !== tituloPrevio) tabla.limpiar();
      tituloPrevio = t;
    };
    const {jugador} = await perfilador.medirAsync('escenario', () => ejecutarEscenario(escenario, crearEntornoNode(escenario)));
    restaurarTicks = perfilador.medirTicks(sim); // después: ejecutarEscenario llama a sim.reiniciar()

    // Mismas métricas que la página: metricas.json y, si hay cliente, los anchos de letra del juego.
    const metricasBase = cargarMetricas(JSON.parse(fs.readFileSync(path.join(AQUI, 'web/fuente/metricas.json'), 'utf8')));
    // Recursos una vez por formulario abierto; la escena se recalcula con la tabla actual en cada paso.
    let recursos;
    const escenaActual = () => {
      const abierto = ui.formularioAbierto(jugador.id);
      if (!abierto) throw new Error(`no hay formulario abierto para ${jugador.id}`);
      const form = resumen(abierto);
      if (recursos?.abierto !== abierto) {
        const rutasExtra = form.botones.map((b) => b.icono).filter((i) => typeof i === 'string' && i.startsWith('textures/'));
        const r = perfilador.medir('recursos', () => cargarRecursosUi({
          escenario, rutasExtra, pantalla, perfilador,
          router: hermetico ? {...router, hermetico: true} : router,
        }));
        const metricas = metricasConAnchos(metricasBase, r.anchosFuente);
        const entorno = crearEntornoRender({documentos: r.documentos, origenes: r.origenes, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, metricas);
        recursos = {abierto, r, entorno, metricas, p: espacioUi(r.pantalla.preset, r.pantalla.escalaGui)};
      }
      const {r, entorno, p} = recursos;
      const escena = perfilador.medir('ui.calculo', () => renderizarFormulario({
        catalogo: entorno.catalogo, form, pantalla: {w: p.w, h: p.h}, medirTexto: entorno.medirTexto, tamanoTextura: entorno.tamanoTextura, desplazamiento: tabla,
      }));
      return {abierto, form, r, p, escena, entorno, metricas: recursos.metricas};
    };
    const dibujar = async () => {
      const {form, r, p, escena} = escenaActual();
      const visibles = new Set(cajasVisibles(escena));
      // Un botón cuenta como dibujado si su caja es visible, tiene área y cae (en parte) dentro de la pantalla.
      const dibujado = (c) => visibles.has(c) && c.w > 0 && c.h > 0 && c.x < p.w && c.x + c.w > 0 && c.y < p.h && c.y + c.h > 0;
      const dibujados = new Set(escena.botones.filter((b) => dibujado(b.caja)).map((b) => b.indice));
      const resumenDibujo = {
        ruta: escena.ruta,
        noSoportados: escena.noSoportados.map((n) => `${n.nombre} (${n.tipo}): ${n.motivo}`),
        propiedadesIgnoradas: escena.propiedadesIgnoradas.map((n) => `${n.nombre}.${n.propiedad}`),
        texturasAusentes: [...escena.texturasAusentes],
        avisos: [...r.avisos, ...escena.avisos],
        textos: textosVisibles(escena),
        botones: [...new Set(escena.botones.filter((b) => visibles.has(b.caja)).map((b) => b.indice))].sort((a, b) => a - b),
        botonesFormulario: form.botones.length,
        botonesSinDibujar: form.botones.map((_, i) => i).filter((i) => !dibujados.has(i)),
      };
      if (escena.scrolls) {
        resumenDibujo.scrolls = escena.scrolls;
        resumenDibujo.fueraDeVista = fueraDeVista(escena);
        resumenDibujo.supuestosScroll = {
          pxPorMuesca: entrada.PX_POR_MUESCA, umbralArrastre: entrada.UMBRAL_ARRASTRE, solapePagina: entrada.SOLAPE_PAGINA,
          alturaContenido: 'deducida del layout (SIMC-17)', persistencia: 'no verificada contra el juego',
        };
      }
      dibujos.push(resumenDibujo);
      return resumenDibujo;
    };

    let puntero = null;
    const resultado = (x, y, destino, causa) => { puntero = {x, y}; return {x, y, destino, causa}; };
    const activar = async (x, y) => {
      const {abierto, escena} = escenaActual();
      const r = inspeccionar(escena, x, y); // mismo resultado que buscarBoton, con el id de la caja
      const destino = r.objetivo ? r.objetivo.indice : null;
      if (destino !== null) {
        const sonido = escena.sonidos[r.objetivo.id];
        if (sonido) sim.registrar('sonido', {jugador: jugador.name, sonido, fuente: 'boton'});
        ui.responder(jugador.id, destino, abierto.id);
        await sim.avanzarAsync(2);
      }
      return resultado(x, y, destino, r.causa);
    };
    const inspeccion = (x, y) => {
      const {escena, p} = escenaActual();
      return inspeccionar(escena, x, y, {w: p.w, h: p.h});
    };
    const scrollsActuales = () => escenaActual().escena.scrolls ?? [];
    const centro = (s) => ({x: s.vista.x + s.vista.w / 2, y: s.vista.y + s.vista.h / 2});

    // Fuentes de los RP del escenario, abiertas en el primer sonido (igual que la ruta del menú).
    let fuentes;
    const resolverSonido = (id) => {
      fuentes ??= abrirFuentesDeEscenario({escenario, router: hermetico ? {...router, hermetico: true} : router, cliente: hermetico ? null : localizarCliente()});
      return resolverSonidoUi(fuentes, id);
    };

    const api = {
      resolverSonido,
      dibujo: dibujar,
      // Lista de dibujo de la escena actual, sin redondear (el redondeo lo hace reproducirRecorrido).
      async lista() {
        const {escena, p, entorno, metricas} = escenaActual();
        return perfilador.medir('ui.lista', () => instruccionesDibujo(escena, {escala: p.escalaGui, urlTextura: entorno.urlTextura, tamanoTextura: entorno.tamanoTextura, sonidos: escena.sonidos, estados: {}, metricas}));
      },
      async formulario() {
        const ok = await sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), MAX_TICKS_FORMULARIO);
        if (!ok) {
          const ultimas = sim.log.slice(-10).map((e) => JSON.stringify(e)).join('\n');
          throw new Error(`no apareció formulario en ${MAX_TICKS_FORMULARIO} ticks. Últimas entradas del log:\n${ultimas || '(vacío)'}`);
        }
        return resumen(ui.formularioAbierto(jugador.id));
      },
      tick: () => sim.tick,
      formularioActual() {
        const a = ui.formularioAbierto(jugador.id);
        return a ? {id: a.id, titulo: a.titulo} : null;
      },
      huella() {
        if (!recursos && ui.formularioAbierto(jugador.id)) escenaActual();
        return recursos?.r.huella ?? null;
      },
      async pulsar(indice) {
        const abierto = ui.formularioAbierto(jugador.id);
        if (!abierto) throw new Error(`pulsar(${indice}): no hay formulario abierto para ${jugador.id}`);
        ui.responder(jugador.id, indice, abierto && abierto.id);
        await sim.avanzarAsync(2);
        return {indice};
      },
      async cerrar() {
        const cerrado = !!ui.formularioAbierto(jugador.id);
        ui.cerrar(jugador.id);
        await sim.avanzarAsync(2);
        return {cerrado};
      },
      avanzar: (ticks) => sim.avanzarAsync(ticks),
      desplazamiento: () => (ui.formularioAbierto(jugador.id) ? scrollsActuales() : null),
      async rueda(muescas, {x, y} = {}) {
        const scrolls = scrollsActuales();
        if (x === undefined) {
          const s = scrolls.find((c) => c.yMax > 0);
          if (!s) return {x: 0, y: 0, destino: null, causa: 'sin_scroll'};
          ({x, y} = centro(s));
        }
        const cambio = entrada.rueda(tabla, scrolls, {x, y, muescas});
        return resultado(x, y, null, cambio ? 'desplazado' : 'sin_cambio');
      },
      async arrastrar([x0, y0], [x1, y1], {via} = {}) {
        const arrastre = entrada.crearArrastre(tabla);
        arrastre.baja(x0, y0, scrollsActuales());
        if (via) arrastre.mueve(via[0], via[1]);
        arrastre.mueve(x1, y1);
        if (arrastre.suelta().esClic) return activar(x0, y0);
        return resultado(x1, y1, null, 'arrastre');
      },
      async tecla(nombre, {scroll} = {}) {
        const scrolls = scrollsActuales();
        let s;
        if (scroll !== undefined) s = scrolls.find((c) => c.id === scroll);
        else {
          s = entrada.scrollParaTecla(scrolls, puntero) ?? undefined;
          if (!s && scrolls.filter((c) => c.yMax > 0).length > 1) throw new Error('tecla: hay varios scrolls; indica {scroll: id} o mueve el puntero antes');
        }
        const p = puntero ?? (s ? centro(s) : {x: 0, y: 0});
        if (!s) return {x: p.x, y: p.y, destino: null, causa: 'sin_scroll'};
        const antes = tabla.get(s.id);
        const nueva = entrada.tecla(tabla, s, nombre);
        return {x: p.x, y: p.y, destino: null, causa: nueva === null ? 'tecla_ignorada' : nueva === antes ? 'sin_cambio' : 'desplazado'};
      },
      clic: (x, y) => activar(x, y),
      // Pulsa el botón `indice` en el centro de su parte visible; recortado y tapado no tocan ticks ni puntero.
      async clicObjetivo(indice) {
        const {escena, p} = escenaActual();
        const pt = puntoDeBoton(escena, indice, {w: p.w, h: p.h});
        if (pt.motivo === 'recortado') return {x: null, y: null, destino: null, causa: 'recortado'};
        if (pt.motivo) return {no_reproducible: pt.motivo};
        if (buscarBoton(escena, pt.x, pt.y).destino !== indice) return {x: pt.x, y: pt.y, destino: null, causa: 'tapado'};
        return activar(pt.x, pt.y);
      },
      inspeccionar: inspeccion,
      inspeccionTexto: (x, y) => formatearInspeccion(inspeccion(x, y)),
    };

    if (typeof pasos === 'function') await pasos(api);
    else {
      await sim.avanzarAsync(MAX_TICKS_FORMULARIO);
      if (ui.formularioAbierto(jugador.id)) await dibujar();
    }
  } finally {
    restaurarTicks();
    process.off('unhandledRejection', alRechazo);
    process.off('uncaughtException', alExcepcion);
  }
  perfilador.terminar();
  return {
    formularios,
    dibujos,
    errores: sim.log.filter((e) => e.tipo === 'error').map((e) => e.mensaje),
    consola: sim.log.filter((e) => e.tipo === 'consola').map((e) => ({nivel: e.nivel, mensaje: e.mensaje})),
    noSimulado: sim.avisos.map((a) => ({api: a.api, cuenta: a.cuenta})),
    log: sim.log.map((e) => ({...e})),
  };
}

// Uso directo: node --import tools/simulador/node_registro.mjs tools/simulador/headless.mjs [--escenarios <dir>] <escenario>
// WARLAND_SIM_RP_OVERRIDES: JSON {addonId: ruta} que se suma a router.overrides.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    let nombre;
    let dir;
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--escenarios') {
        dir = args[++i];
        if (!dir) throw new Error('--escenarios necesita un directorio');
      } else if (args[i].startsWith('--')) throw new Error(`argumento desconocido: ${args[i]}`);
      else if (nombre === undefined) nombre = args[i];
      else throw new Error(`sobra el argumento: ${args[i]}`);
    }
    const {overridesDelEntorno} = await import('./render/recursos.mjs');
    const overrides = overridesDelEntorno();
    const traza = await ejecutarHeadless(nombre, {...(dir ? {dir: path.resolve(dir)} : {}), router: overrides ? {overrides} : {}});
    process.stdout.write(`${JSON.stringify(traza, null, 2)}\n`);
    process.exit(traza.errores.length ? 2 : 0);
  } catch (e) {
    process.stderr.write(`${e && e.message ? e.message : e}\n`);
    process.exit(1);
  }
}
