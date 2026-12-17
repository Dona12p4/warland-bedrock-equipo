// Motor de animación: queries `q.*` y contexto `c.*` del juego, más las variables que el juego rellena. Isomórfico.
// Las queries que el escenario no simula devuelven un valor supuesto fijo y avisan (una vez) con su nombre.

const num = (v, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const EPS = 1e-9;

/** Estado de una criatura vista por un cliente. Lo mutan la línea de tiempo y los escenarios; las queries solo lo leen. */
export function crearEstadoCliente({supuestos, propiedades = {}, variante = 0, vista = 'tercera', variables = {}, avisos}) {
  const cam = Array.isArray(supuestos?.camara_rotacion) ? supuestos.camara_rotacion : [0, 0];
  return {
    supuestos,
    avisos,
    t_s: 0,
    dt_s: 0,
    vida_s: 0,
    propiedades: new Map(Object.entries(propiedades ?? {})),
    variante: num(variante),
    vista: vista === 'primera' ? 'primera' : 'tercera',
    variables: {...variables},
    golpe: {inicio_s: null},
    equipar: {objeto: null, slot: 0},
    camara: {pitch: num(cam[0]), yaw: num(cam[1]), distancia: num(supuestos?.camara_distancia, 4)},
    avisados: new Set(),
  };
}

/** El cliente ve un golpe que empieza en `t_s`. */
export function registrarGolpe(estado, t_s) { estado.golpe.inicio_s = t_s; }

/** El cliente ve equipar (o quitar con `objeto` null) un objeto en un slot. */
export function registrarEquipar(estado, objeto, slot = 0) {
  estado.equipar = {objeto: objeto ?? null, slot: num(slot)};
}

const duracionGolpe_s = (e) => num(e.supuestos?.golpe_ticks, 6) / 20;

function progresoGolpe(e) {
  const ini = e.golpe.inicio_s;
  if (ini === null || ini === undefined) return 0;
  const dur = duracionGolpe_s(e);
  const dt = e.t_s - ini;
  if (dt < 0 || dt > dur + EPS) return 0;
  return Math.min(1, dt / dur);
}

/** Variables `v.*` (sin prefijo) que el juego rellena antes de evaluar los scripts. Solo las que se simulan. */
export function variablesDelMotor(estado) {
  return {
    attack_time: progresoGolpe(estado),
    is_first_person: estado.vista === 'primera' ? 1 : 0,
    is_in_water: 0,
    is_sneaking: 0,
    is_sprinting: 0,
  };
}

const envolver180 = (g) => { const m = ((g + 180) % 360 + 360) % 360 - 180; return m; };
const noEsNumero = (x) => typeof x !== 'number' || !Number.isFinite(x);
/** Slot de mano por número o por nombre (`main_hand`/`off_hand`, `slot.weapon.mainhand`/`offhand`); `undefined` si no es una mano. */
function indiceDeSlot(x) {
  if (typeof x === 'number') return noEsNumero(x) ? undefined : Math.trunc(x);
  const n = typeof x === 'string' ? x.toLowerCase().replace(/[._]/g, '') : '';
  return /offhand$/.test(n) ? 1 : /mainhand$/.test(n) ? 0 : undefined;
}
const indice = (a) => (noEsNumero(a?.[0]) ? 0 : Math.trunc(a[0]));

/** Query no simulada: valor fijo y aviso agrupado (una vez por estado) que la nombra. */
function supuesta(nombre, valor) {
  return (e, args, extra) => {
    if (!e.avisados.has(nombre)) {
      e.avisados.add(nombre);
      const av = extra?.avisos ?? e.avisos;
      av?.aviso(`q.${nombre} no está simulada; se supone ${valor}`);
      av?.supuesto(`q.${nombre} = ${valor}`);
    }
    return valor;
  };
}

/** Registra un supuesto (sin aviso ruidoso) una sola vez por estado y texto. */
function registrar(e, extra, clave, texto) {
  if (e.avisados.has(clave)) return;
  e.avisados.add(clave);
  (extra?.avisos ?? e.avisos)?.supuesto(texto);
}

/** Query con valor fijo: entra en `supuestos` (una vez) sin aviso. */
function fija(nombre, valor) {
  return (e, args, extra) => { registrar(e, extra, `fija:${nombre}`, `q.${nombre} = ${valor}`); return valor; };
}

function cooldownRestante(e, nombre, extra) {
  registrar(e, extra, 'fija:cooldown_time_remaining', 'q.cooldown_time_remaining: cualquier nombre de cooldown usa la duración del golpe (golpe_ticks)');
  let r = 0;
  const ini = e.golpe.inicio_s;
  if (ini !== null && ini !== undefined && e.t_s >= ini) r = ini + duracionGolpe_s(e) - e.t_s;
  return r > EPS ? r : 0;
}

export const CONSULTAS = Object.freeze({
  property(e, args, extra) {
    const clave = String(args?.[0] ?? '');
    if (!e.propiedades.has(clave)) {
      const av = extra?.avisos ?? e.avisos;
      av?.aviso(`propiedad no definida: ${clave}`);
      registrar(e, extra, `prop:${clave}`, `q.property('${clave}') no definida = 0`);
      return 0;
    }
    const v = e.propiedades.get(clave);
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'string') return v;
    return num(v);
  },
  delta_time: (e) => num(e.dt_s),
  life_time: (e) => num(e.vida_s),
  time_stamp: (e) => num(e.t_s) * 20,
  anim_time(e, args, extra) {
    const a = extra?.animTime;
    if (a === undefined || a === null) return supuesta('anim_time', 0)(e, args, extra);
    return num(typeof a === 'function' ? a() : a, 0);
  },
  variant: (e) => num(e.variante),
  ground_speed: (e) => num(e.supuestos?.ground_speed),
  modified_move_speed: fija('modified_move_speed', 0),
  modified_distance_moved: fija('modified_distance_moved', 0),
  camera_rotation: (e, args) => (indice(args) === 0 ? e.camara.pitch : e.camara.yaw),
  rotation_to_camera(e, args, extra) {
    registrar(e, extra, 'fija:rotation_to_camera', 'q.rotation_to_camera = camera_rotation envuelta a [-180, 180) (la criatura mira a yaw 0; no es la rotación exacta que Bedrock calcula)');
    return envolver180(indice(args) === 0 ? e.camara.pitch : e.camara.yaw);
  },
  distance_from_camera: (e) => e.camara.distancia,
  cooldown_time_remaining: (e, args, extra) => cooldownRestante(e, args?.[0], extra),
  all_animations_finished(e, args, extra) {
    if (typeof extra?.todasAnimacionesTerminadas === 'function') return extra.todasAnimacionesTerminadas() ? 1 : 0;
    return supuesta('all_animations_finished', 0)(e, args, extra);
  },
  any_animation_finished(e, args, extra) {
    if (typeof extra?.algunaAnimacionTerminada === 'function') return extra.algunaAnimacionTerminada() ? 1 : 0;
    return supuesta('any_animation_finished', 0)(e, args, extra);
  },
  is_alive: fija('is_alive', 1),
  is_on_ground: fija('is_on_ground', 1),
  frame_alpha: fija('frame_alpha', 1),
  health: fija('health', 20),
  is_item_equipped(e, args, extra) {
    if (!e.equipar.objeto) return 0;
    const slot = indiceDeSlot(args?.[0]);
    if (slot === undefined) {
      // Un slot que no es una mano (armadura, etc.): el escenario solo equipa en las manos, así que no se puede saber.
      const clave = 'slot_no_mano:is_item_equipped';
      if (!e.avisados.has(clave)) {
        e.avisados.add(clave);
        (extra?.avisos ?? e.avisos)?.aviso(`q.is_item_equipped(${JSON.stringify(args?.[0] ?? null)}): el slot no es una mano y el simulador solo equipa en las manos; se supone 1 con un objeto equipado (fíjalo con consultas.is_item_equipped)`);
      }
      registrar(e, extra, clave + ':supuesto', 'q.is_item_equipped con un slot que no es una mano = 1 si hay un objeto equipado (supuesto)');
      return 1;
    }
    return slot !== e.equipar.slot ? 0 : 1;
  },
  // `q.is_item_name_any(slot, [índice,] nombres...)`: el índice numérico es opcional (el nombre del slot ya lo fija).
  is_item_name_any(e, args) {
    const obj = e.equipar.objeto;
    if (!obj) return 0;
    const lista = args ?? [];
    const conIndice = typeof lista[1] === 'number';
    const slot = conIndice ? (noEsNumero(lista[1]) ? 0 : Math.trunc(lista[1])) : (indiceDeSlot(lista[0]) ?? 0);
    if (slot !== e.equipar.slot) return 0;
    const nombre = String(obj).toLowerCase();
    return lista.slice(conIndice ? 2 : 1).some((n) => typeof n === 'string' && n.toLowerCase() === nombre) ? 1 : 0;
  },
  item_slot_to_bone_name(e, args, extra) {
    registrar(e, extra, 'fija:item_slot_to_bone_name', "q.item_slot_to_bone_name: 0 = 'rightitem', 1 = 'leftitem'");
    return indice(args) === 1 ? 'leftitem' : 'rightitem';
  },
  swell_amount: supuesta('swell_amount', 0),
  is_powered: supuesta('is_powered', 0),
  is_enchanted: supuesta('is_enchanted', 0),
  target_x_rotation: supuesta('target_x_rotation', 0),
  target_y_rotation: supuesta('target_y_rotation', 0),
  body_y_rotation: supuesta('body_y_rotation', 0),
  head_x_rotation: supuesta('head_x_rotation', 0),
  position: supuesta('position', 0),
  has_target: supuesta('has_target', 0),
  main_hand_item_use_duration: supuesta('main_hand_item_use_duration', 0),
  main_hand_item_max_duration: supuesta('main_hand_item_max_duration', 0),
  ticks_since_last_kinetic_weapon_hit: supuesta('ticks_since_last_kinetic_weapon_hit', 0),
});

