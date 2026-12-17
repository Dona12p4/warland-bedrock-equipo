// Sospechas de tiempos (heurísticas, no certezas): duraciones fijas en Molang cercanas a un clip o a un sonido,
// golpes con duración fija, reenvío del mismo valor de una propiedad y temporizadores de scripts cercanos a clips o sonidos.
// Solo lectura. Lo que no se puede analizar (Molang, Ogg, formatos de audio, temporizadores no resueltos) sale como aviso.
import {tokenizarMolang, asignacionesMolang, dependenciasMolang, duracionesFijas} from '../packs/molang_lexico.js';
import {duracionOgg, OggNoAnalizable} from '../packs/ogg.js';
import {temporizadoresJs} from './scripts_js.js';
import {analizarEnvios} from './envios.mjs';
import {CERCANIA, DURACION_MINIMA, cercana} from '../packs/cercania.js';

export {CERCANIA, DURACION_MINIMA, cercana};
export const GOLPE_SUPUESTO = Object.freeze({segundos: 0.3, fuente: '6 ticks, investigación del cliente (supuesto del spec §6)'});

export const SUPUESTO_CERCANIA = `una duración fija es "cercana" a otra si difiere en más de ${CERCANIA.igualdad} s y como mucho en max(${CERCANIA.absoluta} s, ${CERCANIA.relativa * 100}% de la longitud del clip o sonido): es una heurística, no una certeza`;
export const SUPUESTO_MINIMA = `las duraciones menores de ${DURACION_MINIMA} s son del tamaño de un fotograma o un tick y no se comparan (serían ruido)`;
export const SUPUESTO_GOLPE = `el juego no declara la duración del golpe; se asume ${GOLPE_SUPUESTO.segundos} s (${GOLPE_SUPUESTO.fuente})`;
export const SUPUESTO_NOMBRE = 'un sonido se asocia a un clip por el último segmento (tras el último punto) de su nombre, sin distinguir mayúsculas, solo entre las definiciones de los packs del conjunto (heurística)';
export const SUPUESTO_SCRIPTS = 'un temporizador de un script se compara con los clips y sonidos cuyo id aparece como cadena en cualquier punto del mismo archivo; solo se analizan los runTimeout con retraso resuelto';
export const SUPUESTO_REENVIO = 'reenvio_mismo_valor solo se informa con evidencia fuerte: un setProperty/setPropertyOverrideForEntity cuya clave es el id exacto (literal o constante), con un valor constante (literales, ternarios y aritmética), en un contexto repetido (callback de runInterval, bucle, función que se reprograma o que se llama desde uno, o cuyo nombre indica ejecución por tick) y sin que la misma función lea esa propiedad con getProperty; es una heurística por texto, la comprobación dinámica es de la fase D';
export const SUPUESTO_INTERVALOS = 'los runInterval de los scripts no se analizan (su periodo no es una duración de clip o sonido comparable)';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const minus = (s) => String(s).toLowerCase();
const ultimoSegmento = (id) => minus(id).slice(minus(id).lastIndexOf('.') + 1);
const lista = (v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]);
const cadenas = (obj) => (esObjeto(obj) ? Object.values(obj).filter((v) => typeof v === 'string' && v) : []);

// ---------------------------------------------------------------------------------------------------------------
// Duración de sonidos

const revisadosPorConjunto = new WeakMap(); // conjunto → Set de índices revisados (su audio ausente es un error de `referencias`)
const cacheSonidos = new WeakMap(); // conjunto → Map<clave, {segundos|undefined, avisos}>

