// Layout JSON UI: dimensiones, anclajes, stack_panel, capas, recorte (isomorfo, sin DOM).
const NUM = '-?\\d+(?:\\.\\d+)?';
const RE_PCT = new RegExp(`^(${NUM})%\\s*(?:([+-])\\s*(${NUM})px)?$`);
const RE_PX = new RegExp(`^(${NUM})(?:px)?$`);

export function parsearDimension(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return {pct: 0, px: v};
  if (v === 'fill' || v === 'default') return {especial: v};
  if (v === '100%c') return {especial: 'hijos'};
  if (typeof v === 'string') {
    const t = v.trim();
    let m = RE_PCT.exec(t);
    if (m) return {pct: Number(m[1]), px: m[2] ? (m[2] === '-' ? -1 : 1) * Number(m[3]) : 0};
    m = RE_PX.exec(t);
    if (m) return {pct: 0, px: Number(m[1])};
  }
  throw new Error(`dimensión no soportada: ${v}`);
}

const ANCLAS = {
  top_left: [0, 0], top_middle: [0.5, 0], top_right: [1, 0],
  left_middle: [0, 0.5], center: [0.5, 0.5], right_middle: [1, 0.5],
  bottom_left: [0, 1], bottom_middle: [0.5, 1], bottom_right: [1, 1],
};
function ancla(v, caja, defecto = 'center') {
  if (v === undefined) return ANCLAS[defecto];
  if (Object.hasOwn(ANCLAS, v)) return ANCLAS[v];
  aviso(caja, `ancla no soportada: ${v}`);
  return ANCLAS[defecto];
}

const par = (v) => (Array.isArray(v) ? [v[0], v[1]] : v === undefined ? [undefined, undefined] : [v, v]);

function mover(caja, dx, dy) {
  if (!dx && !dy) return;
  caja.x += dx;
  caja.y += dy;
  for (const h of caja.hijos) mover(h, dx, dy);
}

function nuevaCaja(nodo, id, capa) {
  return {
    id, nombre: nodo.nombre, tipo: nodo.tipo, x: 0, y: 0, w: 0, h: 0, capa,
    recorta: nodo.props?.clips_children === true || nodo.tipo === 'scroll_view', visible: nodo.props?.visible !== false, nodo, hijos: [], datos: {},
  };
}

function aviso(caja, texto) {
  if (caja.avisos?.includes(texto)) return;
  (caja.avisos ??= []).push(texto);
}

// Un `size`/`offset` escrito como `@ns.animación` toma como base el `from` (resuelto) de la animación.
// Una referencia que no lleva a una animación de esa propiedad avisa y usa `defecto`.
function baseDeRef(caja, v, prop, ctx, defecto) {
  if (typeof v !== 'string' || !v.startsWith('@')) return v;
  const r = ctx.valorAnimado?.(v, prop);
  if (Array.isArray(r) && r.length >= 2) return r;
  aviso(caja, `${prop}: animación sin resolver o sin valor inicial: ${v}`);
  return defecto;
}

// Valor de una dimensión en px: número, 'default' o 'hijos'.
function dimPx(caja, v, largoPadre, fill) {
  if (v === undefined) return 'default';
  let d;
  try {
    d = parsearDimension(v);
  } catch (e) {
    aviso(caja, e.message);
    return 'default';
  }
  if (d.especial === 'fill') return fill ?? largoPadre;
  if (d.especial) return d.especial;
  return (d.pct / 100) * largoPadre + d.px;
}

function limitar(caja, valor, minimo, maximo, largoPadre, i) {
  let r = valor;
  for (const [lim, f] of [[maximo, Math.min], [minimo, Math.max]]) {
    const v = par(lim)[i];
    if (v === undefined) continue;
    const n = dimPx(caja, v, largoPadre);
    if (typeof n === 'number') r = f(r, n);
  }
  return r;
}

// Solo cuando el offset es una `@animación`: el dibujo necesita saber qué base sumó el layout.
function guardarBase(caja, ox, oy) {
  const o = caja.nodo.props?.offset;
  if (typeof o === 'string' && o.startsWith('@')) caja.datos.offsetBase = [ox, oy];
}

