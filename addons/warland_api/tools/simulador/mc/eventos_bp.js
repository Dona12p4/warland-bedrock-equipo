// Eventos del JSON de entidad del BP (`events`): lo que hace `entity.triggerEvent(nombre)` en el juego.
// Subconjunto acotado y genérico; lo demás deja un aviso, nunca se ignora en silencio.
// Isomorfo (sin imports de node:*): solo conoce `Entity` por sus métodos, no importa `mundo.js`.
import {sim} from './nucleo.js';
import {registrarMarca} from './marcas.js';
import {compilarMolang, evaluar, crearAleatorio} from '../animacion/molang.js';

export const PROFUNDIDAD_MAXIMA = 8;
const MAX_COMANDOS_POR_EVENTO = 32;

/** Campos de un evento y qué hace el simulador con cada uno (la tabla de DIFERENCIAS.md sale de aquí). */
const CAMPOS_SOPORTADOS = new Set(['set_property', 'add', 'remove', 'sequence', 'randomize', 'trigger', 'queue_command', 'run_command']);
const CAMPOS_GRUPO = new Set(['component_groups']);

let estado = nuevoEstado();
function nuevoEstado() {
  return {defs: new Map(), semilla: 1, rngs: new Map(), sumideros: new WeakMap(), sinSumidero: {}};
}
sim.alReiniciar.push(() => { estado = nuevoEstado(); });

/** Define qué entidades conocen su JSON de BP y con qué semilla se sortea `randomize`. */
export function configurarEntidadesBp(defs, {semilla = 1} = {}) {
  estado.defs = defs instanceof Map ? defs : new Map(Object.entries(defs ?? {}));
  estado.semilla = semilla;
}

export function definicionBp(tipo) { return estado.defs.get(tipo); }

function avisar(sumidero, texto) {
  const clave = sumidero ?? estado.sinSumidero;
  let vistos = estado.sumideros.get(clave);
  if (!vistos) { vistos = new Set(); estado.sumideros.set(clave, vistos); }
  if (vistos.has(texto)) return;
  vistos.add(texto);
  if (Array.isArray(sumidero)) sumidero.push(texto);
  else if (sumidero && typeof sumidero.aviso === 'function') sumidero.aviso(texto);
  else {
    sim.registrar('aviso', {api: 'eventos_bp', texto});
    registrarMarca('aviso', {api: 'eventos_bp', texto});
  }
}

/** Aviso a un sumidero (lista, objeto con `aviso` o, sin él, marca `aviso`), una sola vez por texto y sumidero. */
export const avisarEnSumidero = avisar;

/** Aviso al sumidero por defecto (marca `aviso`), una sola vez por texto. */
export function avisarBp(texto) { avisar(undefined, texto); }

const adaptadores = new WeakMap();
function adaptadorMolang(sumidero) {
  const clave = sumidero ?? estado.sinSumidero;
  let a = adaptadores.get(clave);
  if (!a) { a = {aviso: (t) => avisar(sumidero, t), supuesto() {}}; adaptadores.set(clave, a); }
  return a;
}

// --- Indexado de documentos ---

function propiedadDe(clave, p, doc, avisos) {
  const tipo = p?.type;
  if (!['int', 'float', 'bool', 'enum'].includes(tipo)) { avisar(avisos, `${doc}: propiedad ${clave} de tipo no soportado (${String(tipo)})`); return undefined; }
  let defecto = p.default;
  if (typeof defecto === 'string' && tipo !== 'enum') {
    avisar(avisos, `${doc}: propiedad ${clave} con valor por defecto Molang; se usa el mínimo`);
    defecto = undefined;
  }
  if (defecto === undefined) {
    if (tipo === 'bool') defecto = false;
    else if (tipo === 'enum') defecto = Array.isArray(p.values) ? p.values[0] : undefined;
    else defecto = Array.isArray(p.range) && typeof p.range[0] === 'number' ? p.range[0] : 0;
  }
  return {tipo, defecto};
}

/** `documentos`: `{nombre, json}` de `entities/*.json`; devuelve las definiciones por identificador. */
export function indexarEntidadesBp(documentos, avisos) {
  const mapa = new Map();
  for (const {nombre, json} of documentos ?? []) {
    const ent = json?.['minecraft:entity'];
    const id = ent?.description?.identifier;
    if (typeof id !== 'string' || !id) { avisar(avisos, `${nombre}: entidad sin identificador`); continue; }
    if (mapa.has(id)) { avisar(avisos, `${nombre}: identificador repetido ${id}; se conserva el primero`); continue; }
    const propiedades = {};
    for (const [clave, p] of Object.entries(ent.description.properties ?? {})) {
      const def = propiedadDe(clave, p, nombre, avisos);
      if (def) propiedades[clave] = def;
    }
    const eventos = ent.events && typeof ent.events === 'object' ? {...ent.events} : {};
    mapa.set(id, {id, propiedades, eventos});
  }
  return mapa;
}