/** Duración (máximo de sus archivos analizables) de la definición de sonido `id`; `undefined` si ninguno es analizable. */
function duracionSonido(conjunto, id, aviso) {
  let cache = cacheSonidos.get(conjunto);
  if (!cache) { cache = new Map(); cacheSonidos.set(conjunto, cache); }
  const clave = minus(id);
  let r = cache.get(clave);
  if (!r) {
    const avisos = [];
    let segundos;
    const d = conjunto.resolver('sonidos', id);
    const def = d && d.def;
    const archivos = def && Array.isArray(def.sounds) ? def.sounds : [];
    const pack = d && d.indice && d.indice.fuente ? d.indice.fuente.nombre : '?';
    for (const s of archivos) {
      const nombre = typeof s === 'string' ? s : esObjeto(s) && typeof s.name === 'string' ? s.name : undefined;
      if (!nombre) continue;
      const base = nombre.replace(/\\/g, '/');
      const candidatos = /\.(ogg|wav|fsb)$/i.test(base) ? [base] : [`${base}.ogg`, `${base}.wav`, `${base}.fsb`];
      const hallado = candidatos.map((c) => conjunto.buscarArchivo(c)).find(Boolean);
      if (!hallado) {
        // en un pack revisado es un error `audio_ausente` de la comprobación de referencias
        if (!(d && revisadosPorConjunto.get(conjunto)?.has(d.indice))) avisos.push(`sonido ${id} (${pack}): no se encuentra el archivo ${candidatos[0].replace(/\.ogg$/, '')}; no se compara`);
        continue;
      }
      if (!/\.ogg$/i.test(hallado.nombre)) {
        avisos.push(`sonido ${id} (${hallado.fuente.nombre}: ${hallado.nombre}): formato ${hallado.nombre.slice(hallado.nombre.lastIndexOf('.'))} no analizable; ese archivo no entra en ninguna comparación`);
        continue;
      }
      try {
        const bytes = hallado.fuente.leer(hallado.nombre);
        if (!bytes) throw new OggNoAnalizable('no se pudo leer');
        const {segundos: seg} = duracionOgg(bytes);
        segundos = Math.max(segundos ?? 0, seg);
      } catch (e) {
        if (!(e instanceof OggNoAnalizable)) throw e;
        avisos.push(`sonido ${id} (${hallado.fuente.nombre}: ${hallado.nombre}): Ogg no analizable (${e.message}); ese archivo no entra en ninguna comparación`);
      }
    }
    r = {segundos, avisos};
    cache.set(clave, r);
  }
  for (const a of r.avisos) aviso(a);
  return r.segundos;
}

// ---------------------------------------------------------------------------------------------------------------
// Animaciones, controladores y clips relacionados con una entidad

/** Animaciones de la descripción (nombre corto → id) y de los estados de sus controladores. */
function animacionesDe(entidad, conjunto) {
  const desc = (entidad.def && entidad.def.description) || {};
  const cortas = esObjeto(desc.animations) ? desc.animations : {};
  const porId = new Map(); // id minúsculas → {id, archivo, def}
  const controladores = []; // {nombreCorto, id, archivo, def}
  const agregar = (id) => {
    if (typeof id !== 'string' || !id || porId.has(minus(id))) return;
    const r = conjunto.resolver('animaciones', id);
    if (r) porId.set(minus(id), {id: r.id, archivo: r.archivo, def: r.def});
  };
  for (const [corto, id] of Object.entries(cortas)) {
    if (typeof id !== 'string') continue;
    if (/^controller\.animation\./i.test(id)) {
      const c = conjunto.resolver('controladores', id);
      if (c && c.def) controladores.push({corto, id: c.id, archivo: c.archivo, def: c.def});
    } else agregar(id);
  }
  for (const c of controladores) {
    for (const estado of Object.values(esObjeto(c.def.states) ? c.def.states : {})) {
      for (const a of lista(estado && estado.animations)) {
        const nombre = typeof a === 'string' ? a : esObjeto(a) ? Object.keys(a)[0] : undefined;
        if (nombre !== undefined) agregar(cortas[nombre] ?? nombre);
      }
    }
  }
  return {cortas, porId, controladores};
}

function efectosDeSonido(def) {
  const salida = [];
  const se = def && def.sound_effects;
  const entradas = Array.isArray(se) ? se : esObjeto(se) ? Object.values(se) : [];
  for (const e of entradas) for (const x of lista(e)) if (esObjeto(x) && typeof x.effect === 'string') salida.push(x.effect);
  return salida;
}

const cacheNombres = new WeakMap(); // conjunto → Map<último segmento, string[] ids>
function sonidosPorSegmento(conjunto) {
  let m = cacheNombres.get(conjunto);
  if (!m) {
    m = new Map();
    for (const indice of conjunto.indices) {
      for (const e of indice.sonidos.values()) {
        const k = ultimoSegmento(e.id);
        const l = m.get(k) ?? [];
        if (!l.some((x) => minus(x) === minus(e.id))) l.push(e.id);
        m.set(k, l);
      }
    }
    cacheNombres.set(conjunto, m);
  }
  return m;
}

