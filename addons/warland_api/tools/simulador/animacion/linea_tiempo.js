// Línea de tiempo determinista servidor/cliente y traza (isomórfico, sin imports de Node).
//
// Dos relojes: el servidor avanza en ticks enteros (20 por segundo) y cada cliente en fotogramas `t = k / fps`.
// Un evento del servidor en el tick T llega al cliente en `T·50 ms + latencia` (propiedades: `latencia_propiedades_ms`;
// el resto: `latencia_eventos_ms`) y la entidad lo ve en el primer fotograma con `t ≥ llegada`. Los eventos de estado
// (`propiedad`, `equipar`, `variable`) anteriores a la entrada de un cliente tardío se le entregan como estado vigente.
// Mismas entradas, misma traza byte a byte (la aleatoriedad usa `semilla_random`).
import {crearEntidad} from './entidad.js';
import {combinarSupuestos, describirSupuestos} from './supuestos.js';
import {crearInforme} from '../revisor/informe.js';
import {DURACION_MINIMA, cercana} from '../packs/cercania.js';

/** Un solo texto para la vista previa y la exportación, para que se deduplique. */
export const avisoSonidoSinArchivo = (id) => `sonido '${id}': sin archivo en el paquete, se omite del audio`;

export const TICKS_POR_SEGUNDO = 20;
export const MAX_TICKS = 12000;
export const MAX_FOTOGRAMAS = 150000;
export const MAX_CLIENTES = 16;
const MS_TICK = 1000 / TICKS_POR_SEGUNDO;
const EPS_MS = 1e-6;

export class ErrorEscenario extends Error {
  constructor(mensaje) { super(mensaje); this.name = 'ErrorEscenario'; }
}

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const cadena = (x) => typeof x === 'string' && x.trim() !== '';
const sinPrefijo = (k) => String(k).toLowerCase().replace(/^(variable|v)\./, '');
const sinAviso = {aviso() {}, supuesto() {}};

// ---- registro de tipos de evento ----
const TIPOS = new Map();

/**
 * Punto de extensión: `validar(ev)` devuelve un texto de error o undefined; `servidor(ev, ctxServidor)` corre al procesar el
 * evento en el servidor; `cliente(ev, ctxCliente)` al llegar a cada cliente; `estado: true` hace que un cliente tardío
 * reciba como estado vigente los eventos anteriores a su entrada (el último gana por `clave`).
 */
export function registrarTipoEvento(tipo, {validar, servidor, cliente, estado = false} = {}) {
  if (!cadena(tipo)) throw new TypeError('registrarTipoEvento: tipo vacío');
  TIPOS.set(tipo, {validar, servidor, cliente, estado: estado === true});
}

const entero = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const opcionalTicks = (ev) => (ev.duracion_ticks === undefined || entero(ev.duracion_ticks, 1, MAX_TICKS) ? undefined : 'duracion_ticks debe ser un entero ≥ 1');
const requiere = (campo, ok = cadena) => (ev) => (ok(ev[campo]) ? undefined : `falta '${campo}'`);
const vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

function trasValidar(...fns) { return (ev) => { for (const f of fns) { const m = f(ev); if (m) return m; } return undefined; }; }

