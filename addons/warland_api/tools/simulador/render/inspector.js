// Inspector de menús: regla única de zona pulsable, causa y estado por caja. Isomorfo (sin node:* ni DOM).
import {cajasVisibles, procedenciaDe} from './motor.js';
import {datosDeScroll, descendientesSinScroll} from './layout.js';
import {segmentosFormato} from './fuente.js';

const interseccion = (a, b) => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  return x2 > x && y2 > y ? {x, y, w: x2 - x, h: y2 - y} : null;
};
const contiene = (r, x, y) => !!r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const buscarCaja = (caja, id) => (caja.id === id ? caja : caja.hijos.reduce((a, h) => a ?? buscarCaja(h, id), undefined));

/** Recorte de ancestros de cada caja: undefined = sin recorte, null = intersección vacía. */
export function recorteDeAncestros(escena) {
  const zonas = new Map();
  const rec = (c, clip) => {
    zonas.set(c, clip);
    const para = !c.recorta ? clip : clip === undefined ? c : clip && interseccion(clip, c);
    c.hijos.forEach((h) => rec(h, para));
  };
  rec(escena.raiz, undefined);
  return zonas;
}

/** Botones dentro del contenido de un scroll que no caben enteros en su vista, con el `y` que los deja enteros. */
export function fueraDeVista(escena) {
  const salida = [];
  for (const s of escena.scrolls ?? []) {
    const d = datosDeScroll(buscarCaja(escena.raiz, s.id));
    const dentro = new Set([d.contenido, ...[...descendientesSinScroll(d.contenido)].map((r) => r.at(-1))]);
    for (const b of escena.botones ?? []) {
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
}

const redondea = (v) => {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  if (Array.isArray(v)) return v.map(redondea);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, w] of Object.entries(v)) if (w !== undefined) o[k] = redondea(w);
    return o;
  }
  return v;
};
const rect = ({x, y, w, h}) => ({x, y, w, h});
const nombreBinding = (b) => b?.target_property_name ?? b?.binding_name_override ?? b?.binding_name;

/**
 * Qué hay en (x, y) y por qué se pulsa o no. `pantalla = {w, h}` es opcional: sin ella nunca hay `fuera_de_pantalla`.
 * Estático: no reaplica animaciones (aviso en `avisos`).
 */
export function inspeccionar(escena, x, y, pantalla) {
  const punto = {x, y};
  if (pantalla && !(x >= 0 && x < pantalla.w && y >= 0 && y < pantalla.h)) {
    return redondea({punto, causa: 'fuera_de_pantalla', objetivo: null, avisos: [], pila: []});
  }
  const visibles = cajasVisibles(escena);
  const zonas = recorteDeAncestros(escena);
  const botones = escena.botones ?? [];
  const zona = (c) => { const z = zonas.get(c); return z === undefined ? c : z && interseccion(c, z); };
  const enVista = new Set(visibles);
  const candidatos = botones.filter((b) => enVista.has(b.caja) && contiene(b.caja, x, y));
  const validos = candidatos.filter((b) => contiene(zona(b.caja), x, y));
  const objetivo = validos.length ? validos.reduce((a, b) => (b.caja.capa >= a.caja.capa ? b : a)) : null;
  const causa = objetivo ? 'ok' : candidatos.length ? 'fuera_del_recorte' : 'sin_boton';
  const fuera = fueraDeVista(escena);

  // Capa descendente; a igualdad, la última en recorrido en profundidad primero (sort estable sobre la lista invertida).
  const pila = visibles.filter((c) => contiene(c, x, y)).reverse().sort((a, b) => b.capa - a.capa).map((c) => {
    const e = {id: c.id, nombre: c.nodo.nombre, tipo: c.tipo};
    const boton = botones.find((b) => b.caja === c);
    if (c.tipo !== 'button') e.estado = 'no_recibe_clic';
    else if (!boton) e.estado = 'boton_sin_indice';
    else if (objetivo && c === objetivo.caja) e.estado = 'gana';
    else if (contiene(zona(c), x, y)) { e.estado = 'tapado'; e.tapadoPor = objetivo.caja.nodo.nombre; }
    else {
      const f = fuera.find((o) => o.indice === boton.indice);
      e.estado = f ? 'fuera_de_vista' : 'recortado';
      if (f) e.y_necesario = f.y_necesario;
    }
    e.caja = rect(c);
    e.capa = c.capa;
    const z = zonas.get(c);
    if (z !== undefined) e.recorte = z && rect(z);
    const props = c.nodo.props ?? {};
    if (props.offset !== undefined) e.offset = props.offset;
    if (props.size !== undefined) e.size = props.size;
    if (c.tipo === 'label') {
      e.texto = segmentosFormato(props.text).map((s) => s.texto).join('');
      if (Array.isArray(c.lineas)) e.lineas = c.lineas.length;
    }
    e.bindings = (Array.isArray(props.bindings) ? props.bindings : []).map(nombreBinding).filter((n) => n !== undefined);
    const p = procedenciaDe(c);
    e.problemas = p?.problemas ?? [];
    e.ignoradas = p?.ignoradas ?? [];
    if (p?.ref !== undefined) e.ref = p.ref;
    if (p?.archivo !== undefined) e.archivo = p.archivo;
    e.cadena = p?.cadena ?? [];
    return e;
  });
  const animado = visibles.some((c) => c.datos?.anims || c.datos?.animProps);
  return redondea({
    punto, causa,
    objetivo: objetivo && {indice: objetivo.indice, nombre: objetivo.caja.nodo.nombre, id: objetivo.caja.id},
    avisos: animado ? ['posición animada: aproximado'] : [],
    pila,
  });
}

/** Envoltorio de `inspeccionar` con la salida histórica de headless (`fuera_de_pantalla` no existe aquí). */
export function buscarBoton(escena, x, y) {
  const i = inspeccionar(escena, x, y);
  return {destino: i.objetivo ? i.objetivo.indice : null, causa: i.causa};
}
