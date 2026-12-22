// Mundo simulado para scripts reales: Entity, Dimension, Block, enumeraciones y el registro de
// entidades y dimensiones. Isomorfo (sin imports de node:*). No importa `server.js`: este lo conecta
// con `conectarMundo` (emisor de eventos de mundo y creación de jugadores) para evitar un ciclo.
import {sim} from './nucleo.js';
import {crearNoSimulado, crearModuloSeguro} from './no_simulado.js';
import {registrarMarca} from './marcas.js';
import {ejecutarComando, ejecutarComandoAsync} from './comandos.js';
import {definicionBp, propiedadesPorDefecto, ejecutarEventoBp, ejecutarSpawnBp, tieneEvento, avisarBp} from './eventos_bp.js';

// Valores de las definiciones de tipos de @minecraft/server 2.12.0 (node_modules/@minecraft/server/index.d.ts).
export const EasingType = crearModuloSeguro(Object.freeze(Object.fromEntries(
  ['InBack', 'InBounce', 'InCirc', 'InCubic', 'InElastic', 'InExpo', 'InOutBack', 'InOutBounce', 'InOutCirc',
    'InOutCubic', 'InOutElastic', 'InOutExpo', 'InOutQuad', 'InOutQuart', 'InOutQuint', 'InOutSine', 'InQuad',
    'InQuart', 'InQuint', 'InSine', 'Linear', 'OutBack', 'OutBounce', 'OutCirc', 'OutCubic', 'OutElastic',
    'OutExpo', 'OutQuad', 'OutQuart', 'OutQuint', 'OutSine', 'Spring'].map((k) => [k, k]))), 'server.EasingType');
export const InputButton = crearModuloSeguro(Object.freeze({Jump: 'Jump', Sneak: 'Sneak'}), 'server.InputButton');
export const ButtonState = crearModuloSeguro(Object.freeze({Pressed: 'Pressed', Released: 'Released'}), 'server.ButtonState');
export const InputPermissionCategory = crearModuloSeguro(Object.freeze({
  Camera: 1, Movement: 2, LateralMovement: 4, Sneak: 5, Jump: 6, Mount: 7, Dismount: 8,
  MoveForward: 9, MoveBackward: 10, MoveLeft: 11, MoveRight: 12,
}), 'server.InputPermissionCategory');
export const EntitySwingSource = crearModuloSeguro(Object.freeze({
  Attack: 'Attack', Build: 'Build', DropItem: 'DropItem', Event: 'Event', Interact: 'Interact',
  Mine: 'Mine', None: 'None', ThrowItem: 'ThrowItem', UseItem: 'UseItem',
}), 'server.EntitySwingSource');

const DISTANCIA_RAYO_DEFECTO = 16;
const ALTURA_OJOS = 1.62;

/** Copia JSON de unas opciones: sin funciones ni `undefined`, y con entidades/jugadores sustituidos por su id. */
export function aJson(valor, profundidad = 0) {
  if (valor === null || ['string', 'boolean'].includes(typeof valor)) return valor;
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== 'object' || profundidad > 6) return undefined;
  if (valor instanceof Entity) return valor.id;
  if (Array.isArray(valor)) return valor.map((v) => aJson(v, profundidad + 1) ?? null);
  const salida = {};
  for (const [k, v] of Object.entries(valor)) {
    const j = aJson(v, profundidad + 1);
    if (j !== undefined) salida[k] = j;
  }
  return salida;
}

let enlace = {emitir: () => {}, crearJugador: undefined};
/** `server.js` aporta cómo emitir un evento de mundo y cómo crear un jugador. */
export function conectarMundo(opciones) { enlace = {...enlace, ...opciones}; }

function estadoMundo() {
  if (!sim.mundo) sim.mundo = {entidades: new Map(), dimensiones: new Map()};
  return sim.mundo;
}

/** Vector `{x, y, z}` desde un arreglo o un objeto; lanza si algo no es un número finito. */
export function vec3(v, nombre = 'posición') {
  const [x, y, z] = Array.isArray(v) ? v : [v?.x, v?.y, v?.z];
  if (![x, y, z].every((n) => typeof n === 'number' && Number.isFinite(n))) throw new TypeError(`${nombre} inválida: se esperan tres números finitos`);
  return {x, y, z};
}

export function idDimension(id = 'minecraft:overworld') {
  const s = String(id);
  return s.includes(':') ? s : `minecraft:${s}`;
}

