// Validación del bloque `script` de un escenario de animación y sustitución de referencias en los argumentos
// de una `llamada`. Solo datos; no importa nada del simulador. Sin acceso a disco.

export const MAX_TICKS_SCRIPT = 12000;
export const LIMITE_MS_DEFECTO = 20000;
const TIPOS_ACCION = ['aparecer', 'herir', 'matar', 'golpear', 'interactuar', 'usar_objeto', 'evento_entidad', 'scriptevent', 'llamada'];
const CAMPOS = new Set(['origen', 'entrada', 'mundo', 'preparar', 'acciones', 'ticks', 'observa', 'limite_ms']);
const CAMPOS_MUNDO = new Set(['dimension', 'jugadores', 'entidades', 'bloques']);
const CAMPOS_JUGADOR = new Set(['id', 'nombre', 'entra_tick', 'posicion', 'modo', 'vida', 'en_suelo', 'velocidad', 'propiedades']);
const CAMPOS_ENTIDAD = new Set(['id', 'tipo', 'posicion', 'rotacion', 'propiedades', 'vida', 'etiquetas', 'observada', 'aparece']);

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const esTextoNoVacio = (v) => typeof v === 'string' && v !== '';
const esEntero = (v) => typeof v === 'number' && Number.isInteger(v);

/** Módulo relativo a la raíz de scripts: sin `..`, sin ruta absoluta, sin esquema ni barras invertidas. */
export function moduloSeguro(m) {
  if (!esTextoNoVacio(m) || m.includes('\0') || m.includes('\\')) return false;
  if (m.startsWith('/') || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(m)) return false;
  return !m.split('/').includes('..');
}

