// Runtime de la SDK de Warland UI: pila de páginas por jugador, Volver/cerrar, reintentos UserBusy,
// sesiones pedidas al coordinador, revoke, keepalive y modo degradado sin coordinador.
// Puro: sin @minecraft/*; el enlace Bedrock (sdk/bedrock.ts) implementa Ports. Solo depende de ./protocol.js y ./tokens.js.

import type { AckMsg, Initiator, RejectReason, RevokeMsg } from './protocol.js';
import { EVENTS, PROTOCOL_VERSION, decodeMessage, encodeMessage, makeTitle } from './protocol.js';
import { stripCodes } from './tokens.js';

// Lo que el consumidor construye (p. ej. ActionFormData). La marca solo la pone ui.title().
export type FormLike = object;
export type ShowResult = { canceled: boolean; cancelationReason?: 'UserClosed' | 'UserBusy'; selection?: number };
export interface Ports<P, F extends FormLike> {
  sendEvent(id: string, message: string): void; // system.sendScriptEvent
  // trusted = el origen es un script (sourceType Server), no un /scriptevent de jugador.
  onEvent(handler: (id: string, message: string, trusted: boolean) => void): void;
  after(ticks: number, fn: () => void): void; // system.runTimeout
  every(ticks: number, fn: () => void): () => void; // system.runInterval, devuelve cancelador
  show(player: P, form: F): Promise<ShowResult>;
  playerId(player: P): string;
  isValid(player: P): boolean;
  newRequestId(): string;
  warn(message: string): void;
}

// busyRetries = intentos totales de show() ante UserBusy.
export const TIMEOUTS = { registerTicks: 20, openTicks: 10, busyRetries: 3, busyDelayTicks: 5, keepaliveTicks: 400 /* 20 s */ };

export type OpenOutcome =
  | { ok: true; sessionId: string | undefined; degraded: boolean }
  | { ok: false; reason: RejectReason | 'user_busy' | 'invalid_player' };
export interface PageCtx { interfaceId: string; pageId: string; data: unknown; sessionId: string | undefined }
export interface WarlandUIApi<P, F extends FormLike> {
  register(interfaces: string[], contractVersion?: number): void; // sin ack en registerTicks: modo degradado + un aviso
  title(interfaceId: string, text: string): string; // makeTitle(addonId, interfaceId, text)
  page(interfaceId: string, pageId: string, build: (player: P, data: unknown) => F): void;
  onSelect(interfaceId: string, pageId: string, handler: (player: P, selection: number, ctx: PageCtx) => void): void;
  open(player: P, interfaceId: string, pageId: string, data?: unknown, opts?: { initiator?: Initiator }): Promise<OpenOutcome>;
  push(player: P, pageId: string, data?: unknown): Promise<OpenOutcome>; // apila e informa navigate push
  back(player: P): void; // desapila; con pila [p0] cierra la sesión
  close(player: P, reason?: 'finished'): void;
  onRevoked(handler: (player: P | undefined, msg: RevokeMsg) => void): void;
  // Descarta la sesión local y los open pendientes de ese jugador (el enlace Bedrock lo llama en playerLeave).
  forgetPlayer(playerId: string): void;
}

interface Frame { pageId: string; data: unknown }
interface Session<P> {
  player: P; playerId: string; interfaceId: string;
  sessionId: string | undefined; generation: number | undefined; degraded: boolean;
  stack: Frame[]; showSeq: number; stopKeepalive: (() => void) | undefined;
}
interface PendingOpen<P> {
  player: P; playerId: string; interfaceId: string; frame: Frame;
  resolve: (outcome: OpenOutcome) => void; timedOut: boolean;
}
type RegisterState = 'none' | 'pending' | 'ok' | 'failed';

const MAX_LATE_GRANTS = 64;
const MAX_LATE_REGISTERS = 8;