// --- Bloques y dimensiones ---

export class Block {
  constructor(dimension, x, y, z, typeId) {
    this.dimension = dimension;
    this.x = x; this.y = y; this.z = z;
    this.typeId = typeId;
  }
  get location() { return {x: this.x, y: this.y, z: this.z}; }
  get isAir() { return this.typeId === 'minecraft:air'; }
  get isLiquid() { return false; }
  get isSolid() { return !this.isAir; }
  get isValid() { return true; }
}

function cajaNormalizada(caja, id) {
  if (!Array.isArray(caja) || caja.length !== 6 || !caja.every((n) => Number.isFinite(n))) throw new TypeError('bloques: `caja` debe ser [x0,y0,z0,x1,y1,z1]');
  const [x0, y0, z0, x1, y1, z1] = caja.map(Math.floor);
  return {min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)], id: String(id)};
}

function dentro(caja, x, y, z) {
  return x >= caja.min[0] && x <= caja.max[0] && y >= caja.min[1] && y <= caja.max[1] && z >= caja.min[2] && z <= caja.max[2];
}

function distanciaA(origen, p) {
  return Math.hypot(p.x - origen.x, p.y - origen.y, p.z - origen.z);
}

/** Filtros de consulta `{location, maxDistance, minDistance}` comunes; los que no se simulan avisan. */
function filtrarPorDistancia(lista, opciones, api) {
  let r = lista;
  if (opciones.location !== undefined) {
    const o = vec3(opciones.location, 'location');
    if (opciones.maxDistance !== undefined) r = r.filter((e) => distanciaA(o, e.location) <= opciones.maxDistance);
    if (opciones.minDistance !== undefined) r = r.filter((e) => distanciaA(o, e.location) >= opciones.minDistance);
  } else if (opciones.maxDistance !== undefined || opciones.minDistance !== undefined) {
    crearNoSimulado(`${api} (maxDistance/minDistance sin location)`);
  }
  return r;
}

function avisarOpcionesNoSimuladas(opciones, soportadas, api) {
  for (const k of Object.keys(opciones)) {
    if (!soportadas.includes(k) && opciones[k] !== undefined) crearNoSimulado(`${api}({${k}})`);
  }
}