/** Lanza `Error` con el campo y el archivo si el bloque no cumple el contrato; devuelve avisos (campos desconocidos). */
export function validarBloqueScript(obj, origen = 'escenario') {
  const avisos = [];
  const fallar = (campo, texto) => { throw new Error(`${origen}: ${campo}: ${texto}`); };
  const finito = (n) => typeof n === 'number' && Number.isFinite(n);
  const numeroNoNegativo = (campo, n) => { if (!finito(n) || n < 0) fallar(campo, 'debe ser un número finito ≥ 0'); };
  const vec3 = (campo, v) => { if (!Array.isArray(v) || v.length !== 3 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) fallar(campo, 'se espera [x, y, z] de números finitos'); };
  const desconocidos = (campo, o, conocidos) => { for (const k of Object.keys(o)) if (!conocidos.has(k)) avisos.push(`${origen}: ${campo}.${k}: campo desconocido (se ignora)`); };

  if (!esObjeto(obj)) fallar('script', 'debe ser un objeto');
  desconocidos('script', obj, CAMPOS);
  const o = obj.origen;
  if (!esObjeto(o) || Object.keys(o).length === 0) fallar('script.origen', 'debe ser {pack}, {mundo, rp} o {addon}');
  if (o.pack !== undefined) { if (!esTextoNoVacio(o.pack)) fallar('script.origen.pack', 'debe ser un texto'); }
  else if (o.addon !== undefined) { if (!esTextoNoVacio(o.addon)) fallar('script.origen.addon', 'debe ser un texto'); }
  else if (!esTextoNoVacio(o.mundo) || !esTextoNoVacio(o.rp)) fallar('script.origen', 'debe ser {pack}, {mundo, rp} o {addon}');
  if (obj.entrada !== undefined && !moduloSeguro(obj.entrada)) fallar('script.entrada', 'ruta relativa a la raíz de scripts, sin `..`');
  if (!esEntero(obj.ticks) || obj.ticks < 1 || obj.ticks > MAX_TICKS_SCRIPT) fallar('script.ticks', `debe ser un entero entre 1 y ${MAX_TICKS_SCRIPT}`);
  if (obj.limite_ms !== undefined && (!esEntero(obj.limite_ms) || obj.limite_ms < 100 || obj.limite_ms > 120000)) fallar('script.limite_ms', 'debe ser un entero entre 100 y 120000');

  const m = obj.mundo;
  if (!esObjeto(m)) fallar('script.mundo', 'debe ser un objeto');
  desconocidos('script.mundo', m, CAMPOS_MUNDO);
  if (m.dimension !== undefined && !esTextoNoVacio(m.dimension)) fallar('script.mundo.dimension', 'debe ser un texto');
  if (!Array.isArray(m.jugadores)) fallar('script.mundo.jugadores', 'debe ser una lista');
  if (!Array.isArray(m.entidades)) fallar('script.mundo.entidades', 'debe ser una lista');
  if (m.bloques !== undefined && !Array.isArray(m.bloques)) fallar('script.mundo.bloques', 'debe ser una lista');
  (m.bloques ?? []).forEach((b, i) => {
    const c = `script.mundo.bloques[${i}]`;
    if (!esObjeto(b)) fallar(c, 'debe ser un objeto {caja, id}');
    if (!Array.isArray(b.caja) || b.caja.length !== 6 || !b.caja.every(finito)) fallar(`${c}.caja`, 'se espera [x0, y0, z0, x1, y1, z1] de números finitos');
    if (!esTextoNoVacio(b.id)) fallar(`${c}.id`, 'debe ser un texto');
  });
  const jugadores = new Set();
  m.jugadores.forEach((j, i) => {
    const c = `script.mundo.jugadores[${i}]`;
    if (!esObjeto(j) || !esTextoNoVacio(j.id)) fallar(c, 'necesita `id` (texto)');
    desconocidos(c, j, CAMPOS_JUGADOR);
    if (jugadores.has(j.id)) fallar(c, `jugador repetido: ${j.id}`);
    jugadores.add(j.id);
    vec3(`${c}.posicion`, j.posicion);
    if (j.entra_tick !== undefined && (!esEntero(j.entra_tick) || j.entra_tick < 0)) fallar(`${c}.entra_tick`, 'debe ser un entero ≥ 0');
    if (j.velocidad !== undefined) vec3(`${c}.velocidad`, j.velocidad);
    if (j.nombre !== undefined && !esTextoNoVacio(j.nombre)) fallar(`${c}.nombre`, 'debe ser un texto');
    if (j.modo !== undefined && !esTextoNoVacio(j.modo)) fallar(`${c}.modo`, 'debe ser un texto');
    if (j.vida !== undefined) numeroNoNegativo(`${c}.vida`, j.vida);
    if (j.en_suelo !== undefined && typeof j.en_suelo !== 'boolean') fallar(`${c}.en_suelo`, 'debe ser booleano');
    if (j.propiedades !== undefined && !esObjeto(j.propiedades)) fallar(`${c}.propiedades`, 'debe ser un objeto');
  });
  const entidades = new Set();
  const observadas = [];
  m.entidades.forEach((e, i) => {
    const c = `script.mundo.entidades[${i}]`;
    if (!esObjeto(e) || !esTextoNoVacio(e.id) || !esTextoNoVacio(e.tipo)) fallar(c, 'necesita `id` y `tipo` (texto)');
    desconocidos(c, e, CAMPOS_ENTIDAD);
    if (entidades.has(e.id) || jugadores.has(e.id)) fallar(c, `identificador repetido: ${e.id}`);
    entidades.add(e.id);
    vec3(`${c}.posicion`, e.posicion);
    if (e.rotacion !== undefined && (!Array.isArray(e.rotacion) || e.rotacion.length !== 2 || !e.rotacion.every(finito))) fallar(`${c}.rotacion`, 'se espera [x, y] de números finitos');
    if (e.vida !== undefined) numeroNoNegativo(`${c}.vida`, e.vida);
    if (e.propiedades !== undefined && !esObjeto(e.propiedades)) fallar(`${c}.propiedades`, 'debe ser un objeto');
    if (e.etiquetas !== undefined && (!Array.isArray(e.etiquetas) || !e.etiquetas.every(esTextoNoVacio))) fallar(`${c}.etiquetas`, 'debe ser una lista de textos');
    for (const campo of ['observada', 'aparece']) if (e[campo] !== undefined && typeof e[campo] !== 'boolean') fallar(`${c}.${campo}`, 'debe ser booleano');
    if (e.observada === true) observadas.push(e.id);
  });
  if (m.entidades.length === 0) fallar('script.mundo.entidades', 'necesita al menos una entidad (la observada)');
  if (observadas.length > 1) fallar('script.mundo.entidades', `exactamente una entidad observada, hay ${observadas.length}`);
  if (observadas.length === 0 && m.entidades.length > 1) fallar('script.mundo.entidades', 'marca una entidad con `observada: true`');

  const observa = typeof obj.observa === 'string' ? [obj.observa] : obj.observa;
  if (!Array.isArray(observa) || observa.length === 0 || !observa.every(esTextoNoVacio)) fallar('script.observa', 'debe ser un id de jugador o una lista de ids');
  for (const id of observa) if (!jugadores.has(id)) fallar('script.observa', `el jugador "${id}" no existe en mundo.jugadores`);

  const existeEntidad = (id) => entidades.has(id) || jugadores.has(id);
  const comprobarRef = (c, ref) => {
    const claves = esObjeto(ref) ? Object.keys(ref) : [];
    if (claves.length !== 1 || !['$entidad', '$jugador'].includes(claves[0])) fallar(c, 'debe ser {"$entidad": id} o {"$jugador": id}');
    const id = ref[claves[0]];
    if (claves[0] === '$jugador' ? !jugadores.has(id) : !entidades.has(id)) fallar(c, `la referencia ${claves[0]} "${String(id)}" no existe en el mundo`);
  };
  const recorrerArgs = (c, v, prof = 0) => {
    if (prof > 16) fallar(c, 'argumentos demasiado anidados');
    if (Array.isArray(v)) v.forEach((x, i) => recorrerArgs(`${c}[${i}]`, x, prof + 1));
    else if (esObjeto(v)) {
      const k = Object.keys(v);
      if (k.length === 1 && (k[0] === '$entidad' || k[0] === '$jugador')) comprobarRef(c, v);
      else for (const [n, x] of Object.entries(v)) recorrerArgs(`${c}.${n}`, x, prof + 1);
    } else if (typeof v === 'number' && !Number.isFinite(v)) fallar(c, 'los argumentos deben ser JSON');
  };
  const comprobarLlamada = (c, l) => {
    if (!esObjeto(l)) fallar(c, 'debe ser un objeto');
    if (!moduloSeguro(l.modulo)) fallar(`${c}.modulo`, 'ruta relativa a la raíz de scripts (sin `..`, sin ruta absoluta ni esquema)');
    if (!esTextoNoVacio(l.funcion)) fallar(`${c}.funcion`, 'debe ser un texto');
    if (l.args !== undefined) { if (!Array.isArray(l.args)) fallar(`${c}.args`, 'debe ser una lista'); recorrerArgs(`${c}.args`, l.args); }
  };
  if (obj.preparar !== undefined) {
    if (!Array.isArray(obj.preparar)) fallar('script.preparar', 'debe ser una lista');
    obj.preparar.forEach((l, i) => comprobarLlamada(`script.preparar[${i}]`, l));
  }
  if (!Array.isArray(obj.acciones)) fallar('script.acciones', 'debe ser una lista');
  obj.acciones.forEach((a, i) => {
    const c = `script.acciones[${i}]`;
    if (!esObjeto(a)) fallar(c, 'debe ser un objeto');
    if (!TIPOS_ACCION.includes(a.tipo)) fallar(`${c}.tipo`, `desconocido: ${String(a.tipo)}`);
    if (!esEntero(a.tick) || a.tick < 0) fallar(`${c}.tick`, 'debe ser un entero ≥ 0');
    if (a.tick > obj.ticks) fallar(`${c}.tick`, `${a.tick} supera script.ticks (${obj.ticks})`);
    const ent = (campo, soloEntidades) => {
      if (!esTextoNoVacio(a[campo])) fallar(`${c}.${campo}`, 'debe ser un texto');
      if (soloEntidades ? !entidades.has(a[campo]) : !existeEntidad(a[campo])) fallar(`${c}.${campo}`, `la entidad "${a[campo]}" no existe en el mundo`);
    };
    const jug = (campo) => {
      if (!esTextoNoVacio(a[campo]) || !jugadores.has(a[campo])) fallar(`${c}.${campo}`, `el jugador "${String(a[campo])}" no existe en el mundo`);
    };
    switch (a.tipo) {
      case 'aparecer': ent('entidad', true); break;
      case 'herir':
        ent('entidad');
        if (typeof a.danio !== 'number' || !Number.isFinite(a.danio) || a.danio < 0) fallar(`${c}.danio`, 'debe ser un número finito ≥ 0');
        if (a.atacante !== undefined) comprobarRef(`${c}.atacante`, a.atacante);
        break;
      case 'matar': ent('entidad'); if (a.atacante !== undefined) comprobarRef(`${c}.atacante`, a.atacante); break;
      case 'golpear': jug('jugador'); break;
      case 'interactuar':
        jug('jugador');
        if ((a.entidad === undefined) === (a.bloque === undefined)) fallar(c, 'necesita exactamente uno de `entidad` o `bloque`');
        if (a.entidad !== undefined) ent('entidad');
        break;
      case 'usar_objeto': jug('jugador'); if (!esTextoNoVacio(a.objeto)) fallar(`${c}.objeto`, 'debe ser un texto'); break;
      case 'evento_entidad': ent('entidad'); if (!esTextoNoVacio(a.evento)) fallar(`${c}.evento`, 'debe ser un texto'); break;
      case 'scriptevent':
        if (!esTextoNoVacio(a.id)) fallar(`${c}.id`, 'debe ser un texto');
        if (a.jugador !== undefined) jug('jugador');
        if (a.entidad !== undefined) ent('entidad');
        break;
      case 'llamada':
        comprobarLlamada(c, a);
        if (a.cada_tick !== undefined && typeof a.cada_tick !== 'boolean') fallar(`${c}.cada_tick`, 'debe ser booleano');
        if (a.hasta_tick !== undefined) {
          if (!esEntero(a.hasta_tick) || a.hasta_tick < a.tick) fallar(`${c}.hasta_tick`, `debe ser un entero ≥ tick (${a.tick})`);
          if (a.hasta_tick > obj.ticks) fallar(`${c}.hasta_tick`, `supera script.ticks (${obj.ticks})`);
        }
        break;
      default: break;
    }
  });
  return avisos;
}

/** Cambia `{"$entidad": id}` y `{"$jugador": id}` por los objetos simulados de `mundo` ({entidades, jugadores}: Map). */
export function sustituirReferencias(args, mundo) {
  const resolver = (v, prof) => {
    if (prof > 16) throw new Error('argumentos demasiado anidados');
    if (Array.isArray(v)) return v.map((x) => resolver(x, prof + 1));
    if (!esObjeto(v)) return v;
    const k = Object.keys(v);
    if (k.length === 1 && (k[0] === '$entidad' || k[0] === '$jugador')) {
      const id = v[k[0]];
      const mapa = k[0] === '$entidad' ? mundo?.entidades : mundo?.jugadores;
      const obj = mapa?.get(id);
      if (!obj) throw new Error(`referencia ${k[0]} inexistente: "${String(id)}"`);
      return obj;
    }
    return Object.fromEntries(Object.entries(v).map(([n, x]) => [n, resolver(x, prof + 1)]));
  };
  return (args ?? []).map((a) => resolver(a, 0));
}