/** Valores iniciales de `description.properties` para una entidad nueva de ese tipo. */
export function propiedadesPorDefecto(tipo) {
  const def = estado.defs.get(tipo);
  if (!def) return {};
  return Object.fromEntries(Object.entries(def.propiedades).filter(([, p]) => p.defecto !== undefined).map(([k, p]) => [k, p.defecto]));
}

// --- Ejecución ---

function aleatorioDe(semilla) {
  let r = estado.rngs.get(semilla);
  if (!r) { r = crearAleatorio(semilla); estado.rngs.set(semilla, r); }
  return r;
}

function valorFijo(def, valor) {
  const tipo = def?.tipo;
  if (tipo === 'bool') return typeof valor === 'number' ? valor !== 0 : Boolean(valor);
  if (tipo === 'int') return Math.trunc(Number(valor));
  if (tipo === 'float') return Number(valor);
  return valor;
}

const PARECE_MOLANG = /[()+\-*/<>=?!&|]|\b(?:q|query|math|v|variable|t|temp)\./i;

function resolverValor(valor, propiedadDef, entidad, ctx, aleatorio) {
  if (typeof valor !== 'string') return valorFijo(propiedadDef, valor);
  if (propiedadDef?.tipo === 'enum' || (!propiedadDef && !PARECE_MOLANG.test(valor))) return valor;
  const adaptador = adaptadorMolang(ctx.avisos);
  const expr = compilarMolang(valor, adaptador);
  const molang = {
    v: new Map(), t: new Map(), avisos: adaptador, aleatorio,
    consulta(nombre, args) {
      if (nombre === 'property' && typeof args[0] === 'string') {
        const x = entidad.getProperty(args[0]);
        if (x === undefined) { avisar(ctx.avisos, `Molang: q.property('${args[0]}') sin valor en ${entidad.typeId}; supuesto 0`); return 0; }
        return typeof x === 'boolean' ? Number(x) : x;
      }
      return undefined;
    },
  };
  return valorFijo(propiedadDef, evaluar(expr, molang));
}

function aplicarGrupos(entidad, accion, lista, nombre, via) {
  if (!Array.isArray(lista) || lista.length === 0) return;
  const grupos = lista.filter((g) => typeof g === 'string');
  for (const g of grupos) {
    if (accion === 'añadir') entidad._grupos.add(g);
    else entidad._grupos.delete(g);
  }
  registrarMarca('grupo_componentes', {entidad: entidad.id, accion, grupos, evento: nombre, via});
}

