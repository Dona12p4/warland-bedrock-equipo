import { sameMatchField } from "./MatchContracts.js";
function validField(v) {
    return !!v && typeof v.dimension === "string" && !!v.dimension && v.dimension.length <= 80 && [v.x, v.y, v.z].every(Number.isSafeInteger);
}
function parse(raw) {
    if (raw === undefined)
        return { version: 1, revision: 0, members: {} };
    const v = JSON.parse(raw);
    if (!v || v.version !== 1 || !Number.isSafeInteger(v.revision) || v.revision < 0 || !v.members || typeof v.members !== "object" || Array.isArray(v.members))
        throw Error("Registro de miembros incompatible");
    for (const [id, m] of Object.entries(v.members)) {
        if (!id || !m || m.id !== id || typeof m.name !== "string" || !validField(m.field) || !Number.isSafeInteger(m.serial) || m.serial < 1 || (m.team !== "red" && m.team !== "blue") || !Number.isSafeInteger(m.revision) || m.revision < 1)
            throw Error("Registro de miembros corrupto");
    }
    return v;
}
/** One authoritative record makes changing fields a single write. */
export class FieldMembership {
    constructor(store, match) {
        this.store = store;
        this.match = match;
    }
    read() { return parse(this.store.read()); }
    commit(data) {
        const raw = JSON.stringify(data);
        // Conservative encoded-size guard; do not truncate or delete names/members.
        if (encodeURIComponent(raw).replace(/%[0-9A-F]{2}/gi, "x").length > 16000)
            throw Error("Registro de miembros lleno");
        this.store.write(raw);
    }
    get(id) {
        const members = this.read().members;
        const m = Object.prototype.hasOwnProperty.call(members, id) ? members[id] : undefined;
        if (!m)
            return null;
        const current = this.match(m.field);
        return current?.status === "active" && current.serial === m.serial ? { ...m, field: { ...m.field } } : null;
    }
    list(field, serial) {
        const current = this.match(field);
        if (!current || current.status !== "active" || current.serial !== serial)
            return [];
        return Object.values(this.read().members).filter(m => m.serial === serial && sameMatchField(m.field, field)).map(m => ({ ...m, field: { ...m.field } }));
    }
    join(id, name, field, serial, team) {
        if (!id || !validField(field) || (team !== "red" && team !== "blue"))
            throw Error("Afiliación inválida");
        const match = this.match(field);
        if (!match || match.status !== "active" || match.serial !== serial)
            throw Error("El partido cambió");
        const data = this.read();
        if (data.revision === Number.MAX_SAFE_INTEGER)
            throw Error("Límite de revisiones");
        const m = { id, name, field: { ...field }, serial, team, revision: ++data.revision };
        Object.defineProperty(data.members, id, { value: m, writable: true, enumerable: true, configurable: true });
        this.commit(data);
        return m;
    }
    leave(id) {
        const data = this.read();
        if (!Object.prototype.hasOwnProperty.call(data.members, id))
            return false;
        delete data.members[id];
        this.commit(data);
        return true;
    }
    releaseFinished(field, serial) {
        const match = this.match(field);
        if (!match || match.status !== "finished" || match.serial !== serial)
            throw Error("Cierre no confirmado");
        const data = this.read();
        let changed = false;
        for (const [id, member] of Object.entries(data.members)) {
            if (member.serial === serial && sameMatchField(member.field, field)) {
                delete data.members[id];
                changed = true;
            }
        }
        if (changed)
            this.commit(data);
    }
    refreshName(id, name) {
        const data = this.read(), m = Object.prototype.hasOwnProperty.call(data.members, id) ? data.members[id] : undefined;
        if (!m || m.name === name)
            return;
        m.name = name;
        this.commit(data);
    }
}