export class Dimension {
  constructor(id, {bloques = [], chunksCargados = true} = {}) {
    this.id = idDimension(id);
    this._cajas = bloques.map((b) => cajaNormalizada(b.caja, b.id));
    this._chunksCargados = chunksCargados !== false;
  }
  get isValid() { return true; }
  getPlayers(opciones = {}) {
    avisarOpcionesNoSimuladas(opciones, ['location', 'maxDistance', 'minDistance', 'name'], 'server.Dimension.getPlayers');
    let r = [...sim.players.values()].filter((p) => p.dimension.id === this.id);
    if (opciones.name !== undefined) r = r.filter((p) => p.name === opciones.name);
    return filtrarPorDistancia(r, opciones, 'server.Dimension.getPlayers');
  }
  getEntities(opciones = {}) {
    avisarOpcionesNoSimuladas(opciones, ['type', 'tags', 'location', 'maxDistance', 'minDistance'], 'server.Dimension.getEntities');
    let r = [...estadoMundo().entidades.values(), ...sim.players.values()].filter((e) => e.dimension.id === this.id);
    if (opciones.type !== undefined) r = r.filter((e) => e.typeId === opciones.type);
    if (opciones.tags !== undefined) r = r.filter((e) => opciones.tags.every((t) => e.hasTag(t)));
    return filtrarPorDistancia(r, opciones, 'server.Dimension.getEntities');
  }
  isChunkLoaded(pos) { vec3(pos); return this._chunksCargados; }
  getBlock(pos) {
    const {x, y, z} = vec3(pos);
    if (!this._chunksCargados) return undefined;
    const [bx, by, bz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    return crearModuloSeguro(new Block(this, bx, by, bz, this._tipoEn(bx, by, bz)), 'server.Block');
  }
  _tipoEn(x, y, z) {
    for (let i = this._cajas.length - 1; i >= 0; i--) if (dentro(this._cajas[i], x, y, z)) return this._cajas[i].id;
    return 'minecraft:air';
  }
  /** Primer cruce de celdas de la cuadrícula. El simulador solo representa cubos completos. */
  getBlockFromRay(origen, direccion, opciones = {}) {
    avisarOpcionesNoSimuladas(opciones, ['maxDistance'], 'server.Dimension.getBlockFromRay');
    const o = vec3(origen, 'origen');
    const d = vec3(direccion, 'dirección');
    const largo = Math.hypot(d.x, d.y, d.z);
    const maxDistancia = opciones.maxDistance ?? DISTANCIA_RAYO_DEFECTO;
    if (!largo || !Number.isFinite(largo) || !this._chunksCargados || !this._cajas.length
      || !Number.isFinite(maxDistancia) || maxDistancia < 0) return undefined;
    const p = [o.x, o.y, o.z];
    const u = [d.x, d.y, d.z].map((v) => v / largo);
    const celda = p.map(Math.floor);
    const paso = u.map(Math.sign);
    const borde = (i) => paso[i] === 0 ? Infinity : (celda[i] + (paso[i] > 0 ? 1 : 0) - p[i]) / u[i];
    const proximo = [borde(0), borde(1), borde(2)];
    let cara = 'Up'; // Si el origen está dentro de un sólido se conserva la convención del simulador.
    let t = 0;
    while (t <= maxDistancia) {
      const tipo = this._tipoEn(...celda);
      if (tipo !== 'minecraft:air') {
        const local = (i) => Math.max(0, Math.min(1, p[i] + u[i] * t - celda[i]));
        const faceLocation = {x: local(0), y: local(1), z: local(2)};
        return {block: crearModuloSeguro(new Block(this, ...celda, tipo), 'server.Block'), face: cara, faceLocation};
      }
      t = Math.min(...proximo);
      if (t > maxDistancia) break;
      // Una arista avanza por ambos ejes. Las celdas que solo se tocan en un punto quedan fuera.
      const eje = proximo.indexOf(t);
      cara = (paso[eje] > 0 ? ['West', 'Down', 'North'] : ['East', 'Up', 'South'])[eje];
      for (let i = 0; i < 3; i++) {
        if (proximo[i] !== t) continue;
        celda[i] += paso[i];
        if (!Number.isSafeInteger(celda[i])) return undefined;
        proximo[i] = borde(i);
      }
    }
    return undefined;
  }
  playSound(id, ubicacion, opciones) {
    const o = opciones || {};
    registrarMarca('sonido', {dimension: this.id, id: String(id), ubicacion: vec3(ubicacion, 'ubicación'), volumen: o.volume ?? 1, tono: o.pitch ?? 1});
  }
  runCommand(texto) { return ejecutarComando(texto, this); }
  runCommandAsync(texto) { return ejecutarComandoAsync(texto, this); }
  spawnParticle(id, pos, molangVariables) {
    if (molangVariables !== undefined) crearNoSimulado('server.Dimension.spawnParticle(molangVariables)');
    registrarMarca('particula', {dimension: this.id, id: String(id), ubicacion: vec3(pos)});
  }
}

/** Crea (o reemplaza) la dimensión registrada con ese id. */
export function crearDimension(id, opciones = {}) {
  const d = crearModuloSeguro(new Dimension(id, opciones), 'server.Dimension');
  estadoMundo().dimensiones.set(d.id, d);
  return d;
}

/** La dimensión registrada con ese id; si no existe se crea vacía (aire, chunks cargados). */
export function obtenerDimension(id = 'minecraft:overworld') {
  return estadoMundo().dimensiones.get(idDimension(id)) ?? crearDimension(id);
}

// --- Entidades ---

export class Entity {
  constructor({id, tipo, posicion = [0, 0, 0], rotacion = [0, 0], propiedades = {}, dinamicas = {}, dimension, vida, etiquetas = []} = {}) {
    this.id = id;
    this.typeId = tipo;
    this.isValid = true;
    this._muriendo = false; // guarda de re-entrada de matarEntidad
    this._eliminada = false; // true tras `matar`/muerte: distingue "eliminada" de "aún no ha aparecido"
    this.dimension = dimension && typeof dimension === 'object' ? dimension : obtenerDimension(dimension);
    this._pos = vec3(posicion);
    const [rx = 0, ry = 0] = Array.isArray(rotacion) ? rotacion : [rotacion?.x, rotacion?.y];
    this._rot = {x: rx, y: ry};
    this._vel = {x: 0, y: 0, z: 0};
    this._propiedades = new Map(Object.entries({...propiedadesPorDefecto(tipo), ...propiedades}));
    this._grupos = new Set(); // los grupos iniciales salen de `minecraft:entity_spawned` (ver `iniciarEntidadBp`)
    this._props = new Map(Object.entries(dinamicas));
    this._etiquetas = new Set(etiquetas);
    const maximo = vida ?? 20;
    this._salud = crearModuloSeguro({
      currentValue: maximo, effectiveMax: maximo, effectiveMin: 0, defaultValue: maximo,
      setCurrentValue(n) {
        if (typeof n !== 'number' || Number.isNaN(n)) throw new TypeError('setCurrentValue: se espera un número');
        this.currentValue = Math.min(Math.max(n, 0), this.effectiveMax);
        return true;
      },
    }, 'server.EntityHealthComponent');
  }
  get location() { return {...this._pos}; }
  getRotation() { return {...this._rot}; }
  setRotation(rot) {
    if (!rot || !Number.isFinite(rot.x) || !Number.isFinite(rot.y)) throw new TypeError('setRotation: se espera {x, y} finitos');
    this._rot = {x: rot.x, y: rot.y};
  }
  getVelocity() { return {...this._vel}; }
  clearVelocity() { this._vel = {x: 0, y: 0, z: 0}; }
  getViewDirection() {
    const yaw = this._rot.y * Math.PI / 180;
    const pitch = this._rot.x * Math.PI / 180;
    return {x: -Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch)};
  }
  getProperty(clave) { return this._propiedades.get(clave); }
  setProperty(clave, valor) { this._ponerPropiedad(clave, valor); }
  /** Guarda la propiedad y deja la marca; `extra` (`via`, `evento`) lo pone el intérprete de eventos del BP. */
  _ponerPropiedad(clave, valor, extra = {}) {
    this._propiedades.set(clave, valor);
    registrarMarca('propiedad', {entidad: this.id, clave: String(clave), valor: aJson(valor) ?? null, ...extra});
  }
  playAnimation(nombre, opciones = {}) { this._reproducirAnimacion(nombre, opciones); }
  /** `extra` (`via`) lo pone el intérprete de comandos. */
  _reproducirAnimacion(nombre, opciones = {}, extra = {}) {
    const marca = {entidad: this.id, nombre: String(nombre), ...extra};
    if (opciones.controller !== undefined) marca.controlador = String(opciones.controller);
    if (opciones.nextState !== undefined) marca.nextState = String(opciones.nextState);
    if (opciones.blendOutTime !== undefined) marca.blendOutTime = opciones.blendOutTime;
    if (opciones.stopExpression !== undefined) marca.stopExpression = String(opciones.stopExpression);
    if (opciones.players !== undefined) marca.jugadores = [...opciones.players].map((j) => j && j.id);
    registrarMarca('animacion', marca);
  }
  addTag(nombre) { return this._etiqueta('añadir', nombre); }
  removeTag(nombre) { return this._etiqueta('quitar', nombre); }
  _etiqueta(accion, nombre, extra = {}) {
    const n = String(nombre);
    const cambio = accion === 'añadir' ? !this._etiquetas.has(n) : this._etiquetas.has(n);
    if (accion === 'añadir') this._etiquetas.add(n); else this._etiquetas.delete(n);
    registrarMarca('etiqueta', {entidad: this.id, accion, nombre: n, ...extra});
    return cambio;
  }
  runCommand(texto) { return ejecutarComando(texto, this); }
  runCommandAsync(texto) { return ejecutarComandoAsync(texto, this); }
  getDynamicProperty(clave) { return this._props.get(clave); }
  setDynamicProperty(clave, valor) {
    if (valor === undefined) this._props.delete(clave);
    else this._props.set(clave, valor);
  }
  getDynamicPropertyIds() { return [...this._props.keys()]; }
  hasTag(nombre) { return this._etiquetas.has(nombre); }
  getTags() { return [...this._etiquetas]; }
  getComponent(id) {
    if (id === 'minecraft:health') return this._salud;
    if (id === 'minecraft:riding') return undefined;
    return crearNoSimulado(`server.Entity.getComponent(${id})`);
  }
  triggerEvent(eventId) { this._dispararEvento(eventId, 'api'); }
  /** Daño como número, sin armadura ni resistencia; devuelve `false` si un suscriptor `before` lo cancela. */
  applyDamage(cantidad, opciones = {}) {
    return herirEntidad(this, cantidad, {causa: opciones?.cause, atacante: opciones?.damagingEntity});
  }
  /** `origen`: `api` (llamada del script) o `comando` (`event entity …`). */
  _dispararEvento(eventId, origen) {
    const nombre = String(eventId);
    const def = definicionBp(this.typeId);
    if (def && !tieneEvento(def, nombre)) {
      avisarBp(`evento inexistente ${nombre} en ${this.typeId}`); // sin marca `evento`: no se disparó nada
      throw new Error(`event not found: ${nombre}`);
    }
    registrarMarca('evento', {entidad: this.id, evento: nombre, origen, ...(origen === 'comando' ? {via: 'comando'} : {})});
    if (!def) avisarBp(`entidad sin definición de BP: ${this.typeId}`);
    else ejecutarEventoBp(this, nombre, {def});
    enlace.emitir('dataDrivenEntityTrigger', {entity: this, eventId: nombre, modifiers: []});
  }
  /** Elimina la entidad y emite `entityRemove` una sola vez (también si la llama un script directamente). */
  remove() {
    if (this._eliminada) return;
    this.isValid = false;
    this._eliminada = true;
    estadoMundo().entidades.delete(this.id);
    enlace.emitir('entityRemove', cargaEvento({removedEntityId: this.id, typeId: this.typeId}, 'EntityRemoveAfterEvent'));
  }
}

