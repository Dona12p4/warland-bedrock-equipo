// Punto de extensión mínimo: la fuente semanal queda inactiva hasta decidir horario.
export type Trigger = {kind: "manual"; occurrenceId: string; requestedAt: number};
export interface EventDefinition {id: string; sealMs: number; durationMs: number;}
export class EventRegistry {
  private definitions=new Map<string,EventDefinition>();
  register(definition: EventDefinition): void {
    if(this.definitions.has(definition.id))throw Error("Tipo de evento duplicado");
    this.definitions.set(definition.id,Object.freeze({...definition}));
  }
  get(id: string): EventDefinition {
    const d=this.definitions.get(id);if(!d)throw Error("Evento desconocido");return d;
  }
}
