// Motor JSON UI: bindings, colecciones, factorías, botones y "no soportado" (isomorfo, sin DOM).
// Resuelve el árbol con el catálogo, evalúa los bindings de cada nodo, calcula el layout y devuelve la Escena.
import {evaluarExpresion, ExpresionNoSoportada} from './expresiones.js';
import {calcularLayout, aplicarDesplazamientos} from './layout.js';
import {segmentosFormato} from './fuente.js';
import {crearReproductor} from './animaciones.js';
import {origenDeNodo} from './catalogo.js';

export const TIPOS_SOPORTADOS = ['panel', 'image', 'label', 'button', 'stack_panel', 'collection_panel', 'factory', 'scroll_view',
  // Contenedores de entrada del scroll de vanilla: se disponen como `panel` (sin visuales; la semántica de entrada no se simula).
  'input_panel', 'scroll_track', 'scrollbar_box'];

export const PROPIEDADES_SOPORTADAS = [
  'type', 'size', 'offset', 'anchor_from', 'anchor_to', 'layer', 'visible', 'ignored', 'alpha', 'propagate_alpha', 'controls', 'bindings', 'anims',
  'variables', 'clips_children', 'clip_direction', 'clip_ratio', 'texture', 'uv', 'uv_size', 'nineslice_size', 'keep_ratio',
  'bilinear', 'color', 'text', 'localize', 'font_scale_factor', 'font_type', 'text_alignment', 'shadow', 'max_size', 'orientation',
  'collection_name', 'collection_index', 'factory', 'control_ids', 'button_mappings', 'default_control', 'hover_control',
  'pressed_control', 'sound_name', 'scroll_view_port', 'scroll_content', 'scrollbar_track', 'scrollbar_box',
  'scroll_box_and_track_panel',
];

const SOPORTADOS = new Set(TIPOS_SOPORTADOS);
const PROPS = new Set(PROPIEDADES_SOPORTADAS);
const PROFUNDIDAD_MAX = 100;
const ENRUTADOR = 'warland_ui_router';
const SONDA = 'warland_ui_sonda';
const COLECCION_BOTONES = 'form_buttons';
const SIN_TEXTURA = new Set(['', 'loading']);

// Procedencia fuera de banda (nodo de render → origen; meta → propiedades ignoradas): nunca entra en escenas ni trazas.
const procedencia = new WeakMap();
const ignoradasDe = new WeakMap();

/** `{archivo, cadena, ref, problemas, ignoradas}` de la caja, o undefined (cajas sintéticas y nodos ocultos). */
export function procedenciaDe(caja) {
  return caja?.nodo ? procedencia.get(caja.nodo) : undefined;
}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const verdadero = (v) => (typeof v === 'string' ? v !== '' && v.toLowerCase() !== 'false' : Boolean(v));
const VARIABLE_SIN_VALOR = /\$[A-Za-z_]\w*/;

/**
 * `ignored`/`visible` escritos como booleano o como expresión de texto (ya con `$x` sustituidas por el catálogo).
 * Devuelve {valor: boolean|undefined} (undefined: no es una bandera evaluable aquí) o {error}.
 */
function bandera(valor) {
  if (typeof valor === 'boolean') return {valor};
  if (typeof valor !== 'string' || valor.includes('#')) return {valor: undefined};
  const falta = VARIABLE_SIN_VALOR.exec(valor);
  if (falta) return {error: `variable sin valor: ${falta[0]}`};
  try {
    return {valor: verdadero(evaluarExpresion(valor, {}))};
  } catch (e) {
    if (e instanceof ExpresionNoSoportada) return {error: e.message};
    throw e;
  }
}

const enlazaVisible = (props) => (Array.isArray(props.bindings) ? props.bindings : []).some((b) => esObjeto(b) && b.binding_type === 'view' && b.target_property_name === '#visible');