// --- Daño y muerte (usados por `Entity.applyDamage` y por las acciones `herir`/`matar`) ---

/** Carga útil de un evento de mundo: módulo seguro (un miembro ausente es un "no simulado"). */
export function cargaEvento(datos, nombre) {
  return crearModuloSeguro(datos, `server.${nombre}`);
}

function origenDano(causa, atacante) {
  const fuente = {cause: String(causa ?? 'entityAttack')};
  if (atacante !== undefined) fuente.damagingEntity = atacante;
  return cargaEvento(fuente, 'EntityDamageSource');
}

/**
 * `beforeEvents.entityHurt` (cancelable), baja `minecraft:health` (mínimo 0), `afterEvents.entityHurt` y,
 * al llegar a 0, `matarEntidad`. Lanza si la entidad no es válida o el daño no es un número finito ≥ 0.
 * Un suscriptor `before` puede cambiar `damage`.
 */
export function herirEntidad(entidad, danio, {causa, atacante} = {}) {
  if (!entidad || entidad.isValid === false) throw new Error('herir: la entidad no es válida');
  if (typeof danio !== 'number' || !Number.isFinite(danio) || danio < 0) throw new RangeError(`herir: el daño debe ser un número finito ≥ 0 (recibido ${String(danio)})`);
  const fuente = origenDano(causa, atacante);
  const antes = {hurtEntity: entidad, damageSource: fuente, damage: danio, cancel: false};
  enlace.emitir('entityHurt', cargaEvento(antes, 'EntityHurtBeforeEvent'), 'beforeEvents');
  if (antes.cancel === true) return false;
  const valido = typeof antes.damage === 'number' && Number.isFinite(antes.damage) && antes.damage >= 0;
  const aplicado = valido ? antes.damage : danio;
  if (!valido) avisarBp(`un suscriptor de beforeEvents.entityHurt dejó un daño no válido (${String(antes.damage)}); se usa el daño original ${danio}`);
  else if (aplicado !== danio) avisarBp(`un suscriptor de beforeEvents.entityHurt cambió el daño de ${danio} a ${aplicado}; se aplica el cambio`);
  const salud = entidad.getComponent('minecraft:health');
  salud.currentValue = Math.max(0, salud.currentValue - aplicado);
  enlace.emitir('entityHurt', cargaEvento({hurtEntity: entidad, damage: aplicado, damageSource: fuente}, 'EntityHurtAfterEvent'));
  // Un suscriptor del after puede haber matado o eliminado ya a la entidad: no se mata dos veces.
  if (salud.currentValue <= 0 && entidad.isValid !== false && !entidad._muriendo) matarEntidad(entidad, fuente);
  return true;
}

