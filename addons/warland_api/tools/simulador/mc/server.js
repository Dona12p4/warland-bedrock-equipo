// @minecraft/server simulado mínimo (versión de API 2.12.0). Isomorfo: sin APIs de Node ni DOM.
// Lo no simulado que el código real use se añade a mano como `crearNoSimulado('server.X')`
// (la prueba estática de tests/sim_server.test.js detecta los imports ausentes antes de ejecutar).
import {sim, crearBus} from './nucleo.js';
import {crearNoSimulado, crearModuloSeguro, INTROSPECCION} from './no_simulado.js';
import {registrarMarca} from './marcas.js';
import {
  Entity, Dimension, Block, EasingType, InputButton, ButtonState, InputPermissionCategory, EntitySwingSource,
  conectarMundo, aJson, crearEntidad, crearDimension, obtenerDimension, buscarEntidad, registrarMundo, colocarEntidad, iniciarEntidadBp,
} from './mundo.js';
import {conectarComandos} from './comandos.js';
import {configurarEntidadesBp, indexarEntidadesBp, ejecutarEventoBp} from './eventos_bp.js';

export {configurarEntidadesBp, indexarEntidadesBp, ejecutarEventoBp};
export {
  Entity, Dimension, Block, EasingType, InputButton, ButtonState, InputPermissionCategory, EntitySwingSource,
  crearEntidad, crearDimension, registrarMundo, colocarEntidad, iniciarEntidadBp,
};

export const ScriptEventSource = Object.freeze({Block: 'Block', Entity: 'Entity', NPCDialogue: 'NPCDialogue', Server: 'Server'});
export const GameMode = Object.freeze({Adventure: 'Adventure', Creative: 'Creative', Spectator: 'Spectator', Survival: 'Survival'});
export const EquipmentSlot = Object.freeze({Chest: 'Chest', Feet: 'Feet', Head: 'Head', Legs: 'Legs', Mainhand: 'Mainhand', Offhand: 'Offhand'});
export const CommandPermissionLevel = Object.freeze({Any: 0, GameDirectors: 1, Admin: 2, Host: 3, Owner: 4});
export const ItemLockMode = Object.freeze({inventory: 'inventory', none: 'none', slot: 'slot'});
export const PlayerPermissionLevel = Object.freeze({Visitor: 0, Member: 1, Operator: 2, Custom: 3});

