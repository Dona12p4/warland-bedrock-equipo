// Protocolo v1 de Warland UI: marca de título, tipos de mensaje y codificación.
// Módulo autocontenido: sin imports externos (las consumidoras copian este archivo).

export const PROTOCOL_VERSION = 1;
export const MARK_VERSION = 'WLUI1';
export const MAX_MESSAGE_LENGTH = 2048;
export const MAX_REQUEST_ID_LENGTH = 64;
export const ID_PATTERN = /^[a-z0-9_]{1,32}$/;

export const EVENTS = {
  register: 'warland_ui:register',
  open: 'warland_ui:open',
  navigate: 'warland_ui:navigate',
  result: 'warland_ui:result',
  close: 'warland_ui:close',
  revoke: 'warland_ui:revoke',
  ack: 'warland_ui:ack',
} as const;

export type Initiator = 'player' | 'system';
// 'stale' está reservado: en v1 los mensajes obsoletos se descartan sin ack.
export type RejectReason = 'busy' | 'unsupported_protocol' | 'unknown_addon' | 'unknown_interface' | 'bad_message' | 'stale';

export interface Base { protocolVersion: number; requestId: string; addonId: string }
export interface RegisterMsg extends Base { interfaces: string[]; contractVersion: number }
export interface OpenMsg extends Base { interfaceId: string; pageId: string; playerId: string; initiator: Initiator }
export interface SessionRef extends Base { interfaceId: string; playerId: string; sessionId: string; generation: number }
export interface NavigateMsg extends SessionRef { pageId: string; action: 'push' | 'pop' | 'keepalive' }
export interface ResultMsg extends SessionRef { pageId: string; outcome: 'selected' | 'cancelled' | 'busy_failed'; selection?: number }
export interface CloseMsg extends SessionRef { reason: 'closed' | 'back' | 'user_busy' | 'finished' }
export interface RevokeMsg extends SessionRef {} // addonId = propietario anterior
export interface AckMsg {
  protocolVersion: number; requestId: string; addonId: string; status: 'ok' | 'rejected';
  reason?: RejectReason; playerId?: string; sessionId?: string; generation?: number;
}
export type WireKind = 'register' | 'open' | 'navigate' | 'result' | 'close' | 'revoke' | 'ack';

export function makeMark(addonId: string, interfaceId: string): string {
  for (const id of [addonId, interfaceId]) {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw new Error(`Id inválido para la marca: ${JSON.stringify(id)}`);
  }
  return `[${MARK_VERSION}|${addonId}|${interfaceId}]`;
}

export function makeTitle(addonId: string, interfaceId: string, text: string): string {
  return makeMark(addonId, interfaceId) + text;
}

export function parseMark(title: string): { addonId: string; interfaceId: string } | undefined {
  if (typeof title !== 'string') return undefined;
  const re = /\[WLUI1\|([^|\]]*)\|([^|\]]*)\]/g;
  for (let m = re.exec(title); m; m = re.exec(title)) {
    const addonId = m[1] as string;
    const interfaceId = m[2] as string;
    if (ID_PATTERN.test(addonId) && ID_PATTERN.test(interfaceId)) return { addonId, interfaceId };
  }
  return undefined;
}

export function encodeMessage(msg: object): string {
  const raw = JSON.stringify(msg);
  if (raw.length > MAX_MESSAGE_LENGTH) throw new Error(`Mensaje de ${raw.length} caracteres supera el máximo de ${MAX_MESSAGE_LENGTH}`);
  return raw;
}

// Un fallo conserva addonId (solo si cumple ID_PATTERN) y requestId (cadena de a lo sumo 64 caracteres) para poder responder con un ack.
export type Decoded<T> =
  | { ok: true; msg: T }
  | { ok: false; reason: 'bad_message' | 'unsupported_protocol'; addonId?: string; requestId?: string };

type Check = (v: unknown) => boolean;
const str: Check = (v) => typeof v === 'string' && v.length > 0;
const id: Check = (v) => typeof v === 'string' && ID_PATTERN.test(v);
const int: Check = (v) => typeof v === 'number' && Number.isInteger(v);
const oneOf = (...values: string[]): Check => (v) => typeof v === 'string' && values.includes(v);
const idList: Check = (v) => Array.isArray(v) && v.every(id);
const optional = (c: Check): Check => (v) => v === undefined || c(v);

const base = { protocolVersion: int, requestId: str, addonId: id };
const session = { ...base, interfaceId: id, playerId: str, sessionId: str, generation: int };
const SCHEMAS: Record<WireKind, Record<string, Check>> = {
  register: { ...base, interfaces: idList, contractVersion: int },
  open: { ...base, interfaceId: id, pageId: str, playerId: str, initiator: oneOf('player', 'system') },
  navigate: { ...session, pageId: str, action: oneOf('push', 'pop', 'keepalive') },
  result: { ...session, pageId: str, outcome: oneOf('selected', 'cancelled', 'busy_failed'), selection: optional(int) },
  close: { ...session, reason: oneOf('closed', 'back', 'user_busy', 'finished') },
  revoke: session,
  ack: {
    ...base, status: oneOf('ok', 'rejected'),
    reason: optional(oneOf('busy', 'unsupported_protocol', 'unknown_addon', 'unknown_interface', 'bad_message', 'stale')),
    playerId: optional(str), sessionId: optional(str), generation: optional(int),
  },
};

export function decodeMessage<T>(kind: WireKind, raw: string): Decoded<T> {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_LENGTH) return { ok: false, reason: 'bad_message' };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { ok: false, reason: 'bad_message' }; }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ok: false, reason: 'bad_message' };
  const obj = data as Record<string, unknown>;
  const fail = (reason: 'bad_message' | 'unsupported_protocol'): Decoded<T> => {
    const out: { ok: false; reason: typeof reason; addonId?: string; requestId?: string } = { ok: false, reason };
    if (typeof obj.addonId === 'string' && ID_PATTERN.test(obj.addonId)) out.addonId = obj.addonId;
    if (typeof obj.requestId === 'string' && obj.requestId.length <= MAX_REQUEST_ID_LENGTH) out.requestId = obj.requestId;
    return out;
  };
  const schema = SCHEMAS[kind];
  if (!schema) return fail('bad_message');
  if (typeof obj.protocolVersion === 'number' && obj.protocolVersion !== PROTOCOL_VERSION) return fail('unsupported_protocol');
  for (const [field, check] of Object.entries(schema)) {
    if (!check(obj[field])) return fail('bad_message');
  }
  return { ok: true, msg: obj as T };
}
