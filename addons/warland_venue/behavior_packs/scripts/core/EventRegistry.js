export class EventRegistry {
    definitions = new Map();
    register(definition) {
        if (this.definitions.has(definition.id))
            throw Error("Tipo de evento duplicado");
        this.definitions.set(definition.id, Object.freeze({ ...definition }));
    }
    get(id) {
        const d = this.definitions.get(id);
        if (!d)
            throw Error("Evento desconocido");
        return d;
    }
}
