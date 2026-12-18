// Núcleo de simulación: estado compartido (reloj lógico de ticks, buses, registro).
// Isomorfo: corre igual en Node y en el navegador. Sin setInterval: quien avanza el reloj
// es la prueba, el CLI o el panel (avanzar / avanzarAsync).

const buses = new Set();
let temporizadores = [];
let siguienteHandle = 1;

function ceder() {
  return new Promise((r) => (typeof setImmediate === 'function' ? setImmediate(r) : setTimeout(r, 0)));
}

/** Bus de eventos con aislamiento de excepciones de suscriptores. */
export function crearBus() {
  let suscriptores = [];
  const bus = {
    subscribe(fn) { suscriptores.push(fn); return fn; },
    unsubscribe(fn) { suscriptores = suscriptores.filter((f) => f !== fn); },
    emit(ev) {
      for (const fn of [...suscriptores]) {
        try { fn(ev); } catch (e) {
          sim.registrar('error', {mensaje: String(e && e.message ? e.message : e), pila: e && e.stack ? String(e.stack) : undefined});
        }
      }
    },
    _vaciar() { suscriptores = []; },
  };
  buses.add(bus);
  return bus;
}

export const sim = {
  tick: 0,
  /** Desplazamiento del reloj visible (`mundo.tick`): no mueve los temporizadores, solo lo que ve el addon. */
  origen: 0,
  get reloj() { return sim.tick + sim.origen; },
  players: new Map(),
  world: {props: new Map()},
  forms: {abierto: new Map(), alAbrir: undefined},
  avisos: [],
  /** Marcas de efectos observables (ver mc/marcas.js); se vacían en `reiniciar`. */
  marcas: [],
  marcasRecortadas: false,
  ordenMarca: 0,
  /** Entidades y dimensiones del mundo simulado (ver mc/mundo.js); se vacían en `reiniciar`. */
  mundo: {entidades: new Map(), dimensiones: new Map()},
  log: [],
  alReiniciar: [],
  alRegistrar: undefined,

  programar(fn, ticks, repetir = false) {
    const intervalo = Math.max(1, Math.floor(Number(ticks) || 0));
    const handle = siguienteHandle++;
    temporizadores.push({handle, fn, intervalo, repetir, vence: sim.tick + intervalo, orden: handle});
    return handle;
  },

  cancelar(handle) {
    temporizadores = temporizadores.filter((t) => t.handle !== handle);
  },

  /** Avanza un solo tick y ejecuta lo vencido, en orden de vencimiento y programación. */
  _unTick() {
    sim.tick += 1;
    const vencidos = temporizadores
      .filter((t) => t.vence <= sim.tick)
      .sort((a, b) => a.vence - b.vence || a.orden - b.orden);
    for (const t of vencidos) {
      if (!temporizadores.includes(t)) continue; // cancelado por un callback anterior
      if (t.repetir) t.vence = sim.tick + t.intervalo;
      else temporizadores = temporizadores.filter((x) => x !== t);
      try {
        const r = t.fn();
        if (r && typeof r.then === 'function') {
          r.then(undefined, (e) => sim.registrar('error', {mensaje: String(e && e.message ? e.message : e), pila: e && e.stack ? String(e.stack) : undefined}));
        }
      } catch (e) {
        sim.registrar('error', {mensaje: String(e && e.message ? e.message : e), pila: e && e.stack ? String(e.stack) : undefined});
      }
    }
  },

  avanzar(ticks = 1) {
    for (let i = 0; i < ticks; i++) sim._unTick();
  },

  async avanzarAsync(ticks = 1) {
    for (let i = 0; i < ticks; i++) {
      sim._unTick();
      await ceder();
    }
  },

  async esperarHasta(pred, maxTicks) {
    if (pred()) return true;
    for (let i = 0; i < maxTicks; i++) {
      await sim.avanzarAsync(1);
      if (pred()) return true;
    }
    return false;
  },

  registrar(tipo, datos = {}) {
    const entrada = {tick: sim.reloj, tipo, ...datos};
    sim.log.push(entrada);
    if (sim.alRegistrar) {
      try { sim.alRegistrar(entrada); } catch { /* el registro no debe romper la simulación */ }
    }
  },

  reiniciar() {
    sim._restaurarTick?.(); // quita la envoltura del perfilador, si la hay
    temporizadores = [];
    for (const b of buses) b._vaciar();
    sim.players.clear();
    sim.world.props.clear();
    sim.avisos.length = 0;
    sim.log.length = 0;
    sim.marcas.length = 0;
    sim.marcasRecortadas = false;
    sim.ordenMarca = 0;
    sim.mundo.entidades.clear();
    sim.mundo.dimensiones.clear();
    sim.tick = 0;
    sim.origen = 0;
    for (const cb of [...sim.alReiniciar]) {
      try { cb(); } catch (e) {
        sim.registrar('error', {mensaje: String(e && e.message ? e.message : e)});
      }
    }
  },
};