export function createWarlandUI<P, F extends FormLike>(addonId: string, ports: Ports<P, F>): WarlandUIApi<P, F> {
  makeTitle(addonId, 'x', ''); // valida addonId al crear
  const builders = new Map<string, (player: P, data: unknown) => F>();
  const selectHandlers = new Map<string, (player: P, selection: number, ctx: PageCtx) => void>();
  const revokeHandlers: ((player: P | undefined, msg: RevokeMsg) => void)[] = [];
  const sessions = new Map<string, Session<P>>(); // por playerId
  const pendingOpens = new Map<string, PendingOpen<P>>(); // por requestId
  const lateGrants = new Map<string, string>(); // requestId de open vencido -> interfaceId (un ok tardío se libera)
  let registerState: RegisterState = 'none';
  let registerRequestId: string | undefined;
  let registerArgs: { interfaces: string[]; contractVersion: number } | undefined;
  const lateRegisters = new Set<string>(); // requestId de register vencidos: un ok tardío recupera el modo normal
  let retryInFlight: string | undefined;
  let registerDeferred = false; // register programado y aún no enviado
  const afterRegisterSend: (() => void)[] = []; // envíos que exigen registro previo, en orden
  let warnedDegraded = false;

  const key = (interfaceId: string, pageId: string): string => `${interfaceId}\u0000${pageId}`;
  const safeWarn = (message: string): void => { try { ports.warn(message); } catch { /* nunca rompe el flujo */ } };
  const send = (id: string, msg: object): void => {
    try { ports.sendEvent(id, encodeMessage(msg)); } catch (error) { safeWarn(`[Warland UI] No se pudo enviar ${id}: ${String(error)}`); }
  };
  const warnDegraded = (): void => {
    if (warnedDegraded) return;
    warnedDegraded = true;
    safeWarn(`[Warland UI] Coordinador no disponible para '${addonId}': los menús se abren en modo degradado, sin exclusión mutua.`);
  };
  const isCurrent = (s: Session<P>): boolean => sessions.get(s.playerId) === s;
  const idOf = (player: P): string | undefined => { try { return ports.playerId(player); } catch { return undefined; } };
  const rememberLateRegister = (requestId: string): void => {
    lateRegisters.add(requestId);
    if (lateRegisters.size > MAX_LATE_REGISTERS) {
      const oldest = lateRegisters.values().next();
      if (!oldest.done) lateRegisters.delete(oldest.value);
    }
  };
  // En modo degradado, reenvía register (uno en vuelo como máximo); el open actual sigue degradado.
  const retryRegister = (): void => {
    if (!registerArgs || retryInFlight !== undefined) return;
    const requestId = ports.newRequestId();
    retryInFlight = requestId;
    rememberLateRegister(requestId);
    send(EVENTS.register, { protocolVersion: PROTOCOL_VERSION, requestId, addonId, ...registerArgs });
    ports.after(TIMEOUTS.registerTicks, () => { if (retryInFlight === requestId) retryInFlight = undefined; });
  };
  const isValid = (player: P): boolean => { try { return ports.isValid(player); } catch { return false; } };
  // Solo las sesiones concedidas por el coordinador informan; las degradadas no envían nada.
  const report = (s: Session<P>, id: string, extra: object): void => {
    if (s.degraded || s.sessionId === undefined || s.generation === undefined) return;
    send(id, {
      protocolVersion: PROTOCOL_VERSION, requestId: ports.newRequestId(), addonId, interfaceId: s.interfaceId,
      playerId: s.playerId, sessionId: s.sessionId, generation: s.generation, ...extra,
    });
  };
  const stopKeepalive = (s: Session<P>): void => {
    const stop = s.stopKeepalive;
    s.stopKeepalive = undefined;
    if (stop) { try { stop(); } catch { /* ignorado */ } }
  };
  // Termina la sesión local: cualquier show() pendiente o reintento programado queda invalidado.
  const end = (s: Session<P>): void => {
    stopKeepalive(s);
    s.showSeq += 1;
    if (isCurrent(s)) sessions.delete(s.playerId);
  };
  const top = (s: Session<P>): Frame => s.stack[s.stack.length - 1] as Frame;

  // Muestra la página superior de la pila; resuelve tras el primer resultado de show() (o el fallo por UserBusy).
  function display(s: Session<P>): Promise<OpenOutcome> {
    const granted: OpenOutcome = { ok: true, sessionId: s.sessionId, degraded: s.degraded };
    s.showSeq += 1; // un display nuevo invalida el show() anterior de esta sesión
    const token = s.showSeq;
    const live = (): boolean => isCurrent(s) && s.showSeq === token;
    return new Promise<OpenOutcome>((resolve) => {
      const attempt = (n: number): void => {
        if (!live()) { resolve(granted); return; }
        if (!isValid(s.player)) {
          report(s, EVENTS.close, { reason: 'finished' });
          end(s);
          resolve({ ok: false, reason: 'invalid_player' });
          return;
        }
        const frame = top(s);
        const build = builders.get(key(s.interfaceId, frame.pageId));
        let shown: Promise<ShowResult>;
        try {
          if (!build) throw new Error(`página sin registrar: ${s.interfaceId}/${frame.pageId}`);
          shown = ports.show(s.player, build(s.player, frame.data));
        } catch (error) {
          shown = Promise.reject(error);
        }
        if (!s.degraded) {
          stopKeepalive(s);
          s.stopKeepalive = ports.every(TIMEOUTS.keepaliveTicks, () => {
            if (live()) report(s, EVENTS.navigate, { pageId: top(s).pageId, action: 'keepalive' });
          });
        }
        shown.then((result) => {
          if (!live()) { resolve(granted); return; } // revoke, cierre o nueva generación: se descarta
          stopKeepalive(s);
          if (result.canceled && result.cancelationReason === 'UserBusy') {
            if (n < TIMEOUTS.busyRetries) {
              ports.after(TIMEOUTS.busyDelayTicks, () => attempt(n + 1));
              return;
            }
            report(s, EVENTS.close, { reason: 'user_busy' });
            end(s);
            safeWarn(`[Warland UI] Jugador ocupado: no se pudo abrir ${s.interfaceId}/${frame.pageId} tras ${TIMEOUTS.busyRetries} intentos.`);
            resolve({ ok: false, reason: 'user_busy' });
            return;
          }
          if (result.canceled || typeof result.selection !== 'number') {
            // UserClosed (X): cierra toda la sesión y no reabre nada.
            report(s, EVENTS.close, { reason: 'closed' });
            end(s);
            resolve(granted);
            return;
          }
          report(s, EVENTS.result, { pageId: frame.pageId, outcome: 'selected', selection: result.selection });
          resolve(granted);
          const handler = selectHandlers.get(key(s.interfaceId, frame.pageId));
          if (!handler) return;
          try {
            handler(s.player, result.selection, { interfaceId: s.interfaceId, pageId: frame.pageId, data: frame.data, sessionId: s.sessionId });
          } catch (error) {
            safeWarn(`[Warland UI] Error en onSelect ${s.interfaceId}/${frame.pageId}: ${String(error)}`);
          }
        }, (error: unknown) => {
          if (!live()) { resolve(granted); return; }
          safeWarn(`[Warland UI] show() falló en ${s.interfaceId}/${frame.pageId}: ${String(error)}`);
          report(s, EVENTS.close, { reason: 'closed' });
          end(s);
          resolve(granted);
        });
      };
      attempt(1);
    });
  }

  function start(pending: PendingOpen<P>, sessionId: string | undefined, generation: number | undefined): void {
    const previous = sessions.get(pending.playerId);
    if (previous) end(previous); // misma consumidora: la nueva concesión reemplaza a la anterior
    const s: Session<P> = {
      player: pending.player, playerId: pending.playerId, interfaceId: pending.interfaceId,
      sessionId, generation, degraded: sessionId === undefined, stack: [pending.frame], showSeq: 0, stopKeepalive: undefined,
    };
    sessions.set(s.playerId, s);
    void display(s).then(pending.resolve);
  }

  function degrade(requestId: string, pending: PendingOpen<P>): void {
    if (pendingOpens.get(requestId) !== pending) return;
    pendingOpens.delete(requestId);
    lateGrants.set(requestId, pending.interfaceId);
    if (lateGrants.size > MAX_LATE_GRANTS) {
      const oldest = lateGrants.keys().next();
      if (!oldest.done) lateGrants.delete(oldest.value);
    }
    warnDegraded();
    start(pending, undefined, undefined);
  }

  function onOpenTimeout(requestId: string): void {
    const pending = pendingOpens.get(requestId);
    if (!pending) return;
    // Un open enviado antes del ack de register espera a que ese ack llegue o venza.
    if (registerState === 'pending') { pending.timedOut = true; return; }
    degrade(requestId, pending);
  }

  function settleRegister(state: 'ok' | 'failed'): void {
    registerState = state;
    if (state === 'failed') warnDegraded();
    for (const [requestId, pending] of [...pendingOpens]) {
      if (pending.timedOut || state === 'failed') degrade(requestId, pending);
    }
  }

  function onAck(msg: AckMsg): void {
    if (lateRegisters.has(msg.requestId)) {
      lateRegisters.delete(msg.requestId);
      if (retryInFlight === msg.requestId) retryInFlight = undefined;
      if (msg.status === 'ok' && registerState === 'failed') registerState = 'ok';
      return;
    }
    if (msg.requestId === registerRequestId) {
      registerRequestId = undefined;
      if (msg.status === 'ok') settleRegister('ok');
      else {
        safeWarn(`[Warland UI] El coordinador rechazó el registro de '${addonId}' (${msg.reason ?? 'sin motivo'}).`);
        settleRegister('failed');
      }
      return;
    }
    const pending = pendingOpens.get(msg.requestId);
    if (!pending) {
      const interfaceId = lateGrants.get(msg.requestId);
      if (interfaceId !== undefined && msg.status === 'ok' && msg.sessionId !== undefined && msg.generation !== undefined && msg.playerId !== undefined) {
        // Concesión llegada tras abrir en modo degradado: se libera para no bloquear a otros addons.
        lateGrants.delete(msg.requestId);
        send(EVENTS.close, {
          protocolVersion: PROTOCOL_VERSION, requestId: ports.newRequestId(), addonId, interfaceId,
          playerId: msg.playerId, sessionId: msg.sessionId, generation: msg.generation, reason: 'finished',
        });
      }
      return;
    }
    if (msg.playerId !== undefined && msg.playerId !== pending.playerId) return;
    if (msg.status === 'ok' && (msg.sessionId === undefined || msg.generation === undefined)) return;
    pendingOpens.delete(msg.requestId);
    if (msg.status !== 'ok') { pending.resolve({ ok: false, reason: msg.reason ?? 'bad_message' }); return; }
    start(pending, msg.sessionId, msg.generation);
  }

  function onRevoke(msg: RevokeMsg): void {
    const s = sessions.get(msg.playerId);
    if (s) {
      // Solo se revoca la sesión exacta; un revoke de una sesión anterior no toca la actual.
      if (s.degraded || s.sessionId !== msg.sessionId || s.generation !== msg.generation || s.interfaceId !== msg.interfaceId) return;
      end(s);
    }
    for (const handler of revokeHandlers) {
      try { handler(s?.player, msg); } catch (error) { safeWarn(`[Warland UI] Error en onRevoked: ${String(error)}`); }
    }
  }

  ports.onEvent((id, message, trusted) => {
    if (!trusted) return; // un /scriptevent de jugador no puede falsificar ack ni revoke
    try {
      if (id === EVENTS.ack) {
        const decoded = decodeMessage<AckMsg>('ack', message);
        if (decoded.ok && decoded.msg.addonId === addonId) onAck(decoded.msg);
      } else if (id === EVENTS.revoke) {
        const decoded = decodeMessage<RevokeMsg>('revoke', message);
        if (decoded.ok && decoded.msg.addonId === addonId) onRevoke(decoded.msg);
      }
      // Cualquier otro id (incluidos warland_ui:* desconocidos) se ignora.
    } catch (error) {
      safeWarn(`[Warland UI] Error al procesar ${id}: ${String(error)}`);
    }
  });

  return {
    register(interfaces, contractVersion = 1) {
      const requestId = ports.newRequestId();
      registerRequestId = requestId;
      registerArgs = { interfaces: [...interfaces], contractVersion };
      registerState = 'pending';
      registerDeferred = true;
      // sendScriptEvent no se admite en ejecución temprana (carga del script): el envío real se difiere
      // al tick siguiente y el plazo de ack se mide desde ese envío.
      ports.after(1, () => {
        if (registerRequestId !== requestId) return;
        send(EVENTS.register, { protocolVersion: PROTOCOL_VERSION, requestId, addonId, interfaces: [...interfaces], contractVersion });
        registerDeferred = false;
        for (const queued of afterRegisterSend.splice(0)) queued(); // los open adelantados salen tras el register
        ports.after(TIMEOUTS.registerTicks, () => {
          if (registerRequestId !== requestId) return;
          registerRequestId = undefined;
          rememberLateRegister(requestId);
          settleRegister('failed');
        });
      });
    },
    title(interfaceId, text) {
      return makeTitle(addonId, interfaceId, stripCodes(text)); // el texto del consumidor nunca forja otra marca
    },
    page(interfaceId, pageId, build) {
      makeTitle(addonId, interfaceId, ''); // valida interfaceId
      builders.set(key(interfaceId, pageId), build);
    },
    onSelect(interfaceId, pageId, handler) {
      selectHandlers.set(key(interfaceId, pageId), handler);
    },
    open(player, interfaceId, pageId, data, opts) {
      if (!isValid(player)) return Promise.resolve({ ok: false, reason: 'invalid_player' });
      const playerId = idOf(player);
      if (playerId === undefined) return Promise.resolve({ ok: false, reason: 'invalid_player' });
      return new Promise<OpenOutcome>((resolve) => {
        const pending: PendingOpen<P> = { player, playerId, interfaceId, frame: { pageId, data }, resolve, timedOut: false };
        if (registerState === 'failed') {
          retryRegister();
          warnDegraded();
          start(pending, undefined, undefined);
          return;
        }
        const requestId = ports.newRequestId();
        pendingOpens.set(requestId, pending);
        const sendOpen = (): void => send(EVENTS.open, {
          protocolVersion: PROTOCOL_VERSION, requestId, addonId, interfaceId, pageId, playerId, initiator: opts?.initiator ?? 'player',
        });
        if (registerDeferred) afterRegisterSend.push(() => { if (pendingOpens.has(requestId)) sendOpen(); });
        else sendOpen();
        ports.after(TIMEOUTS.openTicks, () => onOpenTimeout(requestId));
      });
    },
    push(player, pageId, data) {
      const s = sessions.get(idOf(player) ?? '');
      if (!s) return Promise.resolve({ ok: false, reason: 'stale' });
      s.stack.push({ pageId, data });
      report(s, EVENTS.navigate, { pageId, action: 'push' });
      return display(s);
    },
    back(player) {
      const s = sessions.get(idOf(player) ?? '');
      if (!s) return;
      if (s.stack.length <= 1) {
        report(s, EVENTS.close, { reason: 'back' });
        end(s);
        return;
      }
      const popped = s.stack.pop() as Frame;
      report(s, EVENTS.navigate, { pageId: popped.pageId, action: 'pop' });
      void display(s);
    },
    close(player, reason = 'finished') {
      const s = sessions.get(idOf(player) ?? '');
      if (!s) return;
      report(s, EVENTS.close, { reason });
      end(s);
    },
    onRevoked(handler) {
      revokeHandlers.push(handler);
    },
    forgetPlayer(playerId) {
      // Los open pendientes descartados los cubre el playerLeave / caducidad de lease del coordinador.
      const s = sessions.get(playerId);
      if (s) end(s);
      for (const [requestId, pending] of [...pendingOpens]) {
        if (pending.playerId !== playerId) continue;
        pendingOpens.delete(requestId);
        pending.resolve({ ok: false, reason: 'invalid_player' });
      }
    },
  };
}
