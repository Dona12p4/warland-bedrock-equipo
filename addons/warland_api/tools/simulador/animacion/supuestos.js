// Supuestos del motor de animación: valores por defecto, validación y descripción para el panel. Isomórfico.

export const SUPUESTOS_POR_DEFECTO = Object.freeze({
  golpe_ticks: 6,
  latencia_propiedades_ms: 100,
  latencia_eventos_ms: 0,
  fps: 60,
  reinicio_anim_time_en_estado: true,
  blend: 'lineal',
  ground_speed: 0,
  camara_rotacion: Object.freeze([0, 0]),
  camara_distancia: 4,
  semilla_random: 1,
  umbral_alfa: 0.5,
  consultas: Object.freeze({}),
  camara_mano: Object.freeze({hueso: 'rightarm', desplazamiento: Object.freeze([8, 8, -24]), campoDeVision: 70}),
});

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const rango = (min, max) => (v) => num(v) && v >= min && v <= max;

// validar, descripción y fuente de cada supuesto (la tabla alimenta también el panel).
const DEFINICIONES = {
  golpe_ticks: {
    etiqueta: 'Duración del golpe (ticks)',
    ok: (v) => entero(v, 1, 100), min: 1, max: 100,
    descripcion: 'Duración del golpe (ticks de 50 ms)',
    fuente: 'suposición de la investigación del cliente (spec §6); el valor del addon se muestra al lado',
  },
  latencia_propiedades_ms: {
    etiqueta: 'Retraso de propiedades (ms)',
    ok: rango(0, 500), min: 0, max: 500,
    descripcion: 'Retraso con que el cliente ve un cambio de propiedad del servidor (ms)',
    fuente: 'suposición del simulador (spec §6); calibrable con una medición en el juego',
  },
  latencia_eventos_ms: {
    etiqueta: 'Retraso de eventos (ms)',
    ok: rango(0, 500), min: 0, max: 500,
    descripcion: 'Retraso con que el cliente ve un evento del servidor (ms)',
    fuente: 'suposición del simulador (spec §6)',
  },
  fps: {
    etiqueta: 'Fotogramas por segundo',
    ok: (v) => entero(v, 1, 240), min: 1, max: 240,
    descripcion: 'Fotogramas por segundo del cliente',
    fuente: 'valor de pantalla habitual (spec §6)',
  },
  reinicio_anim_time_en_estado: {
    etiqueta: 'Reiniciar el tiempo de animación al cambiar de estado',
    ok: (v) => typeof v === 'boolean',
    descripcion: 'q.anim_time vuelve a 0 al entrar en un estado de controlador',
    fuente: 'comportamiento observado de Bedrock (spec §6)',
  },
  blend: {
    etiqueta: 'Mezcla entre animaciones',
    ok: (v) => v === 'lineal',
    descripcion: 'Curva de blend_transition (solo lineal)',
    fuente: 'suposición del simulador (spec §6)',
  },
  ground_speed: {
    etiqueta: 'Velocidad en el suelo',
    ok: (v) => num(v) && v >= 0,
    descripcion: 'q.ground_speed de la criatura (bloques/s)',
    fuente: 'el escenario no mueve a la criatura: 0 (spec §6)',
  },
  camara_rotacion: {
    etiqueta: 'Rotación de la cámara',
    ok: (v) => Array.isArray(v) && v.length === 2 && v.every(num),
    descripcion: 'Rotación de la cámara [pitch, yaw] en grados',
    fuente: 'rotación de la cámara del escenario (spec §6)',
  },
  camara_distancia: {
    etiqueta: 'Distancia de la cámara',
    ok: (v) => num(v) && v > 0,
    descripcion: 'Distancia de la cámara a la criatura (bloques)',
    fuente: 'valor del escenario (spec §6)',
  },
  semilla_random: {
    etiqueta: 'Semilla aleatoria',
    ok: (v) => Number.isInteger(v),
    descripcion: 'Semilla de math.random (determinismo)',
    fuente: 'valor fijo del simulador (spec §6)',
  },
  consultas: {
    etiqueta: 'Consultas Molang fijadas',
    ok: (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 100
      && Object.entries(v).every(([k, x]) => /^[a-z_][a-z0-9_]*$/.test(k) && (num(x) || typeof x === 'boolean')),
    descripcion: 'Valores fijos de queries q.* (nombre sin prefijo → número o booleano), p. ej. is_enchanted, health, is_on_ground',
    fuente: 'valor puesto por el escenario o la línea de órdenes; sustituye a la query simulada o supuesta',
  },
  camara_mano: {
    etiqueta: 'Cámara en primera persona (mano)',
    ok: (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
      && Object.keys(v).every((k) => ['hueso', 'desplazamiento', 'campoDeVision'].includes(k))
      && (v.hueso === undefined || (typeof v.hueso === 'string' && /^[A-Za-z0-9_.-]{1,64}$/.test(v.hueso)))
      && (v.desplazamiento === undefined || (Array.isArray(v.desplazamiento) && v.desplazamiento.length === 3 && v.desplazamiento.every(rango(-64, 64))))
      && (v.campoDeVision === undefined || rango(5, 150)(v.campoDeVision)),
    descripcion: 'Vista de mano: hueso del rig vanilla, desplazamiento [x, y, z] del ojo respecto de su pivote animado (en ejes del modelo, no del hueso, máx. ±64) y campo de visión (grados)',
    fuente: 'cámara fija relativa al brazo derecho del rig vanilla; no reproduce el espacio de vista del juego',
  },
  umbral_alfa: {
    etiqueta: 'Umbral de transparencia',
    ok: rango(0, 1), min: 0, max: 1,
    descripcion: 'Umbral de alfa de los materiales alphatest',
    fuente: 'valor habitual del juego (spec §8C)',
  },
};

const copiar = (v) => (Array.isArray(v) ? [...v] : v !== null && typeof v === 'object' ? {...v} : v);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function combinarSupuestos(cambios, avisos) {
  const s = {};
  for (const k of Object.keys(SUPUESTOS_POR_DEFECTO)) s[k] = copiar(SUPUESTOS_POR_DEFECTO[k]);
  if (cambios === undefined || cambios === null) return s;
  if (typeof cambios !== 'object' || Array.isArray(cambios)) {
    avisos?.aviso('supuestos: se esperaba un objeto; se usan los valores por defecto');
    return s;
  }
  for (const [k, v] of Object.entries(cambios)) {
    const def = Object.hasOwn(DEFINICIONES, k) ? DEFINICIONES[k] : undefined;
    if (!def) { avisos?.aviso(`supuesto desconocido: ${k}`); continue; }
    if (!def.ok(v)) {
      avisos?.aviso(`supuesto ${k} inválido (${JSON.stringify(v)}); se queda el valor por defecto ${JSON.stringify(SUPUESTOS_POR_DEFECTO[k])}`);
      continue;
    }
    s[k] = copiar(v);
  }
  return s;
}

export function describirSupuestos(s) {
  return Object.keys(SUPUESTOS_POR_DEFECTO).map((clave) => {
    const d = DEFINICIONES[clave];
    const e = {clave, valor: s[clave], defecto: SUPUESTOS_POR_DEFECTO[clave], fuente: d.fuente, descripcion: d.descripcion, etiqueta: d.etiqueta};
    if (d.min !== undefined) e.min = d.min;
    if (d.max !== undefined) e.max = d.max;
    e.cambiado = !igual(e.valor, e.defecto);
    return e;
  });
}
