// Página del simulador (DOM). Solo importa rutas /sim/, /wlui/ y /addon/ (import map del servidor).
import {sim} from '/sim/mc/nucleo.js';
import {formularioAbierto, responder, cerrar} from '/sim/mc/server-ui.js';
import {emitirScriptEvent, ScriptEventSource, world} from '/sim/mc/server.js';
import {resumenNoSimulado} from '/sim/mc/no_simulado.js';
import {ejecutarEscenario} from '/sim/arranque.js';
import {parseMark} from '/wlui/sdk/protocol.js';
import {modeloFormulario, textoPlano} from '/sim/web/modo_texto.js';
import {clasificarAviso, modeloPanel, decidirRender, crearVigilanteErrores, aplicarEdicionPropiedades, crearControlEscenarios} from '/sim/web/panel.js';
import {crearEntornoRender} from '/sim/render/entorno.js';
import {renderizarFormulario} from '/sim/render/motor.js';
import {PRESETS, espacioUi} from '/sim/render/pantalla.js';
import {cargarMetricas, metricasConAnchos, METRICAS_PRUEBA} from '/sim/render/fuente.js';
import {medirImagen} from '/sim/render/imagen.js';
import {instruccionesDibujo, crearAnimador, avisosFuentes} from '/sim/web/dibujo_modelo.js';
import {pintar} from '/sim/web/dibujo.js';
import {crearDesplazamiento} from '/sim/render/entrada.js';
import {enlazarEntrada, conservarTabla} from '/sim/web/entrada_pagina.js';
import {enlazarInspector} from '/sim/web/inspector_pagina.js';

const $ = (id) => document.getElementById(id);
const vaciar = (el) => { while (el.firstChild) el.removeChild(el.firstChild); };
function lista(el, items, vacio) {
  vaciar(el);
  const datos = items.length ? items : [vacio];
  for (const t of datos) { const li = document.createElement('li'); li.textContent = t; el.appendChild(li); }
}

let jugador;
let menusActivos = !$('vista_menus').hidden;
let cuadroMenu;
let avisosMenu = new Set();
let inspector;

// ---- Modo JSON UI ----
const ui = {
  entorno: undefined, metricas: METRICAS_PRUEBA, payload: undefined,
  preset: 'pc-1080p', escala: 3, modo: 'json',
  escena: undefined, animador: undefined, t0: 0, idEscena: undefined, idT0: undefined, k: 1,
};
ui.tabla = crearDesplazamiento();
const politicaTabla = conservarTabla(ui.tabla);
const pedidas = new Set();

function pedirTextura(ruta) {
  if (pedidas.has(ruta)) return;
  pedidas.add(ruta);
  const url = `/vanilla/${ruta.split('/').map(encodeURIComponent).join('/')}`;
  fetch(url).then(async (r) => {
    if (!r.ok) return; // 404: la caja queda como sustituto
    const m = medirImagen(new Uint8Array(await r.arrayBuffer()));
    if (!m) return;
    ui.entorno.agregarTextura(ruta, {url, ancho: m.ancho, alto: m.alto});
    ui.idEscena = undefined; // vuelve a renderizar con la textura ya conocida
  }).catch(() => {});
}

function renderizarEscena(form) {
  const p = espacioUi(ui.preset, ui.escala);
  ui.escena = renderizarFormulario({
    catalogo: ui.entorno.catalogo, form, pantalla: {w: p.w, h: p.h},
    medirTexto: ui.entorno.medirTexto, tamanoTextura: ui.entorno.tamanoTextura, alDesconocida: pedirTextura, desplazamiento: ui.tabla,
  });
  ui.animador = crearAnimador(ui.escena, ui.entorno.catalogo);
  // Un re-render por textura tardía o por cambio de pantalla no reinicia las animaciones: solo un formulario nuevo.
  if (ui.idT0 !== form.id) { ui.idT0 = form.id; ui.t0 = performance.now(); }
}

function ajustarMarco() {
  const marco = $('marco');
  const lienzo = $('lienzo');
  const pr = PRESETS[ui.preset];
  lienzo.style.width = `${pr.ancho}px`;
  lienzo.style.height = `${pr.alto}px`;
  const k = Math.min(1, ($('simulador').clientWidth - 32) / pr.ancho);
  ui.k = k;
  lienzo.style.transform = `scale(${k})`;
  marco.style.width = `${pr.ancho * k}px`;
  marco.style.height = `${pr.alto * k}px`;
}