function offsetDe(caja, padre, ctx) {
  const [ox, oy] = par(baseDeRef(caja, caja.nodo.props?.offset, 'offset', ctx, [0, 0]));
  const ev = (v, largo) => {
    if (v === undefined) return 0;
    try {
      const d = parsearDimension(v);
      if (d.especial) {
        aviso(caja, `offset no soportado: ${v}`);
        return 0;
      }
      return (d.pct / 100) * largo + d.px;
    } catch (e) {
      aviso(caja, e.message);
      return 0;
    }
  };
  return [ev(ox, padre.w), ev(oy, padre.h)];
}

function esFill(nodo, i) {
  const v = par(nodo.props?.size)[i];
  return v === 'fill';
}

// Calcula la caja de `nodo` con origen (0,0); los descendientes quedan colocados en absoluto bajo ese origen.
function cajaDe(nodo, padre, ctx, id, capaPadre, fill, esContenido) {
  const props = nodo.props ?? {};
  const caja = nuevaCaja(nodo, id, capaPadre + (Number(props.layer) || 0));
  if (!caja.visible) return {caja, w0: 0, h0: 0, dx: 0, dy: 0};
  const [sw, sh] = par(baseDeRef(caja, props.size, 'size', ctx, ['default', 'default']));
  let w = dimPx(caja, sw, padre.w, fill?.[0]);
  let h = dimPx(caja, sh, padre.h, fill?.[1]);
  let dx = 0;
  let dy = 0;

  if (nodo.tipo === 'label') {
    const escala = Number(props.font_scale_factor) || 1;
    const texto = String(props.text ?? '');
    const maxAncho = par(props.max_size)[0];
    const maxN = maxAncho === undefined ? undefined : dimPx(caja, maxAncho, padre.w);
    const tope = typeof maxN === 'number' ? maxN : undefined;
    if (w === 'default' || w === 'hijos') {
      w = ctx.medirTexto(texto, escala, tope, props.font_type).w;
    }
    w = limitar(caja, w, props.min_size, props.max_size, padre.w, 0);
    const m = ctx.medirTexto(texto, escala, w, props.font_type);
    caja.lineas = m.lineas;
    if (h === 'default' || h === 'hijos') h = m.h;
  } else if (nodo.tipo === 'image') {
    // Sin `size`, un control mide 100% x 100% de su padre (no el tamaño nativo de la textura); `keep_ratio` se aplica aparte.
  }
  // Un stack_panel cuyo tamaño `default` cae en su eje de apilado mide la suma de sus hijos (como `100%c`).
  if (nodo.tipo === 'stack_panel') {
    if (nodo.props?.orientation === 'horizontal') { if (w === 'default') w = 'hijos'; } else if (h === 'default') h = 'hijos';
  }
  if (w === 'default') w = padre.w;
  if (h === 'default') h = padre.h;

  // `100%c`: una sola pasada de construcción; se miden las cajas y solo se vuelven a anclar.
  let res;
  if (w === 'hijos' || h === 'hijos') {
    res = construirHijos(caja, nodo, {x: 0, y: 0, w: w === 'hijos' ? padre.w : w, h: h === 'hijos' ? padre.h : h}, ctx, esContenido);
    const e = extension(nodo, res, ctx);
    if (w === 'hijos') w = e.w;
    if (h === 'hijos') h = e.h;
  }
  if (typeof w === 'number') w = Math.max(0, limitar(caja, w, props.min_size, props.max_size, padre.w, 0));
  if (typeof h === 'number') h = Math.max(0, limitar(caja, h, props.min_size, props.max_size, padre.h, 1));
  const w0 = w;
  const h0 = h;
  // keep_ratio vale true por defecto en JSON UI (en el cliente local solo aparece explícito como false).
  if (props.keep_ratio !== false && typeof props.texture === 'string' && props.texture) {
    const tam = ctx.tamanoTextura(props.texture);
    if (tam && tam.w > 0 && tam.h > 0) {
      const k = Math.min(w / tam.w, h / tam.h);
      const nw = tam.w * k;
      const nh = tam.h * k;
      dx = (w - nw) / 2;
      dy = (h - nh) / 2;
      w = nw;
      h = nh;
    }
  }
  caja.w = w;
  caja.h = h;
  const box = {x: 0, y: 0, w, h};
  anclarHijos(caja, nodo, box, res ?? construirHijos(caja, nodo, box, ctx, esContenido), esContenido, ctx);
  return {caja, w0, h0, dx, dy};
}

