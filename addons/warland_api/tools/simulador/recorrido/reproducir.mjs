// Reproducción de recorridos con la `api` headless y construcción de la traza determinista. Solo Node.
import {sinRutas} from '../sin_rutas.mjs';
import {avisoSonido} from '../animacion/aviso_sonido.js';
import {resolverScroll, centroDeVista, planArrastre} from './objetivo.js';

export const AVISO = 'Evidencia del simulador, no validación de Bedrock';
export const ETIQUETAS = {resultado: 'medido', formulario: 'medido', desplazamientos: 'medido', resumen: 'medido', 'nuevos.log': 'medido', noSimulado: 'supuesto'};

/** Diferencia positiva de contadores por `api`, ordenada por `api`. */
export function diferenciaCuentas(antes, despues) {
  const previo = new Map(antes.map((a) => [a.api, a.cuenta]));
  return despues.map((a) => ({api: a.api, cuenta: a.cuenta - (previo.get(a.api) ?? 0)})).filter((a) => a.cuenta > 0)
    .sort((a, b) => (a.api < b.api ? -1 : a.api > b.api ? 1 : 0));
}

/** Solo `aviso` y `error` (los diagnósticos), sin `pila` (lleva rutas). */
export function filtrarLog(entradas) {
  return entradas.filter((e) => e.tipo === 'aviso' || e.tipo === 'error').map((e) => {
    const o = {tipo: e.tipo, tick: e.tick};
    if (e.api !== undefined) o.api = e.api;
    o.texto = String(e.mensaje ?? e.texto ?? '');
    return o;
  });
}

// Posiciones de la traza con texto de diagnóstico (índices de array no cuentan); el resto son textos visibles.
const DIAGNOSTICO = ['errores', 'pasos.resultado.error', 'pasos.nuevos.log.texto', 'pasos.nuevos.noSimulado.api', 'noSimulado.api'];

/** Limpia rutas (genérico solo en posiciones de diagnóstico), redondea a 2 decimales y quita `undefined`. */
export function limpiarTraza(valor, ruta = []) {
  if (typeof valor === 'string') return sinRutas(valor, {generico: DIAGNOSTICO.some((d) => ruta.join('.') === d || ruta.join('.').startsWith(`${d}.`))});
  if (typeof valor === 'number') return Math.round(valor * 100) / 100;
  if (Array.isArray(valor)) return valor.map((v) => limpiarTraza(v, ruta));
  if (valor !== null && typeof valor === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(valor)) if (v !== undefined) o[k] = limpiarTraza(v, [...ruta, k]);
    return o;
  }
  return valor;
}

const finito = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);

/** Entradas de log `sonido` → `nuevos.sonidos`; `resolver(id)` es `resolverSonidoUi` (sin leer bytes). */
export function sonidosDeLog(entradas, resolver, origen) {
  return entradas.filter((e) => e.tipo === 'sonido').map((e) => {
    const r = resolver(e.sonido);
    const o = {id: e.sonido, fuente: e.fuente, tick: e.tick - origen, volumen: finito(e.opciones?.volume) ?? r.volumen, tono: finito(e.opciones?.pitch) ?? r.tono, resuelto: r.ok};
    if (r.motivo) o.motivo = avisoSonido(e.sonido, r.motivo);
    o.candidatos = r.archivos.filter((a) => a.reproducible).map((a) => ({archivo: a.nombre, peso: a.peso}));
    return o;
  });
}

const copiaCuentas = (sim) => sim.avisos.map((a) => ({api: a.api, cuenta: a.cuenta}));

async function ejecutar(paso, api) {
  switch (paso.tipo) {
    case 'clic': return api.clic(paso.x, paso.y);
    case 'rueda': return api.rueda(paso.muescas, {x: paso.x, y: paso.y});
    case 'arrastrar': return api.arrastrar(paso.desde, paso.hasta, {via: paso.via});
    case 'tecla': return api.tecla(paso.nombre, {scroll: paso.scroll});
    case 'pulsar': return api.pulsar(paso.indice);
    default: return api.cerrar();
  }
}

