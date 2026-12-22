// Protocolo de tokens de Warland UI (lado SDK). Módulo puro y autocontenido: solo importa ./protocol.js.
//
// Los datos viajan en el título y en las etiquetas de botón como marcadores que el JSON UI generado
// reconoce con la semántica «contiene» del enrutador (`(not ((src - 'T') = src))`):
//   flag      '[clave:valor]'   (clave y valor cumplen ID_PATTERN; 'wl' está reservada para roles)
//   rol       '[wl:<rol>]'      (botón o portador por rol)
//   canal     '§<c>§r'          (c ∈ [0-9a-f])
//   bits      '§<k>'            (un código por bit activo; claves de un carácter [0-9a-z] sin 'r')
// Texto de referencia (pieza referenceText): cada palabra es un botón con
//   encodeBits(x, xKeys) + encodeBits(y, yKeys) + encodeBits(ancho, widthKeys) + roleLabel(rolPalabra, palabra)
// donde x e y son píxeles ABSOLUTOS desde la esquina superior izquierda del cuerpo (las entradas de la
// factoría miden 0 px de alto: no dependen del orden de los botones) y ancho el del subrayado (0 = sin
// enlace). El cuerpo (#form_text) lleva encodeBits(alto total, heightKeys): es lo único que da altura al
// contenido desplazable. Medir el texto es cosa de quien llama.
// Todo texto de usuario pasa por stripCodes: quita los códigos '§x' y cambia '[' ']' por '(' ')', de
// modo que un nombre de jugador nunca forja un rol, un flag, un canal ni una segunda marca.
import { ID_PATTERN, makeTitle } from './protocol.js';
export const TOKEN_PROTOCOL_VERSION = 1;
export const ROLE_KEY = 'wl';
export const PROGRESS_KEY = 'pg';
export const ACHIEVEMENT_KEY = 'ach';
export const ACHIEVEMENT_STATES = ['locked', 'unlocked', 'new'];
export const MAX_PROGRESS_STEPS = 100;
const CHANNEL = /^[0-9a-f]$/;
const BIT_KEYS = /^[0-9a-qs-z]+$/;
function checkId(what, v) {
    if (typeof v !== 'string' || !ID_PATTERN.test(v))
        throw new Error(`${what} inválido: ${JSON.stringify(v)} (debe cumplir [a-z0-9_]{1,32})`);
    return v;
}
function checkKey(key) {
    const k = checkId('clave de flag', key);
    if (k === ROLE_KEY)
        throw new Error(`la clave "${ROLE_KEY}" está reservada para roles (use roleLabel)`);
    return k;
}
export function stripCodes(text) {
    if (typeof text !== 'string')
        throw new Error('stripCodes: el texto debe ser una cadena');
    return text.replace(/§./gsu, '').replace(/§/g, '').replace(/\[/g, '(').replace(/\]/g, ')');
}
export function flag(key, value) {
    return `[${checkKey(key)}:${checkId('valor de flag', value)}]`;
}
export function titleWithTokens(addonId, interfaceId, text, flags = []) {
    const seen = new Set();
    const parts = flags.map(([k, v]) => {
        const token = flag(k, v);
        if (seen.has(k))
            throw new Error(`clave de flag repetida en el título: ${JSON.stringify(k)} (un valor por clave)`);
        seen.add(k);
        return token;
    });
    return makeTitle(addonId, interfaceId, parts.join('') + stripCodes(text));
}
export function roleLabel(role, text) {
    return `[${ROLE_KEY}:${checkId('rol', role)}]` + stripCodes(text ?? '');
}
export function flagLabel(key, value, text) {
    return flag(key, value) + stripCodes(text ?? '');
}
export function slotLabel(channel, text) {
    if (typeof channel !== 'string' || !CHANNEL.test(channel))
        throw new Error(`canal inválido: ${JSON.stringify(channel)} (un carácter de [0-9a-f])`);
    return `§${channel}§r` + stripCodes(text ?? '');
}
function checkBitKeys(keys) {
    if (typeof keys !== 'string' || !BIT_KEYS.test(keys))
        throw new Error(`claves de bit inválidas: ${JSON.stringify(keys)} (caracteres [0-9a-z] sin 'r', al menos uno)`);
    if (new Set(keys).size !== keys.length)
        throw new Error(`claves de bit repetidas: ${JSON.stringify(keys)}`);
    return keys;
}
export function encodeBits(value, keys) {
    const k = checkBitKeys(keys);
    if (!Number.isInteger(value) || value < 0 || value >= 2 ** k.length) {
        throw new Error(`valor ${JSON.stringify(value)} fuera de rango: entero en [0, ${2 ** k.length - 1}] para ${k.length} claves`);
    }
    let out = '';
    for (let i = 0; i < k.length; i++)
        if (Math.floor(value / 2 ** i) % 2 === 1)
            out += `§${k[i]}`;
    return out;
}
export function decodeBits(label, keys) {
    const k = checkBitKeys(keys);
    let sum = 0;
    // Como parseLabel: los canales '§c§r' no son bits.
    const rest = label.replace(/§[0-9a-f]§r/g, '');
    for (let i = 0; i < k.length; i++)
        if (rest.includes(`§${k[i]}`))
            sum += 2 ** i;
    return sum;
}
export function parseLabel(label) {
    if (typeof label !== 'string')
        throw new Error('parseLabel: la etiqueta debe ser una cadena');
    let role;
    const flags = {};
    let rest = label.replace(/\[([a-z0-9_]{1,32}):([a-z0-9_]{1,32})\]/g, (_m, k, v) => {
        if (k === ROLE_KEY) {
            if (role === undefined)
                role = v;
        }
        else if (!(k in flags))
            flags[k] = v;
        return '';
    });
    let channel;
    rest = rest.replace(/§([0-9a-f])§r/g, (_m, c) => {
        if (channel === undefined)
            channel = c;
        return '';
    });
    let bits = '';
    rest = rest.replace(/§(.)/gsu, (_m, c) => {
        if (c !== 'r')
            bits += c;
        return '';
    });
    return { role, flags, channel, bits, text: rest };
}
export function regionRanges(regions, firstIndex = 0) {
    if (!Number.isInteger(firstIndex) || firstIndex < 0)
        throw new Error(`firstIndex inválido: ${JSON.stringify(firstIndex)}`);
    const out = {};
    let next = firstIndex;
    for (const r of regions) {
        const id = checkId('id de región', r.id);
        if (Object.prototype.hasOwnProperty.call(out, id))
            throw new Error(`id de región repetido: ${JSON.stringify(id)}`);
        if (!Number.isInteger(r.count) || r.count < 1)
            throw new Error(`región ${id}: count debe ser un entero ≥ 1`);
        out[id] = { first: next, count: r.count };
        next += r.count;
    }
    return out;
}
export function progressStep(value, max, steps) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
        throw new Error(`valor de progreso inválido: ${JSON.stringify(value)}`);
    if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0)
        throw new Error(`máximo de progreso inválido: ${JSON.stringify(max)}`);
    if (!Number.isInteger(steps) || steps < 1 || steps > MAX_PROGRESS_STEPS)
        throw new Error(`steps debe ser un entero entre 1 y ${MAX_PROGRESS_STEPS}`);
    // value·steps antes de dividir: cuantización exacta (57/100 con 100 pasos da 57, no 56).
    return Math.min(steps, Math.floor((value * steps) / max));
}
export function progressLabel(value, max, steps, opts = {}) {
    return flagLabel(opts.key ?? PROGRESS_KEY, String(progressStep(value, max, steps)), opts.text);
}
export function achievementLabel(state, opts = {}) {
    if (!ACHIEVEMENT_STATES.includes(state))
        throw new Error(`estado de logro inválido: ${JSON.stringify(state)} (locked, unlocked o new)`);
    return flagLabel(opts.key ?? ACHIEVEMENT_KEY, state, opts.text);
}
