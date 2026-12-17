// Ejecución sin navegador con traza JSON. Siempre en un proceso hijo propio por escenario
// (el singleton `sim` y los módulos cacheados no se reejecutan en el mismo proceso).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const MAX_TICKS_FORMULARIO = 60;

const resumen = (e) => ({id: e.id, titulo: e.titulo, cuerpo: e.cuerpo, botones: e.botones.map((b) => ({...b}))});

export async function ejecutarHeadless(nombre, {pasos, dir, router = {}} = {}) {
  await import('./node_registro.mjs'); // antes de cualquier otro import: instala el hook de @minecraft/*
  const {cargarEscenario, crearEntornoNode} = await import('./escenario.mjs');
  const {ejecutarEscenario} = await import('./arranque.js');
  const {cargarMetricas, metricasConAnchos} = await import('./render/fuente.js');
  const {cargarRecursosUi} = await import('./render/recursos.mjs');
  const {crearEntornoRender} = await import('./render/entorno.js');
  const {renderizarFormulario, textosVisibles, cajasVisibles} = await import('./render/motor.js');
  const {espacioUi} = await import('./render/pantalla.js');
  const {sim} = await import('./mc/nucleo.js');
  const ui = await import('./mc/server-ui.js');

  // Errores que escapan del addon: quedan en la traza (no matan el proceso con su traza propia).
  const alRechazo = (e) => sim.registrar('error', {mensaje: `promesa rechazada sin capturar: ${e && e.message ? e.message : String(e)}`, pila: e && e.stack});
  const alExcepcion = (e) => sim.registrar('error', {mensaje: `excepción sin capturar: ${e && e.message ? e.message : String(e)}`, pila: e && e.stack});
  process.on('unhandledRejection', alRechazo);
  process.on('uncaughtException', alExcepcion);

  const formularios = [];
  const dibujos = [];
  try {
    const escenario = await cargarEscenario(nombre, dir ? {dir} : {});
    sim.forms.alAbrir = (entrada) => { formularios.push(resumen(entrada)); };
    const {jugador} = await ejecutarEscenario(escenario, crearEntornoNode(escenario));

    // Mismas métricas que la página: metricas.json y, si hay cliente, los anchos de letra del juego.
    const metricasBase = cargarMetricas(JSON.parse(fs.readFileSync(path.join(AQUI, 'web/fuente/metricas.json'), 'utf8')));
    const dibujar = async () => {
      const abierto = ui.formularioAbierto(jugador.id);
      if (!abierto) throw new Error(`dibujo(): no hay formulario abierto para ${jugador.id}`);
      const form = resumen(abierto);
      const rutasExtra = form.botones.map((b) => b.icono).filter((i) => typeof i === 'string' && i.startsWith('textures/'));
      const r = cargarRecursosUi({escenario, router, rutasExtra});
      const entorno = crearEntornoRender({documentos: r.documentos, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, metricasConAnchos(metricasBase, r.anchosFuente));
      const p = espacioUi(r.pantalla.preset, r.pantalla.escalaGui);
      const escena = renderizarFormulario({
        catalogo: entorno.catalogo, form, pantalla: {w: p.w, h: p.h}, medirTexto: entorno.medirTexto, tamanoTextura: entorno.tamanoTextura,
      });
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
      dibujos.push(resumenDibujo);
      return resumenDibujo;
    };

    const api = {
      dibujo: dibujar,
      async formulario() {
        const ok = await sim.esperarHasta(() => !!ui.formularioAbierto(jugador.id), MAX_TICKS_FORMULARIO);
        if (!ok) {
          const ultimas = sim.log.slice(-10).map((e) => JSON.stringify(e)).join('\n');
          throw new Error(`no apareció formulario en ${MAX_TICKS_FORMULARIO} ticks. Últimas entradas del log:\n${ultimas || '(vacío)'}`);
        }
        return resumen(ui.formularioAbierto(jugador.id));
      },
      async pulsar(indice) {
        const abierto = ui.formularioAbierto(jugador.id);
        if (!abierto) throw new Error(`pulsar(${indice}): no hay formulario abierto para ${jugador.id}`);
        ui.responder(jugador.id, indice, abierto && abierto.id);
        await sim.avanzarAsync(2);
      },
      async cerrar() {
        ui.cerrar(jugador.id);
        await sim.avanzarAsync(2);
      },
      avanzar: (ticks) => sim.avanzarAsync(ticks),
    };

    if (typeof pasos === 'function') await pasos(api);
    else {
      await sim.avanzarAsync(MAX_TICKS_FORMULARIO);
      if (ui.formularioAbierto(jugador.id)) await dibujar();
    }
  } finally {
    process.off('unhandledRejection', alRechazo);
    process.off('uncaughtException', alExcepcion);
  }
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
