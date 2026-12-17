// @minecraft/server-ui simulado (2.0.0): ActionFormData con show() que queda pendiente
// hasta que el usuario (el simulador) responde o cierra. Isomorfo (Node y navegador).
import {sim} from './nucleo.js';
import {crearNoSimulado} from './no_simulado.js';

export const FormCancelationReason = Object.freeze({UserBusy: 'UserBusy', UserClosed: 'UserClosed'});
export const FormRejectReason = Object.freeze({MalformedResponse: 'MalformedResponse', PlayerQuit: 'PlayerQuit', ServerShutdown: 'ServerShutdown'});

let siguienteId = 1;

const avisados = new Set();
function avisarUnaVez(clave, mensaje) {
  if (avisados.has(clave)) return;
  avisados.add(clave);
  sim.registrar('aviso', {mensaje});
}

/** string o RawMessage a texto; formas no soportadas se conservan como [RawMessage] con aviso. */
function aTexto(valor) {
  if (typeof valor === 'string') return valor;
  if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
    if (typeof valor.text === 'string' && valor.translate === undefined && valor.rawtext === undefined) return valor.text;
    if (typeof valor.translate === 'string' && valor.text === undefined && valor.rawtext === undefined) {
      avisarUnaVez(`translate:${valor.translate}`, `RawMessage translate "${valor.translate}" se muestra como su clave${valor.with ? ' (with ignorado)' : ''}`);
      return valor.translate;
    }
    if (Array.isArray(valor.rawtext) && valor.text === undefined && valor.translate === undefined) {
      avisarUnaVez('rawtext', 'RawMessage rawtext se concatena como texto plano');
      return valor.rawtext.map(aTexto).map((t) => (typeof t === 'string' ? t : '[RawMessage]')).join('');
    }
  }
  sim.registrar('aviso', {mensaje: 'RawMessage con forma no soportada en server-ui simulado; se guarda tal cual'});
  return [valor];
}

export class ActionFormData {
  constructor() {
    this._titulo = '';
    this._cuerpo = '';
    this._botones = [];
    this._extras = [];
  }
  title(t) { this._titulo = aTexto(t); return this; }
  body(t) { this._cuerpo = aTexto(t); return this; }
  button(texto, icono) { this._botones.push({texto: aTexto(texto), icono}); return this; }
  divider() { this._extras.push({tipo: 'divider'}); return this; }
  header(t) { this._extras.push({tipo: 'header', texto: aTexto(t)}); return this; }
  label(t) { this._extras.push({tipo: 'label', texto: aTexto(t)}); return this; }

  show(player) {
    const playerId = player && player.id;
    if (sim.forms.abierto.has(playerId)) {
      sim.registrar('formulario_ocupado', {jugador: player && player.name, titulo: this._titulo, abierto: sim.forms.abierto.get(playerId).titulo, cancelationReason: 'UserBusy'});
      return Promise.resolve({canceled: true, cancelationReason: FormCancelationReason.UserBusy});
    }
    return new Promise((resolve) => {
      const entrada = {
        id: `form_${siguienteId++}`,
        playerId,
        tipo: 'action',
        titulo: this._titulo,
        cuerpo: this._cuerpo,
        botones: this._botones.map((b) => ({...b})),
        extras: this._extras.map((e) => ({...e})),
        resolver: resolve,
      };
      sim.forms.abierto.set(playerId, entrada);
      sim.registrar('formulario', {jugador: player && player.name, id: entrada.id, titulo: entrada.titulo, botones: entrada.botones.length});
      if (sim.forms.alAbrir) {
        try { sim.forms.alAbrir(entrada); } catch (e) {
          sim.registrar('error', {mensaje: String(e && e.message ? e.message : e)});
        }
      }
    });
  }
}

function noSimulado(nombre) {
  return class {
    constructor() {
      // Cualquier método del constructor encadenado devuelve this; solo show() falla.
      const yo = this;
      const proxy = new Proxy(yo, {
        get(t, clave) {
          if (clave === 'show') return () => { crearNoSimulado(`server-ui.${nombre}.show`); throw new Error(`No simulado: server-ui.${nombre}.show (F3)`); };
          if (clave === 'then' || typeof clave === 'symbol') return Reflect.get(t, clave);
          return () => proxy;
        },
      });
      return proxy;
    }
  };
}
export const MessageFormData = noSimulado('MessageFormData');
export const ModalFormData = noSimulado('ModalFormData');

/** Quita la entrada y resuelve su promesa una sola vez. */
function cerrarEntrada(entrada, resultado) {
  if (sim.forms.abierto.get(entrada.playerId) === entrada) sim.forms.abierto.delete(entrada.playerId);
  entrada.resolver(resultado);
}

export function formularioAbierto(playerId) {
  return sim.forms.abierto.get(playerId);
}

export function responder(playerId, indice, formId) {
  const entrada = sim.forms.abierto.get(playerId);
  if (!entrada) {
    sim.registrar('error', {mensaje: `responder: no hay formulario abierto para ${playerId}`});
    return;
  }
  if (formId !== undefined && formId !== entrada.id) {
    sim.registrar('error', {mensaje: `responder: el formulario ${formId} ya no está abierto (abierto: ${entrada.id})`});
    return;
  }
  if (!Number.isInteger(indice) || indice < 0 || indice >= entrada.botones.length) {
    throw new RangeError(`responder: índice ${indice} fuera de rango (el formulario ${entrada.id} tiene ${entrada.botones.length} botones)`);
  }
  cerrarEntrada(entrada, {canceled: false, selection: indice});
}

export function cerrar(playerId) {
  const entrada = sim.forms.abierto.get(playerId);
  if (!entrada) return;
  cerrarEntrada(entrada, {canceled: true, cancelationReason: FormCancelationReason.UserClosed});
}

export const uiManager = {
  closeAllForms(player) { cerrar(player && player.id); },
};

// Un reinicio de la simulación cierra todo pendiente como UserClosed (nunca queda colgado).
sim.alReiniciar.push(() => {
  avisados.clear();
  for (const entrada of [...sim.forms.abierto.values()]) {
    cerrarEntrada(entrada, {canceled: true, cancelationReason: FormCancelationReason.UserClosed});
  }
  sim.forms.abierto.clear();
});
