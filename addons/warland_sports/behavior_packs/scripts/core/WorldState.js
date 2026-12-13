/** Pending writes stay authoritative until the world accepts them. */
export class WorldState {
    constructor(store) {
        this.store = store;
        this.pending = new Map();
        this.cache = new Map();
    }
    set(key, value) {
        this.cache.set(key, value);
        this.pending.set(key, value);
        this.flush(key);
    }
    number(key, fallback = 0) {
        const value = this.read(key);
        return typeof value === "number" && Number.isFinite(value) ? value : fallback;
    }
    string(key, fallback = "") {
        const value = this.read(key);
        return typeof value === "string" ? value : fallback;
    }
    retryPending() {
        for (const key of this.pending.keys())
            this.flush(key);
    }
    hasPending(key) { return this.pending.has(key); }
    flush(key) {
        const value = this.pending.get(key);
        if (value === undefined)
            return;
        try {
            this.store.setDynamicProperty(key, value);
            this.pending.delete(key);
        }
        catch { /* Retried on the next read or write. */ }
    }
    read(key) {
        if (this.pending.has(key)) {
            const value = this.pending.get(key);
            this.flush(key);
            return value;
        }
        try {
            const value = this.store.getDynamicProperty(key);
            if (typeof value === "number" || typeof value === "string")
                this.cache.set(key, value);
            return value ?? this.cache.get(key);
        }
        catch {
            return this.cache.get(key);
        }
    }
}