registrarTipoEvento('propiedad', {
  estado: true,
  validar: trasValidar(requiere('clave'), (ev) => (['number', 'string', 'boolean'].includes(typeof ev.valor) ? undefined : "falta 'valor' (número, texto o booleano)")),
  cliente(ev, c) {
    c.entrada.propiedades[ev.clave] = ev.valor;
    c.registrar({tipo: 'propiedad', clave: ev.clave, valor: ev.valor});
  },
});
registrarTipoEvento('golpe', {
  validar: opcionalTicks,
  cliente(ev, c) {
    c.entrada.golpe = true;
    c.supuestos.golpe_ticks = ev.duracion_ticks !== undefined && entero(ev.duracion_ticks, 1, 100) ? ev.duracion_ticks : c.supuestosBase.golpe_ticks;
    c.registrar({tipo: 'golpe', duracion_s: c.supuestos.golpe_ticks / TICKS_POR_SEGUNDO});
  },
});
registrarTipoEvento('equipar', {
  estado: true,
  validar: (ev) => (ev.objeto === undefined || ev.objeto === null || cadena(ev.objeto) ? undefined : "'objeto' debe ser un texto"),
  cliente(ev, c) {
    c.entrada.equipado = cadena(ev.objeto) ? {objeto: ev.objeto, slot: Number.isFinite(ev.slot) ? ev.slot : 0} : null;
    c.registrar({tipo: 'equipar', ...(cadena(ev.objeto) ? {valor: ev.objeto} : {})});
  },
});
registrarTipoEvento('particula', {
  validar: trasValidar(requiere('id'), (ev) => (ev.ubicacion === undefined || vec3(ev.ubicacion) ? undefined : "'ubicacion' debe ser [x, y, z]")),
  cliente(ev, c) { c.registrar({tipo: 'particula', id: ev.id, ...(ev.ubicacion ? {ubicacion: ev.ubicacion} : {})}); },
});
registrarTipoEvento('sonido', {
  validar: requiere('id'),
  cliente(ev, c) { c.registrar(c.sonido(ev.id, {})); },
});
registrarTipoEvento('camara', {
  validar: trasValidar(requiere('plano'), opcionalTicks,
    (ev) => (ev.accion === undefined || cadena(ev.accion) ? undefined : "'accion' debe ser un texto"),
    (ev) => (ev.ubicacion === undefined || vec3(ev.ubicacion) ? undefined : "'ubicacion' debe ser [x, y, z]"),
    (ev) => (ev.mira_a === undefined || vec3(ev.mira_a) ? undefined : "'mira_a' debe ser [x, y, z]"),
    (ev) => (ev.ease_ticks === undefined || (Number.isFinite(ev.ease_ticks) && ev.ease_ticks >= 0) ? undefined : "'ease_ticks' debe ser un número ≥ 0")),
  cliente(ev, c) {
    c.registrar({
      tipo: 'camara', plano: ev.plano,
      ...(ev.accion !== undefined ? {accion: ev.accion} : {}),
      ...(ev.ubicacion !== undefined ? {ubicacion: ev.ubicacion} : {}),
      ...(ev.mira_a !== undefined ? {mira_a: ev.mira_a} : {}),
      ...(ev.ease_ticks !== undefined ? {ease_ticks: ev.ease_ticks} : {}),
      ...(ev.duracion_ticks !== undefined ? {duracion_s: ev.duracion_ticks / TICKS_POR_SEGUNDO} : {}),
    });
  },
});
registrarTipoEvento('animacion', {
  validar: trasValidar(requiere('nombre'), (ev) => (ev.nextState === undefined || cadena(ev.nextState) ? undefined : "'nextState' debe ser un texto"), (ev) => (ev.blendOutTime === undefined || (Number.isFinite(ev.blendOutTime) && ev.blendOutTime >= 0) ? undefined : "'blendOutTime' debe ser ≥ 0")),
  cliente(ev, c) {
    c.entrada.animacionesExtra.push({nombre: ev.nombre, id: `ev${c.indice}`, tick: ev.tick, controlador: ev.controlador, nextState: ev.nextState, blendOutTime: ev.blendOutTime, stopExpression: ev.stopExpression});
    c.registrar({tipo: 'animacion', id: ev.nombre});
  },
});
registrarTipoEvento('variable', {
  estado: true,
  validar: trasValidar(requiere('clave'), (ev) => (typeof ev.valor === 'number' || typeof ev.valor === 'string' || typeof ev.valor === 'boolean' ? undefined : "falta 'valor'")),
  cliente(ev, c) {
    c.entidad.v.set(sinPrefijo(ev.clave), typeof ev.valor === 'boolean' ? (ev.valor ? 1 : 0) : ev.valor);
    c.registrar({tipo: 'variable', clave: ev.clave, valor: ev.valor});
  },
});

/**
 * Valida y ordena (estable por `tick`) la lista de eventos; lanza `ErrorEscenario` con el índice y el campo.
 * `para` (lista no vacía de nombres de cliente) limita el destinatario; con `clientes` (conjunto de nombres), los nombres
 * que no son un cliente dan un aviso y se quitan del evento (la entrada original no se modifica).
 */