/** Permutación de bloque mínima (API 2.12.0): `resolve` + lectura y derivación de estados; no hay catálogo de bloques. */
export class BlockPermutation {
  #estados;
  constructor(tipo, estados) {
    this.type = Object.freeze({id: tipo});
    this.#estados = Object.freeze({...estados});
  }
  static resolve(tipo, estados = {}) { return new BlockPermutation(String(tipo), estados); }
  getAllStates() { return {...this.#estados}; }
  getState(nombre) { return this.#estados[nombre]; }
  withState(nombre, valor) { return new BlockPermutation(this.type.id, {...this.#estados, [nombre]: valor}); }
  getTags() { return []; }
  hasTag() { return false; }
  matches(tipo, estados) {
    return this.type.id === tipo && Object.entries(estados ?? {}).every(([k, v]) => this.#estados[k] === v);
  }
}

/** Eventos que el simulador realmente emite; suscribirse a otro deja un rastro "no simulado". */
const EMITIDOS = {
  'world.afterEvents': new Set(['playerLeave', 'playerSpawn', 'dataDrivenEntityTrigger', 'entitySpawn', 'entityLoad',
    'entityHurt', 'entityDie', 'entityRemove', 'playerSwingStart', 'playerInteractWithEntity', 'playerInteractWithBlock',
    'itemUse', 'worldLoad']),
  'world.beforeEvents': new Set(['entityHurt', 'itemUse']),
  'system.afterEvents': new Set(['scriptEventReceive']),
  'system.beforeEvents': new Set(['startup']),
};

/** Buses con nombre creados bajo demanda: `afterEvents.cualquierEvento.subscribe(fn)`. */
function crearGrupoDeBuses(prefijo, fabrica = () => crearBus()) {
  const buses = new Map();
  return new Proxy({}, {
    get(_t, clave) {
      if (typeof clave === 'symbol' || clave === 'then' || clave === 'toJSON') return undefined;
      if (!buses.has(clave)) {
        const bus = fabrica(clave);
        if (!EMITIDOS[prefijo].has(clave)) {
          const base = bus.subscribe;
          let avisado = false;
          bus.subscribe = (fn) => {
            if (!avisado) {
              avisado = true;
              crearNoSimulado(`${prefijo}.${clave} (suscripción sin emisor)`);
            }
            return base(fn);
          };
        }
        buses.set(clave, bus);
      }
      return buses.get(clave);
    },
  });
}

// --- Inventario y objetos ---

export class ItemStack {
  constructor(tipo, cantidad = 1) {
    this.typeId = typeof tipo === 'string' ? tipo : String(tipo && tipo.id);
    this.amount = cantidad;
    this.nameTag = undefined;
    this._lore = [];
  }
  get maxAmount() { return 64; }
  getLore() { return this._lore.map((x) => typeof x === 'string' ? x : x.text ?? x.translate ?? ''); }
  getRawLore() { return this._lore.map((x) => typeof x === 'string' ? {text: x} : JSON.parse(JSON.stringify(x))); }
  setLore(lore) { this._lore = lore ? JSON.parse(JSON.stringify(lore)) : []; }
  clone() {
    const c = new ItemStack(this.typeId, this.amount);
    c.nameTag = this.nameTag;
    c.setLore(this._lore);
    return c;
  }
}

// Referencia a la posición. Leer el objeto entrega una copia, escribir actualiza el inventario.
function crearRanura(ranuras, i, vigente) {
  if (!Number.isInteger(i) || i < 0 || i >= ranuras.length) throw new RangeError('Ranura fuera del inventario');
  const leer = () => {
    if (!vigente()) throw new Error('Ranura no válida');
    return ranuras[i];
  };
  const exigir = () => {
    const obj = leer();
    if (!obj) throw new Error('Ranura vacía');
    return obj;
  };
  return crearModuloSeguro({
    get isValid() { return vigente(); },
    hasItem() { return leer() !== undefined; },
    getItem() { return leer()?.clone(); },
    setItem(obj) { leer(); ranuras[i] = obj?.clone(); },
    get typeId() { return exigir().typeId; },
    get amount() { return exigir().amount; },
    set amount(n) {
      const obj = exigir();
      if (!Number.isInteger(n) || n < 1) throw new RangeError('Cantidad inválida');
      obj.amount = Math.min(n, obj.maxAmount);
    },
    get nameTag() { return exigir().nameTag; },
    set nameTag(nombre) { exigir().nameTag = nombre; },
    getLore() { return exigir().getLore(); },
    getRawLore() { return exigir().getRawLore(); },
    setLore(lineas) { exigir().setLore(lineas); },
  }, 'server.ContainerSlot');
}

function crearContenedor(tamano = 36, vigente = () => true) {
  const ranuras = new Array(tamano).fill(undefined);
  return {
    get size() { return tamano; },
    get emptySlotsCount() { return ranuras.filter((r) => !r).length; },
    getSlot(i) { return crearRanura(ranuras, i, vigente); },
    getItem(i) { return ranuras[i]; },
    setItem(i, item) { ranuras[i] = item; },
    addItem(item) {
      const i = ranuras.findIndex((r) => !r);
      if (i < 0) return item;
      ranuras[i] = item;
      return undefined;
    },
    clearAll() { ranuras.fill(undefined); },
  };
}

// --- Jugadores ---

const jugadoresCreados = new Set();

export class Player extends Entity {
  constructor({id, name, dimension, propiedades, inventario, posicion, rotacion, modo, vida, enSuelo, velocidad, propiedadesEntidad} = {}) {
    super({id, tipo: 'minecraft:player', posicion: posicion ?? [0, 0, 0], rotacion, dimension: dimension || 'minecraft:overworld',
      propiedades: propiedadesEntidad, dinamicas: propiedades, vida});
    this.name = name;
    this._modo = modo ?? GameMode.Survival;
    this._enSuelo = enSuelo ?? true;
    if (velocidad) this._vel = {x: velocidad[0], y: velocidad[1], z: velocidad[2]};
    this._ranuraActiva = 0;
    this._inventario = {typeId: 'minecraft:inventory', container: crearContenedor(36, () => this.isValid)};
    for (const item of inventario || []) this._inventario.container.addItem(item);
    this.onScreenDisplay = {
      setActionBar: (texto) => { sim.registrar('actionbar', {jugador: this.name, texto: String(texto)}); },
    };
    const cerrados = new Set();
    this.inputPermissions = crearModuloSeguro({
      setPermissionCategory: (categoria, habilitado) => { if (habilitado) cerrados.delete(categoria); else cerrados.add(categoria); },
      isPermissionCategoryEnabled: (categoria) => !cerrados.has(categoria),
    }, 'server.Player.inputPermissions');
    this.inputInfo = crearModuloSeguro({getButtonState: () => ButtonState.Released}, 'server.Player.inputInfo');
    this.camera = crearModuloSeguro({
      setCamera: (preset, opciones = {}) => { this._camaraSet(preset, opciones); },
      clear: () => { this._camaraClear(); },
      fade: (opciones) => { this._camaraFade(opciones); },
    }, 'server.Player.camera');
  }
  get selectedSlotIndex() { return this._ranuraActiva; }
  set selectedSlotIndex(i) {
    if (!Number.isInteger(i) || i < 0 || i > 8) throw new RangeError('Selecciona una ranura entre 0 y 8');
    this._ranuraActiva = i;
  }
  /** `extra` (`via`) lo pone el intérprete de comandos. */
  _camaraSet(preset, opciones, extra = {}) {
    const {location, facingLocation, easeOptions, ...resto} = opciones || {};
    const marca = {jugador: this.id, accion: 'set', preset: String(preset), ...extra};
    if (location) marca.ubicacion = aJson(location);
    if (facingLocation) marca.mira_a = aJson(facingLocation);
    if (easeOptions && Number.isFinite(easeOptions.easeTime)) marca.ease_ticks = Math.round(easeOptions.easeTime * 20);
    const detalle = aJson({...resto, ...(easeOptions && easeOptions.easeType !== undefined ? {easeType: easeOptions.easeType} : {})});
    if (detalle && Object.keys(detalle).length) marca.detalle = JSON.stringify(detalle);
    registrarMarca('camara', marca);
  }
  _camaraClear(extra = {}) { registrarMarca('camara', {jugador: this.id, accion: 'clear', ...extra}); }
  _camaraFade(opciones, extra = {}) { registrarMarca('camara', {jugador: this.id, accion: 'fade', detalle: JSON.stringify(aJson(opciones) ?? {}), ...extra}); }
  setPropertyOverrideForEntity(entidad, clave, valor) {
    if (!entidad || entidad.isValid === false) throw new Error('entity is not valid');
    registrarMarca('propiedad_override', {jugador: this.id, entidad: entidad.id, clave: String(clave), valor: aJson(valor) ?? null});
  }
  removePropertyOverrideForEntity(entidad, clave) {
    if (!entidad || entidad.isValid === false) throw new Error('entity is not valid');
    registrarMarca('propiedad_override_quitar', {jugador: this.id, entidad: entidad.id, clave: String(clave)});
  }
  get isOnGround() { return this._enSuelo; }
  get isSneaking() { return false; }
  get isSprinting() { return false; }
  get isSwimming() { return false; }
  get isGliding() { return false; }
  get isFlying() { return false; }
  getGameMode() { return this._modo; }
  getHeadLocation() { return {x: this._pos.x, y: this._pos.y + 1.62, z: this._pos.z}; }
  sendMessage(mensaje) {
    sim.registrar('chat', {jugador: this.name, texto: typeof mensaje === 'string' ? mensaje : JSON.stringify(mensaje)});
  }
  playSound(sonido, opciones) { this._reproducirSonido(sonido, opciones); }
  _reproducirSonido(sonido, opciones, extra = {}) {
    sim.registrar('sonido', {jugador: this.name, sonido: String(sonido), opciones, fuente: extra.via === 'comando' ? 'comando' : 'script'});
    const o = opciones || {};
    const marca = {jugador: this.id, id: String(sonido), volumen: o.volume ?? 1, tono: o.pitch ?? 1, ...extra};
    if (o.repetitions !== undefined) marca.repeticiones = o.repetitions;
    if (o.location) marca.ubicacion = aJson(o.location);
    registrarMarca('sonido', marca);
  }
  getComponent(id) {
    if (id === 'minecraft:inventory') return this._inventario;
    if (id === 'minecraft:health' || id === 'minecraft:riding') return super.getComponent(id);
    return crearNoSimulado(`server.Player.getComponent(${id})`);
  }
}

/** Crea un jugador y lo añade al mundo simulado. */
export function crearJugador(opciones = {}) {
  const id = opciones.id ?? `jugador_${sim.players.size + 1}`;
  // Proxy: un miembro de Player que el simulador no tiene es un "no simulado" nombrado, no un TypeError/undefined mudo.
  const p = crearModuloSeguro(new Player({...opciones, id, name: opciones.name ?? id}), 'server.Player');
  sim.players.set(id, p);
  jugadoresCreados.add(p);
  return p;
}

/** El jugador sale del mundo: deja de ser válido y se emite playerLeave. */
export function quitarJugador(jugador) {
  if (!sim.players.delete(jugador.id)) return;
  jugador.isValid = false;
  registrarMarca('jugador', {accion: 'sale', jugador: jugador.id});
  mundoBase.afterEvents.playerLeave.emit({playerId: jugador.id, playerName: jugador.name});
}

sim.alReiniciar.push(() => {
  for (const p of jugadoresCreados) p.isValid = false;
  jugadoresCreados.clear();
});

// --- world ---

/** Reglas de juego: lecturas con los valores por defecto de Bedrock (o "no simulado" si se desconoce); las escrituras se anotan y no lanzan. */
const REGLAS_DEFECTO = Object.freeze({
  doFireTick: true, doMobSpawning: true, doMobLoot: true, doTileDrops: true, doEntityDrops: true, doDaylightCycle: true,
  doWeatherCycle: true, doInsomnia: true, doImmediateRespawn: false, keepInventory: false, mobGriefing: true,
  naturalRegeneration: true, pvp: true, commandBlockOutput: true, showCoordinates: false, showDeathMessages: true,
  sendCommandFeedback: true, tntExplodes: true, falldamage: true, drowningdamage: true, firedamage: true,
  freezedamage: true, respawnBlocksExplode: true, doLimitedCrafting: false, recipesUnlock: true,
});
function crearReglasDeJuego() {
  const valores = new Map();
  return new Proxy({}, {
    get(_t, clave) {
      if (typeof clave === 'symbol' || INTROSPECCION.includes(clave)) return undefined;
      if (valores.has(clave)) return valores.get(clave);
      if (Object.hasOwn(REGLAS_DEFECTO, clave)) return REGLAS_DEFECTO[clave];
      return crearNoSimulado(`server.world.gameRules.${clave}`);
    },
    set(_t, clave, valor) {
      valores.set(clave, valor);
      registrarMarca('aviso', {api: `world.gameRules.${String(clave)}`, texto: `escritura de gameRules.${String(clave)} = ${JSON.stringify(valor)} anotada (sin efecto en el simulador)`});
      return true;
    },
  });
}

const mundoBase = {
  gameRules: crearReglasDeJuego(),
  afterEvents: crearGrupoDeBuses('world.afterEvents'),
  beforeEvents: crearGrupoDeBuses('world.beforeEvents'),
  getAllPlayers() { return [...sim.players.values()]; },
  getPlayers(opciones) {
    const todos = world.getAllPlayers();
    return opciones && opciones.name !== undefined ? todos.filter((p) => p.name === opciones.name) : todos;
  },
  getDynamicProperty(clave) { return sim.world.props.get(clave); },
  setDynamicProperty(clave, valor) {
    if (valor === undefined) sim.world.props.delete(clave);
    else sim.world.props.set(clave, valor);
  },
  getDynamicPropertyIds() { return [...sim.world.props.keys()]; },
  getEntity(id) { return buscarEntidad(id); },
  getDimension(id) { return obtenerDimension(id); },
};
// Un miembro de `world` que el simulador no tiene (p. ej. getMoonPhase) es un "no simulado" explícito, no un TypeError.
export const world = crearModuloSeguro(mundoBase, 'server.world');

// --- system ---

/** Un registro de startup (componentes, comandos): se anota en el registro del simulador y como aviso; nunca se ejecuta ni lanza. */
function anotarRegistro(registro, nombre, datos = {}) {
  sim.registrar('registro', {registro, nombre, ...datos});
  registrarMarca('aviso', {api: 'registro', texto: `registro de ${registro} "${String(nombre)}" anotado (el simulador no lo ejecuta)`});
}

function crearEventoStartup() {
  return {
    blockComponentRegistry: {
      registerCustomComponent(nombre, componente) { anotarRegistro('blockComponent', nombre, {componente}); },
    },
    itemComponentRegistry: {
      registerCustomComponent(nombre, componente) { anotarRegistro('itemComponent', nombre, {componente}); },
    },
    customCommandRegistry: {
      registerCommand(comando, callback) { anotarRegistro('command', comando && comando.name, {callback}); },
      registerEnum(nombre, valores) { anotarRegistro('enum', nombre, {valores}); },
    },
  };
}

/**
 * Bus `startup`: el evento se entrega en el tick 1 solo a quien se suscribió en el tick 0
 * (antes del arranque). Una suscripción tardía no recibe nada y queda registrada.
 */
let busStartup;
/** Entrega ya (en el tick actual) el evento `startup` a los suscriptores del tick 0 que aún no lo recibieron, en orden de suscripción. */
export function entregarStartupPendiente() {
  const pendientes = busStartup?.pendientes;
  if (!pendientes) return;
  for (const [fn, id] of [...pendientes]) {
    sim.cancelar(id);
    pendientes.delete(fn);
    try { fn(crearEventoStartup()); } catch (e) { sim.registrar('error', {mensaje: String(e && e.message ? e.message : e)}); }
  }
}

function crearBusStartup() {
  const pendientes = new Map();
  busStartup = {pendientes};
  return {
    subscribe(fn) {
      if (sim.tick === 0) {
        pendientes.set(fn, sim.programar(() => { pendientes.delete(fn); fn(crearEventoStartup()); }, 1));
      } else {
        sim.registrar('startup_tardio', {mensaje: 'suscripción a startup tras el arranque: no se entrega'});
      }
      return fn;
    },
    unsubscribe(fn) {
      if (pendientes.has(fn)) { sim.cancelar(pendientes.get(fn)); pendientes.delete(fn); }
    },
  };
}

const fabricaSistema = (nombre) => (nombre === 'startup' ? crearBusStartup() : crearBus());
const busesSistema = crearGrupoDeBuses('system.afterEvents', fabricaSistema);
const busesAntes = crearGrupoDeBuses('system.beforeEvents', fabricaSistema);

/** `sim.programar` con marcas `temporizador` al programar y cada vez que dispara. */
function programarConMarca(fn, ticks, repetir) {
  let handle;
  const envuelto = () => {
    registrarMarca('temporizador', {accion: 'ejecutar', handle});
    return fn();
  };
  handle = sim.programar(envuelto, ticks, repetir);
  const intervalo = Math.max(1, Math.floor(Number(ticks) || 0));
  registrarMarca('temporizador', {accion: repetir ? 'repetir' : 'programar', handle, ticks: intervalo});
  return handle;
}

const sistemaBase = {
  afterEvents: busesSistema,
  beforeEvents: busesAntes,
  get currentTick() { return sim.reloj; },
  run(fn) { return programarConMarca(fn, 1, false); },
  runTimeout(fn, ticks = 1) { return programarConMarca(fn, ticks, false); },
  runInterval(fn, ticks = 1) { return programarConMarca(fn, ticks, true); },
  clearRun(handle) {
    registrarMarca('temporizador', {accion: 'cancelar', handle});
    sim.cancelar(handle);
  },
  sendScriptEvent(id, message) {
    // Como en Bedrock, la entrega queda en cola para un tick posterior (FIFO por tick).
    sim.programar(() => entregarScriptEvent(id, message, {sourceType: ScriptEventSource.Server}), 1);
  },
};
export const system = crearModuloSeguro(sistemaBase, 'server.system');

function entregarScriptEvent(id, message, {sourceType, sourceEntity, via}) {
  sim.registrar('scriptevent', {id, message, sourceType});
  registrarMarca('scriptevent', {id: String(id), mensaje: message === undefined ? '' : String(message), ...(via ? {via} : {})});
  const ev = {id, message, sourceType};
  if (sourceEntity !== undefined) { ev.sourceEntity = sourceEntity; ev.initiator = sourceEntity; }
  system.afterEvents.scriptEventReceive.emit(ev);
}

/** Auxiliar de pruebas y panel: scriptevent con origen distinto de `Server`. */
export function emitirScriptEvent(id, message, {sourceType = ScriptEventSource.Server, sourceEntity} = {}) {
  entregarScriptEvent(id, message, {sourceType, sourceEntity});
}

// --- Conexión con mundo.js ---

/** Emite un evento de mundo (para el corredor y para `mundo.js`); `fase`: `afterEvents` o `beforeEvents`. */
export function emitirEventoMundo(nombre, payload, fase = 'afterEvents') {
  world[fase][nombre].emit(payload);
}

conectarComandos({
  enviarScriptEvent(id, mensaje, {sourceEntity, via}) {
    const sourceType = sourceEntity === undefined ? ScriptEventSource.Server : ScriptEventSource.Entity;
    sim.programar(() => entregarScriptEvent(id, mensaje, {sourceType, sourceEntity, via}), 1);
  },
});
conectarMundo({emitir: (nombre, payload, fase) => emitirEventoMundo(nombre, payload, fase), crearJugador});

// --- Otros ---

/** Registro de tipos de entidad: sin catálogo, cualquier identificador resuelve a `{id}`. */
export class EntityTypes {
  static get(id) { return {id}; }
  static getAll() { return []; }
}

// Clases y enumeraciones que el cuaderno solo toca fuera de su ruta de navegación (sondeo de orilla, efectos de agua):
// se exportan como "no simulado" para que un `new server.BlockVolume(...)` falle nombrando la API, no con un TypeError.
/** Export "no simulado" perezoso: no deja rastro al importar, solo cuando el código lo usa. */
const perezoso = (nombre) => new Proxy(function () {}, {
  get: (_t, clave) => (typeof clave === 'symbol' || clave === 'then' || clave === 'toJSON' ? undefined : crearNoSimulado(nombre)[clave]),
  construct: (_t, args) => new (crearNoSimulado(nombre))(...args),
  apply: (_t, _este, args) => crearNoSimulado(nombre)(...args),
});
export const BlockVolume = perezoso('server.BlockVolume');
export const MolangVariableMap = perezoso('server.MolangVariableMap');
export const MoonPhase = perezoso('server.MoonPhase');