function pintarJson(form) {
  const marco = $('marco');
  $('formulario').hidden = true;
  marco.hidden = false;
  if (!ui.entorno) { $('lienzo').textContent = '(cargando recursos de JSON UI…)'; return; }
  ajustarMarco();
  if (!form) { ui.escena = undefined; ui.idEscena = null; pintar([], $('lienzo')); return; }
  if (ui.idEscena !== form.id) {
    ui.idEscena = form.id;
    politicaTabla(form);
    try { renderizarEscena(form); } catch (e) {
      ui.escena = undefined;
      sim.registrar('error', {mensaje: `render JSON UI: ${e && e.message ? e.message : e}`});
      return;
    }
  }
  const estados = ui.animador.estadosEn(performance.now() - ui.t0);
  const ins = instruccionesDibujo(ui.escena, {
    escala: espacioUi(ui.preset, ui.escala).escalaGui,
    urlTextura: ui.entorno.urlTextura, tamanoTextura: ui.entorno.tamanoTextura, estados, sonidos: ui.escena.sonidos, metricas: ui.metricas,
  });
  const jug = jugador;
  pintar(ins, $('lienzo'), {
    alPulsar: (indice) => { try { responder(jug.id, indice, form.id); } catch (e) { sim.registrar('error', {mensaje: String(e.message)}); } },
    alSonido: (sonido) => sim.registrar('sonido', {sonido, jugador: jug.name}),
  });
  $('ruta').textContent = ui.escena.ruta ? `ruta: ${ui.escena.ruta}` : 'ruta: (ninguna)';
}

let idPintado;
function pintarTexto(form) {
  const cont = $('formulario');
  $('marco').hidden = true;
  cont.hidden = false;
  const d = decidirRender(idPintado, form);
  if (!d.renderizar) return;
  idPintado = d.id;
  vaciar(cont);
  if (!form) { cont.textContent = '(ningún formulario abierto)'; return; }
  const m = modeloFormulario(form, parseMark);
  const marca = document.createElement('p');
  marca.textContent = m.marca ? `Marca: ${m.marca.addonId} / ${m.marca.interfaceId}` : 'Sin marca Warland API';
  const h = document.createElement('h2'); h.textContent = m.titulo;
  const cuerpo = document.createElement('pre'); cuerpo.textContent = m.cuerpo;
  cont.append(marca, h, cuerpo);
  if (!m.botones.length) cont.append(document.createTextNode('(sin botones)'));
  for (const b of m.botones) {
    const btn = document.createElement('button');
    btn.textContent = b.icono ? `${b.texto} (icono: ${b.icono})` : b.texto;
    btn.addEventListener('click', () => { try { responder(jugador.id, b.indice, form.id); } catch (e) { sim.registrar('error', {mensaje: String(e.message)}); } });
    cont.append(btn);
  }
  const x = document.createElement('button');
  x.textContent = 'Cerrar (X/Esc)';
  x.addEventListener('click', () => cerrar(jugador.id));
  cont.append(x);
  cont.dataset.texto = textoPlano(m);
}

function pintarFormulario() {
  if (!jugador) jugador = sim.players.values().next().value; // disponible apenas el escenario crea al jugador
  const form = jugador && formularioAbierto(jugador.id);
  if (ui.modo === 'json') pintarJson(form); else pintarTexto(form);
}