export function validarEventos(eventos, avisos, hastaTick = MAX_TICKS, clientes) {
  if (eventos === undefined || eventos === null) return [];
  if (!Array.isArray(eventos)) throw new ErrorEscenario('eventos: se esperaba una lista');
  if (eventos.length > 100000) throw new ErrorEscenario(`eventos: demasiados (${eventos.length}; máximo 100000)`);
  const validos = [];
  eventos.forEach((ev, i) => {
    const donde = `eventos[${i}]`;
    if (!esObjeto(ev)) throw new ErrorEscenario(`${donde}: se esperaba un objeto`);
    if (!Number.isInteger(ev.tick) || ev.tick < 0) throw new ErrorEscenario(`${donde}.tick: se esperaba un entero ≥ 0 (recibido ${JSON.stringify(ev.tick)})`);
    if (!cadena(ev.tipo) || !TIPOS.has(ev.tipo)) {
      throw new ErrorEscenario(`${donde}.tipo: tipo de evento desconocido (${JSON.stringify(ev.tipo)}; conocidos: ${[...TIPOS.keys()].join(', ')})`);
    }
    const t = TIPOS.get(ev.tipo);
    const motivo = t.validar?.(ev);
    if (motivo) throw new ErrorEscenario(`${donde} (${ev.tipo}): ${motivo}`);
    if (ev.para !== undefined) {
      if (!Array.isArray(ev.para) || ev.para.length < 1 || ev.para.some((n) => !cadena(n))) throw new ErrorEscenario(`${donde}.para: se esperaba una lista no vacía de nombres de cliente`);
      if (clientes && ev.para.some((n) => !clientes.has(n))) {
        for (const n of new Set(ev.para.filter((x) => !clientes.has(x)))) avisos?.aviso(`${donde} (${ev.tipo}): 'para' nombra a '${n}', que no es un cliente; se ignora ese nombre`);
        ev = {...ev, para: ev.para.filter((n) => clientes.has(n))};
      }
    }
    if (ev.tick > hastaTick) { avisos?.aviso(`${donde} (${ev.tipo}) en el tick ${ev.tick} queda después de hastaTick (${hastaTick}); se descarta`); return; }
    validos.push(ev);
  });
  return validos.sort((a, b) => a.tick - b.tick);
}

// ---- simulación de un cliente ----
function propiedadesIniciales(paquete) {
  const out = {};
  const p = paquete?.descripcion?.propiedades;
  if (esObjeto(p)) for (const [k, d] of Object.entries(p)) if (esObjeto(d) && d.defecto !== undefined) out[k] = d.defecto;
  return out;
}

function limpio(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? r6(x) : 0;
  return x;
}

