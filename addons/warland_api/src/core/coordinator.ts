// Máquina de estados pura del coordinador de Warland API (spec 6.2, 6.3, 14).
// Sin dependencias de @minecraft/*: el tiempo y la presencia de jugadores se inyectan.
// El coordinador solo arbitra leases por jugador; nunca llama a show() ni concede nada al jugador.

import type {
  AckMsg, CloseMsg, NavigateMsg, OpenMsg, RegisterMsg, RejectReason, ResultMsg, RevokeMsg, SessionRef,
} from '../../sdk/protocol.js';
import { EVENTS, MAX_REQUEST_ID_LENGTH, PROTOCOL_VERSION, decodeMessage, encodeMessage } from '../../sdk/protocol.js';

export interface CoordinatorDeps {
  now(): number; bootId: string; leaseMs?: number /* 60000 */; knownPlayer?(playerId: string): boolean;
  onError?(error: unknown): void; // error interno atrapado en handle (el adaptador lo cuenta)
}
export type Effect = { event: typeof EVENTS.ack; payload: AckMsg } | { event: typeof EVENTS.revoke; payload: RevokeMsg };
export interface SessionSnapshot { playerId: string; owner: string; interfaceId: string; sessionId: string; generation: number; stack: string[]; leaseUntil: number }
export interface Coordinator {
  handle(event: string /* uno de EVENTS.* entrante */, raw: string): Effect[]; // nunca lanza
  playerLeft(playerId: string): void;
  expire(): string[]; // playerIds liberados por caducidad
  snapshot(): { sessions: SessionSnapshot[]; registered: { addonId: string; interfaces: string[]; contractVersion: number }[] };
}

export const DEFAULT_LEASE_MS = 60000;
export const DEDUP_CACHE_SIZE = 256; // requestId recordados por addon
export const BOOT_ID_PATTERN = /^[A-Za-z0-9_-]{1,16}$/; // corto y seguro: forma parte de sessionId y del ack
export const MAX_STACK_DEPTH = 64; // un push más allá se ignora (el lease sí se renueva)

interface Session { owner: string; interfaceId: string; sessionId: string; generation: number; stack: string[]; leaseUntil: number }
interface Addon {
  interfaces: string[]; contractVersion: number;
  // requestId -> ack ya emitido (register/open) o null (informe ya aplicado, que no lleva ack).
  seen: Map<string, AckMsg | null>;
}
type Report = { kind: 'navigate'; msg: NavigateMsg } | { kind: 'result'; msg: ResultMsg } | { kind: 'close'; msg: CloseMsg };