function pintarPanel() {
  const avisosExtra = [...(ui.payload?.avisos ?? []), ...(ui.metricas.sustituta ? ['fuente sustituta'] : []), ...(ui.payload && !ui.payload.anchosFuente ? ['anchos de letra aproximados'] : []), ...(ui.escena ? avisosFuentes(ui.escena) : [])];
  const p = modeloPanel({log: sim.log, noSimulado: resumenNoSimulado(), dibujo: ui.modo === 'json' ? ui.escena : undefined, avisosExtra});
  if (p.dibujo) {
    $('dibujo_ruta').textContent = `ruta: ${p.dibujo.ruta ?? '(ninguna)'} · ${ui.preset} · escala ${ui.escala}`;
    lista($('dibujo_nosoportado'), p.dibujo.noSoportados, '(nada)');
    lista($('dibujo_texturas'), p.dibujo.texturasAusentes, '(ninguna)');
    lista($('dibujo_avisos'), p.dibujo.avisos, '(ninguno)');
  } else {
    $('dibujo_ruta').textContent = ui.modo === 'json' ? '(sin formulario)' : '(modo texto)';
    for (const id of ['dibujo_nosoportado', 'dibujo_texturas', 'dibujo_avisos']) lista($(id), [], '(sin dibujo)');
  }
  lista($('chat'), p.chat, '(vacío)');
  lista($('actionbar'), p.actionbar, '(vacío)');
  lista($('sonidos'), p.sonidos, '(vacío)');
  lista($('nosimulado'), p.noSimulado.map((n) => `${n.api} x${n.cuenta}`), '(nada)');
  lista($('eventos'), p.eventos, '(ninguno)');
  avisosMenu = new Set(p.avisos);
  lista($('avisos'), p.avisos, '(ninguno)');
  lista($('consola'), p.consola, '(ninguno)');
  if (jugador) {
    const propsJ = Object.fromEntries(jugador.getDynamicPropertyIds().map((k) => [k, jugador.getDynamicProperty(k)]));
    $('jugador').textContent = JSON.stringify({id: jugador.id, name: jugador.name, tick: sim.reloj, propiedades: propsJ}, null, 2);
    $('mundo').textContent = JSON.stringify(Object.fromEntries(sim.world.props), null, 2);
  }
}

async function cargarRouter() {
  const el = $('router');
  try {
    const r = await fetch('/api/router');
    const d = await r.json();
    el.textContent = r.ok ? `huella: ${d.huella}` : `error del enrutador: ${d.error ?? r.status}`;
  } catch (e) { el.textContent = `error del enrutador: ${e.message}`; }
}

function refrescar() {
  if (menusActivos) { pintarFormulario(); pintarPanel(); inspector?.recolocar(); }
}

function pedirCuadroMenu() {
  if (menusActivos && ui.modo === 'json' && ui.entorno && cuadroMenu === undefined) {
    cuadroMenu = requestAnimationFrame(() => {
      cuadroMenu = undefined;
      if (!menusActivos || ui.modo !== 'json') return;
      pintarFormulario();
      pedirCuadroMenu();
    });
  }
}

function agregarError(entrada) {
  const li = document.createElement('li');
  li.textContent = [`[${entrada.tick}] ${entrada.mensaje}`, entrada.pila].filter(Boolean).join('\n');
  $('errores').append(li);
}

function agregarAviso(entrada) {
  const texto = clasificarAviso(entrada);
  if (!texto || avisosMenu.has(texto)) return;
  const el = $('avisos');
  if (!avisosMenu.size) vaciar(el);
  avisosMenu.add(texto);
  const li = document.createElement('li');
  li.textContent = texto;
  el.append(li);
}

function banner(mensaje) {
  const b = $('banner');
  b.hidden = false;
  b.textContent = `Error: ${mensaje}`;
}

function iniciarTicks() {
  const repetido = crearVigilanteErrores(3);
  let detenido = false;
  const paso = async () => {
    try {
      await sim.avanzarAsync(1);
      refrescar();
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      sim.registrar('error', {mensaje: `tick: ${msg}`});
      if (repetido(msg)) { detenido = true; banner(`el bucle de ticks se detuvo por errores repetidos: ${msg}`); }
    }
    if (!detenido) setTimeout(paso, 50); // sin solapes: el siguiente tick se agenda al terminar el anterior
  };
  setTimeout(paso, 50);
}

// Errores que escapan del addon (rechazos sin capturar, excepciones globales) llegan al panel, no solo a DevTools.
window.addEventListener('error', (e) => sim.registrar('error', {mensaje: `window.onerror: ${e.message || e.error}`, pila: e.error && e.error.stack}));
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  sim.registrar('error', {mensaje: `promesa rechazada sin capturar: ${r && r.message ? r.message : String(r)}`, pila: r && r.stack});
});