/**
 * Clips y sonidos relacionados con una entidad o attachable (`entidad`: entrada del índice con `def`).
 * `aviso(texto)` recibe lo que no se pudo analizar (se llama aunque el sonido ya se calculase antes).
 * @returns {{clips: {id: string, longitud: number}[], sonidos: {nombre: string, segundos: number, por: 'referencia'|'nombre'}[]}}
 */
export function relacionados(entidad, conjunto, {aviso = () => {}} = {}) {
  const desc = (entidad.def && entidad.def.description) || {};
  const {porId} = animacionesDe(entidad, conjunto);
  const clips = [];
  for (const a of porId.values()) {
    const l = a.def && a.def.animation_length;
    if (typeof l === 'number' && l > 0) clips.push({id: a.id, longitud: l});
  }
  const sonidos = [];
  const vistos = new Set();
  const anadir = (nombre, por) => {
    const k = minus(nombre);
    if (vistos.has(k)) return;
    vistos.add(k);
    const segundos = duracionSonido(conjunto, nombre, aviso);
    if (segundos !== undefined) sonidos.push({nombre, segundos, por});
  };
  const efectos = esObjeto(desc.sound_effects) ? desc.sound_effects : {};
  for (const s of cadenas(efectos)) anadir(s, 'referencia');
  for (const a of porId.values()) {
    for (const e of efectosDeSonido(a.def)) {
      const id = typeof efectos[e] === 'string' ? efectos[e] : e;
      if (conjunto.resolver('sonidos', id)) anadir(id, 'referencia');
    }
  }
  const porSegmento = sonidosPorSegmento(conjunto);
  for (const c of clips) {
    for (const id of porSegmento.get(ultimoSegmento(c.id)) ?? []) anadir(id, 'nombre');
  }
  return {clips, sonidos};
}

// ---------------------------------------------------------------------------------------------------------------
// Fuentes Molang de una entidad o attachable

/** @returns {{texto: string, origen: string, tipo: string, animacion?: string}[]} */
function fuentesMolang(entidad, anim) {
  const desc = (entidad.def && entidad.def.description) || {};
  const sc = esObjeto(desc.scripts) ? desc.scripts : {};
  const fuentes = [];
  for (const t of lista(sc.initialize)) if (typeof t === 'string') fuentes.push({texto: t, origen: 'scripts.initialize', tipo: 'initialize'});
  for (const t of lista(sc.pre_animation)) if (typeof t === 'string') fuentes.push({texto: t, origen: 'scripts.pre_animation', tipo: 'pre_animation'});
  for (const a of lista(sc.animate)) {
    if (esObjeto(a)) {
      for (const [nombre, t] of Object.entries(a)) {
        if (typeof t === 'string') fuentes.push({texto: t, origen: `scripts.animate (${nombre})`, tipo: 'animate', animacion: nombre});
      }
    }
  }
  for (const c of anim.controladores) {
    for (const [nombreEstado, estado] of Object.entries(esObjeto(c.def.states) ? c.def.states : {})) {
      for (const tr of lista(estado && estado.transitions)) {
        if (!esObjeto(tr)) continue;
        for (const [destino, t] of Object.entries(tr)) {
          if (typeof t === 'string') fuentes.push({texto: t, origen: `${c.id}, transición ${nombreEstado} → ${destino}`, tipo: 'transicion', controlador: c.id, destino});
        }
      }
    }
  }
  for (const a of anim.porId.values()) {
    if (a.def && typeof a.def.anim_time_update === 'string') fuentes.push({texto: a.def.anim_time_update, origen: `${a.id}, anim_time_update`, tipo: 'anim_time_update'});
  }
  return fuentes;
}

const noEnBucle = (def) => !def || def.loop === undefined || def.loop === false || def.loop === 'hold_on_last_frame';

const TIPOS_SCRIPT = /\.(js|mjs|cjs|ts)$/i;

