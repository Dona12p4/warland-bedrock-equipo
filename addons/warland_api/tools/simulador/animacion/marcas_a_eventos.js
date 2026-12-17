// Conversión de las marcas de un script de servidor a la línea de eventos por jugador observador (isomórfico).
//
// La entrada son datos puros (contrato `Marca` y `ResultadoScript` del Plan 3); no importa nada del simulador de la API de
// Script. Cada marca se anota con `convertida` y, si no genera evento, con el `motivo`: nada se descarta en silencio.
// Los eventos creados llevan `origen: 'script'` y `marca: <orden>`, y `para` con los clientes (nombres = id de jugador)
// que los ven; `simular` aplica las latencias sin cambios.

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const cadena = (x) => typeof x === 'string' && x.trim() !== '';
const sinAvisos = {aviso() {}, supuesto() {}};

export const SUPUESTO_SONIDO_DIMENSION = 'sonido de dimensión: sin atenuación por distancia; llega a todos los observados de la dimensión';
export const SUPUESTO_OVERRIDE_QUITADO = 'propiedad_override_quitar: el jugador vuelve al último valor global conocido de la propiedad (el del escenario o el último propiedad global)';

export const SUPUESTO_MEZCLA = 'mezcla de eventos: a igual tick los escritos a mano (origen \'escenario\') van antes que los del script (origen \'script\')';

const MOTIVOS_NO_EVENTO = {
  temporizador: 'lo atiende el servidor (temporizador)',
  scriptevent: 'lo atiende el servidor (scriptevent)',
  particula: 'las partículas no se dibujan',
  jugador: 'lo atiende el servidor (entrada o salida de jugador)',
  aviso: 'aviso del simulador, no es un efecto',
  evento: 'evento de entidad interpretado en el servidor; su efecto llega como otras marcas',
  grupo_componentes: 'cambio de grupos de componentes del servidor; no se dibuja',
  etiqueta: 'etiquetas del servidor; no se dibujan',
  comando_no_simulado: 'comando no simulado por el servidor',
};

/** Posición inicial `[x, y, z]` de la entidad observada del escenario (la marcada `observada` o la primera); `null` sin ella. */
export function posicionObservadaDe(script) {
  const ents = script && script.mundo && Array.isArray(script.mundo.entidades) ? script.mundo.entidades : [];
  const e = ents.find((x) => esObjeto(x) && x.observada === true) ?? ents.find(esObjeto);
  const p = e && e.posicion;
  return Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) ? [...p] : null;
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);

/**
 * @param resultado `{marcas, jugadores: [{id, nombre, entra_tick, dimension?}], entidadObservada}`.
 * @param opciones `{observa: string[] (id o nombre de jugador), propiedadesIniciales?, avisos?}`.
 * @returns `{eventos, clientes: [{nombre, entra_tick}], marcasAnotadas}`; `nombre` del cliente = id del jugador.
 */
/** Las marcas de la API llevan los vectores como `{x, y, z}`; la línea de eventos los quiere como `[x, y, z]`. */
const aVec3 = (v) => {
  const a = Array.isArray(v) ? v : (v && typeof v === 'object' ? [v.x, v.y, v.z] : undefined);
  return a && a.length === 3 && a.every(Number.isFinite) ? a : undefined;
};