function simularCliente({def, paquete, eventos, supuestos, hastaTick, fps, avisos, observar, guardarFotogramas, variante, vista, particulas = false, hastaMs = Infinity}) {
  const entraTick = def.entra_tick;
  const latProp = def.latencia_propiedades_ms;
  const latEv = supuestos.latencia_eventos_ms;
  const conOrigen = eventos.some((e) => e?.origen === 'script'); // sin script, la traza del cliente es la del Plan 2 (sin `origen`)
  const sup = {...supuestos, camara_rotacion: [...supuestos.camara_rotacion]};   // el golpe puede cambiar `golpe_ticks` por cliente
  const informeSonidos = new Set();

  // Estado vigente al entrar y entregas posteriores.
  const inicial = propiedadesIniciales(paquete);
  const snapshot = new Map();   // «tipo|clave» → evento
  const entregas = [];
  eventos.forEach((ev, indice) => {
    if (ev.para !== undefined && !ev.para.includes(def.nombre)) return;   // no va a este cliente
    const t = TIPOS.get(ev.tipo);
    if (ev.tick < entraTick) {
      if (t.estado) snapshot.set(`${ev.tipo}|${ev.clave ?? ''}`, ev);
      return;
    }
    entregas.push({llega_ms: ev.tick * MS_TICK + (ev.tipo === 'propiedad' ? latProp : latEv), ev, indice});
  });
  entregas.sort((a, b) => a.llega_ms - b.llega_ms || a.ev.tick - b.ev.tick || a.indice - b.indice);
  const props = {...inicial};
  for (const e of snapshot.values()) if (e.tipo === 'propiedad') props[e.clave] = e.valor;

  const entidad = crearEntidad({paquete, supuestos: sup, propiedades: props, variante, vista, avisos});
  entidad.inicializar();
  entidad.observar(observar);
  let equipadoInicial;
  for (const e of snapshot.values()) {
    if (e.tipo === 'variable') entidad.v.set(sinPrefijo(e.clave), typeof e.valor === 'boolean' ? (e.valor ? 1 : 0) : e.valor);
    if (e.tipo === 'equipar') equipadoInicial = cadena(e.objeto) ? {objeto: e.objeto, slot: Number.isFinite(e.slot) ? e.slot : 0} : null;
  }

  const trazaEventos = [];
  const pistas = [];
  const cortes = [];
  const estadoPista = new Map();   // clave → {pista|null, bloqueada}
  const observaciones = (observar ?? []).map((expr) => ({expr, muestras: []}));
  const fotogramas = [];
  let ultimo = null;
  let proximoTick = entraTick;
  let puntero = 0;

  const kIni = Math.ceil((entraTick * fps) / TICKS_POR_SEGUNDO - 1e-9);
  const kFin = Math.floor((hastaTick * fps) / TICKS_POR_SEGUNDO + 1e-9);

  // Los clips y controladores nombran el efecto con su clave corta (`description.sound_effects`); el paquete indexa por id de sonido.
  const idDeEfecto = (corto) => {
    const mapa = paquete?.descripcion?.efectosSonido;
    return typeof corto === 'string' && mapa && Object.hasOwn(mapa, corto) ? mapa[corto] : corto;
  };

  function sonido(id, extra) {
    const s = paquete?.sonidos?.[id];
    const o = {tipo: 'sonido', id, ...extra};
    if (!s || !Array.isArray(s.archivos) || s.archivos.length === 0) {
      if (!informeSonidos.has(id)) { informeSonidos.add(id); avisos?.aviso(avisoSonidoSinArchivo(id)); }
      return o;
    }
    const i = 0;
    o.archivo = s.archivos[i];
    const d = Array.isArray(s.duraciones_s) ? s.duraciones_s[i] : null;
    if (typeof d === 'number' && Number.isFinite(d)) o.duracion_s = r6(d);
    else if (!informeSonidos.has(id)) { informeSonidos.add(id); avisos?.aviso(`sonido '${id}': la duración del .ogg no está disponible; la comparación con la animación queda sin duración`); }
    return o;
  }

  const cierra = (clave, st, t_s, porCorte) => {
    st.pista.hasta_s = r6(t_s);
    if (porCorte) cortes.push({cliente: def.nombre, pista: st.pista.id, tipo: st.pista.tipo, hasta_s: r6(t_s)});
    st.pista = null;
  };

  for (let k = kIni; k <= kFin; k++) {
    const t_ms = (k * 1000) / fps;
    if (t_ms > hastaMs + EPS_MS) break;
    const t_s = k / fps;
    const dt_s = k === kIni ? 0 : 1 / fps;
    const entrada = {propiedades: {}, golpe: false, animacionesExtra: []};
    if (k === kIni && equipadoInicial !== undefined) entrada.equipado = equipadoInicial;
    while (puntero < entregas.length && entregas[puntero].llega_ms <= t_ms + EPS_MS) {
      const {ev, indice} = entregas[puntero++];
      const registrar = (o) => trazaEventos.push({t_s: r6(t_s), ...o, tick_servidor: ev.tick, ...(conOrigen && ev.origen !== undefined ? {origen: ev.origen} : {}), ...(ev.marca !== undefined ? {marca: ev.marca} : {})});
      TIPOS.get(ev.tipo).cliente?.(ev, {cliente: def.nombre, t_s, tick: ev.tick, indice, entidad, estado: entidad.estado, entrada, supuestos: sup, supuestosBase: supuestos, avisos, registrar, sonido});
    }
    const res = entidad.fotograma(t_s, dt_s, entrada);
    ultimo = {t_s: r6(t_s), cliente: def.nombre, ...res};
    if (guardarFotogramas) fotogramas.push(ultimo);

    for (const ev of res.eventos) {
      if (ev.tipo === 'sonido') trazaEventos.push({t_s: r6(t_s), ...sonido(idDeEfecto(ev.id), {})});
      else if (ev.tipo === 'particula') trazaEventos.push({t_s: r6(t_s), tipo: 'particula', id: ev.id, ...(particulas && ev.localizador !== undefined ? {localizador: ev.localizador} : {})});
      else if (ev.tipo === 'transicion') trazaEventos.push({t_s: r6(t_s), tipo: 'transicion', estado: ev.estado, desde: ev.desde});
    }

    // Pistas: una por (tipo, id); las animaciones terminan al acabar el clip, los estados al salir del estado.
    const presentes = new Map();
    for (const p of res.pistas) {
      const clave = `${p.tipo}|${p.id}`;
      const antes = presentes.get(clave);
      if (!antes) presentes.set(clave, {id: p.id, tipo: p.tipo, peso: p.peso, terminada: p.terminada === true, origen: p.origen});
      else { antes.peso = Math.max(antes.peso, p.peso); antes.terminada = antes.terminada && p.terminada === true; }
    }
    const idx = Math.floor((t_ms / 50) + 1e-9);
    for (const [clave, st] of estadoPista) {
      if (presentes.has(clave)) continue;
      if (st.pista) cierra(clave, st, t_s, true);
      st.bloqueada = false;
    }
    for (const [clave, p] of presentes) {
      let st = estadoPista.get(clave);
      if (!st) { st = {pista: null, bloqueada: false}; estadoPista.set(clave, st); }
      if (p.tipo === 'animacion' && p.terminada) {
        if (st.pista) cierra(clave, st, t_s, false);
        st.bloqueada = true;
        continue;
      }
      st.bloqueada = false;
      if (!st.pista) {
        st.pista = {id: p.id, tipo: p.tipo, ...(p.origen !== undefined ? {origen: p.origen} : {}), desde_s: r6(t_s), hasta_s: r6(t_s), pesos: [[r6(t_s), r6(p.peso)]], idx};
        pistas.push(st.pista);
      } else if (idx > st.pista.idx) { st.pista.idx = idx; st.pista.pesos.push([r6(t_s), r6(p.peso)]); }
      st.pista.hasta_s = r6(t_s);
    }

    // Observaciones: una muestra por tick.
    if (t_ms + EPS_MS >= proximoTick * MS_TICK) {
      for (const o of observaciones) o.muestras.push([r6(t_s), limpio(res.observadas[o.expr])]);
      proximoTick = Math.floor(t_ms / MS_TICK + 1e-9) + 1;
    }
  }
  for (const st of estadoPista.values()) if (st.pista) delete st.pista.idx;
  for (const p of pistas) delete p.idx;

  return {
    ultimo,
    cliente: {
      nombre: def.nombre, entra_tick: entraTick, latencia_propiedades_ms: latProp,
      pistas, eventos: trazaEventos, observaciones,
      ...(guardarFotogramas ? {fotogramas} : {}),
    },
    cortes,
  };
}