function ejecutarNodo(entidad, nodo, nombre, ctx, propio, entradaRandomize = false) {
  const def = ctx.def;
  if (!nodo || typeof nodo !== 'object' || Array.isArray(nodo)) { avisar(ctx.avisos, `evento ${nombre}: entrada no soportada`); return; }
  const avisoCampo = (campo) => avisar(ctx.avisos, `evento ${nombre}: campo no soportado ${campo}`);
  for (const campo of Object.keys(nodo)) {
    if (campo === 'filters') avisar(ctx.avisos, `evento ${nombre}: campo no soportado filters (se evalúa como cierto)`);
    else if (campo === 'target') { if (nodo.target !== 'self') avisoCampo('target'); }
    else if (campo === 'weight') { if (!entradaRandomize) avisoCampo('weight (fuera de randomize)'); }
    else if (!CAMPOS_SOPORTADOS.has(campo)) avisoCampo(campo);
  }
  if (nodo.set_property && typeof nodo.set_property === 'object') {
    for (const [clave, valor] of Object.entries(nodo.set_property)) {
      const pdef = def?.propiedades && Object.hasOwn(def.propiedades, clave) ? def.propiedades[clave] : undefined;
      if (!pdef) avisar(ctx.avisos, `evento ${nombre}: propiedad ${clave} sin definición en el BP`);
      let v = resolverValor(valor, pdef, entidad, ctx, propio.aleatorio);
      if (typeof v === 'number' && !Number.isFinite(v)) {
        avisar(ctx.avisos, `evento ${nombre}: set_property ${clave} dio un número no finito; supuesto 0`);
        v = 0;
      }
      entidad._ponerPropiedad(clave, v, {via: 'evento_bp', evento: nombre});
    }
  }
  for (const [accionClave, accion] of [['remove', 'quitar'], ['add', 'añadir']]) {
    const bloque = nodo[accionClave];
    if (!bloque || typeof bloque !== 'object') continue;
    for (const c of Object.keys(bloque)) if (!CAMPOS_GRUPO.has(c)) avisoCampo(`${accionClave}.${c}`);
    aplicarGrupos(entidad, accion, bloque.component_groups, nombre, 'evento_bp');
  }
  if (Array.isArray(nodo.sequence)) for (const s of nodo.sequence) ejecutarNodo(entidad, s, nombre, ctx, propio, entradaRandomize);
  if (nodo.randomize !== undefined) {
    const lista = Array.isArray(nodo.randomize) ? nodo.randomize : [];
    if (lista.length === 0) avisar(ctx.avisos, `evento ${nombre}: randomize vacío o no es una lista`);
    else {
      const pesos = lista.map((e, i) => {
        if (typeof e?.weight === 'number' && e.weight > 0) return e.weight;
        avisar(ctx.avisos, `evento ${nombre}: randomize[${i}] sin weight válido; se usa 1`);
        return 1;
      });
      const total = pesos.reduce((a, b) => a + b, 0);
      let r = propio.aleatorio() * total;
      let elegido = lista.length - 1;
      for (let i = 0; i < lista.length; i++) { if (r < pesos[i]) { elegido = i; break; } r -= pesos[i]; }
      ejecutarNodo(entidad, lista[elegido], nombre, ctx, propio, true);
    }
  }
  if (nodo.trigger !== undefined) {
    const destino = typeof nodo.trigger === 'string' ? nodo.trigger : nodo.trigger?.event;
    if (typeof destino !== 'string' || !destino) avisar(ctx.avisos, `evento ${nombre}: trigger sin nombre de evento`);
    else {
      if (typeof nodo.trigger === 'object' && nodo.trigger.target !== undefined && nodo.trigger.target !== 'self') avisoCampo('trigger.target');
      encadenar(entidad, destino, nombre, ctx);
    }
  }
  for (const campo of ['queue_command', 'run_command']) {
    if (nodo[campo] === undefined) continue;
    const c = nodo[campo]?.command;
    const comandos = (Array.isArray(c) ? c : [c]).filter((x) => typeof x === 'string');
    if (comandos.length === 0) { avisar(ctx.avisos, `evento ${nombre}: ${campo} sin comandos`); continue; }
    if (comandos.length > MAX_COMANDOS_POR_EVENTO) avisar(ctx.avisos, `evento ${nombre}: más de ${MAX_COMANDOS_POR_EVENTO} comandos; se recorta`);
    for (const cmd of comandos.slice(0, MAX_COMANDOS_POR_EVENTO)) {
      try { entidad.runCommand(cmd); } catch (e) { avisar(ctx.avisos, `evento ${nombre}: el comando falló (${e?.message ?? e})`); }
    }
  }
}

/** Evento propio de la definición (no heredado de Object.prototype). */
export function tieneEvento(def, nombre) { return Boolean(def?.eventos) && Object.hasOwn(def.eventos, nombre); }

function encadenar(entidad, destino, origen, ctx) {
  if ((ctx.profundidad ?? 0) + 1 > PROFUNDIDAD_MAXIMA) {
    avisar(ctx.avisos, `evento ${origen}: trigger ${destino} supera la profundidad ${PROFUNDIDAD_MAXIMA}; se corta`);
    return;
  }
  if (!tieneEvento(ctx.def, destino)) { avisar(ctx.avisos, `evento ${origen}: trigger a un evento inexistente ${destino}`); return; }
  registrarMarca('evento', {entidad: entidad.id, evento: destino, origen: 'bp'});
  ejecutarEventoBp(entidad, destino, {...ctx, profundidad: (ctx.profundidad ?? 0) + 1});
}

/** Interpreta el evento `nombre` del JSON de entidad sobre `entidad`. No lanza por contenido del BP. */
export function ejecutarEventoBp(entidad, nombre, ctx = {}) {
  const def = ctx.def ?? estado.defs.get(entidad.typeId);
  const semilla = ctx.semilla ?? estado.semilla;
  const completo = {...ctx, def, semilla, profundidad: ctx.profundidad ?? 0};
  const nodo = tieneEvento(def, nombre) ? def.eventos[nombre] : undefined;
  if (nodo === undefined) { avisar(ctx.avisos, `entidad sin evento ${nombre} en ${entidad.typeId}`); return; }
  ejecutarNodo(entidad, nodo, nombre, completo, {aleatorio: aleatorioDe(semilla)});
}

/**
 * Lo que ocurre al nacer la entidad: interpreta `minecraft:entity_spawned` con el mismo intérprete que
 * `triggerEvent` (marca `evento {origen: 'bp'}`, propiedades, grupos, `randomize`, `trigger`, comandos).
 * Sin ese evento en la definición no hace nada. Devuelve `true` si lo interpretó.
 */
export function ejecutarSpawnBp(entidad, ctx = {}) {
  const def = ctx.def ?? estado.defs.get(entidad.typeId);
  if (!tieneEvento(def, 'minecraft:entity_spawned')) return false;
  registrarMarca('evento', {entidad: entidad.id, evento: 'minecraft:entity_spawned', origen: 'bp'});
  ejecutarEventoBp(entidad, 'minecraft:entity_spawned', {...ctx, def});
  return true;
}