async function cargarRecursosJsonUi() {
  try {
    const m = cargarMetricas(await (await fetch('/sim/web/fuente/metricas.json')).json());
    ui.metricas = m;
    if (m.archivo) {
      const f = new FontFace(m.familia, `url(/sim/web/fuente/${encodeURIComponent(m.archivo)})`);
      document.fonts.add(await f.load());
    }
  } catch (e) { sim.registrar('error', {mensaje: `fuente: ${e && e.message ? e.message : e}`}); ui.metricas = METRICAS_PRUEBA; }
  const r = await fetch('/api/ui');
  const d = await r.json();
  if (!r.ok) throw new Error(`/api/ui: ${d.error ?? r.status}`);
  ui.payload = d;
  // Maquetación con los anchos de letra del juego (si el cliente los dio); el dibujo usa Monocraft estirado a esos anchos.
  ui.metricas = metricasConAnchos(ui.metricas, d.anchosFuente);
  ui.entorno = crearEntornoRender({documentos: d.documentos, origenes: d.origenes, variablesGlobales: d.variablesGlobales, texturas: d.texturas}, ui.metricas);
  if (d.pantalla && d.pantalla.preset && PRESETS[d.pantalla.preset]) ui.preset = d.pantalla.preset;
  ui.escala = (d.pantalla && d.pantalla.escalaGui) || PRESETS[ui.preset].escalaGui;
  $('preset').value = ui.preset;
  $('escala').value = String(ui.escala);
}

function enlazarEdicion(prefijo, objetivo) {
  $(`${prefijo}_aplicar`).addEventListener('click', () => {
    const r = aplicarEdicionPropiedades(objetivo(), $(`${prefijo}_props`).value);
    $(`${prefijo}_msg`).textContent = r.ok ? `aplicado: ${r.claves.join(', ') || '(nada)'}` : r.error;
    refrescar();
  });
}

function enlazarControles() {
  for (const p of Object.keys(PRESETS)) { const o = document.createElement('option'); o.value = p; o.textContent = p; $('preset').appendChild(o); }
  $('preset').value = ui.preset;
  $('escala').value = String(ui.escala);
  const cambia = () => { ui.idEscena = undefined; refrescar(); };
  $('modo').addEventListener('change', () => { inspector?.apagar(); ui.modo = $('modo').value; idPintado = undefined; ui.idEscena = undefined; refrescar(); pedirCuadroMenu(); });
  $('preset').addEventListener('change', () => { ui.preset = $('preset').value; ui.escala = PRESETS[ui.preset].escalaGui; $('escala').value = String(ui.escala); cambia(); });
  $('escala').addEventListener('change', () => { ui.escala = Number($('escala').value); cambia(); });
  window.addEventListener('resize', () => { if (menusActivos && ui.modo === 'json') ajustarMarco(); });
  enlazarEntrada({
    lienzo: $('lienzo'), escena: () => ui.escena, tabla: ui.tabla, factor: () => ui.k,
    escalaGui: () => espacioUi(ui.preset, ui.escala).escalaGui, activo: () => menusActivos && ui.modo === 'json',
    alCambiar: () => { ui.idEscena = undefined; refrescar(); }, // sin tocar ui.t0: no reinicia animaciones
  });
  inspector = enlazarInspector({
    lienzo: $('lienzo'), marco: $('marco'), ventana: window, boton: $('inspeccionar'), panel: $('panel_inspector'), anuncio: $('anuncio_inspector'),
    escena: () => ui.escena, escalaGui: () => espacioUi(ui.preset, ui.escala).escalaGui, factor: () => ui.k,
    pantalla: () => { const p = espacioUi(ui.preset, ui.escala); return {w: p.w, h: p.h}; }, activo: () => menusActivos && ui.modo === 'json',
  });
  enlazarEdicion('jugador', () => jugador);
  enlazarEdicion('mundo', () => world);
  document.addEventListener('studio:visibilidad', (e) => {
    const activa = e.detail.activa && !$('vista_menus').hidden;
    if (menusActivos === activa) return;
    menusActivos = activa;
    if (!menusActivos) inspector?.apagar();
    if (menusActivos) {
      refrescar();
      pedirCuadroMenu();
    } else if (cuadroMenu !== undefined) {
      cancelAnimationFrame(cuadroMenu);
      cuadroMenu = undefined;
    }
  });
}

