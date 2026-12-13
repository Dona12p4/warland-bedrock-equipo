import type { OptionalMatchClock } from "./MatchContracts.js";
import type { FieldIdentity } from "./FieldMatch.js";

export interface SoccerClockEntry {
  field: FieldIdentity;
  serial: number;
  remainingMs: number;
}

export interface SoccerClockStorage {
  read(): string | undefined;
  write(value: string): void;
}

function sameField(a: FieldIdentity, b: FieldIdentity): boolean {
  return a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z;
}

/** Persisted remaining time, measured only while the server and switch are active. */
export class SoccerClockStore implements OptionalMatchClock {
  constructor(private readonly storage: SoccerClockStorage) {}

  list(): SoccerClockEntry[] {
    const raw = this.storage.read();
    if (raw === undefined) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) throw Error("Registro de relojes incompatible");
    return data.map((value: unknown) => {
      const entry = value as SoccerClockEntry;
      const field = entry?.field;
      if (!field || typeof field.dimension !== "string" || !field.dimension ||
          ![field.x, field.y, field.z, entry.serial, entry.remainingMs].every(Number.isSafeInteger) ||
          entry.serial < 1 || entry.remainingMs < 0) throw Error("Reloj de partido corrupto");
      return { field: { ...field }, serial: entry.serial, remainingMs: entry.remainingMs };
    });
  }

  get(field: FieldIdentity, serial: number): SoccerClockEntry | undefined {
    return this.list().find(entry => sameField(entry.field, field) && entry.serial === serial);
  }

  set(entry: SoccerClockEntry): void {
    if (!Number.isSafeInteger(entry.remainingMs) || entry.remainingMs < 0 ||
        !Number.isSafeInteger(entry.serial) || entry.serial < 1 || !entry.field.dimension ||
        ![entry.field.x, entry.field.y, entry.field.z].every(Number.isSafeInteger)) throw Error("Reloj inválido");
    const entries = this.list().filter(item => !sameField(item.field, entry.field) || item.serial !== entry.serial);
    entries.push({ field: { ...entry.field }, serial: entry.serial, remainingMs: entry.remainingMs });
    this.storage.write(JSON.stringify(entries));
  }

  remove(field: FieldIdentity, serial: number): void {
    const entries = this.list();
    const remaining = entries.filter(item => !sameField(item.field, field) || item.serial !== serial);
    if (remaining.length !== entries.length) this.storage.write(JSON.stringify(remaining));
  }

  advance(elapsedMs: number): SoccerClockEntry[] {
    if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) throw Error("Tiempo transcurrido inválido");
    const entries = this.list();
    if (!entries.length || !elapsedMs) return entries;
    for (const entry of entries) entry.remainingMs = Math.max(0, entry.remainingMs - elapsedMs);
    this.storage.write(JSON.stringify(entries));
    return entries;
  }
}
