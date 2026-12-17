// Modelo del panel lateral, sin DOM.
import {quitarCodigos} from './modo_texto.js';

const TIPOS_CONOCIDOS = new Set(['chat', 'actionbar', 'sonido', 'scriptevent', 'formulario', 'registro', 'error', 'no_simulado', 'consola', 'marca']);
const linea = (e) => `[${e.tick}] ${e.jugador ?? ''}${e.jugador ? ': ' : ''}${quitarCodigos(e.texto)}`;

const AVISO_APROXIMADO = 'dibujo aproximado: no es exacto al píxel';

export function clasificarAviso(entrada) {
  // Las marcas son efectos observables, no avisos; solo `aviso` va sin tick para que se deduplique.
  if (entrada?.tipo === 'marca' && entrada.marca?.tipo === 'aviso') return `aviso: ${entrada.marca.texto ?? entrada.marca.api}`;
  // `playsound` con volumenMin solo deja esta marca: sin ella el aviso real no saldría en ningún sitio.
  if (entrada?.tipo === 'marca' && entrada.marca?.tipo === 'comando_no_simulado') return `no simulado: ${entrada.marca.comando ?? entrada.marca.api}: ${entrada.marca.motivo ?? entrada.marca.texto}`;
  if (!entrada || typeof entrada !== 'object' || TIPOS_CONOCIDOS.has(entrada.tipo)) return;
  return `[${entrada.tick}] ${entrada.tipo}: ${entrada.mensaje ?? entrada.titulo ?? entrada.api ?? JSON.stringify(entrada)}`;
}

function modeloDibujo(escena, extras) {
  const e = escena && typeof escena === 'object' ? escena : {};
  const unicos = (l) => [...new Set(l)];
  return {
    ruta: e.ruta ?? null,
    noSoportados: (e.noSoportados ?? []).map((n) => (typeof n === 'string' ? n : `elemento ${n.nombre} de tipo ${n.tipo} no soportado: ${n.motivo}`)),
    texturasAusentes: [...(e.texturasAusentes ?? [])],
    avisos: unicos([...extras, ...(e.avisos ?? []), AVISO_APROXIMADO]),
  };
}

/** `dibujo`: la Escena del motor (opcional); `avisosExtra`: avisos de la página (sin cliente, fuente sustituta). */
export function modeloPanel({log, noSimulado, dibujo, avisosExtra} = {}) {
  const entradas = (Array.isArray(log) ? log : []).filter((e) => e && typeof e === 'object');
  const de = (tipo) => entradas.filter((e) => e.tipo === tipo);
  return {
    chat: de('chat').map(linea),
    actionbar: de('actionbar').map(linea),
    sonidos: de('sonido').map((e) => `[${e.tick}] ${e.jugador ?? ''}${e.jugador ? ': ' : ''}${e.sonido}`),
    noSimulado: (Array.isArray(noSimulado) ? noSimulado : []).filter(Boolean).sort((a, b) => b.cuenta - a.cuenta).map(({api, cuenta}) => ({api, cuenta})),
    eventos: de('scriptevent').map((e) => `[${e.tick}] ${e.id}${e.message ? ` ${e.message}` : ''}`),
    errores: de('error').map((e) => `[${e.tick}] ${e.mensaje}`),
    consola: de('consola').map((e) => `[${e.tick}] console.${e.nivel}: ${e.mensaje}`),
    avisos: [...new Set(entradas.map(clasificarAviso).filter(Boolean))],
    dibujo: dibujo ? modeloDibujo(dibujo, Array.isArray(avisosExtra) ? avisosExtra : []) : undefined,
  };
}

/**
 * Aplica un JSON de objeto plano (valores string, number, boolean o null para borrar) con `setDynamicProperty`.
 * Valida todo antes de tocar nada; cualquier otra cosa devuelve `{ok: false, error}` sin aplicar.
 */
export function aplicarEdicionPropiedades(objetivo, texto) {
  let obj;
  try { obj = JSON.parse(texto); } catch (e) { return {ok: false, error: `JSON no válido: ${e.message}`}; }
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return {ok: false, error: 'se esperaba un objeto JSON plano'};
  const claves = Object.keys(obj);
  for (const k of claves) {
    const v = obj[k];
    if (v !== null && !['string', 'number', 'boolean'].includes(typeof v)) return {ok: false, error: `valor no válido en "${k}": solo string, number, boolean o null`};
  }
  try {
    for (const k of claves) objetivo.setDynamicProperty(k, obj[k] === null ? undefined : obj[k]);
  } catch (e) { return {ok: false, error: `no se pudo aplicar: ${e && e.message ? e.message : e}`}; }
  return {ok: true, claves};
}

/**
 * ¿Hay que reconstruir el formulario? Solo si cambia el formulario abierto (por id).
 * `idPrevio === undefined` significa "aún no se ha pintado nada": la primera vez se pinta aunque no haya formulario
 * (así sale "(ningún formulario abierto)"); sin formulario el id es `null`.
 */