function extension(nodo, res, ctx) {
  const orient = nodo.tipo === 'stack_panel' ? (nodo.props?.orientation === 'horizontal' ? 'h' : 'v') : null;
  let w = 0;
  let h = 0;
  for (const {caja: c, w0, h0} of res) {
    if (!c.visible) continue;
    const [ox, oy] = offsetDe(c, {w: 0, h: 0}, ctx);
    if (orient === 'h') w += w0;
    else w = Math.max(w, w0 + Math.max(0, ox));
    if (orient === 'v') h += h0;
    else h = Math.max(h, h0 + Math.max(0, oy));
  }
  return {w, h};
}

// Construye las cajas hijas (sin anclar): cada una con origen (0,0).
function construirHijos(caja, nodo, box, ctx, esContenido) {
  const lista = nodo.hijos ?? [];
  const ident = (i) => `${caja.id}/${i}:${lista[i].nombre}`;
  const esCont = (n) => nodo.tipo === 'scroll_view' && n.nombre === nodo.props?.scroll_content;
  caja.hijos = [];
  let res;
  if (nodo.tipo !== 'stack_panel') {
    res = lista.map((n, i) => cajaDe(n, box, ctx, ident(i), caja.capa, undefined, esCont(n)));
  } else {
    // primero los que no son `fill` en el eje, luego el reparto de lo que sobra.
    const eje = nodo.props?.orientation === 'horizontal' ? 0 : 1;
    const largo = eje === 1 ? box.h : box.w;
    res = lista.map((n, i) => {
      if (n.props?.visible === false) return {caja: nuevaCaja(n, ident(i), caja.capa), w0: 0, h0: 0, dx: 0, dy: 0};
      return esFill(n, eje) ? undefined : cajaDe(n, box, ctx, ident(i), caja.capa, undefined, esCont(n));
    });
    const usado = res.reduce((sum, r) => sum + (r ? (eje === 1 ? r.h0 : r.w0) : 0), 0);
    const nFill = res.filter((r) => !r).length;
    const parte = nFill ? Math.max(0, (largo - usado) / nFill) : 0;
    lista.forEach((n, i) => {
      if (!res[i]) res[i] = cajaDe(n, box, ctx, ident(i), caja.capa, eje === 1 ? [undefined, parte] : [parte, undefined], esCont(n));
    });
  }
  for (const r of res) caja.hijos.push(r.caja);
  return res;
}

function anclarHijos(caja, nodo, box, res, esContenido, ctx) {
  const enScroll = nodo.tipo === 'scroll_view' || esContenido === true;
  const apilado = nodo.tipo === 'stack_panel';
  const eje = nodo.props?.orientation === 'horizontal' ? 0 : 1;  // 0: x, 1: y
  let cursor = 0;
  for (const r of res) {
    const c = r.caja;
    if (!c.visible) continue;
    const props = c.nodo.props ?? {};
    const from = ancla(props.anchor_from, c, enScroll && props.anchor_from === undefined && props.anchor_to === undefined ? 'top_left' : 'center');
    const to = props.anchor_to === undefined ? from : ancla(props.anchor_to, c);
    const [ox, oy] = offsetDe(c, box, ctx);
    guardarBase(c, ox, oy);
    let x = box.x + from[0] * box.w - to[0] * r.w0 + ox;
    let y = box.y + from[1] * box.h - to[1] * r.h0 + oy;
    if (apilado) {
      if (eje === 1) y = box.y + cursor + oy;
      else x = box.x + cursor + ox;
      cursor += eje === 1 ? r.h0 : r.w0;
    }
    mover(c, x + r.dx, y + r.dy);
  }
}

