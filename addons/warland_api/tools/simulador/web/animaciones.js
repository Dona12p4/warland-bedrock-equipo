// Pestaña "Animaciones" (DOM). La lógica vive en `animaciones_modelo.js`; aquí solo se monta la página, se vuelca el RGBA de
// `dibujarFotograma` en un <canvas> y se reproducen los .ogg reales en los instantes de la traza.
import {crearControlAnimaciones, opcionesCriaturas, golpeDelAddon, textoProgresoVideo} from './animaciones_modelo.js';

const $ = (id) => document.getElementById(id);
const TAM = 256;
const errores = new Set();
function mostrarError(error) {
  const texto = error?.stack ?? String(error);
  if (errores.has(texto)) return;
  errores.add(texto);
  const lista = $('studio_anim_error');
  lista.append(el('li', {texto}));
  lista.hidden = false;
}
function limpiarErrores() {
  errores.clear();
  const lista = $('studio_anim_error');
  vaciar(lista);
  lista.hidden = true;
}
const NOMBRE_TIPO = {camara: 'cámara', animacion: 'animación'};
const nombreTipo = (t) => NOMBRE_TIPO[t] ?? t;
const NOMBRE_CALIDAD = {basica: 'Básica', juego: 'Juego (aproximado)'};
const COLORES = {sonido: '#c0392b', golpe: '#e67e22', propiedad: '#2980b9', camara: '#8e44ad', equipar: '#16a085', animacion: '#27ae60', variable: '#7f8c8d'};

function el(tag, atributos = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (k === 'class') e.className = v;
    else if (k === 'texto') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos) if (h !== undefined && h !== null) e.append(h);
  return e;
}
const vaciar = (e) => { while (e.firstChild) e.removeChild(e.firstChild); };
function llenarLista(ul, items, vacio) {
  vaciar(ul);
  for (const t of items.length ? items : [vacio]) ul.append(el('li', {texto: t}));
}

async function peticion(ruta, opciones) {
  // Los POST son el del script y el del vídeo de un escenario: el navegador envía solo el `Origin` propio y JSON.
  const r = opciones?.metodo === 'POST'
    ? await fetch(ruta, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(opciones.cuerpo ?? {})})
    : await fetch(ruta);
  let cuerpo;
  try { cuerpo = await r.json(); } catch { cuerpo = undefined; }
  return {estado: r.status, cuerpo};
}

