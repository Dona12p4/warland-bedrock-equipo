// Entidad (o attachable) en ejecución (isomórfico, sin imports de Node): scripts, `animate` y composición de la pose.
//
// Orden por fotograma, igual que el juego:
//   1. estado del cliente (propiedades, golpe, objeto equipado, reloj) y variables del motor (`variablesDelMotor`)
//   2. `scripts.initialize` (una sola vez, en `inicializar()`) y `scripts.pre_animation`
//   3. `scripts.animate`: cada entrada cuya condición sea cierta; el nombre se resuelve en `descripcion.animaciones`
//      a un clip o a un controlador (un controlador aporta las animaciones de su estado y de su fundido)
//   4. playAnimation (eventos `animacion` de la línea de tiempo): controlador implícito o estado temporal de un controlador
//   5. composición de la pose: por hueso, `rot`/`pos` se suman y `esc` se multiplica, ponderados por
//      `blend_weight` del clip × peso del controlador; `override_previous_animation` descarta lo acumulado en esos huesos
//   6. render controllers (aspectos y visibilidad) y expresiones observadas
// Con `paquete.rig` el rig se evalúa primero con su propia entidad (variables del motor y estado del cliente compartidos,
// `v.` propios) y sus huesos entran en la pose con el prefijo `rig:`.
import {compilarMolang, evaluar, crearAleatorio} from './molang.js';
import {crearEstadoCliente, registrarGolpe, registrarEquipar, variablesDelMotor, crearContexto} from './consultas.js';
import {crearClip, muestrearClip, eventosEntre, tiempoDeClip} from './clip.js';
import {crearControlador, avanzarControlador, reiniciarControlador, reproducirTemporal} from './controlador.js';
import {crearRenderControllers, resolverAspecto} from './render_controller.js';

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const minus = (s) => String(s).toLowerCase();
const num = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const verdad = (r) => (typeof r === 'string' ? r !== '' : typeof r === 'number' && Number.isFinite(r) && r !== 0);
const sinPrefijo = (k) => minus(k).replace(/^(variable|v)\./, '');
const PREFIJO_RIG = 'rig:';
const CONTROLADOR_IMPLICITO = '__runtime_controller';
const SUPUESTO_IMPLICITO = `playAnimation sin 'controlador': corre en un controlador de ejecución implícito (${CONTROLADOR_IMPLICITO}); otro playAnimation lo reemplaza y la pista anterior sale con su blendOutTime`;
const SUPUESTO_STOP = 'playAnimation sin stopExpression: para al terminar un clip sin bucle (query.any_animation_finished || query.all_animations_finished); a verificar con una medición en el juego';
const SUPUESTO_BLEND = "playAnimation: el fundido de blendOutTime es lineal (supuesto blend: 'lineal')";

/** Definición de `id` en un mapa de definiciones; tolera el archivo entero (`{clave: {id: def}}`) y distinta capitalización. */
function buscarDef(mapa, id, clave) {
  if (!esObjeto(mapa) || typeof id !== 'string') return null;
  let def = mapa[id];
  if (def === undefined) { const k = Object.keys(mapa).find((x) => minus(x) === minus(id)); def = k === undefined ? undefined : mapa[k]; }
  if (!esObjeto(def)) return null;
  if (esObjeto(def[id])) return def[id];
  if (esObjeto(def[clave]) && esObjeto(def[clave][id])) return def[clave][id];
  return def;
}

function huesosDeGeometria(def, id) {
  let bones = null;
  if (esObjeto(def)) {
    if (Array.isArray(def.bones)) bones = def.bones;
    else if (Array.isArray(def['minecraft:geometry'])) bones = (def['minecraft:geometry'].find((x) => x?.description?.identifier === id) ?? def['minecraft:geometry'][0])?.bones;
    else if (esObjeto(def[id]) && Array.isArray(def[id].bones)) bones = def[id].bones;
  }
  return Array.isArray(bones) ? bones.filter((b) => esObjeto(b) && typeof b.name === 'string') : [];
}