/**
 * Calcula la caja de `nodo` y la de sus descendientes dentro de `padre` {x,y,w,h}.
 * `padre` puede llevar `capa` (por defecto 0), `id` e `indice` (para componer el id de la raíz).
 */
export function calcularLayout(nodo, padre, ctx) {
  const id = padre.id === undefined ? nodo.nombre : `${padre.id}/${padre.indice ?? 0}:${nodo.nombre}`;
  const r = cajaDe(nodo, {x: padre.x, y: padre.y, w: padre.w, h: padre.h}, ctx, id, padre.capa ?? 0);
  const c = r.caja;
  if (c.visible) {
    const from = ancla(nodo.props?.anchor_from, c);
    const to = nodo.props?.anchor_to === undefined ? from : ancla(nodo.props.anchor_to, c);
    const [ox, oy] = offsetDe(c, padre, ctx);
    guardarBase(c, ox, oy);
    mover(c, padre.x + from[0] * padre.w - to[0] * r.w0 + ox + r.dx, padre.y + from[1] * padre.h - to[1] * r.h0 + oy + r.dy);
  }
  return c;
}

// Descendientes de `caja` en profundidad, sin entrar en otro scroll_view (su contenido es suyo).
export function* descendientesSinScroll(caja, camino = []) {
  for (const h of caja.hijos) {
    const ruta = [...camino, h];
    yield ruta;
    if (h.tipo !== 'scroll_view') yield* descendientesSinScroll(h, ruta);
  }
}

/**
 * Contenido y vista de un `scroll_view` ya posicionado (coordenadas absolutas), o null.
 * Contenido: el descendiente llamado como `scroll_content` (hijo o nieto). Vista: el ancestro más cercano
 * del contenido que recorta, o el propio scroll. `yMax` es 0 con vista sin altura.
 */
export function datosDeScroll(caja) {
  if (!caja || caja.tipo !== 'scroll_view' || !caja.visible) return null;
  const nombre = caja.nodo.props?.scroll_content;
  if (typeof nombre !== 'string') return null;
  const ruta = [...descendientesSinScroll(caja)].find((r) => r[r.length - 1].nombre === nombre && r[r.length - 1].visible);
  if (!ruta) return null;
  const contenido = ruta[ruta.length - 1];
  const puerto = [...ruta].reverse().slice(1).find((c) => c.recorta) ?? caja;
  const vista = {x: puerto.x, y: puerto.y, w: puerto.w, h: puerto.h};
  const yMax = vista.h > 0 ? Math.max(0, contenido.h - vista.h) : 0;
  return {id: caja.id, nombre: caja.nombre, puerto: puerto.nombre, vista, contenido, alturaContenido: contenido.h, yMax};
}

/**
 * Anclaje del desplazamiento tras `calcularLayout`: recorta cada `y` de `tabla` (id del scroll → px) a [0, yMax],
 * lo reescribe si el id está en la tabla y desplaza el contenido en -y. Con tabla vacía no mueve nada.
 * Devuelve [{id, nombre, vista, contenido (altura), yMax, y}] de los scrolls visibles.
 */
export function aplicarDesplazamientos(raiz, tabla = {}) {
  const salida = [];
  const recorrer = (caja) => {
    if (!caja.visible) return;
    const d = datosDeScroll(caja);
    if (d) {
      const pedido = Number(tabla[d.id]);
      const y = Number.isFinite(pedido) ? Math.min(Math.max(pedido, 0), d.yMax) : 0;
      if (Object.hasOwn(tabla, d.id)) tabla[d.id] = y;
      mover(d.contenido, 0, -y);
      salida.push({id: d.id, nombre: d.nombre, vista: {...d.vista}, contenido: d.alturaContenido, yMax: d.yMax, y});
    }
    for (const h of caja.hijos) recorrer(h);
  };
  recorrer(raiz);
  return salida;
}
