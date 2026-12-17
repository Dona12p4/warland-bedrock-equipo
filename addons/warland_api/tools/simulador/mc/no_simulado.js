// Política "no simulado": toda API sin simular devuelve un Proxy que registra la llamada
// y falla con un mensaje claro si el código usa su valor. Isomorfo (Node y navegador).
import {sim} from './nucleo.js';

const INSPECT = Symbol.for('nodejs.util.inspect.custom');
const PROPIO = '/no_simulado.js';

/** Sitio de la llamada: primer fotograma de la pila fuera de este archivo ("archivo:línea"). */
function sitioLlamador() {
  const pila = String(new Error().stack || '').split('\n').slice(1);
  for (const linea of pila) {
    if (linea.includes(PROPIO)) continue;
    const m = linea.match(/([^\\/\s()]+:\d+)(?::\d+)?\)?\s*$/);
    if (m) return m[1];
  }
  return 'sitio desconocido';
}

function contar(api, sitio) {
  let e = sim.avisos.find((a) => a.api === api);
  if (e) { e.cuenta += 1; return; }
  e = {api, cuenta: 1};
  if (sitio) e.sitio = sitio;
  sim.avisos.push(e);
  sim.registrar('no_simulado', {api});
}

function fallo(api) {
  return new Error(`No simulado: ${api} (usado el resultado en ${sitioLlamador()}). ` +
    'Simúlalo en tools/simulador/mc/ o evita usar su valor.');
}

function proxy(api) {
  const hijos = new Map();
  const lanzar = () => { throw fallo(api); };
  // Destino: función ordinaria (construible, para que `new` llegue a la trampa `construct`).
  const destino = function () {};
  return new Proxy(destino, {
    get(_t, clave) {
      if (clave === 'then' || clave === 'toJSON') return undefined; // no thenable, serializable
      if (clave === INSPECT) return () => `[no simulado: ${api}]`;
      if (clave === Symbol.toStringTag) return undefined;
      if (clave === Symbol.toPrimitive || clave === Symbol.iterator || clave === Symbol.asyncIterator ||
          clave === 'toString' || clave === 'valueOf') return lanzar;
      if (typeof clave === 'symbol') return undefined;
      let h = hijos.get(clave);
      if (!h) { h = proxy(`${api}.${clave}`); hijos.set(clave, h); }
      return h;
    },
    set(_t, clave) {
      const prop = `${api}.${String(clave)}`;
      contar(prop, sitioLlamador());
      throw new Error(`No simulado: ${prop} (asignación en ${sitioLlamador()}). ` +
        'Simúlalo en tools/simulador/mc/ o evita asignarlo.');
    },
    construct() {
      contar(api, sitioLlamador());
      throw new Error(`No simulado: ${api} (construcción con new en ${sitioLlamador()}). ` +
        'Simúlalo en tools/simulador/mc/ o evita instanciarlo.');
    },
    apply() {
      contar(api, sitioLlamador());
      return proxy(`${api}()`);
    },
  });
}

/** Proxy de una API no simulada. La creación cuenta una vez; cada llamada (`apply`) cuenta en su API. */
export function crearNoSimulado(nombre, sitio) {
  contar(nombre, sitio || sitioLlamador());
  return proxy(nombre);
}

/** Export "no simulado" perezoso: no deja rastro al importar, solo cuando el código lo usa. */
export const crearNoSimuladoPerezoso = (nombre) => new Proxy(function () {}, {
  get: (_t, clave) => (typeof clave === 'symbol' || INTROSPECCION.includes(clave) ? undefined : crearNoSimulado(nombre)[clave]),
  construct: (_t, args) => new (crearNoSimulado(nombre))(...args),
  apply: (_t, _este, args) => crearNoSimulado(nombre)(...args),
});

/**
 * Enumeración no simulada: cada miembro leído es una cadena estable (el nombre del miembro), de modo que `E.Foo === E.Foo`
 * y sirve de clave o de valor; cada lectura deja el aviso de la enumeración. Sus valores numéricos reales no se conocen.
 */
export function crearEnumNoSimulado(nombre, miembros = []) {
  const sitio = () => sitioLlamador();
  const lista = [...miembros];
  return new Proxy(Object.create(null), {
    get(_t, clave) {
      if (typeof clave === 'symbol' || INTROSPECCION.includes(clave)) return undefined;
      contar(nombre, sitio());
      return clave;
    },
    // Enumerar o preguntar por un miembro (`Object.keys`, `for...in`, `'X' in E`) también deja el aviso; los miembros son los de los typings.
    has(_t, clave) {
      if (typeof clave === 'symbol') return false;
      contar(nombre, sitio());
      return lista.includes(clave);
    },
    ownKeys() { contar(nombre, sitio()); return [...lista]; },
    getOwnPropertyDescriptor(_t, clave) {
      if (typeof clave === 'symbol' || !lista.includes(clave)) return undefined;
      return {value: clave, writable: false, enumerable: true, configurable: true};
    },
  });
}

/** Un único aviso: no hay typings de los que sacar los nombres exportados que el simulador no tiene. */
export function avisarTipadosAusentes(modulo) {
  const api = `typings de ${modulo} ausentes: los exports sin simular no existen`;
  contar(api, undefined);
  sim.alReiniciar.push(() => contar(api, undefined)); // sobrevive a `sim.reiniciar`
}

/** Claves que consultan serializadores, inspectores y librerías de pruebas: nunca son una API usada. */
export const INTROSPECCION = ['then', 'toJSON', 'constructor', 'inspect', 'nodeType', '$$typeof', 'asymmetricMatch',
  '@@__IMMUTABLE_ITERABLE__@@', '@@__IMMUTABLE_RECORD__@@'];

/** Proxy de módulo: lo existente se devuelve tal cual; un export ausente es un "no simulado". */
export function crearModuloSeguro(base, nombreModulo) {
  const cache = new Map();
  return new Proxy(base, {
    get(t, clave, r) {
      if (typeof clave === 'symbol' || INTROSPECCION.includes(clave) || clave in t) return Reflect.get(t, clave, r);
      if (!cache.has(clave)) cache.set(clave, crearNoSimulado(`${nombreModulo}.${clave}`));
      return cache.get(clave);
    },
  });
}

export function resumenNoSimulado() {
  return [...sim.avisos].sort((a, b) => b.cuenta - a.cuenta);
}