/**
 * `afterEvents.entityDie`, la entidad deja de ser válida y `afterEvents.entityRemove`. Un jugador solo emite
 * `entityDie` (reaparece: no se elimina). Lanza si la entidad ya no es válida.
 */
export function matarEntidad(entidad, fuente) {
  if (!entidad || entidad.isValid === false) throw new Error('matar: la entidad no es válida');
  if (entidad._muriendo) return; // re-entrada (un suscriptor de entityDie volvió a matar): no-op
  const damageSource = fuente ?? origenDano();
  entidad._muriendo = true;
  try {
    if (entidad.typeId === 'minecraft:player') avisarBp('matar sobre un jugador solo emite entityDie: el jugador no se elimina del mundo');
    enlace.emitir('entityDie', cargaEvento({deadEntity: entidad, damageSource}, 'EntityDieAfterEvent'));
    if (entidad.typeId !== 'minecraft:player') entidad.remove(); // no-op si un suscriptor ya la eliminó (remove emitió entityRemove)
  } finally { entidad._muriendo = false; }
}

/** Crea una entidad y la registra en el mundo (`world.getEntity`). */
export function crearEntidad(opciones) {
  const e = crearModuloSeguro(new Entity(opciones), 'server.Entity');
  estadoMundo().entidades.set(e.id, e);
  return e;
}