async function enlazarEscenarios() {
  const sel = $('escenario');
  const msg = $('escenario_msg');
  const ctl = crearControlEscenarios({peticion: (u, o) => fetch(u, o), recargar: () => location.reload()});
  const c = await ctl.cargar();
  if (!c.visible) { sel.parentElement.hidden = true; return; }
  let actual = c.actual;
  const pintar = (opciones) => {
    sel.replaceChildren();
    for (const o of opciones) {
      const op = document.createElement('option');
      op.value = o.valor; op.textContent = o.texto; op.disabled = o.deshabilitada; op.selected = o.seleccionada;
      sel.appendChild(op);
    }
  };
  pintar(c.opciones);
  const volver = () => { sel.value = actual ?? ''; $('crear_relleno').hidden = true; };
  const ocupado = async (trabajo) => {
    sel.disabled = true; $('crear_relleno').disabled = true; msg.textContent = 'cambiando…';
    const r = await trabajo();
    if (!r.ok) {
      if (r.catalogo && r.catalogo.visible) { actual = r.catalogo.actual; pintar(r.catalogo.opciones); }
      msg.textContent = r.mensaje; sel.disabled = false; $('crear_relleno').disabled = false; volver();
    }
    return r;
  };
  sel.addEventListener('change', async () => {
    msg.textContent = '';
    const r = await ocupado(() => ctl.elegir(sel.value));
    if (r.ok && r.requiereRelleno) { sel.disabled = false; $('crear_relleno').disabled = false; msg.textContent = ''; $('crear_relleno').hidden = false; }
    else $('crear_relleno').hidden = true;
  });
  $('crear_relleno').addEventListener('click', () => ocupado(() => ctl.crearRelleno(sel.value)));
}

async function main() {
  enlazarControles();
  enlazarEscenarios().catch(() => {});
  $('reiniciar').addEventListener('click', () => location.reload());
  document.addEventListener('studio:cerrar-formulario', (e) => {
    if (!menusActivos || !jugador || !formularioAbierto(jugador.id)) return;
    e.preventDefault();
    cerrar(jugador.id);
    pintarFormulario();
  });
  $('disparar').addEventListener('click', () => {
    if (!jugador) return;
    try { emitirScriptEvent($('se_id').value, $('se_msg').value, {sourceType: ScriptEventSource.Entity, sourceEntity: jugador}); } catch (e) { sim.registrar('error', {mensaje: String(e.message)}); }
  });
  cargarRouter();
  cargarRecursosJsonUi().then(() => { refrescar(); pedirCuadroMenu(); }, (e) => { sim.registrar('error', {mensaje: `modo JSON UI: ${e && e.message ? e.message : e}`}); $('modo').value = 'texto'; ui.modo = 'texto'; refrescar(); });
  for (const entrada of sim.log) if (entrada.tipo === 'error') agregarError(entrada);
  sim.alRegistrar = (entrada) => {
    if (entrada.tipo === 'error') agregarError(entrada);
    if (menusActivos) refrescar();
    else agregarAviso(entrada);
  };
  sim.forms.alAbrir = refrescar;
  try {
    const esc = await (await fetch('/api/escenario')).json();
    $('titulo').textContent = `Escenario: ${esc.nombre}`;
    const mod = await import(`/sim/escenarios/${encodeURIComponent(esc.nombre)}.mjs`).catch((e) => { throw new Error(`no se pudo importar el escenario ${esc.nombre}: ${e && e.message ? e.message : e}`); });
    const escenario = mod && (mod.default ?? mod.escenario);
    if (!escenario) throw new Error(`no se pudo cargar el escenario ${esc.nombre} en el navegador`);
    const r = await ejecutarEscenario(escenario, {
      importar: (url) => import(url), urlWlui: esc.urlWlui, urlSim: '/sim/', urlAddon: esc.urlAddon,
    });
    jugador = r.jugador;
  } catch (e) {
    sim.registrar('error', {mensaje: String(e && e.message ? e.message : e)});
  }
  iniciarTicks();
  refrescar();
}
main().catch((e) => banner(String(e && e.message ? e.message : e)));