async function leerImagen(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`textura no disponible (${r.status})`);
  const bmp = await createImageBitmap(await r.blob(), {premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close?.();
  return {ancho: d.width, alto: d.height, rgba: new Uint8Array(d.data.buffer, d.data.byteOffset, d.data.length)};
}

function montar() {
  const raiz = $('vista_animaciones');
  const ui = {};
  let t = 0;
  let reproduciendo = false;
  let inicioReloj = 0;
  let inicioT = 0;
  let activa = false;
  let cuadro;
  let intentoReproduccion = 0;
  let sucioDibujo = true;
  let audio; // {ctx, buffers: Map, fuentes: []}
  let carga = Promise.resolve();
  let seleccion = 0;
  let seleccionPendiente = false;
  let preparando = false; // el audio se está preparando: Reproducir queda apagado

  function encolar(accion) {
    const idSeleccion = seleccion;
    carga = carga.then(accion).catch((error) => {
      if (idSeleccion === seleccion) mostrarError(error);
    });
    return carga;
  }

  const control = crearControlAnimaciones({peticion, leerImagen, avisos: {error: mostrarError}, alCambiar: invalidarDibujo});

  // ---- estructura ----
  ui.criatura = el('select', {id: 'anim_criatura'});
  ui.escenario = el('select', {id: 'anim_escenario'});
  ui.animacion = el('select', {id: 'anim_animacion'}, el('option', {value: '', texto: '(ninguna)'}));
  ui.vista = el('select', {id: 'anim_vista'}, el('option', {value: 'tercera', texto: 'tercera persona'}), el('option', {value: 'primera', texto: 'primera persona'}), el('option', {value: 'mano', texto: 'mano (brazo derecho)'}));
  ui.calidad = el('select', {id: 'anim_calidad'}, el('option', {value: 'basica', texto: 'Básica'}), el('option', {value: 'juego', texto: 'Juego (aproximado)'}));
  ui.luz = el('select', {id: 'anim_luz'}, ...[['escenario', 'Luz del escenario'], ['dia', 'día'], ['noche', 'noche'], ['cueva', 'cueva']].map(([value, texto]) => el('option', {value, texto})));
  ui.luzEtiqueta = el('label', {texto: 'Luz: ', hidden: true}, ui.luz);
  ui.ticks = el('input', {id: 'anim_ticks', type: 'number', min: '1', max: '12000', step: '1', value: '100'});
  ui.supuestos = el('div', {id: 'anim_supuestos'}, el('p', {class: 'nota', texto: 'Elige una criatura para ver los supuestos'}));
  ui.propiedades = el('div', {id: 'anim_propiedades'}, el('p', {class: 'nota', texto: 'Elige una criatura para ver sus propiedades'}));
  ui.msg = el('p', {id: 'anim_msg', class: 'nota'});
  ui.audioMsg = el('p', {id: 'anim_audio', class: 'nota', texto: 'El audio se activa con el primer clic en Reproducir (el navegador lo bloquea hasta entonces).'});
  ui.jugar = el('button', {id: 'anim_jugar', texto: 'Reproducir'});
  ui.golpe = el('button', {id: 'anim_golpe', texto: 'Disparar golpe ahora'});
  ui.limpiar = el('button', {id: 'anim_limpiar', texto: 'Quitar eventos añadidos'});
  ui.exportar = el('button', {id: 'anim_exportar', texto: 'Exportar vídeo', disabled: true});
  ui.cancelar = el('button', {id: 'anim_exportar_cancelar', texto: 'Cancelar', hidden: true, onclick: async () => { cancelando = true; ui.cancelar.disabled = true; await control.cancelarExportacion(); }});
  ui.exportarNota = el('p', {id: 'anim_exportar_nota', class: 'nota', texto: 'Exporta el escenario guardado con la calidad elegida (y la luz, en calidad juego); no incluye los cambios hechos en la pestaña (eventos, vista, duración, propiedades, supuestos, animación o controlador extra).'});
  ui.exportarSin = el('p', {id: 'anim_exportar_sin', class: 'nota', texto: 'Elige un escenario para poder exportar vídeo.'});
  ui.exportado = el('div', {id: 'anim_exportado'});
  ui.lienzo = el('canvas', {id: 'anim_lienzo', width: String(TAM), height: String(TAM)});
  ui.barra = el('input', {id: 'anim_barra', type: 'range', min: '0', max: '5', step: '0.01', value: '0'});
  ui.tiempo = el('span', {id: 'anim_tiempo', texto: '0.00 s'});
  ui.lineas = el('div', {id: 'anim_lineas'});
  ui.avisos = el('ul', {id: 'anim_avisos'});
  ui.marcas = el('div', {id: 'anim_marcas'}, el('p', {class: 'nota', texto: 'Elige una criatura para ver las marcas del script'}));
  ui.recargar = el('button', {id: 'anim_recargar_script', texto: 'Volver a ejecutar el script', hidden: true});
  ui.aplicados = el('ul', {id: 'anim_aplicados'});
  ui.desfases = el('ul', {id: 'anim_desfases'});

  raiz.append(
    el('div', {id: 'anim_izq', class: 'anim_col'},
      el('h2', {texto: 'Animaciones'}),
      el('label', {texto: 'Criatura: '}, ui.criatura),
      el('label', {texto: 'Escenario: '}, ui.escenario),
      el('label', {texto: 'Animación o controlador extra: '}, ui.animacion),
      el('label', {texto: 'Vista: '}, ui.vista),
      el('label', {texto: 'Calidad: '}, ui.calidad), ui.luzEtiqueta,
      el('label', {texto: 'Duración (ticks, 20 = 1 s): '}, ui.ticks),
      el('details', {id: 'anim_supuestos_detalles'}, el('summary', {texto: 'Supuestos'}), ui.supuestos),
      el('h3', {texto: 'Propiedades iniciales'}), ui.propiedades,
    ),
    el('div', {id: 'anim_centro', class: 'anim_col'},
      el('div', {class: 'fila'}, ui.jugar, ui.tiempo, ui.golpe, ui.limpiar, ui.exportar, ui.cancelar),
      ui.exportarNota, ui.exportarSin,
      ui.lienzo, ui.barra, ui.lineas, ui.exportado, ui.msg, ui.audioMsg,
      el('h3', {texto: 'Desfases sonido-animación'}), ui.desfases,
      el('h3', {texto: 'Supuestos aplicados'}), ui.aplicados,
    ),
    el('div', {id: 'anim_der', class: 'anim_col'},
      el('h3', {texto: 'Marcas del script'}), ui.recargar, ui.marcas,
      el('h3', {texto: 'Avisos'}), ui.avisos,
    ),
  );

  llenarLista(ui.desfases, [], '(ninguno)');
  llenarLista(ui.aplicados, [], '(ninguno)');
  let avisosMostrados;
  function pintarAvisos(avisos = control.avisosVisibles()) {
    if (avisosMostrados?.length === avisos.length && avisos.every((aviso, i) => aviso === avisosMostrados[i])) return;
    avisosMostrados = avisos;
    llenarLista(ui.avisos, avisos, '(sin avisos)');
    document.dispatchEvent(new CustomEvent('studio:avisos', {detail: {avisos}}));
  }

  // ---- dibujo ----
  const g2d = ui.lienzo.getContext('2d');
  function dibujar() {
    sucioDibujo = false;
    const img = control.paquete() ? control.dibujar(t, {tam: TAM, calidad: ui.calidad.value, luz: ui.luz.value === 'escenario' ? undefined : ui.luz.value}) : null;
    if (!img) { g2d.clearRect(0, 0, TAM, TAM); return; }
    g2d.putImageData(new ImageData(new Uint8ClampedArray(img.rgba.buffer, img.rgba.byteOffset, img.rgba.length), img.ancho, img.alto), 0, 0);
    if (img.pendientes === 0) { pintarAvisos(); llenarLista(ui.aplicados, control.supuestosAplicados(), '(ninguno)'); }
  }
  // Calidad y luz del escenario (o básica) y visibilidad del selector de luz.
  function mostrarCalidad() {
    ui.calidad.value = control.opciones().calidad ?? 'basica';
    ui.luz.value = 'escenario';
    ui.luzEtiqueta.hidden = ui.calidad.value !== 'juego';
  }

  function pintarLineas() {
    vaciar(ui.lineas);
    const dur = control.duracion_s();
    const pct = (s) => `${Math.min(100, Math.max(0, (s / dur) * 100))}%`;
    for (const p of control.pistas()) {
      const fila = el('div', {class: 'pista', title: `${nombreTipo(p.tipo)} ${p.id}`});
      fila.append(el('div', {class: 'barra', style: `left:${pct(p.desde_s)};width:${Math.max(0.5, ((p.hasta_s - p.desde_s) / dur) * 100)}%`, texto: p.id}));
      ui.lineas.append(fila);
    }
    const marcas = el('div', {class: 'pista'});
    for (const m of control.marcasTiempo()) {
      marcas.append(el('div', {class: 'marca', style: `left:${pct(m.t_s)};background:${COLORES[m.tipo] ?? '#444'}`, title: `${m.t_s.toFixed(2)} s · ${nombreTipo(m.tipo)}: ${m.texto}`}));
    }
    const camara = control.pistaCamara();
    if (camara.length) {
      const pc = el('div', {class: 'pista_camara', title: 'Cámara'});
      for (const c of camara) {
        pc.append(el('div', {class: `plano ${c.accion}`, style: `left:${pct(c.desde_s)};width:${Math.max(0.5, ((c.hasta_s - c.desde_s) / dur) * 100)}%`,
          title: `${c.desde_s.toFixed(2)} s · cámara ${c.accion} ${c.plano}${c.ease_ticks !== undefined ? ` (ease ${c.ease_ticks} ticks)` : ''}`, texto: c.plano}));
      }
      ui.lineas.append(el('div', {class: 'etiqueta', texto: 'Cámara'}), pc);
    }
    ui.lineas.append(marcas, el('div', {class: 'etiqueta', texto: `Marcas: ${Object.keys(COLORES).map(nombreTipo).join(', ')}. Clic para mover el tiempo.`}), el('div', {class: 'cursor', id: 'anim_cursor'}));
    moverCursor();
  }
  function pintarMarcas() {
    vaciar(ui.marcas);
    const lista = control.marcasScript();
    if (!lista.length) { ui.marcas.append(el('p', {class: 'nota', texto: '(el escenario no ejecuta un script)'})); return; }
    const tabla = el('table', {}, el('tr', {}, ...['tick', 'tipo', 'detalle', 'para', 'resultado'].map((h) => el('th', {texto: h}))));
    for (const m of lista) {
      tabla.append(el('tr', {class: `fila_marca${m.convertida ? '' : ' no_convertida'}`, 'data-tick': String(m.tick), title: 'Clic para mover la barra de tiempo a este tick',
        onclick: () => { fijarTiempo(m.t_s); if (reproduciendo) { inicioReloj = performance.now(); inicioT = t; programarAudio(t); } }},
        el('td', {texto: String(m.tick)}), el('td', {texto: m.tipo}), el('td', {texto: m.texto}), el('td', {texto: m.destinatario}),
        el('td', {texto: m.convertida ? `convertida${m.motivo ? ` (${m.motivo})` : ''}` : `no convertida: ${m.motivo ?? '?'}`})));
    }
    ui.marcas.append(tabla);
  }
  function moverCursor() {
    const c = $('anim_cursor');
    if (c) c.style.left = `${Math.min(100, (t / control.duracion_s()) * 100)}%`;
  }

  // ---- supuestos ----
  function pintarSupuestos() {
    vaciar(ui.supuestos);
    const golpe = golpeDelAddon(control.paquete());
    for (const s of control.supuestos()) {
      if (s.clave === 'consultas') continue;
      const fila = el('div', {class: 'supuesto', title: `${s.descripcion}\nFuente: ${s.fuente}`});
      const salida = el('output', {texto: JSON.stringify(s.valor)});
      let entrada;
      const aplicar = (v) => { if (control.fijarSupuesto(s.clave, v)) recalcular(); else { pintarAvisos(); pintarSupuestos(); } };
      if (typeof s.valor === 'boolean') {
        entrada = el('input', {type: 'checkbox', checked: s.valor, onchange: (e) => aplicar(e.target.checked)});
      } else if (typeof s.valor === 'number' && s.min !== undefined) {
        entrada = el('input', {type: 'range', min: String(s.min), max: String(s.max), step: s.clave === 'umbral_alfa' ? '0.05' : s.clave === 'latencia_propiedades_ms' || s.clave === 'latencia_eventos_ms' ? '10' : '1', value: String(s.valor),
          oninput: (e) => { salida.textContent = e.target.value; }, onchange: (e) => aplicar(Number(e.target.value))});
      } else if (typeof s.valor === 'number') {
        entrada = el('input', {type: 'number', step: 'any', value: String(s.valor), onchange: (e) => aplicar(Number(e.target.value))});
      } else if (Array.isArray(s.valor)) {
        const campos = s.valor.map((v, i) => el('input', {type: 'number', step: 'any', value: String(v), style: 'width:4rem', onchange: () => aplicar(campos.map((c) => Number(c.value)))}));
        entrada = el('span', {}, ...campos);
      } else if (s.valor !== null && typeof s.valor === 'object') {
        entrada = el('span', {texto: ''}); // valor estructurado: solo lectura, ya se muestra completo en `salida` como JSON
        salida.textContent = Object.entries(s.valor).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' · ');
      } else salida.textContent = String(s.valor);
      fila.append(el('label', {texto: `${s.etiqueta ?? s.clave}${s.cambiado ? ' *' : ''}`}, ' ', el('small', {class: 'clave', texto: s.clave}), entrada, ' ', salida));
      ui.supuestos.append(fila);
      if (s.clave === 'golpe_ticks') {
        ui.supuestos.append(el('p', {class: 'nota', texto: golpe
          ? `Golpe del addon: ${golpe.segundos} s (${golpe.forma}) = ${Math.round(golpe.segundos * 20)} ticks. Calibra con una medición del juego y guárdalo en el escenario con su origen.`
          : 'El addon no fija la duración del golpe. Calibra con una medición del juego y guárdala en el escenario con su origen.'}));
      }
    }
  }
  function pintarPropiedades() {
    vaciar(ui.propiedades);
    const props = control.propiedadesIniciales();
    if (!props.length) ui.propiedades.append(el('p', {class: 'nota', texto: '(la criatura no declara propiedades)'}));
    for (const p of props) {
      ui.propiedades.append(el('label', {texto: `${p.clave}: `}, el('input', {type: 'text', value: String(p.valor ?? ''), style: 'width:8rem', onchange: (e) => {
        const v = e.target.value.trim();
        const valor = v === 'true' ? true : v === 'false' ? false : v !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
        if (control.fijarPropiedad(p.clave, valor)) recalcular();
      }})));
    }
  }

  // ---- audio ----
  function detenerAudio() {
    if (!audio) return;
    for (const f of audio.fuentes) { try { f.stop(); } catch { /* ya parada */ } }
    audio.fuentes = [];
  }
  async function prepararAudio(intento) {
    if (!audio) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) { ui.audioMsg.textContent = 'Este navegador no tiene AudioContext: no se oirán los sonidos.'; return false; }
      audio = {ctx: new Ctx(), buffers: new Map(), fuentes: []};
    }
    try { await audio.ctx.resume(); } catch { /* se avisa abajo */ }
    if (intento !== intentoReproduccion) return false;
    if (audio.ctx.state !== 'running') {
      ui.audioMsg.textContent = 'El navegador mantiene el audio bloqueado: pulsa Reproducir otra vez tras hacer clic en la página.';
      return false;
    }
    ui.audioMsg.textContent = 'Audio activo: se reproducen los .ogg reales en los instantes de la traza.';
    const sonidos = new Map(control.marcasTiempo().filter((m) => m.tipo === 'sonido').map((m) => [control.urlSonido(m.id, m.archivo), m.id]));
    await Promise.all([...sonidos].filter(([url]) => !audio.buffers.has(url)).map(async ([url, id]) => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`sonido ${id}: ${r.status}`);
        audio.buffers.set(url, await audio.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch (e) {
        if (intento === intentoReproduccion) mostrarError(`No se pudo cargar el audio de ${id}: ${e.stack ?? e}`);
      }
    }));
    return true;
  }
  function programarAudio(desde) {
    if (!audio || audio.ctx.state !== 'running') return;
    detenerAudio();
    const ahora = audio.ctx.currentTime;
    for (const m of control.marcasTiempo()) {
      if (m.tipo !== 'sonido' || m.t_s < desde - 1e-6) continue;
      const buf = audio.buffers.get(control.urlSonido(m.id, m.archivo));
      if (!buf) continue;
      const f = audio.ctx.createBufferSource();
      f.buffer = buf;
      f.connect(audio.ctx.destination);
      f.start(ahora + (m.t_s - desde));
      audio.fuentes.push(f);
    }
  }

  // ---- reproducción ----
  function fijarTiempo(s) {
    t = Math.min(Math.max(0, s), control.duracion_s());
    ui.barra.value = String(t);
    ui.tiempo.textContent = `${t.toFixed(2)} s`;
    moverCursor();
    invalidarDibujo();
  }
  async function reproducir() {
    if (!activa || seleccionPendiente || !control.paquete()) return;
    if (t >= control.duracion_s() - 1e-6) fijarTiempo(0);
    const intento = ++intentoReproduccion;
    preparando = true;
    actualizarSinCriatura();
    try { await prepararAudio(intento); } catch (e) {
      if (intento === intentoReproduccion) mostrarError(e);
    }
    if (!activa || intento !== intentoReproduccion) return;
    preparando = false;
    actualizarSinCriatura();
    reproduciendo = true;
    ui.jugar.textContent = 'Pausa';
    inicioReloj = performance.now();
    inicioT = t;
    programarAudio(t);
    pedirCuadro();
  }
  function pausar() {
    intentoReproduccion += 1;
    reproduciendo = false;
    preparando = false;
    actualizarSinCriatura();
    ui.jugar.textContent = 'Reproducir';
    detenerAudio();
  }
  function pedirCuadro() {
    if (activa && cuadro === undefined) cuadro = requestAnimationFrame(bucle);
  }
  let exportando = false;
  let cancelando = false;
  let exportandoNombre = '';
  const botonCerrar = () => el('button', {id: 'anim_exportado_cerrar', texto: 'Cerrar', onclick: () => vaciar(ui.exportado)});
  const verExportado = () => ui.exportado.scrollIntoView?.({block: 'nearest'});
  let progresoExport = null;
  function pintarExportando() {
    vaciar(ui.exportado);
    ui.cancelar.hidden = !exportando;
    ui.cancelar.disabled = cancelando;
    if (!exportando) return;
    const {texto, aviso} = textoProgresoVideo(progresoExport, exportandoNombre);
    // Un solo <p> (el botón «Cancelar» vive junto a «Exportar vídeo») para que el contenedor siga con un único hijo.
    ui.exportado.append(el('p', {class: 'nota', texto: aviso ? `${texto} ${aviso}` : texto}));
  }
  function actualizarSinCriatura() {
    const sin = control.criatura() === undefined || seleccionPendiente;
    ui.jugar.disabled = sin || preparando;
    ui.golpe.disabled = sin;
    ui.limpiar.disabled = sin || !control.hayEventosAnadidos();
  }
  // Solo se exporta con un escenario ya aplicado y la selección asentada; mientras exporta el servidor tiene el candado.
  function actualizarExportar() {
    actualizarSinCriatura();
    const aplicado = control.escenario() !== undefined;
    ui.exportar.disabled = exportando || seleccionPendiente || !aplicado;
    ui.exportarSin.hidden = aplicado;
  }
  function invalidarDibujo() {
    actualizarExportar();
    sucioDibujo = true;
    pedirCuadro();
  }
  function bucle(ahora) {
    if (!activa || seleccionPendiente) { cuadro = undefined; return; }
    try {
      if (reproduciendo) {
        const s = inicioT + (ahora - inicioReloj) / 1000;
        if (s >= control.duracion_s()) { fijarTiempo(control.duracion_s()); pausar(); } else fijarTiempo(s);
      }
      if (sucioDibujo) dibujar();
    } catch (e) {
      mostrarError(e);
      pausar();
    } finally {
      cuadro = undefined;
    }
    if (reproduciendo) pedirCuadro();
  }
  function cambiarVisibilidad(visible) {
    if (activa === visible) return;
    activa = visible;
    if (visible) {
      invalidarDibujo();
    } else {
      pausar();
      if (cuadro !== undefined) cancelAnimationFrame(cuadro);
      cuadro = undefined;
    }
  }

  // ---- recalcular ----
  function recalcular({supuestos = true} = {}) {
    if (!control.paquete()) return;
    const traza = control.ejecutar();
    ui.barra.max = String(control.duracion_s());
    if (t > control.duracion_s()) fijarTiempo(control.duracion_s());
    ui.ticks.value = String(control.opciones().hastaTick);
    pintarLineas();
    pintarMarcas();
    llenarLista(ui.desfases, (traza?.resumen?.desfases ?? []).map((d) => `${d.sonido} → ${d.animacion}: ${d.desfase_s} s`), '(ninguno)');
    llenarLista(ui.aplicados, control.supuestosAplicados(), '(ninguno)');
    pintarAvisos();
    if (supuestos) pintarSupuestos();
    invalidarDibujo();
    if (reproduciendo) { inicioReloj = performance.now(); inicioT = t; programarAudio(t); }
  }

  async function elegirCriatura(valor, vigente, {conservarEscenario = false} = {}) {
    const opcion = [...ui.criatura.querySelectorAll('option')].find((o) => o.value === valor && !o.disabled);
    if (!opcion) {
      mostrarError(`La criatura ${valor.split('\u0000')[0]} no está disponible en las fuentes abiertas.`);
      return false;
    }
    const [id, pack] = valor.split('\u0000');
    ui.msg.textContent = 'Cargando…';
    const p = await control.cargarCriatura(id, pack);
    if (!vigente()) return false;
    if (!p) {
      const anterior = control.criatura();
      ui.criatura.value = anterior ? `${anterior.id}\u0000${anterior.pack}` : valor;
      ui.criatura.title = anterior?.id ?? '';
      ui.msg.textContent = 'No se pudo cargar la criatura (ver errores).';
      pintarAvisos();
      return false;
    }
    ui.criatura.value = valor;
    ui.criatura.title = id;
    ui.msg.textContent = '';
    vaciar(ui.animacion);
    ui.animacion.append(el('option', {value: '', texto: '(ninguna)'}));
    for (const a of control.animacionesDisponibles()) ui.animacion.append(el('option', {value: a.nombre, texto: `${a.nombre} (${a.tipo})`}));
    if (!conservarEscenario) ui.escenario.value = '';
    ui.recargar.hidden = true;
    ui.vista.value = 'tercera';
    mostrarCalidad();
    pintarPropiedades();
    fijarTiempo(0);
    recalcular();
    return true;
  }

  async function iniciar() {
    await control.cargarLista();
    const grupos = opcionesCriaturas(control.lista());
    vaciar(ui.criatura);
    ui.criatura.append(el('option', {value: '', texto: grupos.length ? '(elige una criatura)' : '(no hay criaturas: usa --mundo o --pack)'}));
    for (const g of grupos) {
      const og = el('optgroup', {label: g.grupo});
      for (const o of g.opciones) og.append(el('option', {value: o.valor, title: o.id, disabled: o.sinGeometria, texto: o.sinGeometria ? `${o.texto} — sin geometría` : o.texto}));
      ui.criatura.append(og);
    }
    vaciar(ui.escenario);
    ui.escenario.append(el('option', {value: '', texto: '(ninguno)'}));
    for (const e of control.escenarios()) ui.escenario.append(el('option', {value: e.nombre, texto: e.nombre, title: e.descripcion ?? ''}));
    pintarAvisos();
  }

  function cambiarSeleccion(accion, opciones) {
    pausar();
    const idSeleccion = ++seleccion;
    const vigente = () => idSeleccion === seleccion;
    seleccionPendiente = true;
    limpiarErrores();
    control.limpiarDiagnosticos(opciones);
    pintarExportando();
    actualizarExportar();
    ui.msg.textContent = '';
    pintarAvisos();
    encolar(async () => {
      if (!vigente()) return;
      try {
        await accion(vigente);
      } finally {
        if (vigente()) {
          seleccionPendiente = false;
          invalidarDibujo();
        }
      }
    });
  }

  function seleccionarCriatura(valor) {
    cambiarSeleccion((vigente) => {
      if (!valor) return;
      return elegirCriatura(valor, vigente);
    });
  }

  // ---- eventos ----
  ui.criatura.addEventListener('change', () => seleccionarCriatura(ui.criatura.value));
  ui.escenario.addEventListener('change', () => {
    const nombre = ui.escenario.value;
    const e = control.escenarios().find((x) => x.nombre === nombre);
    cambiarSeleccion(async (vigente) => {
      if (!e) {
        control.limpiarEscenario();
        ui.recargar.hidden = true;
        ui.animacion.value = '';
        ui.vista.value = 'tercera';
        mostrarCalidad();
        pintarPropiedades();
        recalcular();
        if (nombre) mostrarError(`El escenario ${nombre} no está disponible.`);
        return;
      }
      if (!activa) return;
      try {
        const {id, pack} = e.animacion?.criatura ?? {};
        const opcion = [...ui.criatura.querySelectorAll('option')].find((o) => {
          const [idOpcion, packOpcion] = o.value.split('\u0000');
          return !o.disabled && idOpcion === id && (pack === undefined || pack === packOpcion);
        });
        if (!opcion) {
          mostrarError(`El escenario usa ${id}, que no está en las fuentes abiertas.`);
          return;
        }
        if (!await elegirCriatura(opcion.value, vigente, {conservarEscenario: true}) || !vigente() || !activa) return;
        ui.msg.textContent = e.conScript ? 'Ejecutando el script del escenario (puede tardar unos segundos)…' : '';
        await control.aplicarEscenario(e);
        if (!vigente()) return;
        ui.recargar.hidden = !e.conScript;
        ui.vista.value = control.opciones().vista;
        mostrarCalidad();
        pintarPropiedades();
        ui.escenario.value = e.nombre;
        recalcular();
      } finally {
        if (vigente()) ui.msg.textContent = '';
      }
    });
  });
  ui.exportar.addEventListener('click', async () => {
    if (exportando || seleccionPendiente || control.escenario() === undefined) return;
    const idSeleccion = seleccion;
    exportando = true;
    ui.exportar.textContent = 'Exportando…';
    exportandoNombre = control.escenario();
    progresoExport = null;
    cancelando = false;
    actualizarExportar();
    pintarExportando();
    verExportado();
    let r;
    try {
      r = await control.exportarVideo({calidad: ui.calidad.value, luz: ui.luz.value, alProgreso: (p) => { progresoExport = p; pintarExportando(); }});
    } catch (e) {
      r = {error: e?.message ?? String(e)};
    }
    exportando = false;
    ui.cancelar.hidden = true;
    ui.exportar.textContent = 'Exportar vídeo';
    actualizarExportar();
    vaciar(ui.exportado);
    if (r.descartado || idSeleccion !== seleccion) return;
    if (r.error) { ui.exportado.append(el('p', {class: 'nota error', texto: r.error}), botonCerrar()); verExportado(); return; }
    const v = r.resultado;
    const propios = new Set(control.avisosVisibles()); // los del panel de avisos no se repiten bajo el vídeo
    const url = `/api/animacion/video?archivo=${encodeURIComponent(v.archivo)}`;
    ui.exportado.append(
      el('video', {controls: true, src: url, width: '256', height: '256'}),
      el('p', {class: 'fila'},
        el('a', {class: 'boton', href: url, download: v.archivo, texto: 'Descargar vídeo'}),
        botonCerrar()),
      el('p', {class: 'nota', texto: [v.escenario, NOMBRE_CALIDAD[v.calidad] ?? v.calidad, v.luz, `${v.duracion_s} s`, `${v.tam} px`].filter((x) => x !== null && x !== undefined).join(' · ')}),
      ...(Array.isArray(v.avisos) ? v.avisos : []).map(String).filter((a) => !propios.has(a)).map((a) => el('p', {class: 'nota', texto: a})),
    );
    verExportado();
  });
  ui.recargar.addEventListener('click', () => {
    if (!activa || ui.recargar.hidden || ui.recargar.disabled || seleccionPendiente) return;
    cambiarSeleccion(async (vigente) => {
      ui.recargar.disabled = true;
      try {
        if (!activa) return;
        ui.msg.textContent = 'Ejecutando el script…';
        await control.recargarScript();
        if (vigente()) recalcular({supuestos: false});
      } finally {
        ui.recargar.disabled = false;
        if (vigente()) ui.msg.textContent = '';
      }
    }, {conservarAvisos: true});
  });
  ui.animacion.addEventListener('change', () => { control.elegirAnimacion(ui.animacion.value); recalcular({supuestos: false}); });
  ui.vista.addEventListener('change', () => { control.fijarOpciones({vista: ui.vista.value}); recalcular({supuestos: false}); });
  ui.calidad.addEventListener('change', () => { ui.luzEtiqueta.hidden = ui.calidad.value !== 'juego'; invalidarDibujo(); });
  ui.luz.addEventListener('change', invalidarDibujo);
  ui.ticks.addEventListener('change', () => { control.fijarOpciones({hastaTick: Number(ui.ticks.value)}); recalcular({supuestos: false}); });
  ui.jugar.addEventListener('click', () => { if (reproduciendo) pausar(); else reproducir(); });
  ui.barra.addEventListener('input', () => {
    fijarTiempo(Number(ui.barra.value));
    if (reproduciendo) { inicioReloj = performance.now(); inicioT = t; programarAudio(t); }
  });
  ui.lineas.addEventListener('click', (e) => {
    const r = ui.lineas.getBoundingClientRect();
    fijarTiempo(((e.clientX - r.left) / r.width) * control.duracion_s());
    if (reproduciendo) { inicioReloj = performance.now(); inicioT = t; programarAudio(t); }
  });
  ui.golpe.addEventListener('click', () => {
    if (!control.paquete()) return;
    if (control.disparar({tick: Math.round(t * 20), tipo: 'golpe'})) recalcular({supuestos: false});
  });
  ui.limpiar.addEventListener('click', () => { control.limpiarEventos(); recalcular({supuestos: false}); });
  encolar(iniciar);
  return {cambiarVisibilidad, seleccionarCriatura};
}