export function marcasAEventos(resultado, {observa, propiedadesIniciales = {}, avisos = sinAvisos, particulas = false} = {}) {
  if (!esObjeto(resultado) || !Array.isArray(resultado.marcas) || !Array.isArray(resultado.jugadores)) {
    throw new Error('marcasAEventos: se esperaba un resultado con marcas y jugadores');
  }
  const lista = typeof observa === 'string' ? [observa] : observa;
  if (!Array.isArray(lista) || lista.length === 0 || lista.some((x) => !cadena(x))) throw new Error('marcasAEventos: observa debe ser una lista no vacía de jugadores');

  const jugadores = new Map();   // id → {id, nombre, entra_tick, dimension}
  for (const j of resultado.jugadores) if (esObjeto(j) && cadena(j.id)) jugadores.set(j.id, j);
  const observados = new Map();   // id → jugador, en el orden de `observa`
  for (const ref of lista) {
    const j = jugadores.get(ref) ?? [...jugadores.values()].find((x) => x.nombre === ref);
    if (!j) throw new Error(`marcasAEventos: el jugador observado '${ref}' no existe en el resultado del script`);
    observados.set(j.id, j);
  }
  const entra = (j) => (Number.isInteger(j.entra_tick) && j.entra_tick >= 0 ? j.entra_tick : 0);
  const clientes = [...observados.values()].map((j) => ({nombre: j.id, entra_tick: entra(j)}));
  const salio = new Set();
  const globales = {...propiedadesIniciales};
  const eventos = [];
  const anotadas = [];
  const motivosAgrupados = new Map();   // motivo → cuenta (un aviso por motivo)
  const vectoresRotos = new Map();      // campo → cuenta de marcas con ese vector presente pero no válido
  const observada = resultado.entidadObservada;

  const marcas = resultado.marcas.map((m, i) => ({m, i}))
    .sort((a, b) => (num(a.m?.tick) && num(b.m?.tick) ? a.m.tick - b.m.tick : 0) || (a.m?.orden ?? 0) - (b.m?.orden ?? 0) || a.i - b.i)
    .map((x) => x.m);

  for (const m of marcas) {
    const nota = {...(esObjeto(m) ? m : {valor_no_valido: m})};
    anotadas.push(nota);
    const descarta = (motivo, {silencioso = false} = {}) => {
      nota.convertida = false; nota.motivo = motivo;
      if (!silencioso) motivosAgrupados.set(motivo, (motivosAgrupados.get(motivo) ?? 0) + 1);
    };
    if (!esObjeto(m) || !Number.isInteger(m.tick) || m.tick < 0 || !cadena(m.tipo)) { descarta('marca mal formada (tick o tipo no válidos)'); continue; }
    const emite = (ev) => {
      eventos.push({tick: m.tick, ...ev, origen: 'script', marca: m.orden});
      nota.convertida = true; nota.evento = eventos.length - 1;
    };
    // Estado del jugador observado al que apunta la marca; devuelve undefined (y anota) si no se le puede entregar.
    const destinatario = (id) => {
      const j = observados.get(id);
      if (!j) { descarta('jugador no observado'); return undefined; }
      if (salio.has(id)) { descarta('el jugador ya había salido del mundo'); return undefined; }
      if (m.tick < entra(j)) { descarta('previa a la entrada del jugador'); return undefined; }
      return j;
    };
    const sobreObservada = () => {
      if (m.entidad !== observada) { descarta('entidad no observada'); return false; }
      return true;
    };

    switch (m.tipo) {
      case 'propiedad_override': {
        if (!sobreObservada() || !destinatario(m.jugador)) break;
        emite({tipo: 'propiedad', clave: m.clave, valor: m.valor, para: [m.jugador]});
        break;
      }
      case 'propiedad_override_quitar': {
        if (!sobreObservada() || !destinatario(m.jugador)) break;
        if (!Object.hasOwn(globales, m.clave)) {
          avisos.aviso(`propiedad_override_quitar de '${m.clave}' sin valor global conocido; el jugador conserva el valor forzado`);
          descarta('sin valor global conocido', {silencioso: true});
          break;
        }
        avisos.supuesto(SUPUESTO_OVERRIDE_QUITADO);
        emite({tipo: 'propiedad', clave: m.clave, valor: globales[m.clave], para: [m.jugador]});
        break;
      }
      case 'propiedad': {
        if (!sobreObservada()) break;
        globales[m.clave] = m.valor;
        emite({tipo: 'propiedad', clave: m.clave, valor: m.valor});
        break;
      }
      case 'sonido': {
        if (m.jugador !== undefined) {
          if (!destinatario(m.jugador)) break;
          emite({tipo: 'sonido', id: m.id, para: [m.jugador]});
          break;
        }
        // sonido de dimensión: los observados presentes (entrados, no salidos y en esa dimensión)
        avisos.supuesto(SUPUESTO_SONIDO_DIMENSION);
        const ajenos = [];
        const para = [];
        for (const j of observados.values()) {
          if (salio.has(j.id) || m.tick < entra(j)) continue;
          if (cadena(m.dimension) && cadena(j.dimension) && j.dimension !== m.dimension) { ajenos.push(j.id); continue; }
          para.push(j.id);
        }
        if (para.length === 0) { descarta(ajenos.length ? 'ningún observado en la dimensión del sonido' : 'ningún observado presente'); break; }
        emite({tipo: 'sonido', id: m.id, para});
        if (ajenos.length) nota.motivo = `no llega a ${ajenos.join(', ')} (otra dimensión)`;
        break;
      }
      case 'particula': {
        if (!particulas) { descarta(MOTIVOS_NO_EVENTO.particula, {silencioso: true}); break; }
        const ubicacion = aVec3(m.ubicacion);
        if (!ubicacion) { descarta('ubicación de partícula no válida'); break; }
        const para = [...observados.values()].filter((j) => !salio.has(j.id) && m.tick >= entra(j) && !(cadena(m.dimension) && cadena(j.dimension) && j.dimension !== m.dimension)).map((j) => j.id);
        if (para.length === 0) { descarta('ningún observado presente en la dimensión de la partícula'); break; }
        emite({tipo: 'particula', id: m.id, ubicacion, para});
        break;
      }
      case 'camara': {
        if (!destinatario(m.jugador)) break;
        const plano = cadena(m.preset) ? m.preset : m.accion;
        if (!cadena(plano)) { descarta('cámara sin preset ni acción'); break; }
        const vec = {};
        const rotos = [];
        for (const campo of ['ubicacion', 'mira_a']) {
          if (m[campo] === undefined) continue;
          const v = aVec3(m[campo]);
          if (v) vec[campo] = v;
          else { rotos.push(campo); vectoresRotos.set(campo, (vectoresRotos.get(campo) ?? 0) + 1); }
        }
        if (rotos.length) nota.motivo = `vector no válido, se omite: ${rotos.join(', ')}`;
        emite({
          tipo: 'camara', plano, ...(m.accion !== undefined ? {accion: m.accion} : {}), ...vec,
          ...(m.ease_ticks !== undefined ? {ease_ticks: m.ease_ticks} : {}),
          ...(Number.isInteger(m.ease_ticks) && m.ease_ticks >= 1 ? {duracion_ticks: m.ease_ticks} : {}),
          para: [m.jugador],
        });
        break;
      }
      case 'animacion': {
        if (!sobreObservada()) break;
        let para;
        if (Array.isArray(m.jugadores)) {
          if (m.jugadores.length === 0) { descarta('players vacío'); break; }
          para = m.jugadores.filter((id) => observados.has(id) && !salio.has(id));
          if (para.length === 0) { descarta('ningún destinatario es un jugador observado presente'); break; }
          para = [...new Set(para)];
        }
        emite({
          tipo: 'animacion', nombre: m.nombre,
          ...(m.controlador !== undefined ? {controlador: m.controlador} : {}), ...(m.nextState !== undefined ? {nextState: m.nextState} : {}),
          ...(m.blendOutTime !== undefined ? {blendOutTime: m.blendOutTime} : {}), ...(m.stopExpression !== undefined ? {stopExpression: m.stopExpression} : {}),
          ...(para ? {para} : {}),
        });
        break;
      }
      default: {
        if (m.tipo === 'jugador' && m.accion === 'sale' && observados.has(m.jugador)) salio.add(m.jugador);
        const motivo = MOTIVOS_NO_EVENTO[m.tipo];
        if (motivo) descarta(motivo, {silencioso: true});
        else descarta(`tipo de marca desconocido (${String(m.tipo).slice(0, 40)})`);
      }
    }
    if (nota.convertida === undefined) nota.convertida = false;
  }

  for (const [campo, n] of vectoresRotos) avisos.aviso(`${n} marca(s) de cámara con vector '${campo}' no válido (se esperaban tres números finitos): se emite sin él`);
  for (const [motivo, n] of motivosAgrupados) avisos.aviso(`${n} marca(s) del script sin convertir: ${motivo}`);
  return {eventos, clientes, marcasAnotadas: anotadas};
}