const ultimoSegmento = (id) => String(id).toLowerCase().slice(String(id).lastIndexOf('.') + 1);

/**
 * Pares (sonido del servidor, inicio de animación): `desfase_s = inicio − sonido`. Se prefiere la animación cuyo nombre
 * acaba igual que el del sonido (último segmento tras el punto, heurística como la del revisor); sin ninguna afín, la que
 * arranca más cerca (a menos de 5 s).
 */
function desfasesDe(cliente) {
  const animaciones = cliente.pistas.filter((p) => p.tipo === 'animacion');
  const salida = [];
  if (!animaciones.length) return salida;
  for (const ev of cliente.eventos) {
    if (ev.tipo !== 'sonido' || ev.tick_servidor === undefined) continue;
    const nombre = ultimoSegmento(ev.id);
    const cercana = (lista) => {
      let mejor = null;
      for (const p of lista) {
        const d = Math.abs(p.desde_s - ev.t_s);
        if (d <= 5 && (mejor === null || d < mejor.d)) mejor = {p, d};
      }
      return mejor;
    };
    const afines = animaciones.filter((p) => ultimoSegmento(p.id) === nombre);
    const mejor = cercana(afines) ?? cercana(animaciones);
    if (!mejor) continue;
    salida.push({cliente: cliente.nombre, sonido: ev.id, animacion: mejor.p.id, t_sonido_s: ev.t_s, t_inicio_animacion_s: mejor.p.desde_s, desfase_s: r6(mejor.p.desde_s - ev.t_s)});
  }
  return salida;
}

const MAX_MARGENES = 200;

/**
 * Cortes fijos del Molang (`paquete.duracionesFijas`) que quedan justo después o antes del final real de un clip, de un
 * sonido (duración del `.ogg`) o de un golpe: `margen_s = corte − duración` (positivo: el corte llega después del final).
 * Es una sospecha por cercanía, no una certeza; los iguales (margen 0) y los lejanos no se informan.
 */