/** Entidad del mundo por id (también jugadores). */
export function buscarEntidad(id) {
  return estadoMundo().entidades.get(id) ?? sim.players.get(id);
}

// --- Estado inicial del bloque `script.mundo` ---

/**
 * Crea dimensión, jugadores y entidades. Un jugador con `entra_tick > 0` se crea al llegar ese tick
 * (emite `playerSpawn` y deja la marca `jugador {accion: 'entra'}`) y entra en el `Map` devuelto entonces.
 * Una entidad con `aparece: true` se crea pero no está en el mundo hasta `colocarEntidad` (isValid false).
 */
export function registrarMundo({dimension = 'minecraft:overworld', jugadores = [], entidades = [], bloques = [], chunksCargados = true} = {}) {
  const dim = crearDimension(dimension, {bloques, chunksCargados});
  const mapaJugadores = new Map();
  const mapaEntidades = new Map();
  for (const j of jugadores) {
    const crear = () => {
      const p = enlace.crearJugador({
        id: j.id, name: j.nombre ?? j.id, dimension: dim.id, posicion: j.posicion, modo: j.modo, vida: j.vida,
        enSuelo: j.en_suelo, velocidad: j.velocidad, propiedadesEntidad: j.propiedades,
      });
      mapaJugadores.set(j.id, p);
      return p;
    };
    if (j.entra_tick > 0) {
      sim.programar(() => {
        const p = crear();
        registrarMarca('jugador', {accion: 'entra', jugador: p.id});
        enlace.emitir('playerSpawn', {player: p, initialSpawn: true});
      }, j.entra_tick);
    } else crear();
  }
  for (const e of entidades) {
    if (mapaEntidades.has(e.id)) throw new Error(`entidad duplicada: ${e.id}`);
    const ent = crearEntidad({
      id: e.id, tipo: e.tipo, posicion: e.posicion, rotacion: e.rotacion, propiedades: e.propiedades, dimension: dim,
      vida: e.vida, etiquetas: e.etiquetas,
    });
    mapaEntidades.set(e.id, ent);
    if (e.aparece) { estadoMundo().entidades.delete(e.id); ent.isValid = false; }
  }
  // Mapa completo antes de interpretar `entity_spawned` (sus comandos pueden apuntar a otras entidades). Las
  // `propiedades` del escenario mandan sobre lo que ponga `entity_spawned`: se reaplican después (con marca si cambian).
  for (const e of entidades) {
    if (e.aparece) continue;
    const ent = mapaEntidades.get(e.id);
    iniciarEntidadBp(ent, false);
    for (const [k, v] of Object.entries(e.propiedades ?? {})) {
      if (!Object.is(ent.getProperty(k), v)) ent._ponerPropiedad(k, v, {via: 'escenario'});
    }
  }
  return {jugadores: mapaJugadores, entidades: mapaEntidades};
}

/**
 * Interpreta `minecraft:entity_spawned` de la entidad (propiedades, grupos, `randomize`, `trigger`, comandos),
 * con marcas, y si `emitir` emite `dataDrivenEntityTrigger`. `registrarMundo` lo llama para las entidades
 * que ya existen; `colocarEntidad` (acción `aparecer`) para las que nacen durante el escenario.
 */
export function iniciarEntidadBp(entidad, emitir = true) {
  if (!ejecutarSpawnBp(entidad)) return;
  if (emitir) enlace.emitir('dataDrivenEntityTrigger', {entity: entidad, eventId: 'minecraft:entity_spawned', modifiers: []});
}

/** Pone en el mundo una entidad creada con `aparece: true` y la inicia (`entity_spawned`). */
export function colocarEntidad(entidad) {
  entidad.isValid = true;
  estadoMundo().entidades.set(entidad.id, entidad);
  iniciarEntidadBp(entidad);
}