/** Como `ejecutar`, pero localiza el botón y el scroll por su objetivo en la pantalla actual (otra pantalla que la grabada). */
async function ejecutarPorObjetivo(paso, api) {
  if (paso.tipo === 'clic') return paso.objetivo ? api.clicObjetivo(paso.objetivo.indice) : {no_reproducible: 'sin_objetivo'};
  if (paso.tipo === 'pulsar' || paso.tipo === 'cerrar') return ejecutar(paso, api);
  const sinScroll = {no_reproducible: 'sin_scroll'};
  if (paso.scroll == null) return sinScroll;
  const s = resolverScroll(paso.scroll, api.desplazamiento() ?? []);
  if (!s) return sinScroll;
  if (paso.tipo === 'rueda') { const [x, y] = centroDeVista(s); return api.rueda(paso.muescas, {x, y}); }
  if (paso.tipo === 'tecla') return api.tecla(paso.nombre, {scroll: s.id});
  const plan = planArrastre(s, paso.desde, paso.hasta);
  return plan ? api.arrastrar(plan.desde, plan.hasta, {via: plan.via}) : {no_reproducible: 'arrastre_sin_desplazamiento'};
}

/** Reproduce los pasos; los errores de un paso quedan en `resultado.error` y se continúa. */
export async function reproducirRecorrido(recorrido, api, sim, {modo = 'coordenadas', capturarLista = false} = {}) {
  let huella = api.huella();
  const pasos = [];
  const listas = {};
  const errores = [];
  const capturar = async (clave) => { listas[clave] = limpiarTraza(await api.lista()); };
  // Estado antes del primer paso (tras su avanzar); si aún no hay formulario, no hay lista `inicial`. Un fallo no aborta.
  const inicial = async () => {
    if (!capturarLista || !api.formularioActual()) return;
    try { await capturar('inicial'); } catch (e) { errores.push(`lista inicial: ${e && e.message ? e.message : String(e)}`); }
  };
  for (let i = 0; i < recorrido.pasos.length; i++) {
    const paso = recorrido.pasos[i];
    await api.avanzar(Math.max(0, paso.tick - api.tick()));
    if (i === 0) await inicial();
    const tick = api.tick();
    const {ms, ...entrada} = paso; // `ms` nunca entra en la traza
    const logAntes = sim.log.length;
    const cuentasAntes = copiaCuentas(sim);
    let resultado;
    try { resultado = await (modo === 'objetivo' ? ejecutarPorObjetivo : ejecutar)(paso, api); } catch (e) { resultado = {error: e && e.message ? e.message : String(e)}; }
    const o = {i, tipo: paso.tipo, entrada, tick};
    if (tick > paso.tick) o.retraso = tick - paso.tick;
    o.resultado = resultado;
    if (modo === 'coordenadas' && paso.tipo === 'clic' && !resultado.error && resultado.destino !== (paso.objetivo?.indice ?? null)) {
      o.objetivo_distinto = {grabado: paso.objetivo?.indice ?? null, reproducido: resultado.destino};
    }
    o.formulario = api.formularioActual();
    o.desplazamientos = null;
    o.resumen = null;
    try { // si observar tras el paso lanza (p. ej. JSON UI inválido), queda anotado y se continúa
      o.desplazamientos = api.desplazamiento();
      if (o.formulario) {
        const d = await api.dibujo();
        o.resumen = {textos: d.textos, botones: d.botones};
        if (capturarLista) await capturar(`paso-${String(i).padStart(4, '0')}`);
      }
    } catch (e) { o.resultado = {...o.resultado, error: e && e.message ? e.message : String(e)}; }
    o.nuevos = {log: filtrarLog(sim.log.slice(logAntes)), noSimulado: diferenciaCuentas(cuentasAntes, copiaCuentas(sim))};
    if (api.resolverSonido) {
      const s = sonidosDeLog(sim.log.slice(logAntes), api.resolverSonido, sim.origen);
      if (s.length) o.nuevos.sonidos = s;
    }
    pasos.push(o);
  }
  if (!recorrido.pasos.length && capturarLista) { await api.avanzar(60); await inicial(); } // como headless sin pasos
  if (huella === null) huella = api.huella();
  return {pasos, huella, listas, errores};
}

/** Traza final como JSON con sangría 2 y `\n` final. */
export function construirTraza({recorrido, escenarioEjecutado, pasos, huella, traza, entorno, errores = []}) {
  const t = {
    versionTraza: 1,
    aviso: AVISO,
    etiquetas: ETIQUETAS,
    recorrido: {version: recorrido.version, escenario: recorrido.escenario, escenarioEjecutado, pantalla: recorrido.pantalla},
    huella,
    ...(entorno ? {entorno} : {}),
    pasos,
    formularios: traza.formularios,
    errores: [...traza.errores, ...errores],
    noSimulado: traza.noSimulado,
  };
  return `${JSON.stringify(limpiarTraza(t), null, 2)}\n`;
}