function normalizarAnimate(lista) {
  const salida = [];
  for (const e of Array.isArray(lista) ? lista : []) {
    if (typeof e === 'string') salida.push({nombre: e});
    else if (esObjeto(e) && typeof e.nombre === 'string') salida.push({nombre: e.nombre, condicion: typeof e.condicion === 'string' ? e.condicion : undefined});
    else if (esObjeto(e)) for (const [nombre, c] of Object.entries(e)) salida.push({nombre, condicion: typeof c === 'string' || typeof c === 'number' ? String(c) : undefined});
  }
  return salida;
}

const vec3 = (x, defecto) => (Array.isArray(x) ? [0, 1, 2].map((i) => num(x[i], defecto)) : typeof x === 'number' ? [x, x, x] : null);

export function crearEntidad({paquete, supuestos, propiedades = {}, variante = 0, vista = 'tercera', variables = {}, avisos, estado: estadoCompartido, aleatorio, esRig = false}) {
  const desc = paquete?.descripcion ?? {};
  const scripts = desc.scripts ?? {};
  const estado = estadoCompartido ?? crearEstadoCliente({supuestos, propiedades, variante, vista, variables: {}, avisos});
  const v = new Map(Object.entries(variables ?? {}).map(([k, x]) => [sinPrefijo(k), x]));
  const t = new Map();
  const azar = aleatorio ?? crearAleatorio(num(supuestos?.semilla_random, 1));
  const avisados = new Set();
  const avisar = (texto) => { if (avisados.has(texto)) return; avisados.add(texto); avisos?.aviso(texto); };

  const rig = !esRig && paquete?.rig ? crearEntidad({paquete: paquete.rig, supuestos, avisos, estado, aleatorio: azar, esRig: true}) : null;
  const rc = crearRenderControllers(paquete, avisos);
  const clips = new Map();        // id de animación → clip compilado
  const controladores = new Map(); // id → {c, ultimo: {todas, alguna}}
  const relojes = new Map();      // clave → {tiempo_s, ultimoTiempo_s} (clips y extras)
  const extras = new Map();       // clave → reproducción de playAnimation en el controlador implícito
  const reproControl = new Map(); // id de controlador → controlador (resuelto) con playAnimation en curso
  const animate = normalizarAnimate(scripts.animate);
  const expresionesObservadas = [];
  let inicializada = false;
  let scriptsIniciados = false;
  let contadorFotograma = 0;
  const lanzadas = new Set();   // animaciones extra ya lanzadas (una vez aunque la lista llegue repetida)
  let t0 = null;

  // Estado mutable que leen las consultas durante la evaluación de un clip o un controlador.
  const cur = {animTime: 0, todas: false, alguna: false};
  const ctx = crearContexto(estado, {
    v, t, avisos, aleatorio: azar,
    animTime: () => cur.animTime,
    todasAnimacionesTerminadas: () => cur.todas,
    algunaAnimacionTerminada: () => cur.alguna,
  });
  const correr = (texto) => evaluar(compilarMolang(texto, avisos), ctx);
  const correrLista = (l) => { for (const s of Array.isArray(l) ? l : []) if (typeof s === 'string') correr(s); };

  function resolver(nombre) {
    const id = Object.hasOwn(desc.animaciones ?? {}, nombre) ? desc.animaciones[nombre] : nombre;
    const def = buscarDef(paquete.animaciones, id, 'animations');
    if (def) {
      if (!clips.has(id)) clips.set(id, crearClip(id, def, avisos));
      return {tipo: 'clip', id, def, clip: clips.get(id)};
    }
    const cdef = buscarDef(paquete.controladores, id, 'animation_controllers');
    if (cdef) {
      if (!controladores.has(id)) controladores.set(id, {c: crearControlador(id, cdef, avisos), ultimo: {todas: false, alguna: false}});
      return {tipo: 'controlador', id, ...controladores.get(id)};
    }
    avisar(`animación '${nombre}' referenciada en animate (${paquete?.id ?? '?'}) no existe en el paquete`);
    return null;
  }

  /** Avanza el reloj de un clip y devuelve el tiempo y los eventos cruzados. */
  function relojDeClip(clave, r, tiempoControlador_s, dt_s, t_s, eventos) {
    let rel = relojes.get(clave);
    if (!rel) { rel = {tiempo_s: 0, ultimo_s: null, visto_s: null, fotograma: -1}; relojes.set(clave, rel); }
    // El mismo clip listado dos veces en un fotograma avanza una sola vez.
    if (rel.fotograma === contadorFotograma) { cur.animTime = rel.tiempo_s; return rel.tiempo_s; }
    rel.fotograma = contadorFotograma;
    // La primera muestra de un clip es en el tiempo 0 (no en dt).
    if (rel.ultimo_s === null && tiempoControlador_s === undefined) dt_s = 0;
    let nuevo;
    if (tiempoControlador_s !== undefined) {
      // Reinicio del estado del controlador: el reloj propio vuelve a 0.
      if (rel.visto_s !== null && tiempoControlador_s < rel.visto_s) { rel.tiempo_s = 0; rel.ultimo_s = null; }
      rel.visto_s = tiempoControlador_s;
      if (r.def.anim_time_update === undefined) nuevo = tiempoControlador_s;
    }
    if (nuevo === undefined) {
      cur.animTime = rel.tiempo_s;
      nuevo = tiempoDeClip(r.def, r.def.anim_time_update, {tiempo_s: rel.tiempo_s, dt_s}, ctx);
    }
    // Primera muestra: incluye los eventos del instante 0; después, solo los posteriores al último instante.
    const desde = rel.ultimo_s === null ? -1 : Math.max(rel.ultimo_s, 1e-12);
    rel.tiempo_s = nuevo;
    rel.ultimo_s = nuevo;
    cur.animTime = nuevo;
    for (const ev of eventosEntre(r.clip, desde, nuevo, ctx)) eventos.push({...ev, t_s});
    return nuevo;
  }

  function pesoClip(def) {
    if (def.blend_weight === undefined) return 1;
    const x = evaluar(compilarMolang(String(def.blend_weight), avisos), ctx);
    if (typeof x === 'number' && Number.isFinite(x) && x >= 0) return x;
    avisar(`blend_weight '${String(def.blend_weight).slice(0, 60)}' dio un valor no válido; se usa 1`);
    return 1;
  }

  function aplicar(acc, muestra, peso, override) {
    for (const [hueso, h] of Object.entries(muestra.huesos)) {
      if (h.relativoA && Object.values(h.relativoA).includes('entity')) avisar("relative_to 'entity' se trata como absoluto");
      let a = acc.get(hueso);
      if (!a || override) { a = {rot: [0, 0, 0], pos: [0, 0, 0], esc: [1, 1, 1]}; acc.set(hueso, a); }
      const r = vec3(h.rot, 0), p = vec3(h.pos, 0), e = vec3(h.esc, 1);
      for (let i = 0; i < 3; i++) {
        if (r) a.rot[i] += peso * r[i];
        if (p) a.pos[i] += peso * p[i];
        if (e) a.esc[i] *= 1 + peso * (e[i] - 1);
      }
    }
  }

  /** Un paso: scripts, animate y composición. No actualiza el estado del cliente (lo hace quien llama). */
  function paso(t_s, dt_s, entrada) {
    contadorFotograma++;
    for (const [k, x] of Object.entries(variablesDelMotor(estado))) v.set(k, x);
    if (esObjeto(scripts.variables)) {
      for (const [k, expr] of Object.entries(scripts.variables)) if (typeof expr === 'string' || typeof expr === 'number') v.set(sinPrefijo(k), correr(String(expr)));
    }
    correrLista(scripts.pre_animation);
    const eventos = [];
    const pistas = [];
    const acc = new Map();
    const activas = new Set();

    const corridos = new Set();
    ingerirReproducciones(entrada, t_s);

    // Un controlador: avanza, mezcla y compone las animaciones de su estado; `origen` marca las pistas de playAnimation.
    function correrControlador(r, w, origen) {
      const marca = origen ? {origen} : {};
      cur.todas = r.ultimo.todas; cur.alguna = r.ultimo.alguna;
      const res = avanzarControlador(r.c, dt_s, ctx, supuestos);
      for (const ev of res.eventos) if (ev.tipo === 'sonido' || ev.tipo === 'particula' || ev.tipo === 'transicion') eventos.push({...ev, t_s});
      const previo = r.c.previo;
      const salida = previo ? fundidoSalida(previo) : 0;
      if (previo) pistas.push({id: previo.estado.nombre, tipo: 'estado', peso: salida * w, tiempo_s: previo.tiempo_s, terminada: false, ...marca});
      pistas.push({id: res.estado, tipo: 'estado', peso: (previo ? 1 - salida : 1) * w, tiempo_s: res.tiempoEnEstado_s, terminada: res.todasTerminadas, ...marca});
      let todas = true, alguna = false, hay = false;
      for (const a of res.animaciones) {
        const ra = resolver(a.nombre);
        if (!ra || ra.tipo !== 'clip') { if (ra) avisar(`controlador ${r.id}: la animación '${a.nombre}' es otro controlador; no soportado`); continue; }
        const clave = `ctrl|${r.id}|${ra.id}`;
        activas.add(clave);
        const tiempo = relojDeClip(clave, ra, a.tiempo_s, dt_s, t_s, eventos);
        const m = muestrearClip(ra.clip, tiempo, ctx);
        hay = true;
        todas = todas && m.terminado; alguna = alguna || m.terminado;
        const peso = w * a.peso * pesoClip(ra.def);
        if (peso > 0) aplicar(acc, m, peso, ra.def.override_previous_animation === true);
        pistas.push({id: ra.id, tipo: 'animacion', peso, tiempo_s: tiempo, terminada: m.terminado, ...marca});
      }
      controladores.get(r.id).ultimo = r.ultimo = {todas: hay ? todas : true, alguna};
      activas.add(`estado|${r.id}`);
    }

    for (const ent of animate) {
      // La expresión de `animate` es el peso de mezcla (numérico); una cadena vale 1 si no está vacía.
      let w = 1;
      if (ent.condicion !== undefined && ent.condicion.trim() !== '') {
        const x = correr(ent.condicion);
        if (typeof x === 'number') {
          if (Number.isFinite(x) && x >= 0) w = x;
          else { avisar(`animate '${ent.nombre}': peso no válido (${x}); se usa 0`); w = 0; }
        } else w = verdad(x) ? 1 : 0;
      }
      if (w === 0) continue;
      const r = resolver(ent.nombre);
      if (!r) continue;
      if (r.tipo === 'clip') {
        const clave = `clip|${r.id}`;
        activas.add(clave);
        const tiempo = relojDeClip(clave, r, undefined, dt_s, t_s, eventos);
        const m = muestrearClip(r.clip, tiempo, ctx);
        const peso = w * pesoClip(r.def);
        aplicar(acc, m, peso, r.def.override_previous_animation === true);
        pistas.push({id: r.id, tipo: 'animacion', peso, tiempo_s: tiempo, terminada: m.terminado});
        continue;
      }
      corridos.add(r.id);
      correrControlador(r, w, undefined);
    }
    for (const [id, r] of reproControl) if (!corridos.has(id)) correrControlador(r, 1, 'playAnimation');
    // Lo que dejó de estar activo se reinicia (al volver a activarse empieza de cero).
    for (const clave of [...relojes.keys()]) if (!activas.has(clave) && !clave.startsWith('extra|')) relojes.delete(clave);
    for (const [id, c] of controladores) if (!activas.has(`estado|${id}`)) { reiniciarControlador(c.c); c.ultimo = {todas: false, alguna: false}; }

    extrasDeEntrada(entrada, t_s, dt_s, acc, pistas, eventos);

    const huesos = {};
    for (const [nombre, a] of acc) huesos[nombre] = a;
    return {huesos, pistas, eventos};
  }

  const fundidoSalida = (previo) => {
    const p = previo.fundido.puntos;
    const x = previo.desdeFundido_s;
    let y = p[p.length - 1][1];
    if (x <= p[0][0]) y = p[0][1];
    else for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [x0, y0] = p[i - 1], [x1, y1] = p[i]; y = x1 === x0 ? y1 : y0 + (y1 - y0) * ((x - x0) / (x1 - x0)); break; }
    return Math.min(1, Math.max(0, y));
  };

  /** Clip de una animación (sin avisar); `null` si no existe como clip. */
  function clipQuieto(nombre) {
    const id = Object.hasOwn(desc.animaciones ?? {}, nombre) ? desc.animaciones[nombre] : nombre;
    return buscarDef(paquete.animaciones, id, 'animations') ? resolver(nombre) : null;
  }
  const existeControlador = (nombre) => {
    const id = Object.hasOwn(desc.animaciones ?? {}, nombre) ? desc.animaciones[nombre] : nombre;
    return !buscarDef(paquete.animaciones, id, 'animations') && buscarDef(paquete.controladores, id, 'animation_controllers') !== null;
  };

  /**
   * playAnimation (eventos `animacion`): sin controlador, una reproducción en el controlador implícito (la anterior se retira
   * con su blendOutTime); con un controlador del paquete, un estado temporal de ese controlador que pasa a `nextState`.
   */
  function ingerirReproducciones(entrada, t_s) {
    for (const e of Array.isArray(entrada?.animacionesExtra) ? entrada.animacionesExtra : []) {
      if (!esObjeto(e) || typeof e.nombre !== 'string') continue;
      const clave = `extra|${e.id ?? JSON.stringify([e.nombre, e.tick, e.blendOutTime, e.stopExpression, e.controlador, e.nextState])}`;
      if (lanzadas.has(clave)) continue;
      lanzadas.add(clave);
      if (!clipQuieto(e.nombre)) {
        if (existeControlador(e.nombre)) avisar(`playAnimation: '${e.nombre}' es un controlador; no soportado`);
        else avisar(`playAnimation: animación desconocida ${e.nombre}`);
        continue;
      }
      if (e.controlador !== undefined) {
        const rc_ = typeof e.controlador === 'string' && existeControlador(e.controlador) ? resolver(e.controlador) : null;
        if (rc_) {
          if (e.nextState === undefined) avisos?.supuesto?.("playAnimation con 'controlador' sin nextState: al terminar el clip el controlador pasa al estado 'default'");
          const sinUso = [e.blendOutTime !== undefined ? 'blendOutTime' : null, e.stopExpression !== undefined ? 'stopExpression' : null].filter(Boolean);
          if (sinUso.length) avisar(`playAnimation con 'controlador': ${sinUso.join(' y ')} no se aplican (supuesto: el estado temporal termina al acabar el clip y el fundido es el blend_transition del controlador)`);
          reproducirTemporal(rc_.c, e.nombre, e.nextState);
          reproControl.set(rc_.id, rc_);
          continue;
        }
        avisar(`playAnimation: controlador desconocido ${String(e.controlador).slice(0, 80)}; se usa el controlador implícito`);
      }
      avisos?.supuesto?.(SUPUESTO_IMPLICITO);
      for (const x of extras.values()) if (x.parada_s === null) { x.parada_s = t_s; if (x.blendOut_s > 0) avisos?.supuesto?.(SUPUESTO_BLEND); }
      extras.set(clave, {nombre: e.nombre, blendOut_s: Math.max(0, num(e.blendOutTime)), stop: typeof e.stopExpression === 'string' && e.stopExpression.trim() !== '' ? e.stopExpression : null, parada_s: null, natural: false});
      relojes.delete(clave);
    }
  }

  function extrasDeEntrada(entrada, t_s, dt_s, acc, pistas, eventos) {
    for (const [clave, x] of [...extras]) {
      const r = clipQuieto(x.nombre);
      if (!r) { extras.delete(clave); relojes.delete(clave); continue; }
      const tiempo = relojDeClip(clave, r, undefined, dt_s, t_s, eventos);
      const m = muestrearClip(r.clip, tiempo, ctx);
      if (x.parada_s === null) {
        if (x.stop !== null) {
          cur.todas = m.terminado; cur.alguna = m.terminado;
          if (verdad(correr(x.stop))) x.parada_s = t_s;
        } else {
          avisos?.supuesto?.(SUPUESTO_STOP);
          if (m.terminado) { x.parada_s = t_s; x.natural = true; }
        }
        if (x.parada_s !== null && x.blendOut_s > 0) avisos?.supuesto?.(SUPUESTO_BLEND);
      }
      let peso = 1;
      if (x.parada_s !== null) peso = x.blendOut_s > 0 ? 1 - (t_s - x.parada_s) / x.blendOut_s : 0;
      if (peso <= 0) {
        // Un clip que acabó solo cierra su pista sin corte; uno parado o reemplazado desaparece (corte).
        if (x.natural) pistas.push({id: r.id, tipo: 'animacion', peso: 0, tiempo_s: tiempo, terminada: true, origen: 'playAnimation'});
        extras.delete(clave); relojes.delete(clave);
        continue;
      }
      aplicar(acc, m, peso, r.def.override_previous_animation === true);
      pistas.push({id: r.id, tipo: 'animacion', peso, tiempo_s: tiempo, terminada: false, origen: 'playAnimation'});
    }
  }

  /** Huesos con `binding` y huesos que coinciden por nombre con el rig. */
  function enlaces(aspectos, nombresRig) {
    const salida = {};
    const vistos = new Set();
    for (const a of aspectos) {
      if (vistos.has(a.geometria)) continue;
      vistos.add(a.geometria);
      for (const b of huesosDeGeometria(paquete.geometrias?.[a.geometria], a.geometria)) {
        const nombre = minus(b.name);
        if (typeof b.binding === 'string' && b.binding.trim() !== '') {
          const r = correr(b.binding);
          const destino = typeof r === 'string' ? minus(r) : null;
          if (destino !== null && nombresRig.has(destino)) salida[nombre] = PREFIJO_RIG + destino;
          else avisar(`binding del hueso '${b.name}' (${b.binding}) no resuelve a un hueso del rig${destino ? ` ('${destino}')` : ''}; se dibuja sin enlace`);
        } else if (nombresRig.has(nombre)) salida[nombre] = PREFIJO_RIG + nombre;
      }
    }
    return salida;
  }

  const CLAVES_SCRIPTS = new Set(['initialize', 'pre_animation', 'animate', 'variables', 'scale', 'scalex', 'scaley', 'scalez']);
  function avisarScriptsNoSoportados() {
    for (const k of Object.keys(scripts)) {
      if (CLAVES_SCRIPTS.has(minus(k))) continue;
      avisar(`scripts.${k} de ${paquete?.id ?? 'la criatura'} no está soportado; se ignora`);
    }
  }
  /** Escala visual de `scripts.scale`/`scaleX/Y/Z` ([sx, sy, sz]) o null si no hay ninguna. */
  function escalaDeScripts() {
    const claves = Object.keys(scripts).filter((k) => /^scale[xyz]?$/i.test(k));
    if (!claves.length) return null;
    const val = (k) => { const x = correr(String(scripts[k])); return typeof x === 'number' && Number.isFinite(x) ? x : 1; };
    const e = [1, 1, 1];
    for (const k of claves) if (minus(k) === 'scale') { const s = val(k); e[0] = s; e[1] = s; e[2] = s; }
    for (const [i, c] of ['scalex', 'scaley', 'scalez'].entries()) { const k = claves.find((x) => minus(x) === c); if (k) e[i] = val(k); }
    return e;
  }

  const entidad = {
    estado, v,
    inicializar() {
      if (inicializada) return;
      inicializada = true;
      rig?.inicializar();
    },
    observar(expresiones) {
      for (const x of expresiones ?? []) if (typeof x === 'string' && !expresionesObservadas.includes(x)) expresionesObservadas.push(x);
    },
    fotograma(t_s, dt_s, entrada = {}) {
      if (!inicializada) entidad.inicializar();
      return entidad._fotograma(num(t_s), Math.max(0, num(dt_s)), entrada ?? {});
    },
    _fotograma(t_s, dt_s, entrada) {
      if (!esRig) {
        if (t0 === null) t0 = t_s;
        estado.t_s = t_s; estado.dt_s = dt_s; estado.vida_s = Math.max(0, t_s - t0);
        if (esObjeto(entrada.propiedades)) for (const [k, x] of Object.entries(entrada.propiedades)) estado.propiedades.set(k, x);
        if (entrada.golpe === true) registrarGolpe(estado, t_s);
        if (entrada.equipado !== undefined) {
          if (entrada.equipado === null) registrarEquipar(estado, null);
          else registrarEquipar(estado, entrada.equipado.objeto ?? entrada.equipado.id ?? null, entrada.equipado.slot ?? 0);
        }
      }
      if (!scriptsIniciados) {   // `initialize` corre con el estado del primer fotograma ya puesto (q.life_time, q.property)
        scriptsIniciados = true;
        avisarScriptsNoSoportados();
        correrLista(scripts.initialize);
      }
      const propio = paso(t_s, dt_s, entrada);
      const res = resolverAspecto(rc, ctx, avisos);
      if (rc.entradas.length === 0) avisar(`${paquete?.id ?? 'criatura'}: sin render_controllers; no hay nada que dibujar`);
      const aspectos = res.aspectos;
      const huesos = {...propio.huesos};
      const visibilidad = {...res.visibilidad};
      let eventos = propio.eventos, pistas = propio.pistas;
      let enl = {};
      if (rig) {
        const r = rig._fotograma(t_s, dt_s, entrada);
        for (const [k, h] of Object.entries(r.pose.huesos)) huesos[PREFIJO_RIG + k] = h;
        for (const [k, b] of Object.entries(r.pose.visibilidad)) visibilidad[PREFIJO_RIG + k] = b;
        const nombresRig = new Set();
        for (const a of r.aspectos) for (const b of huesosDeGeometria(rig.paquete.geometrias?.[a.geometria], a.geometria)) nombresRig.add(minus(b.name));
        enl = enlaces(aspectos, nombresRig);
        eventos = [...eventos, ...r.eventos];
        pistas = [...pistas, ...r.pistas];
        aspectos.push(...r.aspectos.map((a) => ({...a, rig: true})));
      } else if (!esRig) enl = enlaces(aspectos, new Set());
      const pose = {huesos, visibilidad};
      if (Object.keys(enl).length) pose.enlaces = enl;
      if (!esRig) { const esc = escalaDeScripts(); if (esc) pose.escala = esc; }
      const observadas = {};
      for (const x of expresionesObservadas) observadas[x] = correr(x);
      eventos.sort((a, b) => a.t_s - b.t_s);
      return {pose, aspectos, visibilidad, pistas, eventos, observadas};
    },
    paquete,
  };
  return entidad;
}
