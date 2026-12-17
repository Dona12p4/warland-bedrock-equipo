// Marcas: registro de efectos observables con el tick del servidor, más reloj de pared y
// azar deterministas para los scripts. Isomorfo (sin imports de node:*).
import {sim} from './nucleo.js';

export const MAX_MARCAS = 20000;
const AVISO_RECORTE = 'marcas recortadas en MAX_MARCAS';

/** Añade una marca `{tick, orden, tipo, ...datos}`; superado el tope no añade y avisa una sola vez. */
export function registrarMarca(tipo, datos = {}) {
  if (sim.marcas.length >= MAX_MARCAS) {
    if (!sim.marcasRecortadas) {
      sim.marcasRecortadas = true;
      sim.registrar('aviso', {api: 'marcas', texto: AVISO_RECORTE});
    }
    return undefined;
  }
  const marca = {tick: sim.reloj, orden: sim.ordenMarca++, tipo, ...datos};
  sim.marcas.push(marca);
  sim.registrar('marca', {marca});
  return marca;
}

/** Mismo xorshift32 que `crearAleatorio` de animacion/molang.js (copiado: `mc/` no depende de `animacion/`). */
function xorshift(semilla) {
  let s = (Number.isFinite(semilla) ? Math.trunc(semilla) : 1) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

/**
 * Durante el script, `Date.now()`, `new Date()` (sin argumentos), `Date()` y `performance.now()` valen `baseMs + reloj × 50 ms`
 * (`performance.now()`: `reloj × 50`), y `Math.random` es un xorshift32 sembrado. `new Date(valor)` con argumentos no cambia.
 * Devuelve la función que restaura todo.
 */
export function instalarRelojDeterminista({semilla = 1, baseMs = 1_700_000_000_000} = {}) {
  const FechaReal = globalThis.Date;
  const dateNow = FechaReal.now;
  const mathRandom = Math.random;
  const perf = globalThis.performance;
  const descPerfNow = perf ? Object.getOwnPropertyDescriptor(perf, 'now') : undefined;
  const ahora = () => baseMs + sim.reloj * 50;
  FechaReal.now = ahora;
  // Proxy: conserva el prototipo y los estáticos (UTC, parse) y solo cambia el constructor sin argumentos y la llamada sin `new`.
  globalThis.Date = new Proxy(FechaReal, {
    construct: (objetivo, args, nuevo) => Reflect.construct(objetivo, args.length === 0 ? [ahora()] : args, nuevo),
    apply: () => new FechaReal(ahora()).toString(),
  });
  Math.random = xorshift(semilla);
  if (perf) perf.now = () => sim.reloj * 50;
  return () => {
    FechaReal.now = dateNow;
    globalThis.Date = FechaReal;
    Math.random = mathRandom;
    if (perf) { if (descPerfNow) Object.defineProperty(perf, 'now', descPerfNow); else delete perf.now; }
  };
}

/** Avisos de `sim.avisos` como texto, por cuenta descendente y luego alfabético; sin rutas absolutas. */
export function avisosNoSimulado() {
  return [...sim.avisos]
    .sort((a, b) => b.cuenta - a.cuenta || (a.api < b.api ? -1 : a.api > b.api ? 1 : 0))
    .map((a) => {
      const sitio = String(a.sitio || 'sitio desconocido');
      const corto = sitio.startsWith('/') || /^[A-Za-z]:[\\/]/.test(sitio) ? sitio.split(/[\\/]/).pop() : sitio;
      return `no simulado: ${a.api} (×${a.cuenta}, en ${corto})`;
    });
}

export function resultadoParcial() {
  const avisos = avisosNoSimulado();
  if (sim.marcasRecortadas) avisos.push(AVISO_RECORTE);
  return {marcas: sim.marcas.map((m) => ({...m})), avisos, recortado: sim.marcasRecortadas};
}
