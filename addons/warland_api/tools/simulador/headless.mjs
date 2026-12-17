// Ejecución sin navegador con traza JSON. Siempre en un proceso hijo propio por escenario
// (el singleton `sim` y los módulos cacheados no se reejecutan en el mismo proceso).
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const MAX_TICKS_FORMULARIO = 60;

// Zona visible de cada caja: intersección de los recortes de sus ancestros (null = vacía).
const interseccion = (a, b) => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  return x2 > x && y2 > y ? {x, y, w: x2 - x, h: y2 - y} : null;
};
const contiene = (r, x, y) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const buscarCaja = (caja, id) => (caja.id === id ? caja : caja.hijos.reduce((a, h) => a ?? buscarCaja(h, id), undefined));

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
  const {datosDeScroll, descendientesSinScroll} = await import('./render/layout.js');
  const entrada = await import('./render/entrada.js');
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
    const tabla = entrada.crearDesplazamiento();
    let tituloPrevio;
    sim.forms.alAbrir = (abierto) => {
      formularios.push(resumen(abierto));
      // Política única: otro título sin marca vacía el desplazamiento; el mismo lo conserva (también tras cerrar()).
      const t = entrada.quitarMarca(abierto.titulo);
      if (tituloPrevio !== undefined && t !== tituloPrevio) tabla.limpiar();
      tituloPrevio = t;
    };
    const {jugador} = await ejecutarEscenario(escenario, crearEntornoNode(escenario));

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
        const r = cargarRecursosUi({escenario, router, rutasExtra});
        const entorno = crearEntornoRender({documentos: r.documentos, variablesGlobales: r.variablesGlobales, texturas: r.texturas}, metricasConAnchos(metricasBase, r.anchosFuente));
        recursos = {abierto, r, entorno, p: espacioUi(r.pantalla.preset, r.pantalla.escalaGui)};
      }
      const {r, entorno, p} = recursos;
      const escena = renderizarFormulario({
        catalogo: entorno.catalogo, form, pantalla: {w: p.w, h: p.h}, medirTexto: entorno.medirTexto, tamanoTextura: entorno.tamanoTextura, desplazamiento: tabla,
      });
      return {abierto, form, r, p, escena};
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

    // Botones dentro del contenido de un scroll que no caben enteros en su vista, con el `y` que los deja enteros.
    const fueraDeVista = (escena) => {
      const salida = [];
      for (const s of escena.scrolls) {
        const d = datosDeScroll(buscarCaja(escena.raiz, s.id));
        const dentro = new Set([d.contenido, ...[...descendientesSinScroll(d.contenido)].map((r) => r.at(-1))]);
        for (const b of escena.botones) {
          if (!dentro.has(b.caja)) continue;
          const {x: izq, y: top, w, h} = b.caja;
          if (w <= 0 || h <= 0 || izq < s.vista.x || izq + w > s.vista.x + s.vista.w) continue;
          if (top >= s.vista.y && top + h <= s.vista.y + s.vista.h) continue;
          const base = top + s.y; // posición con y = 0
          const necesario = top < s.vista.y ? base - s.vista.y : base + h - s.vista.y - s.vista.h;
          if (h > s.vista.h || necesario < 0 || necesario > s.yMax) continue;
          salida.push({indice: b.indice, y_necesario: necesario});
        }
      }
      return salida;
    };

    // Clic por zona visible: la caja del botón recortada por los ancestros; gana la mayor `capa`, a igualdad la última.
    const buscarBoton = (escena, x, y) => {
      const zonas = new Map();
      const rec = (c, clip) => {
        zonas.set(c, clip);
        const para = !c.recorta ? clip : clip === undefined ? c : clip && interseccion(clip, c);
        c.hijos.forEach((h) => rec(h, para));
      };
      rec(escena.raiz, undefined); // undefined = sin recorte; null = zona vacía
      const visibles = new Set(cajasVisibles(escena));
      const candidatos = escena.botones.filter((b) => visibles.has(b.caja) && contiene(b.caja, x, y));
      const ok = candidatos.filter((b) => contiene(zonas.get(b.caja) === undefined ? b.caja : zonas.get(b.caja) && interseccion(b.caja, zonas.get(b.caja)), x, y));
      if (ok.length) return {destino: ok.reduce((a, b) => (b.caja.capa >= a.caja.capa ? b : a)).indice, causa: 'ok'};
      return {destino: null, causa: candidatos.length ? 'fuera_del_recorte' : 'sin_boton'};
    };

    let puntero = null;
    const resultado = (x, y, destino, causa) => { puntero = {x, y}; return {x, y, destino, causa}; };
    const activar = async (x, y) => {
      const {abierto, escena} = escenaActual();
      const r = buscarBoton(escena, x, y);
      if (r.destino !== null) {
        ui.responder(jugador.id, r.destino, abierto.id);
        await sim.avanzarAsync(2);
      }
      return resultado(x, y, r.destino, r.causa);
    };
    const scrollsActuales = () => escenaActual().escena.scrolls ?? [];
    const centro = (s) => ({x: s.vista.x + s.vista.w / 2, y: s.vista.y + s.vista.h / 2});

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
      desplazamiento: () => scrollsActuales(),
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
      async arrastrar([x0, y0], [x1, y1]) {
        const arrastre = entrada.crearArrastre(tabla);
        arrastre.baja(x0, y0, scrollsActuales());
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