function margenesDe(cliente, paquete) {
  const cortes = Array.isArray(paquete?.duracionesFijas) ? paquete.duracionesFijas : [];
  if (!cortes.length) return [];
  const longitudes = new Map();
  for (const [id, def] of Object.entries(esObjeto(paquete.animaciones) ? paquete.animaciones : {})) {
    if (esObjeto(def) && Number.isFinite(def.animation_length) && def.loop !== true) longitudes.set(id.toLowerCase(), def.animation_length);
  }
  const candidatos = [];
  for (const p of cliente.pistas) {
    const l = p.tipo === 'animacion' ? longitudes.get(String(p.id).toLowerCase()) : undefined;
    if (l !== undefined) candidatos.push({contra: 'clip', id: p.id, duracion_s: l, fin_s: p.desde_s + l});
  }
  for (const ev of cliente.eventos) {
    if (ev.tipo === 'sonido' && Number.isFinite(ev.duracion_s)) candidatos.push({contra: 'sonido', id: ev.id, duracion_s: ev.duracion_s, fin_s: ev.t_s + ev.duracion_s});
    else if (ev.tipo === 'golpe' && Number.isFinite(ev.duracion_s)) candidatos.push({contra: 'golpe', id: 'golpe', duracion_s: ev.duracion_s, fin_s: ev.t_s + ev.duracion_s});
  }
  const vistos = new Set();
  const salida = [];
  for (const c of candidatos) {
    if (c.duracion_s < DURACION_MINIMA) continue;
    for (const k of cortes) {
      if (!cercana(k.valor, c.duracion_s)) continue;
      const clave = `${c.contra}\0${c.id}\0${k.valor}\0${k.query}`;
      if (vistos.has(clave) || salida.length >= MAX_MARGENES) continue;
      vistos.add(clave);
      const margen = r6(k.valor - c.duracion_s);
      const que = c.contra === 'golpe' ? 'del golpe' : `${c.contra === 'clip' ? 'del clip' : 'del sonido'} ${c.id}`;
      salida.push({
        cliente: cliente.nombre, contra: c.contra, id: c.id, duracion_s: r6(c.duracion_s), fin_s: r6(c.fin_s),
        corte_s: k.valor, forma: k.forma, query: k.query, margen_s: margen,
        texto: `corte fijo de ${k.valor} s (${k.query}, ${k.forma}) ${margen > 0 ? `llega ${margen} s después` : `llega ${-margen} s antes`} del final ${que} (${r6(c.duracion_s)} s)`,
      });
    }
  }
  return salida;
}

/**
 * Simula el escenario. `eventos` es la línea de eventos (la misma lista que alimentarán los scripts reales con `origen: 'script'`).
 * `clientes` por defecto `[{nombre: 'principal'}]`; `observar` son expresiones Molang muestreadas una vez por tick.
 */