function colecciones(form) {
  const botones = form.botones ?? [];
  return {
    [COLECCION_BOTONES]: botones.map((b) => ({
      '#form_button_text': b.texto ?? '',
      '#form_button_texture': b.icono ?? '',
      '#form_button_texture_file_system': b.icono ? 'InUserPackage' : '',
    })),
  };
}

function globales(form, cols) {
  const n = cols[COLECCION_BOTONES].length;
  return {
    '#title_text': form.titulo ?? '',
    '#form_text': form.cuerpo ?? '',
    '#form_button_contents': n,
    '#collection_length': n,
  };
}

/** Proceso de un renderizado: acumula problemas y reparte el estado compartido. */
function crearProceso({catalogo, form, medirTexto, tamanoTextura, alDesconocida}) {
  const cols = colecciones(form);
  const glob = globales(form, cols);
  const estado = {noSoportados: [], propiedadesIgnoradas: [], texturasAusentes: [], avisos: []};
  const vistos = new Set();
  const una = (lista, clave, valor) => { if (!vistos.has(clave)) { vistos.add(clave); lista.push(valor); } };
  const desconocidas = new Set();
  const avisar = (texto) => una(estado.avisos, `av|${texto}`, texto);

  const noSoportado = (meta, nodo, tipo, motivo) => {
    meta.noSoportado = motivo;
    una(estado.noSoportados, `ns|${nodo.nombre}|${tipo}|${motivo}`, {nombre: nodo.nombre, tipo, motivo});
  };

  function textura(props, meta) {
    const t = typeof props.texture === 'string' ? props.texture : '';
    if (SIN_TEXTURA.has(t)) return;
    const tam = tamanoTextura(t);
    if (!tam) {
      meta.sustituto = true;
      una(estado.texturasAusentes, `tx|${t}`, t);
      if (alDesconocida && !desconocidas.has(t)) { desconocidas.add(t); alDesconocida(t); }
      return;
    }
    if (tam.nineslice && props.nineslice_size === undefined) {
      props.nineslice_size = tam.nineslice.nineslice_size;
      meta.nineslicePorDefecto = true;
    }
  }

  // Evalúa los bindings del nodo; devuelve las variables locales (o lanza ExpresionNoSoportada).
  // El formulario estándar decide si reserva espacio según la textura de la
  // imagen hija. Solo leer su enlace directo de colección, sin recorrer vistas
  // ni compartir valores con el resto de las filas o de las expresiones.
  function alcanceTextura(nodo, b, ctx, vars) {
    if (b.resolve_sibling_scope !== true || !b.source_control_name || !/#texture\b/.test(b.source_property_name ?? '')) return vars;
    const imagen = nodo.hijos?.find((h) => h.nombre === b.source_control_name && h.tipo === 'image');
    const prop = imagen?.props;
    if (!Array.isArray(prop?.bindings)) return vars;
    const enlace = prop.bindings.find((v) => v?.binding_type === 'collection' && (v.binding_name_override ?? v.binding_name) === '#texture');
    if (!enlace) return vars;
    const nombre = enlace.binding_collection_name ?? prop.collection_name ?? ctx.coleccion;
    const indice = Number.isInteger(prop.collection_index) ? prop.collection_index : ctx.indice;
    if (nombre !== COLECCION_BOTONES || indice === undefined) return vars;
    const item = cols[nombre][indice];
    if (!item || !Object.hasOwn(item, enlace.binding_name)) return vars;
    return {...vars, '#texture': item[enlace.binding_name]};
  }

  function bindings(nodo, props, ctx) {
    const vars = {};
    for (const b of Array.isArray(props.bindings) ? props.bindings : []) {
      if (!esObjeto(b)) continue;
      const tipo = b.binding_type ?? 'global';
      if (tipo === 'view') {
        if (typeof b.target_property_name !== 'string') continue;
        vars[b.target_property_name] = evaluarExpresion(String(b.source_property_name ?? ''), alcanceTextura(nodo, b, ctx, vars));
      } else if (tipo === 'collection') {
        const nombre = b.binding_collection_name ?? ctx.coleccion;
        if (nombre !== undefined && !Object.hasOwn(cols, nombre)) avisar(`colección "${nombre}" desconocida (solo existe ${COLECCION_BOTONES})`);
        const item = nombre !== undefined && ctx.indice !== undefined ? cols[nombre]?.[ctx.indice] : undefined;
        vars[b.binding_name_override ?? b.binding_name] = item?.[b.binding_name] ?? '';
      } else if (tipo === 'global' && typeof b.binding_name === 'string') {
        vars[b.binding_name_override ?? b.binding_name] = Object.hasOwn(glob, b.binding_name) ? glob[b.binding_name] : '';
      }
      // collection_details: el botón se registra por su collection_index; sin variables.
    }
    return vars;
  }

  function valorVar(v, vars) {
    if (typeof v === 'string' && v.startsWith('#')) {
      const x = Object.hasOwn(vars, v) ? vars[v] : '';
      return typeof x === 'string' ? x : String(x);
    }
    return v;
  }

  function nodoOculto(nodo, props) {
    return {nombre: nodo.nombre, tipo: nodo.tipo, props: {...props, visible: false}, hijos: [], meta: {}};
  }

  function renderizarNodo(nodo, ctxPadre, profundidad) {
    const base = nodo.props ?? {};
    const ign = bandera(base.ignored);
    if (ign.valor === true) return undefined;
    const vis = bandera(base.visible);
    // En Bedrock un binding a #visible manda sobre `visible` estático: solo se corta aquí sin binding.
    if (vis.valor === false && !enlazaVisible(base)) return nodoOculto(nodo, {...base, visible: false});
    const meta = {};
    if (ign.error || vis.error) {
      noSoportado(meta, nodo, nodo.tipo || 'sin tipo', `${ign.error ? 'ignored' : 'visible'}: ${ign.error ?? vis.error}`);
      return {nombre: nodo.nombre, tipo: nodo.tipo, props: {...base, ignored: undefined, visible: true}, hijos: [], meta};
    }
    const ctx = {
      coleccion: base.collection_name ?? ctxPadre.coleccion,
      indice: Number.isInteger(base.collection_index) ? base.collection_index : ctxPadre.indice,
    };
    const props = {...base};
    delete props.controls;
    if (vis.valor !== undefined) props.visible = vis.valor;
    let vars;
    try {
      vars = bindings(nodo, base, ctx);
    } catch (e) {
      if (!(e instanceof ExpresionNoSoportada)) throw e;
      noSoportado(meta, nodo, nodo.tipo, e.message);
      return {nombre: nodo.nombre, tipo: nodo.tipo, props, hijos: [], meta};
    }
    if (Object.hasOwn(vars, '#visible')) props.visible = verdadero(vars['#visible']);
    if (props.visible === false) return nodoOculto(nodo, props);
    const hoja = (tipo, motivo) => {
      noSoportado(meta, nodo, tipo, motivo);
      return {nombre: nodo.nombre, tipo: nodo.tipo, props, hijos: [], meta};
    };
    if (nodo.problemas?.includes('referencia sin resolver: common.scrolling_panel') && !estado.avisos.includes(AVISO_SIN_SCROLLING_PANEL)) estado.avisos.push(AVISO_SIN_SCROLLING_PANEL);
    if (nodo.tipo === 'no_soportado' || nodo.problemas?.length) {
      return hoja(nodo.tipo === '' ? 'no_soportado' : nodo.tipo, (nodo.problemas ?? []).join('; ') || 'sin motivo');
    }
    // Un tipo desconocido se marca, pero sus hijos se dibujan igual: un contenedor nunca borra su contenido.
    if (!SOPORTADOS.has(nodo.tipo)) {
      noSoportado(meta, nodo, nodo.tipo || 'sin tipo', nodo.tipo ? `tipo "${nodo.tipo}" no soportado` : 'el control no declara tipo');
    }
    if (profundidad >= PROFUNDIDAD_MAX) return hoja(nodo.tipo, 'profundidad máxima de controles superada');
    const ignoradas = [];
    ignoradasDe.set(meta, ignoradas);
    for (const k of Object.keys(props)) {
      if (k.startsWith('$') || PROPS.has(k)) continue;
      ignoradas.push(k);
      una(estado.propiedadesIgnoradas, `pi|${nodo.nombre}|${k}`, {nombre: nodo.nombre, propiedad: k});
    }
    // Un binding con destino `#texture`/`#text` (p. ej. `binding_name_override`) fija esa propiedad si no hay valor literal.
    if (props.text === undefined && typeof vars['#text'] === 'string') props.text = vars['#text'];
    if (typeof vars['#texture'] === 'string' && vars['#texture'] !== '' && vars['#texture'] !== 'loading') props.texture = vars['#texture'];
    if (nodo.tipo === 'label' || props.text !== undefined) props.text = String(valorVar(props.text ?? '', vars));
    if (props.texture !== undefined) props.texture = valorVar(props.texture, vars);
    if (vars['#texture_file_system']) meta.texturaArchivo = String(vars['#texture_file_system']);
    textura(props, meta);

    const hijos = [];
    const agregar = (n) => { const r = renderizar(n, ctx, profundidad + 1); if (r) hijos.push(r); };
    for (const h of nodo.hijos ?? []) agregar(h);
    if (nodo.tipo === 'factory') {
      if (esObjeto(props.control_ids) && props.control_ids.long_form) agregar(catalogo.resolver(props.control_ids.long_form));
      else avisar(`${nodo.nombre}: factory sin control_ids.long_form; no se instancia ningún control`);
    }
    if (props.factory !== undefined) {
      const ids = esObjeto(props.factory) && esObjeto(props.factory.control_ids) ? Object.values(props.factory.control_ids) : [];
      if (ids.length === 0) avisar(`${nodo.nombre}: factory sin control_ids; no se instancia ningún control`);
      else if (ctx.coleccion === undefined) avisar(`${nodo.nombre}: factory sin collection_name; no se instancia ningún control`);
      else if (!Object.hasOwn(cols, ctx.coleccion)) avisar(`${nodo.nombre}: colección "${ctx.coleccion}" desconocida (solo existe ${COLECCION_BOTONES})`);
      else {
        for (let i = 0; i < cols[ctx.coleccion].length; i++) {
          for (const id of ids) {
            const hijo = catalogo.resolver(id);
            hijo.props = {...hijo.props, collection_index: i};
            agregar(hijo);
          }
        }
      }
    }
    if (nodo.tipo === 'button') {
      if (ctx.indice !== undefined) meta.boton = {indice: ctx.indice};
      const sonido = (Array.isArray(props.button_mappings) ? props.button_mappings : []).find((m) => esObjeto(m) && m.sound_name)?.sound_name ?? props.sound_name;
      if (typeof sonido === 'string' && sonido) meta.sonido = sonido;
      for (const h of hijos) {
        if (props.default_control === h.nombre) h.meta.estado = 'default';
        else if (props.hover_control === h.nombre) h.meta.estado = 'hover';
        else if (props.pressed_control === h.nombre) h.meta.estado = 'pressed';
      }
    }
    return {nombre: nodo.nombre, tipo: nodo.tipo, props, hijos, meta};
  }

  function renderizar(nodo, ctxPadre, profundidad) {
    const r = renderizarNodo(nodo, ctxPadre, profundidad);
    if (r && r.props.visible !== false) {
      procedencia.set(r, {...origenDeNodo(nodo), ref: nodo.ref, problemas: nodo.problemas ?? [], ignoradas: ignoradasDe.get(r.meta) ?? []});
    }
    return r;
  }

  return {estado, renderizar, colecciones: cols};
}

// Los avisos de layout (dimensión/ancla no soportada) van solo a `avisos` (con contador si se repiten);
// una dimensión ilegible además deja la caja marcada (`datos.noSoportado`, borde discontinuo). `noSoportados` queda para tipos de nodo, expresiones y referencias. Los subárboles ocultos no avisan.
function aplicar(caja, botones, sonidos, avisos, esAnimacion, oculto = false) {
  const meta = caja.nodo.meta ?? {};
  if (meta.noSoportado) caja.datos.noSoportado = meta.noSoportado;
  if (meta.sustituto) caja.datos.sustituto = true;
  if (meta.texturaArchivo) caja.datos.texturaArchivo = meta.texturaArchivo;
  if (meta.estado) {
    caja.datos.estado = meta.estado;
    if (meta.estado !== 'default') caja.visible = false;
  }
  const ocultoAqui = oculto || !caja.visible;
  if (meta.boton) botones.push({nombre: caja.nombre, indice: meta.boton.indice, caja});
  if (meta.sonido) sonidos[caja.id] = meta.sonido;
  const anims = caja.nodo.props?.anims;
  if (Array.isArray(anims) && anims.length) caja.datos.anims = anims.map((r) => (typeof r === 'string' ? r.replace(/^@/, '') : r));
  // Una propiedad animable cuyo valor es `@ns.animación` (p. ej. `uv` del flipbook del generador) también anima.
  const porPropiedad = {};
  for (const [k, v] of Object.entries(caja.nodo.props ?? {})) {
    if (k === 'anims' || typeof v !== 'string' || !v.startsWith('@')) continue;
    if (esAnimacion(v)) porPropiedad[k] = v.slice(1);
  }
  if (Object.keys(porPropiedad).length) caja.datos.animProps = porPropiedad;
  if (!ocultoAqui) {
    for (const a of caja.avisos ?? []) {
      const t = `${caja.nombre}: ${a}`;
      avisos.set(t, (avisos.get(t) ?? 0) + 1);
      if (a.startsWith('dimensión no soportada') && !caja.datos.noSoportado) caja.datos.noSoportado = a;
    }
  }
  for (const h of caja.hijos) aplicar(h, botones, sonidos, avisos, esAnimacion, ocultoAqui);
}

// Las animaciones con campos no soportados, referencias rotas, etc. salen en `avisos` (una vez cada aviso).
function avisarAnimaciones(escena, catalogo, aseprite) {
  const vistas = new Set();
  const rec = (c) => {
    if (!c.visible) return; // ramas ocultas (visible falso, estados hover/pressed): fuera de los avisos
    const refs = [...(c.datos.anims ?? []), ...Object.values(c.datos.animProps ?? {})];
    const clave = refs.join('|');
    if (refs.length && !vistas.has(clave)) {
      vistas.add(clave);
      const op = {clipDireccion: c.nodo.props?.clip_direction, ...(aseprite ? {aseprite} : {sinAseprite: true})};
      for (const a of crearReproductor(refs, catalogo, op).avisos) {
        if (!escena.avisos.includes(a)) escena.avisos.push(a);
      }
    }
    c.hijos.forEach(rec);
  };
  rec(escena.raiz);
}

// `from` (resuelto) de la primera animación de tipo `prop` en la cadena `next` que empieza en `ref`.
function valorAnimado(catalogo, ref, prop) {
  const vistos = new Set();
  let actual = String(ref).replace(/^@/, '');
  while (actual && !vistos.has(actual) && catalogo.definicion(actual)) {
    vistos.add(actual);
    const n = catalogo.resolver(actual);
    if (n.tipo === 'no_soportado') return undefined;
    if (n.props.anim_type === prop) return Array.isArray(n.props.from) ? n.props.from : undefined;
    actual = typeof n.props.next === 'string' ? n.props.next.replace(/^@/, '') : '';
  }
  return undefined;
}

const AVISO_SIN_SCROLLING_PANEL = 'scrolling_panel sin cliente vanilla: sin desplazamiento';

function construir(proceso, nodoResuelto, pantalla, medirTexto, tamanoTextura, catalogo, aseprite, desplazamiento = {}) {
  const raiz = proceso.renderizar(nodoResuelto, {}, 0) ?? {nombre: nodoResuelto.nombre, tipo: nodoResuelto.tipo, props: {visible: false}, hijos: [], meta: {}};
  const caja = calcularLayout(raiz, {x: 0, y: 0, w: pantalla.w, h: pantalla.h}, {medirTexto, tamanoTextura, valorAnimado: (ref, prop) => valorAnimado(catalogo, ref, prop)});
  const {estado} = proceso;
  const escena = {
    raiz: caja, ruta: undefined,
    noSoportados: estado.noSoportados, propiedadesIgnoradas: estado.propiedadesIgnoradas,
    texturasAusentes: estado.texturasAusentes, avisos: estado.avisos, botones: [], sonidos: {},
  };
  const avisosLayout = new Map();
  aplicar(caja, escena.botones, escena.sonidos, avisosLayout, (r) => catalogo.definicion(r)?.anim_type !== undefined);
  const scrolls = aplicarDesplazamientos(caja, desplazamiento);
  if (scrolls.some((s) => s.yMax > 0)) escena.scrolls = scrolls;
  for (const [t, n] of avisosLayout) escena.avisos.push(n > 1 ? `${t} (×${n})` : t);
  avisarAnimaciones(escena, catalogo, aseprite);
  return escena;
}

export function renderizarRaiz({catalogo, ref, form, pantalla, medirTexto, tamanoTextura, alDesconocida, aseprite, desplazamiento}) {
  const proceso = crearProceso({catalogo, form, medirTexto, tamanoTextura, alDesconocida});
  return construir(proceso, catalogo.resolver(ref), pantalla, medirTexto, tamanoTextura, catalogo, aseprite, desplazamiento);
}

export function renderizarFormulario({catalogo, form, pantalla, medirTexto, tamanoTextura, alDesconocida, aseprite, desplazamiento}) {
  const escena = renderizarRaiz({catalogo, ref: 'server_form.main_screen_content', form, pantalla, medirTexto, tamanoTextura, alDesconocida, aseprite, desplazamiento});
  escena.ruta = rutaElegida(escena);
  return escena;
}

function buscar(caja, nombre) {
  if (!caja.visible) return undefined;
  if (caja.nombre === nombre) return caja;
  for (const h of caja.hijos) {
    const r = buscar(h, nombre);
    if (r) return r;
  }
  return undefined;
}

/** Nombre de la ruta que dibuja el título: único hijo visible del enrutador que no es la sonda. */
export function rutaElegida(escena) {
  const router = buscar(escena.raiz, ENRUTADOR);
  if (!router) return undefined;
  const visibles = router.hijos.filter((h) => h.visible && h.nombre !== SONDA).map((h) => h.nombre);
  if (visibles.length === 1) return visibles[0];
  const aviso = visibles.length === 0
    ? `${ENRUTADOR}: ninguna ruta visible para este título`
    : `${ENRUTADOR}: varias rutas visibles (${visibles.join(', ')})`;
  if (!escena.avisos.includes(aviso)) escena.avisos.push(aviso);
  return undefined;
}

export function cajasVisibles(escena) {
  const out = [];
  const rec = (c) => {
    if (!c.visible) return;
    out.push(c);
    c.hijos.forEach(rec);
  };
  rec(escena.raiz);
  return out;
}

export function textosVisibles(escena) {
  return cajasVisibles(escena)
    .filter((c) => c.tipo === 'label')
    .map((c) => segmentosFormato(c.nodo.props.text).map((s) => s.texto).join(''))
    .filter((t) => t !== '');
}