let montada;
let studioActivo = true;
function sincronizar() {
  const activa = studioActivo && !$('vista_animaciones').hidden;
  if (activa && !montada) montada = montar();
  montada?.cambiarVisibilidad(activa);
}
const pestanas = [$('pestana_menus'), $('pestana_animaciones')];
function actualizarPestanas(indice) {
  pestanas.forEach((pestana, i) => {
    pestana.setAttribute('aria-selected', String(i === indice));
    pestana.tabIndex = i === indice ? 0 : -1;
  });
}
function mostrar(indice) {
  $('vista_menus').hidden = indice === 1;
  $('vista_animaciones').hidden = indice === 0;
  actualizarPestanas(indice);
  document.dispatchEvent(new CustomEvent('studio:visibilidad', {detail: {activa: studioActivo}}));
}
document.addEventListener('studio:visibilidad', (e) => {
  studioActivo = e.detail.activa;
  sincronizar();
});
document.addEventListener('studio:criatura', (e) => {
  if (typeof e.detail?.valor === 'string') montada?.seleccionarCriatura(e.detail.valor);
});
pestanas.forEach((pestana, i) => {
  pestana.addEventListener('click', () => mostrar(i));
  pestana.addEventListener('keydown', (e) => {
    const destino = {ArrowLeft: 1 - i, ArrowRight: 1 - i, Home: 0, End: 1};
    if (!Object.hasOwn(destino, e.key)) return;
    e.preventDefault();
    mostrar(destino[e.key]);
    pestanas[destino[e.key]].focus();
  });
});
actualizarPestanas($('vista_animaciones').hidden ? 0 : 1);
sincronizar();