export function simular({paquete, eventos, supuestos, clientes, hastaTick, observar, avisos, guardarFotogramas = false, maxFotogramas = MAX_FOTOGRAMAS, variante = 0, vista = 'tercera', particulas = false} = {}) {
  const informe = avisos ?? crearInforme();
  if (!esObjeto(paquete)) throw new ErrorEscenario('paquete: se esperaba un PaqueteCriatura');
  if (!Number.isInteger(hastaTick) || hastaTick < 1 || hastaTick > MAX_TICKS) {
    throw new ErrorEscenario(`hastaTick: se esperaba un entero entre 1 y ${MAX_TICKS} (recibido ${JSON.stringify(hastaTick)})`);
  }
  if (esObjeto(supuestos) && supuestos.fps !== undefined && !entero(supuestos.fps, 1, 240)) {
    throw new ErrorEscenario(`supuestos.fps: se esperaba un entero entre 1 y 240 (recibido ${JSON.stringify(supuestos.fps)})`);
  }
  const S = combinarSupuestos(supuestos, informe);
  const fps = S.fps;
  const lista = clientes === undefined ? [{nombre: 'principal'}] : clientes;
  if (!Array.isArray(lista) || lista.length < 1 || lista.length > MAX_CLIENTES) throw new ErrorEscenario(`clientes: se esperaba una lista de 1 a ${MAX_CLIENTES}`);
  const nombres = new Set();
  const defs = lista.map((c, i) => {
    if (!esObjeto(c) || !cadena(c.nombre)) throw new ErrorEscenario(`clientes[${i}].nombre: se esperaba un texto`);
    if (nombres.has(c.nombre)) throw new ErrorEscenario(`clientes[${i}].nombre: repetido (${c.nombre})`);
    nombres.add(c.nombre);
    const entra = c.entra_tick === undefined ? 0 : c.entra_tick;
    if (!Number.isInteger(entra) || entra < 0 || entra > hastaTick) throw new ErrorEscenario(`clientes[${i}].entra_tick: se esperaba un entero entre 0 y hastaTick`);
    const lat = c.latencia_propiedades_ms === undefined ? S.latencia_propiedades_ms : c.latencia_propiedades_ms;
    if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < 0 || lat > 500) throw new ErrorEscenario(`clientes[${i}].latencia_propiedades_ms: se esperaba un número entre 0 y 500`);
    return {nombre: c.nombre, entra_tick: entra, latencia_propiedades_ms: lat};
  });
  const fotogramasPorCliente = (fps * hastaTick) / TICKS_POR_SEGUNDO;
  if (fotogramasPorCliente * defs.length > maxFotogramas) {
    throw new ErrorEscenario(`fps ${fps} × hastaTick ${hastaTick} × ${defs.length} cliente(s) da ${Math.ceil(fotogramasPorCliente * defs.length)} fotogramas (máximo ${maxFotogramas})`);
  }
  if (observar !== undefined && (!Array.isArray(observar) || observar.length > 50 || observar.some((x) => typeof x !== 'string'))) {
    throw new ErrorEscenario('observar: se esperaba una lista de hasta 50 expresiones');
  }
  const evs = validarEventos(eventos, informe, hastaTick, nombres);
  for (const ev of evs) TIPOS.get(ev.tipo).servidor?.(ev, {tick: ev.tick, avisos: informe});

  const comun = {paquete, eventos: evs, supuestos: S, hastaTick, fps, observar, variante, vista, particulas};
  const resultados = defs.map((def) => simularCliente({...comun, def, avisos: informe, guardarFotogramas}));
  const clientesTraza = resultados.map((r) => r.cliente);
  const r = informe.resultado();
  const traza = {
    version: 1,
    criatura: {id: paquete.id, tipo: paquete.tipo, addon: paquete.addon, pack: paquete.pack},
    // `camara_mano` solo cuenta en la vista 'mano' (o si el escenario lo cambió): así las trazas de otras vistas no ganan una clave nueva.
    supuestos: Object.fromEntries(describirSupuestos(S).filter((d) => d.clave !== 'camara_mano' || vista === 'mano' || d.cambiado).map((d) => [d.clave, {valor: d.valor, defecto: d.defecto, fuente: d.fuente}])),
    supuestosAplicados: r.supuestos,
    hastaTick, fps,
    servidor: {eventos: evs},
    clientes: clientesTraza,
    resumen: {desfases: clientesTraza.flatMap(desfasesDe), cortes: resultados.flatMap((x) => x.cortes), margenes_corte: clientesTraza.flatMap((c) => margenesDe(c, paquete))},
    avisos: r.avisos,
    errores: [],
  };
  Object.defineProperty(traza, 'reproducirHasta', {
    enumerable: false,
    value(t_s, cliente) {
      const def = defs.find((d) => d.nombre === (cliente ?? defs[0].nombre));
      if (!def) throw new ErrorEscenario(`reproducirHasta: cliente desconocido (${cliente})`);
      if (typeof t_s !== 'number' || !Number.isFinite(t_s) || t_s < 0) throw new ErrorEscenario('reproducirHasta: se esperaba un instante ≥ 0');
      const ultimo = simularCliente({...comun, def, avisos: sinAviso, hastaMs: t_s * 1000}).ultimo;
      if (ultimo) return ultimo;
      // el cliente aún no ha entrado en t_s: fotograma vacío y dibujable, marcado con `sinEntrar`
      return {t_s, cliente: def.nombre, sinEntrar: true, entra_s: r6(def.entra_tick / TICKS_POR_SEGUNDO),
        pose: {huesos: {}, visibilidad: {}}, aspectos: [], visibilidad: {}, pistas: [], eventos: [], observadas: {}};
    },
  });
  return traza;
}
