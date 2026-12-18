// Comparador e informe de regresiones (puro: sin fs, sin process, sin relojes).
const MAX_LINEAS = 10;
const MAX_VALOR = 60;

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const igualesTipo = (a, b) => Array.isArray(a) === Array.isArray(b) && esObjeto(a) === esObjeto(b) && typeof a === typeof b;

/** Hojas que difieren entre `a` (bueno) y `b` (actual), con su ruta. */
export function hojasDistintas(a, b, ruta = '') {
  if (a === undefined && b === undefined) return [];
  const hoja = () => [{ruta, bueno: a, actual: b}];
  if (a === undefined || b === undefined || !igualesTipo(a, b)) return hoja();
  if (Array.isArray(a)) {
    const out = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) out.push(...hojasDistintas(a[i], b[i], `${ruta}[${i}]`));
    return out;
  }
  if (esObjeto(a)) {
    const claves = [...Object.keys(a), ...Object.keys(b).filter((k) => !(k in a))];
    return claves.flatMap((k) => hojasDistintas(a[k], b[k], ruta ? `${ruta}.${k}` : k));
  }
  return a === b ? [] : hoja();
}

const valor = (v) => {
  if (v === undefined) return '(ausente)';
  const s = JSON.stringify(v);
  return s.length > MAX_VALOR ? `${s.slice(0, MAX_VALOR)}…` : s;
};
const completo = (v) => JSON.stringify(v);
const hojaALinea = (prefijo, h) => `  ${prefijo}${h.ruta}: ${valor(h.bueno)} → ${valor(h.actual)}`;

function recortar(lineas) {
  if (lineas.length <= MAX_LINEAS) return lineas;
  const m = lineas.length - MAX_LINEAS;
  return [...lineas.slice(0, MAX_LINEAS), `  … y ${m} diferencias más`];
}

const nombreClave = (k) => (k === 'inicial' ? 'inicial' : `paso ${Number(k.slice(5))}`);

// Líneas (sin recortar) de un paso de la traza.
function lineasDePaso(i, b, a) {
  const pre = `paso ${i} · `;
  const out = [];
  if (b.resultado?.no_reproducible !== undefined || a.resultado?.no_reproducible !== undefined) {
    if (completo(b.resultado) !== completo(a.resultado)) out.push(hojaALinea(pre, {ruta: 'resultado', bueno: b.resultado, actual: a.resultado}));
  } else out.push(...hojasDistintas(b.resultado, a.resultado, 'resultado').map((h) => hojaALinea(pre, h)));
  for (const c of ['objetivo_distinto', 'formulario', 'desplazamientos', 'resumen']) out.push(...hojasDistintas(b[c], a[c], c).map((h) => hojaALinea(pre, h)));
  for (const c of ['log', 'noSimulado', 'sonidos']) out.push(...hojasDistintas(b.nuevos?.[c], a.nuevos?.[c], `nuevos.${c}`).map((h) => hojaALinea(pre, h)));
  return out;
}

function lineasDeLista(clave, lb, la) {
  const pre = `lista ${nombreClave(clave)} · `;
  if (la === undefined) return [`  ${pre}solo en el bueno`];
  if (lb === undefined) return [`  ${pre}solo en la actual`];
  const out = [];
  for (let j = 0; j < Math.min(lb.length, la.length); j++) {
    const nombre = lb[j]?.nombre ?? la[j]?.nombre;
    out.push(...hojasDistintas(lb[j], la[j]).map((h) => hojaALinea(`${pre}lista[${j}] ${nombre} · `, h)));
  }
  if (lb.length !== la.length) out.push(`  ${pre}instrucciones: ${lb.length} → ${la.length}`);
  return out;
}

const noRepro = (traza) => (traza?.pasos ?? []).filter((p) => p.resultado?.no_reproducible !== undefined).length;