export function decidirRender(idPrevio, form) {
  const id = form ? form.id : null;
  return {renderizar: id !== idPrevio, id};
}

/** Corta el bucle de ticks tras `limite` errores idénticos seguidos. */
export function crearVigilanteErrores(limite = 3) {
  let ultimo; let n = 0;
  return (mensaje) => {
    n = mensaje === ultimo ? n + 1 : 1;
    ultimo = mensaje;
    return n >= limite;
  };
}

// ---- Desplegable de escenarios (modelo sin DOM; fetch y recarga se inyectan) ----

/** Opciones del selector: escenarios primero, luego las interfaces sin escenario. */
export function opcionesEscenarios(catalogo) {
  const c = catalogo && typeof catalogo === 'object' ? catalogo : {};
  const escenarios = (Array.isArray(c.escenarios) ? c.escenarios : []).map((e) => ({
    valor: e.nombre,
    texto: e.error !== undefined ? `${e.nombre} (error: ${e.error})` : (e.descripcion ? `${e.nombre} — ${e.descripcion}` : e.nombre),
    tipo: 'escenario',
    deshabilitada: e.error !== undefined,
    seleccionada: e.nombre === c.actual,
  }));
  const sin = (Array.isArray(c.sinEscenario) ? c.sinEscenario : []).map((s) => ({
    valor: `sin:${s.addonId}/${s.interfaceId}`,
    texto: `${s.addonId}/${s.interfaceId} (sin escenario)`,
    tipo: 'sin_escenario',
    deshabilitada: false,
    seleccionada: false,
  }));
  return [...escenarios, ...sin];
}

/** Qué hacer al elegir una opción del selector. */
export function accionAlElegir(valor) {
  const m = /^sin:([^/]+)\/(.+)$/.exec(valor);
  if (m) return {tipo: 'relleno', addonId: m[1], interfaceId: m[2]};
  return {tipo: 'cambiar', nombre: valor};
}

async function mensajeDeError(r) {
  let detalle = '';
  try {
    const t = await r.text();
    try { const j = JSON.parse(t); detalle = typeof j.error === 'string' ? j.error : t; } catch { detalle = t; }
  } catch { /* sin cuerpo */ }
  const base = r.status === 409 ? 'ya hay un cambio en curso' : r.status === 502 ? 'el escenario no cargó' : `error ${r.status}`;
  return detalle ? `${base}: ${detalle}` : base;
}

/**
 * Lógica del desplegable sin DOM. `peticion(url, opciones)` es `fetch`; `recargar()` es `location.reload`.
 * `cargar()` → `{visible, opciones, actual}` (404: sin lanzador, `visible` falso).
 * `elegir(valor)` y `crearRelleno(valor)` → `{ok, mensaje?, catalogo?}`; recargan solo si todo salió bien. Si el relleno se creó pero el cambio falló, `catalogo` trae el catálogo actualizado (el relleno ya es un escenario).
 */
export function crearControlEscenarios({peticion, recargar}) {
  const post = (url, cuerpo) => peticion(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(cuerpo)});
  async function cambiar(nombre) {
    const r = await post('/api/cambiar', {nombre});
    if (!r.ok) return {ok: false, mensaje: await mensajeDeError(r)};
    recargar();
    return {ok: true};
  }
  const control = {
    async cargar() {
      try {
        const r = await peticion('/api/catalogo');
        if (!r.ok) return {visible: false, opciones: [], actual: undefined};
        const c = await r.json();
        return {visible: true, opciones: opcionesEscenarios(c), actual: c.actual};
      } catch { return {visible: false, opciones: [], actual: undefined}; }
    },
    async elegir(valor) {
      const a = accionAlElegir(valor);
      if (a.tipo === 'relleno') return {ok: true, requiereRelleno: true};
      try { return await cambiar(a.nombre); } catch (e) { return {ok: false, mensaje: String(e && e.message ? e.message : e)}; }
    },
    async crearRelleno(valor) {
      const a = accionAlElegir(valor);
      if (a.tipo !== 'relleno') return {ok: false, mensaje: 'no es una interfaz sin escenario'};
      try {
        const r = await post('/api/relleno', {addonId: a.addonId, interfaceId: a.interfaceId});
        if (!r.ok) {
          const fallo = {ok: false, mensaje: await mensajeDeError(r)};
          if (r.status === 409) fallo.catalogo = await control.cargar(); // ya existe: el catálogo está desfasado
          return fallo;
        }
        const d = await r.json();
        if (!d || typeof d.nombre !== 'string') return {ok: false, mensaje: 'respuesta inválida del relleno'};
        const r2 = await cambiar(d.nombre).catch((e) => ({ok: false, mensaje: String(e && e.message ? e.message : e)}));
        // El relleno ya existe: sin recargar el catálogo, "sin escenario" seguiría ofreciéndose y un segundo clic daría 409.
        if (!r2.ok) r2.catalogo = await control.cargar();
        return r2;
      } catch (e) { return {ok: false, mensaje: String(e && e.message ? e.message : e)}; }
    },
  };
  return control;
}
