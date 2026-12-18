// Perfilador compartido por la página y Node (sin módulos de Node). Mide tramos anidados, agrega por id y cronometra ticks.
const r3 = (x) => Math.round(x * 1000) / 1000;
const ahora = () => performance.now();

export function crearPerfilador(reloj = ahora) {
  let inicio = null;
  let fin = null;
  let ultimoCierre = null;
  let pila = [];
  let tramos = {};
  let primerNivel = 0;
  let ticks = {n: 0, total_ms: 0, max_ms: 0};

  const agregar = (id, ms) => {
    const t = (tramos[id] ??= {n: 0, total_ms: 0, max_ms: 0});
    t.n += 1; t.total_ms += ms; if (ms > t.max_ms) t.max_ms = ms;
  };
  const abrir = (id) => { pila.push({id, ini: reloj(), hijos: 0, conHijos: false}); };
  const cerrar = () => {
    const f = pila.pop();
    const ahoraT = reloj();
    const ms = ahoraT - f.ini;
    agregar(f.id, ms);
    if (f.conHijos) agregar(`${f.id}.resto`, ms - f.hijos);
    const padre = pila[pila.length - 1];
    if (padre) { padre.hijos += ms; padre.conHijos = true; } else { primerNivel += ms; ultimoCierre = ahoraT; }
  };

  return {
    iniciar() { inicio = reloj(); fin = null; ultimoCierre = null; pila = []; tramos = {}; primerNivel = 0; ticks = {n: 0, total_ms: 0, max_ms: 0}; },
    terminar() { fin = reloj(); },
    medir(id, fn) {
      abrir(id);
      try { return fn(); } finally { cerrar(); }
    },
    async medirAsync(id, fn) {
      abrir(id);
      try { return await fn(); } finally { cerrar(); }
    },
    medirTicks(sim) {
      const orig = sim._unTick;
      const envoltura = function () {
        const ini = reloj();
        try { return orig.call(sim); } finally {
          const ms = reloj() - ini;
          ticks.n += 1; ticks.total_ms += ms; if (ms > ticks.max_ms) ticks.max_ms = ms;
        }
      };
      sim._unTick = envoltura;
      const restaurar = () => {
        if (sim._unTick === envoltura) sim._unTick = orig;
        if (sim._restaurarTick === restaurar) delete sim._restaurarTick;
      };
      sim._restaurarTick = restaurar;
      return restaurar;
    },
    resultado() {
      const total = (fin ?? ultimoCierre ?? inicio) - inicio;
      const out = {};
      for (const [id, t] of Object.entries(tramos)) out[id] = {n: t.n, total_ms: r3(t.total_ms), max_ms: r3(t.max_ms)};
      return {
        total_ms: r3(total),
        sin_atribuir_ms: r3(total - primerNivel - ticks.total_ms),
        tramos: out,
        ticks: {n: ticks.n, total_ms: r3(ticks.total_ms), max_ms: r3(ticks.max_ms)},
      };
    },
  };
}

/** Objeto nulo: misma forma, sin tocar el reloj ni los ticks. */
export const SIN_PERFIL = Object.freeze({
  iniciar() {}, terminar() {},
  medir: (id, fn) => fn(),
  medirAsync: (id, fn) => fn(),
  medirTicks: () => () => {},
  resultado: () => null,
});

const mediana = (v) => {
  const o = [...v].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

export function resumir(ejecuciones) {
  const valores = (e) => ({total: e.total_ms ?? 0, sin_atribuir: e.sin_atribuir_ms ?? 0, ticks: e.ticks?.total_ms ?? 0,
    ...Object.fromEntries(Object.entries(e.tramos ?? {}).map(([id, t]) => [id, t.total_ms]))});
  const por = ejecuciones.map(valores);
  const ids = new Set(por.flatMap((v) => Object.keys(v)));
  const out = {};
  for (const id of ids) {
    const v = por.map((x) => x[id] ?? 0);
    out[id] = {min_ms: r3(Math.min(...v)), mediana_ms: r3(mediana(v)), max_ms: r3(Math.max(...v))};
  }
  return out;
}

export function construirPerfil({entorno, ejecuciones, avisos = []}) {
  return {version: 1, entorno, repeticiones: ejecuciones.length, avisos, ejecuciones, resumen: resumir(ejecuciones)};
}

export function parsearRepeticiones(texto) {
  if (texto === undefined) return 5;
  if (!/^[1-9][0-9]*$/.test(texto) || Number(texto) > 50) throw new Error('--repeticiones: entero entre 1 y 50');
  return Number(texto);
}