/** Fuentes de script de un BP: [{archivo, texto}] (no entra en node_modules ni en .d.ts). Cacheado por fuente. */
function leerScripts(fuente, cache) {
  let r = cache.get(fuente);
  if (!r) {
    const dec = new TextDecoder();
    r = [];
    for (const archivo of fuente.listar('')) {
      if (!TIPOS_SCRIPT.test(archivo) || /\.d\.ts$/i.test(archivo) || /(^|\/)node_modules\//i.test(archivo)) continue;
      const bytes = fuente.leer(archivo);
      if (bytes) r.push({archivo, texto: dec.decode(bytes)});
    }
    cache.set(fuente, r);
  }
  return r;
}

const enviosCache = new WeakMap();
const enviosDe = (script) => { let r = enviosCache.get(script); if (!r) enviosCache.set(script, (r = analizarEnvios(script.texto))); return r; };

/**
 * Sospechas de tiempos de los packs `revisados` (índices). `scriptsPorPack`: BP hermano (FuentePack) de cada índice revisado.
 * Todo con gravedad `sospecha`; lo que no se puede analizar, como aviso.
 */
export function revisarTiempos(conjunto, revisados, informe, {scriptsPorPack = new Map(), referenciasActivas = true} = {}) {
  revisadosPorConjunto.set(conjunto, new Set(referenciasActivas ? revisados : [])); // sin `referencias` nadie más informa del audio ausente: sale como aviso
  informe.supuesto(SUPUESTO_CERCANIA);
  informe.supuesto(SUPUESTO_MINIMA);
  informe.supuesto(SUPUESTO_GOLPE);
  informe.supuesto(SUPUESTO_NOMBRE);
  informe.supuesto(SUPUESTO_SCRIPTS);
  const cacheScripts = new Map();
  informe.supuesto(SUPUESTO_REENVIO);
  let pack;
  const avisoSonido = (a) => (/formato \.\w+ no analizable/.test(a)
    ? informe.avisoAgrupado({tipo: 'audio_no_analizable', pack, descripcion: 'sonidos en formato no analizable (.fsb/.wav; no entran en ninguna comparación)', archivo: /\(([^)]*?)\): formato/.exec(a)?.[1] ?? a})
    : informe.aviso(a));
  const sospecha = (h) => informe.hallazgo({gravedad: 'sospecha', ...h});

  for (const indice of revisados) {
    pack = indice.fuente.nombre;
    const bp = scriptsPorPack.get(indice);
    const scripts = bp ? leerScripts(bp, cacheScripts) : undefined;
    let sinScripts = false;

    for (const entidad of [...indice.entidades.values(), ...indice.attachables.values()]) {
      if (!entidad.def) continue;
      const anim = animacionesDe(entidad, conjunto);
      const fuentes = fuentesMolang(entidad, anim);
      const analizadas = [];
      for (const f of fuentes) {
        try { analizadas.push({...f, tokens: tokenizarMolang(f.texto)}); } catch (e) {
          informe.aviso(`${pack}: ${entidad.archivo}: ${f.origen}: Molang no analizable (${e.message}); no se revisan sus tiempos`);
        }
      }

      // duracion_cercana y golpe_fijo
      const rel = relacionados(entidad, conjunto, {aviso: avisoSonido});
      const dependeDeGolpe = analizadas.some((f) => f.tokens.some((t) => t.tipo === 'nombre' && t.valor === 'v.attack_time'));
      const vistas = new Set();
      for (const f of analizadas) {
        for (const d of duracionesFijas(f.tokens)) {
          const k = `${d.valor}\0${d.forma}\0${d.query}`;
          if (vistas.has(k)) continue;
          vistas.add(k);
          const comparable = d.valor >= DURACION_MINIMA;
          const clips = comparable ? rel.clips.filter((c) => c.longitud >= DURACION_MINIMA && cercana(d.valor, c.longitud)) : [];
          const sonidos = comparable ? rel.sonidos.filter((s) => s.segundos >= DURACION_MINIMA && cercana(d.valor, s.segundos)) : [];
          if (clips.length || sonidos.length) {
            const cerca = [...clips.map((c) => `${c.id} (${c.longitud} s)`), ...sonidos.map((s) => `${s.nombre} (${s.segundos} s, por ${s.por})`)].join(', ');
            sospecha({tipo: 'duracion_cercana', pack, archivo: entidad.archivo, id: entidad.id,
              mensaje: `sospecha: ${f.origen} fija ${d.valor} s (${d.forma}, ${d.query}), cerca de ${cerca}; si deberían coincidir, un desajuste corta o alarga la animación`,
              datos: {valor: d.valor, forma: d.forma, query: d.query, clips, sonidos}});
          }
          if ((d.forma === 'delta_time' || d.query === 'v.attack_time') && dependeDeGolpe) {
            sospecha({tipo: 'golpe_fijo', pack, archivo: entidad.archivo, id: entidad.id,
              mensaje: `sospecha: ${f.origen} avanza el golpe (v.attack_time) con una duración fija de ${d.valor} s; el juego no declara la duración del golpe (se asume ${GOLPE_SUPUESTO.segundos} s)`,
              datos: {valor: d.valor, supuestoJuego: GOLPE_SUPUESTO}});
          }
        }
      }

      // reenvio_mismo_valor
      const asign = asignacionesMolang(analizadas.filter((f) => f.tipo === 'initialize' || f.tipo === 'pre_animation').map((f) => f.texto));
      const propsDeVar = new Map();
      for (let cambio = true; cambio;) {
        cambio = false;
        for (const a of asign) {
          const dep = dependenciasMolang(a.tokens);
          const set = propsDeVar.get(a.variable) ?? new Set();
          const antes = set.size;
          for (const p of dep.propiedades) set.add(p);
          for (const v of dep.variables) for (const p of propsDeVar.get(v) ?? []) set.add(p);
          propsDeVar.set(a.variable, set);
          if (set.size !== antes) cambio = true;
        }
      }
      const propsDe = (tokens) => {
        const dep = dependenciasMolang(tokens);
        const s = new Set(dep.propiedades);
        for (const v of dep.variables) for (const p of propsDeVar.get(v) ?? []) s.add(p);
        return s;
      };
      const quienEnvia = (prop) => {
        if (!scripts) { sinScripts = true; return []; }
        const literal = [`'${prop}'`, `"${prop}"`, `\`${prop}\``];
        return scripts.filter((s) => literal.some((l) => s.texto.includes(l)) && enviosDe(s).reenvia(prop)).map((s) => s.archivo);
      };
      const grupos = new Map(); // propiedad + controlador → {estados, animaciones}
      const reenvio = (prop, controlador, estado, animacion) => {
        const k = `${prop}\0${controlador ?? ''}`;
        let g = grupos.get(k);
        if (!g) { g = {prop, controlador: controlador ?? null, estados: [], animaciones: []}; grupos.set(k, g); }
        if (estado !== undefined && !g.estados.includes(estado)) g.estados.push(estado);
        if (!g.animaciones.includes(animacion)) g.animaciones.push(animacion);
      };
      const animacionNoBucle = (idOCorto) => {
        const id = anim.cortas[idOCorto] ?? idOCorto;
        if (/^controller\.animation\./i.test(id)) return undefined;
        const a = anim.porId.get(minus(id));
        if (!a) { informe.aviso(`${pack}: ${entidad.archivo}: no se pudo resolver la animación ${id}; no se sabe si está en bucle`); return undefined; }
        return noEnBucle(a.def) ? a.id : undefined;
      };
      for (const f of analizadas) {
        if (f.tipo === 'transicion') {
          const c = anim.controladores.find((x) => x.id === f.controlador);
          const estado = c && esObjeto(c.def.states) ? c.def.states[f.destino] : undefined;
          const props = propsDe(f.tokens);
          if (!props.size || !estado) continue;
          for (const a of lista(estado.animations)) {
            const nombre = typeof a === 'string' ? a : esObjeto(a) ? Object.keys(a)[0] : undefined;
            const id = nombre !== undefined ? animacionNoBucle(nombre) : undefined;
            if (id) for (const p of props) reenvio(p, f.controlador, f.destino, id);
          }
        } else if (f.tipo === 'animate') {
          const props = propsDe(f.tokens);
          const id = props.size ? animacionNoBucle(f.animacion) : undefined;
          if (id) for (const p of props) reenvio(p, undefined, undefined, id);
        }
      }
      for (const g of grupos.values()) {
        const envian = quienEnvia(g.prop);
        if (!envian.length) continue; // sin un script que la envíe no hay evidencia (sin BP, ya hay aviso)
        const donde = g.controlador ? `${g.estados.length > 1 ? 'los estados' : 'el estado'} ${g.estados.join(', ')} de ${g.controlador}` : 'una condición de animate';
        sospecha({tipo: 'reenvio_mismo_valor', pack, archivo: entidad.archivo, id: entidad.id,
          mensaje: `sospecha: la propiedad ${g.prop} decide ${donde}, que reproduce ${g.animaciones.join(', ')} sin bucle; reenviar el mismo valor no reinicia la animación${envian.length ? ` (la envían ${envian.join(', ')})` : ''}`,
          datos: {propiedad: g.prop, controlador: g.controlador, estado: g.estados[0] ?? null, estados: g.estados, animacion: g.animaciones[0], animaciones: g.animaciones, scripts: envian}});
      }
    }
    if (sinScripts) informe.aviso(`${pack}: no hay scripts del BP hermano: no se sabe quién envía las propiedades de reenvio_mismo_valor`);

    // temporizador_cercano
    if (!scripts) {
      informe.aviso(`${pack}: sin scripts del BP hermano: no se revisan temporizadores`);
      continue;
    }
    for (const s of scripts) {
      const r = temporizadoresJs(s.texto);
      if (r.error !== undefined) { informe.aviso(`${pack}: ${s.archivo}: no se pudo analizar los temporizadores (${r.error})`); continue; }
      if (r.noResueltos.length) informe.avisoAgrupado({tipo: 'runtimeout_no_resuelto', pack, descripcion: 'runTimeout con retraso no resuelto (no se comparan)', archivo: s.archivo, cuenta: r.noResueltos.length});
      if (r.intervalos.length) {
        informe.supuesto(SUPUESTO_INTERVALOS);
        informe.avisoAgrupado({tipo: 'runinterval_no_analizado', pack, descripcion: 'runInterval no analizados', archivo: s.archivo, cuenta: r.intervalos.length});
      }
      const parciales = r.temporizadores.filter((t) => t.parcial);
      if (parciales.length) informe.aviso(`${pack}: ${s.archivo}: runTimeout anidados bajo un retraso no resuelto en las líneas ${parciales.map((t) => t.linea).join(', ')}; el total es solo una cota y no se compara`);
      const objetivos = [];
      for (const lit of r.literales) {
        const id = lit.slice(1, -1);
        const a = id && conjunto.resolver('animaciones', id);
        if (a && a.def && typeof a.def.animation_length === 'number' && a.def.animation_length > 0) objetivos.push({tipo: 'clip', id: a.id, segundos: a.def.animation_length});
        const so = id && conjunto.resolver('sonidos', id);
        if (so) {
          const seg = duracionSonido(conjunto, id, avisoSonido);
          if (seg !== undefined) objetivos.push({tipo: 'sonido', id: so.id, segundos: seg});
        }
      }
      for (const t of r.temporizadores) {
        if (t.parcial) continue;
        const segundos = t.total / 20;
        if (segundos < DURACION_MINIMA) continue;
        // clips primero: un hallazgo por temporizador, que menciona también los sonidos cercanos
        const cerca = objetivos.filter((o) => o.segundos >= DURACION_MINIMA && cercana(segundos, o.segundos)).sort((x, y) => (x.tipo === 'clip' ? 0 : 1) - (y.tipo === 'clip' ? 0 : 1));
        if (!cerca.length) continue;
        const [o, ...otros] = cerca;
        const nombre = (x) => `${x.tipo === 'clip' ? 'del clip' : 'del sonido'} ${x.id} (${x.segundos} s)`;
        sospecha({tipo: 'temporizador_cercano', pack: bp.nombre ?? `${pack} (BP)`, archivo: s.archivo, id: o.id,
          mensaje: `sospecha: el runTimeout de la línea ${t.linea} espera ${t.total} ticks (${segundos} s), cerca ${nombre(o)}${otros.length ? ` y ${otros.map(nombre).join(', ')}` : ''}, citado${otros.length ? 's' : ''} en el mismo archivo`,
          datos: {ticks: t.total, segundos, linea: t.linea, objetivo: o, otros}});
      }
    }
  }
}
