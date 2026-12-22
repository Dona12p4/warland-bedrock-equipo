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
};
export function makeMark(addonId, interfaceId) {
    for (const id of [addonId, interfaceId]) {
        if (typeof id !== 'string' || !ID_PATTERN.test(id))
            throw new Error(`Id inválido para la marca: ${JSON.stringify(id)}`);
    }
    return `[${MARK_VERSION}|${addonId}|${interfaceId}]`;
}
export function makeTitle(addonId, interfaceId, text) {
    return makeMark(addonId, interfaceId) + text;
}
export function parseMark(title) {
    if (typeof title !== 'string')
        return undefined;
    const re = /\[WLUI1\|([^|\]]*)\|([^|\]]*)\]/g;
    for (let m = re.exec(title); m; m = re.exec(title)) {
        const addonId = m[1];
        const interfaceId = m[2];
        if (ID_PATTERN.test(addonId) && ID_PATTERN.test(interfaceId))
            return { addonId, interfaceId };
    }
    return undefined;
}
export function encodeMessage(msg) {
    const raw = JSON.stringify(msg);
    if (raw.length > MAX_MESSAGE_LENGTH)
        throw new Error(`Mensaje de ${raw.length} caracteres supera el máximo de ${MAX_MESSAGE_LENGTH}`);
    return raw;
}
const str = (v) => typeof v === 'string' && v.length > 0;
const id = (v) => typeof v === 'string' && ID_PATTERN.test(v);
const int = (v) => typeof v === 'number' && Number.isInteger(v);
const oneOf = (...values) => (v) => typeof v === 'string' && values.includes(v);
const idList = (v) => Array.isArray(v) && v.every(id);
const optional = (c) => (v) => v === undefined || c(v);
const base = { protocolVersion: int, requestId: str, addonId: id };
const session = { ...base, interfaceId: id, playerId: str, sessionId: str, generation: int };
const SCHEMAS = {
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
export function decodeMessage(kind, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_LENGTH)
        return { ok: false, reason: 'bad_message' };
    let data;
    try {
        data = JSON.parse(raw);
    }
    catch {
        return { ok: false, reason: 'bad_message' };
    }
    if (typeof data !== 'object' || data === null || Array.isArray(data))
        return { ok: false, reason: 'bad_message' };
    const obj = data;
    const fail = (reason) => {
        const out = { ok: false, reason };
        if (typeof obj.addonId === 'string' && ID_PATTERN.test(obj.addonId))
            out.addonId = obj.addonId;
        if (typeof obj.requestId === 'string' && obj.requestId.length <= MAX_REQUEST_ID_LENGTH)
            out.requestId = obj.requestId;
        return out;
    };
    const schema = SCHEMAS[kind];
    if (!schema)
        return fail('bad_message');
    if (typeof obj.protocolVersion === 'number' && obj.protocolVersion !== PROTOCOL_VERSION)
        return fail('unsupported_protocol');
    for (const [field, check] of Object.entries(schema)) {
        if (!check(obj[field]))
            return fail('bad_message');
    }
    return { ok: true, msg: obj };
}
