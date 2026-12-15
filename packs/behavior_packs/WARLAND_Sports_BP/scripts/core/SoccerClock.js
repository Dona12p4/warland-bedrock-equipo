function sameField(a, b) {
    return a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z;
}
/** Persisted remaining time, measured only while the server and switch are active. */
export class SoccerClockStore {
    constructor(storage) {
        this.storage = storage;
    }
    list() {
        const raw = this.storage.read();
        if (raw === undefined)
            return [];
        const data = JSON.parse(raw);
        if (!Array.isArray(data))
            throw Error("Registro de relojes incompatible");
        return data.map((value) => {
            const entry = value;
            const field = entry?.field;
            if (!field || typeof field.dimension !== "string" || !field.dimension ||
                ![field.x, field.y, field.z, entry.serial, entry.remainingMs].every(Number.isSafeInteger) ||
                entry.serial < 1 || entry.remainingMs < 0)
                throw Error("Reloj de partido corrupto");
            return { field: { ...field }, serial: entry.serial, remainingMs: entry.remainingMs };
        });
    }
    get(field, serial) {
        return this.list().find(entry => sameField(entry.field, field) && entry.serial === serial);
    }
    set(entry) {
        if (!Number.isSafeInteger(entry.remainingMs) || entry.remainingMs < 0 ||
            !Number.isSafeInteger(entry.serial) || entry.serial < 1 || !entry.field.dimension ||
            ![entry.field.x, entry.field.y, entry.field.z].every(Number.isSafeInteger))
            throw Error("Reloj inválido");
        const entries = this.list().filter(item => !sameField(item.field, entry.field) || item.serial !== entry.serial);
        entries.push({ field: { ...entry.field }, serial: entry.serial, remainingMs: entry.remainingMs });
        this.storage.write(JSON.stringify(entries));
    }
    remove(field, serial) {
        const entries = this.list();
        const remaining = entries.filter(item => !sameField(item.field, field) || item.serial !== serial);
        if (remaining.length !== entries.length)
            this.storage.write(JSON.stringify(remaining));
    }
    advance(elapsedMs) {
        if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0)
            throw Error("Tiempo transcurrido inválido");
        const entries = this.list();
        if (!entries.length || !elapsedMs)
            return entries;
        for (const entry of entries)
            entry.remainingMs = Math.max(0, entry.remainingMs - elapsedMs);
        this.storage.write(JSON.stringify(entries));
        return entries;
    }
}