export function compararCaso({caso, pantalla, bueno, actual}) {
  const entorno = actual.traza.entorno;
  const base = {caso, pantalla, entorno, diferencias: 0};
  const pasosCero = {comparados: 0, iguales: 0, distintos: 0, noReproducibles: noRepro(actual.traza)};
  if (bueno === null) return {...base, estado: 'sin_bueno', lineas: [], pasos: pasosCero};

  // Falta lo que el propio bueno dice que debería existir (formulario abierto tras el paso); una lista solo en la actual es diferencia.
  const faltan = bueno.traza ? (bueno.traza.pasos ?? []).flatMap((p, i) => {
    const k = `paso-${String(i).padStart(4, '0')}`;
    return p.formulario !== null && p.formulario !== undefined && !(k in bueno.listas) ? [`${k}.lista.json`] : [];
  }).sort() : ['traza.json'];
  if (faltan.length) return {...base, estado: 'no_comparable', lineas: [`  bueno incompleto: falta ${faltan[0]}`], pasos: pasosCero};

  const b = bueno.traza, a = actual.traza;
  const incomp = [['entorno', b.entorno, a.entorno], ['pantalla', b.recorrido?.pantalla, a.recorrido?.pantalla], ['versionTraza', b.versionTraza, a.versionTraza]]
    .filter(([, x, y]) => completo(x) !== completo(y))
    .map(([n, x, y]) => `  ${n}: ${completo(x)} ≠ ${completo(y)}`);
  if (incomp.length) return {...base, estado: 'no_comparable', lineas: incomp, pasos: pasosCero};

  const lineas = [];
  let diferencias = 0;
  const emitir = (ls, recorte = true) => { diferencias += ls.length; lineas.push(...(recorte ? recortar(ls) : ls)); };
  const usadas = new Set();
  const listaDe = (clave) => {
    if (!(clave in bueno.listas) && !(clave in actual.listas)) return [];
    usadas.add(clave);
    return lineasDeLista(clave, bueno.listas[clave], actual.listas[clave]);
  };

  const n = Math.max(b.pasos.length, a.pasos.length);
  if (b.pasos.length !== a.pasos.length) emitir([`  pasos: ${b.pasos.length} → ${a.pasos.length}`], false);
  emitir(listaDe('inicial'));
  let distintos = 0;
  for (let i = 0; i < n; i++) {
    const pb = b.pasos[i], pa = a.pasos[i];
    const delPaso = pb && pa ? lineasDePaso(i, pb, pa) : [];
    const delLista = listaDe(`paso-${String(i).padStart(4, '0')}`);
    emitir(delPaso);
    emitir(delLista);
    if (!pb || !pa || delPaso.length || delLista.length) distintos++;
  }
  // Listas de pasos fuera de rango en el bueno.
  for (const k of Object.keys(bueno.listas).sort()) if (!usadas.has(k)) emitir(listaDe(k));
  for (const c of ['formularios', 'errores', 'noSimulado']) emitir(hojasDistintas(b[c], a[c], c).map((h) => hojaALinea('', h)), false);
  if (b.huella !== a.huella) lineas.push('  huella: distinta (informativa)');

  return {...base, estado: diferencias > 0 ? 'distinto' : 'igual', lineas, diferencias,
    pasos: {comparados: n, iguales: n - distintos, distintos, noReproducibles: noRepro(a)}};
}

/** Una instrucción por línea; legible en diffs de git. */
export function serializarLista(lista) {
  return `[\n${lista.map((i) => JSON.stringify(i)).join(',\n')}${lista.length ? '\n' : ''}]\n`;
}

const CABECERA = [
  'Regresiones de menús del simulador',
  'Evidencia del simulador, no validación de Bedrock',
  'Medido: traza del recorrido (resultados, formularios, desplazamientos, textos) y lista de dibujo del simulador.',
  'Supuesto: la pantalla movil-horizontal (2400x1080, escala 3, variables táctiles) y noSimulado.',
];

const textoEntorno = (e) => (e?.hermetico ? 'hermético' : e?.vanilla ? `cliente vanilla ${e.version ?? ''}`.trim() : 'sin cliente vanilla');
const titulo = (r) => ({
  igual: `igual (${r.pasos.comparados} pasos)`,
  distinto: `distinto (${r.diferencias} diferencias)`,
  no_comparable: 'no comparable',
  sin_bueno: 'sin resultado aprobado',
})[r.estado];

export function generarInforme(resultados) {
  const bloques = resultados.map((r) => [`${r.caso} · ${r.pantalla} · ${titulo(r)}`, `  entorno: ${textoEntorno(r.entorno)}`, ...r.lineas].join('\n'));
  const suma = (f) => resultados.reduce((s, r) => s + f(r), 0);
  const resumen = `Resumen: ${new Set(resultados.map((r) => r.caso)).size} casos, ${resultados.length} pantallas, ${suma((r) => r.pasos.comparados)} pasos comparados, ` +
    `${suma((r) => r.pasos.iguales)} iguales, ${suma((r) => r.pasos.distintos)} distintos, ${suma((r) => r.pasos.noReproducibles)} no reproducibles, ` +
    `${resultados.filter((r) => r.estado === 'no_comparable').length} no comparables`;
  return `${CABECERA.join('\n')}\n\n${bloques.join('\n\n')}\n\n${resumen}`;
}

export function codigoDeSalida(resultados) {
  if (resultados.some((r) => r.estado === 'distinto' || r.estado === 'sin_bueno')) return 2;
  return resultados.some((r) => r.estado === 'no_comparable') ? 3 : 0;
}
