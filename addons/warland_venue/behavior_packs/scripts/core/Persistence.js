export function writeConfirmed(store, key, value) {
    try {
        store.setDynamicProperty(key, value);
    }
    catch (error) {
        if (store.getDynamicProperty(key) !== value)
            throw error;
    }
    if (store.getDynamicProperty(key) !== value)
        throw Error("Guardado no confirmado");
}
export const checksum = (text) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++)
        h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
};
// Dos bancos: el puntero se confirma después de todas las partes. Nunca se adopta
// un banco anterior al ver corrupción: podría reponer loot o ignorar cambios del mundo.
// Estado ilegible: se conserva intacto, se avisa una sola vez por etiqueta y la función afectada se pausa.
const quarantined = new Set();
export function quarantine(label, error) {
    if (quarantined.has(label))
        return;
    quarantined.add(label);
    console.warn(`[Venue/${label}] Estado no legible; se conserva sin cambios: ${String(error)}`);
}
export function readGuarded(label, read) {
    try {
        return { ok: true, value: read() };
    }
    catch (error) {
        quarantine(label, error);
        return { ok: false };
    }
}
export class Journal {
    store;
    validate;
    prefix;
    applyPatch;
    constructor(store, validate, prefix = "warland_venue:journal", applyPatch) {
        this.store = store;
        this.validate = validate;
        this.prefix = prefix;
        this.applyPatch = applyPatch;
    }
    pointer(raw) {
        if (typeof raw !== "string")
            throw Error("Puntero incompatible");
        const meta = JSON.parse(raw);
        if (!meta || ![0, 1].includes(meta.bank) || !Number.isInteger(meta.count) || meta.count < 1 || meta.count > 128 || typeof meta.hash !== "string")
            throw Error("Puntero corrupto");
        return meta;
    }
    read() {
        const raw = this.store.getDynamicProperty(this.prefix);
        if (raw === undefined)
            return undefined;
        const meta = this.pointer(raw);
        let text = "";
        for (let i = 0; i < meta.count; i++) {
            const part = this.store.getDynamicProperty(`${this.prefix}:${meta.bank}:${i}`);
            if (typeof part !== "string")
                throw Error("Falta parte del registro");
            text += part;
        }
        if (checksum(text) !== meta.hash)
            throw Error("Integridad del registro");
        const value = JSON.parse(text);
        this.validate(value);
        if (meta.patch !== undefined) {
            if (!this.applyPatch)
                throw Error("Registro incremental sin lector compatible");
            const p = meta.patch;
            if (!p || ![0, 1].includes(p.bank) || !Number.isInteger(p.count) || p.count < 1 || p.count > 128 || typeof p.hash !== 'string')
                throw Error("Puntero incremental corrupto");
            let delta = '';
            for (let i = 0; i < p.count; i++) {
                const part = this.store.getDynamicProperty(`${this.prefix}:patch:${p.bank}:${i}`);
                if (typeof part !== 'string')
                    throw Error("Falta parte incremental");
                delta += part;
            }
            if (checksum(delta) !== p.hash)
                throw Error("Integridad incremental");
            this.applyPatch(value, JSON.parse(delta));
            this.validate(value);
        }
        return value;
    }
    write(value) {
        this.validate(value);
        const old = this.store.getDynamicProperty(this.prefix);
        const bank = old === undefined ? 0 : 1 - this.pointer(old).bank;
        if (bank !== 0 && bank !== 1)
            throw Error("Puntero corrupto");
        const text = JSON.stringify(value);
        const count = Math.ceil(text.length / 8000);
        if (count > 128)
            throw Error("Registro demasiado grande");
        for (let i = 0; i < count; i++)
            writeConfirmed(this.store, `${this.prefix}:${bank}:${i}`, text.slice(i * 8000, (i + 1) * 8000));
        writeConfirmed(this.store, this.prefix, JSON.stringify({ bank, count, hash: checksum(text) }));
    }
    /** Conserva el plan inmutable; solo confirma el progreso después de escribir su banco alterno.
     * El mismo puntero enlaza base y delta, sin ventana de una base nueva con progreso anterior.
     * Un write completo consolida el progreso en la nueva base y deja de referir el delta.
     */
    patch(value) {
        if (!this.applyPatch)
            throw Error("Registro incremental sin lector compatible");
        const raw = this.store.getDynamicProperty(this.prefix);
        if (typeof raw !== 'string')
            throw Error("Falta base incremental");
        const meta = this.pointer(raw);
        const bank = meta.patch === undefined ? 0 : 1 - meta.patch.bank;
        if (bank !== 0 && bank !== 1)
            throw Error("Puntero incremental corrupto");
        const text = JSON.stringify(value), count = Math.ceil(text.length / 8000);
        if (count < 1 || count > 128)
            throw Error("Registro incremental demasiado grande");
        for (let i = 0; i < count; i++)
            writeConfirmed(this.store, `${this.prefix}:patch:${bank}:${i}`, text.slice(i * 8000, (i + 1) * 8000));
        writeConfirmed(this.store, this.prefix, JSON.stringify({ bank: meta.bank, count: meta.count, hash: meta.hash, patch: { bank, count, hash: checksum(text) } }));
    }
}