const CONTEXTOS = {
  owning_entity: () => 0,
  is_first_person: (e) => (e.vista === 'primera' ? 1 : 0),
  item_slot: () => 0,
};

/**
 * Contexto para `evaluar` de molang.js. `extra` lleva lo que solo conoce quien evalúa:
 * `animTime` (número o función), `todasAnimacionesTerminadas()` y `algunaAnimacionTerminada()` (controlador).
 */
export function crearContexto(estado, {v, t, animTime, avisos, aleatorio, ...resto} = {}) {
  const extra = {...resto, animTime, avisos: avisos ?? estado.avisos};
  return {
    v, t, avisos: extra.avisos, aleatorio,
    todasAnimacionesTerminadas: extra.todasAnimacionesTerminadas, algunaAnimacionTerminada: extra.algunaAnimacionTerminada,
    consulta: (nombre, args) => {
      const fijas = estado.supuestos?.consultas;
      if (fijas && Object.hasOwn(fijas, nombre)) {
        const valor = typeof fijas[nombre] === 'boolean' ? (fijas[nombre] ? 1 : 0) : num(fijas[nombre]);
        registrar(estado, extra, `fijada:${nombre}`, `q.${nombre} = ${valor} (fijada por el escenario)`);
        return valor;
      }
      return Object.hasOwn(CONSULTAS, nombre) ? CONSULTAS[nombre](estado, args ?? [], extra) : undefined;
    },
    contexto: (nombre) => (Object.hasOwn(CONTEXTOS, nombre) ? CONTEXTOS[nombre](estado) : undefined),
    variableDueno: (nombre) => { const m = variablesDelMotor(estado); return Object.hasOwn(m, nombre) ? m[nombre] : undefined; },
  };
}