export function createCoordinator(deps: CoordinatorDeps): Coordinator {
  const leaseMs = deps.leaseMs ?? DEFAULT_LEASE_MS;
  if (typeof leaseMs !== 'number' || !Number.isFinite(leaseMs) || leaseMs <= 0) throw new Error(`leaseMs inválido: ${String(leaseMs)}`);
  if (typeof deps.bootId !== 'string' || !BOOT_ID_PATTERN.test(deps.bootId)) throw new Error(`bootId inválido: ${String(deps.bootId)}`);
  const sessions = new Map<string, Session>(); // por playerId
  const addons = new Map<string, Addon>(); // por addonId
  let generation = 0; // monotónico por instancia; una recarga empieza otro bootId

  const ack = (payload: AckMsg): Effect => ({ event: EVENTS.ack, payload });
  const rejected = (addonId: string, requestId: string, reason: RejectReason, playerId?: string): AckMsg => {
    const a: AckMsg = { protocolVersion: PROTOCOL_VERSION, requestId, addonId, status: 'rejected', reason };
    if (playerId !== undefined) a.playerId = playerId;
    return a;
  };
  const replay = (stored: AckMsg | null | undefined): Effect[] => (stored ? [ack(stored)] : []);

  // Sesión activa del jugador; un lease caducado cuenta como libre aunque expire() aún no haya corrido.
  function active(playerId: string): Session | undefined {
    const s = sessions.get(playerId);
    if (s && s.leaseUntil <= deps.now()) { sessions.delete(playerId); return undefined; }
    return s;
  }

  function remember(addon: Addon, requestId: string, value: AckMsg | null): void {
    addon.seen.set(requestId, value);
    if (addon.seen.size > DEDUP_CACHE_SIZE) {
      const oldest = addon.seen.keys().next();
      if (!oldest.done) addon.seen.delete(oldest.value);
    }
  }

  function onRegister(msg: RegisterMsg): Effect[] {
    const prev = addons.get(msg.addonId);
    if (prev?.seen.has(msg.requestId)) return replay(prev.seen.get(msg.requestId));
    const okAck: AckMsg = { protocolVersion: PROTOCOL_VERSION, requestId: msg.requestId, addonId: msg.addonId, status: 'ok' };
    // Un registro nuevo (p. ej. tras recargar el consumidor) reemplaza interfaces y reinicia su caché de requestId.
    const addon: Addon = { interfaces: [...new Set(msg.interfaces)], contractVersion: msg.contractVersion, seen: new Map() };
    addons.set(msg.addonId, addon);
    remember(addon, msg.requestId, okAck);
    return [ack(okAck)];
  }

  function decideOpen(msg: OpenMsg, addon: Addon): Effect[] {
    if (!addon.interfaces.includes(msg.interfaceId)) return [ack(rejected(msg.addonId, msg.requestId, 'unknown_interface', msg.playerId))];
    const previous = active(msg.playerId);
    const effects: Effect[] = [];
    if (previous && previous.owner !== msg.addonId) {
      if (msg.initiator === 'system') return [ack(rejected(msg.addonId, msg.requestId, 'busy', msg.playerId))];
      effects.push({
        event: EVENTS.revoke,
        payload: {
          protocolVersion: PROTOCOL_VERSION, requestId: `revoke-${previous.sessionId}`, addonId: previous.owner,
          interfaceId: previous.interfaceId, playerId: msg.playerId, sessionId: previous.sessionId, generation: previous.generation,
        },
      });
    }
    generation += 1;
    const sessionId = `${deps.bootId}-${generation}`;
    sessions.set(msg.playerId, {
      owner: msg.addonId, interfaceId: msg.interfaceId, sessionId, generation, stack: [msg.pageId], leaseUntil: deps.now() + leaseMs,
    });
    const okAck: AckMsg = {
      protocolVersion: PROTOCOL_VERSION, requestId: msg.requestId, addonId: msg.addonId, status: 'ok',
      playerId: msg.playerId, sessionId, generation,
    };
    return [ack(okAck), ...effects];
  }

  function onOpen(msg: OpenMsg): Effect[] {
    const addon = addons.get(msg.addonId);
    if (!addon) return [ack(rejected(msg.addonId, msg.requestId, 'unknown_addon', msg.playerId))];
    if (addon.seen.has(msg.requestId)) return replay(addon.seen.get(msg.requestId));
    const effects = decideOpen(msg, addon);
    const first = effects[0];
    remember(addon, msg.requestId, first && first.event === EVENTS.ack ? first.payload : null);
    return effects;
  }

  // Un informe solo cuenta si coincide con la sesión activa (propietario, interfaz, sessionId y generation).
  function matching(ref: SessionRef): Session | undefined {
    const s = active(ref.playerId);
    if (!s || s.owner !== ref.addonId || s.interfaceId !== ref.interfaceId || s.sessionId !== ref.sessionId || s.generation !== ref.generation) return undefined;
    return s;
  }

  function onReport(report: Report): Effect[] {
    const { msg } = report;
    const addon = addons.get(msg.addonId);
    if (!addon || addon.seen.has(msg.requestId)) return [];
    const s = matching(msg);
    if (!s) return []; // obsoleto: se descarta sin ack ('stale' queda reservado en v1)
    remember(addon, msg.requestId, null);
    s.leaseUntil = deps.now() + leaseMs;
    if (report.kind === 'close') sessions.delete(msg.playerId);
    else if (report.kind === 'navigate') {
      if (report.msg.action === 'push') {
        if (s.stack.length < MAX_STACK_DEPTH) s.stack.push(report.msg.pageId);
      } else if (report.msg.action === 'pop') {
        if (s.stack.length <= 1) sessions.delete(msg.playerId);
        else s.stack.pop();
      }
      // 'keepalive' solo renueva el lease.
    }
    return [];
  }

  function dispatch(event: string, raw: string): Effect[] {
    const kind = event === EVENTS.register ? 'register' : event === EVENTS.open ? 'open'
      : event === EVENTS.navigate ? 'navigate' : event === EVENTS.result ? 'result' : event === EVENTS.close ? 'close' : undefined;
    if (!kind) return []; // revoke/ack son salientes; otros ids no son del protocolo
    const decoded = decodeMessage<RegisterMsg & OpenMsg & NavigateMsg & ResultMsg & CloseMsg>(kind, raw);
    if (!decoded.ok) {
      // Solo se responde si el fallo conserva addonId y requestId válidos (decodeMessage ya los filtra).
      if (decoded.addonId === undefined || decoded.requestId === undefined) return [];
      return [ack(rejected(decoded.addonId, decoded.requestId, decoded.reason))];
    }
    const msg = decoded.msg;
    // Un requestId que no se puede devolver en el ack se descarta sin respuesta.
    if (msg.requestId.length > MAX_REQUEST_ID_LENGTH) return [];
    if (kind !== 'register' && deps.knownPlayer && !deps.knownPlayer(msg.playerId)) {
      return [ack(rejected(msg.addonId, msg.requestId, 'bad_message'))];
    }
    switch (kind) {
      case 'register': return onRegister(msg);
      case 'open': return onOpen(msg);
      case 'navigate': return onReport({ kind, msg });
      case 'result': return onReport({ kind, msg });
      case 'close': return onReport({ kind, msg });
    }
  }

  // Solo salen efectos codificables dentro del límite de tamaño: el adaptador nunca ve un encode que lance.
  function encodable(effect: Effect): boolean {
    try { encodeMessage(effect.payload); return true; } catch { return false; }
  }

  return {
    handle(event, raw) {
      try { return dispatch(event, raw).filter(encodable); } catch (error) {
        try { deps.onError?.(error); } catch { /* el contador nunca rompe el listener */ }
        return [];
      }
    },
    playerLeft(playerId) {
      sessions.delete(playerId);
    },
    expire() {
      const t = deps.now();
      const freed: string[] = [];
      for (const [playerId, s] of sessions) {
        if (s.leaseUntil <= t) { sessions.delete(playerId); freed.push(playerId); }
      }
      return freed;
    },
    snapshot() {
      return {
        sessions: [...sessions].map(([playerId, s]) => ({
          playerId, owner: s.owner, interfaceId: s.interfaceId, sessionId: s.sessionId, generation: s.generation,
          stack: [...s.stack], leaseUntil: s.leaseUntil,
        })),
        registered: [...addons].map(([addonId, a]) => ({ addonId, interfaces: [...a.interfaces], contractVersion: a.contractVersion })),
      };
    },
  };
}
