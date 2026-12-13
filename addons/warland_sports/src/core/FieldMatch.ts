import type { FieldIdentity, FieldSport, FieldTeam, MatchScore, PendingMatchStorage } from "./MatchContracts.js";
export type { FieldIdentity, FieldSport, FieldTeam } from "./MatchContracts.js";
export interface FieldMatch extends MatchScore {
  version: 1;
  serial: number;
  status: "active" | "finished";
  red: number;
  blue: number;
  redPositive: boolean;
  pull: FieldTeam | null;
  lastGoalOperation?: string;
  objective?: 5 | 10 | 15 | null;
  lastPointOperation?: string;
}

/** Injective encoding preserves dimension namespace and negative coordinates. */
export function fieldMatchKey(field: FieldIdentity, sport: FieldSport): string {
  if ((sport !== "soccer" && sport !== "ultimate") || !field.dimension || field.dimension.length > 80 ||
      ![field.x, field.y, field.z].every(Number.isSafeInteger)) throw new Error("Identidad de cancha inválida");
  let dimension = "";
  for (let i = 0; i < field.dimension.length; i++) dimension += field.dimension.charCodeAt(i).toString(16).padStart(4, "0");
  return `warland:field_match_v1_${sport}_${dimension}_${field.x}_${field.y}_${field.z}`;
}

function valid(value: unknown): value is FieldMatch {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<FieldMatch>;
  return v.version === 1 && Number.isSafeInteger(v.serial) && (v.serial ?? 0) > 0 &&
    (v.status === "active" || v.status === "finished") &&
    Number.isSafeInteger(v.red) && (v.red ?? -1) >= 0 && Number.isSafeInteger(v.blue) && (v.blue ?? -1) >= 0 &&
    typeof v.redPositive === "boolean" && (v.pull === null || v.pull === "red" || v.pull === "blue");
}

/** A separate, versioned aggregate for each sport and field. */
export class FieldMatchStore {
  constructor(private readonly state: Pick<PendingMatchStorage, "string" | "set">) {}

  read(field: FieldIdentity, sport: FieldSport): FieldMatch | null {
    const raw = this.state.string(fieldMatchKey(field, sport));
    if (!raw) return null;
    let value: unknown;
    try { value = JSON.parse(raw); } catch { throw new Error("Datos de partido corruptos; se conservan sin modificar"); }
    if (!valid(value)) throw new Error("Datos de partido incompatibles; se conservan sin modificar");
    return { ...value };
  }

  start(field: FieldIdentity, sport: FieldSport, settings?: Pick<FieldMatch, "objective">): FieldMatch | null {
    const previous = this.read(field, sport);
    if (previous?.status === "active") return null;
    if (previous?.serial === Number.MAX_SAFE_INTEGER) throw new Error("Límite de partidos alcanzado");
    const match: FieldMatch = { version: 1, serial: (previous?.serial ?? 0) + 1, status: "active", red: 0, blue: 0, redPositive: true, pull: null, ...settings };
    this.write(field, sport, match);
    return { ...match };
  }

  finish(field: FieldIdentity, sport: FieldSport): FieldMatch | null {
    const match = this.read(field, sport);
    if (!match || match.status !== "active") return null;
    match.status = "finished";
    this.write(field, sport, match);
    return { ...match };
  }

  point(field: FieldIdentity, sport: FieldSport, team: FieldTeam): FieldMatch | null {
    if (team !== "red" && team !== "blue") throw new Error("Equipo inválido");
    const match = this.read(field, sport);
    if (!match || match.status !== "active") return null;
    if (match[team] === Number.MAX_SAFE_INTEGER) throw new Error("Límite de marcador alcanzado");
    match[team]++;
    if (sport === "ultimate") { match.redPositive = !match.redPositive; match.pull = team; }
    this.write(field, sport, match);
    return { ...match };
  }

  /** Idempotent score write: the operation token is saved with the score. */
  pointOnce(field: FieldIdentity, team: FieldTeam, operation: string): FieldMatch | null {
    if (!operation || (team !== "red" && team !== "blue")) throw new Error("Gol inválido");
    const match = this.read(field, "soccer");
    if (!match || match.status !== "active") return null;
    if (match.lastGoalOperation === operation) return match;
    if (match[team] === Number.MAX_SAFE_INTEGER) throw new Error("Límite de marcador alcanzado");
    match[team]++; match.lastGoalOperation = operation;
    this.write(field, "soccer", match);
    return { ...match };
  }

  receivePull(field: FieldIdentity, receivingTeam: FieldTeam): boolean {
    const match = this.read(field, "ultimate");
    if (!match || match.status !== "active" || !match.pull || match.pull === receivingTeam) return false;
    match.pull = null;
    this.write(field, "ultimate", match);
    return true;
  }

  /** Update only the expected serial. Policies and duplicate detection belong to the sport. */
  update(field: FieldIdentity, sport: FieldSport, serial: number, change: (match: FieldMatch) => FieldMatch | null): FieldMatch | null {
    const current = this.read(field, sport);
    if (!current || current.serial !== serial) return null;
    const next = change(current);
    if (!next) return null;
    if (!valid(next) || next.serial !== serial) throw Error("Transición de partido inválida");
    if (JSON.stringify(current) !== JSON.stringify(next)) this.write(field, sport, next);
    return { ...next };
  }

  private write(field: FieldIdentity, sport: FieldSport, match: FieldMatch): void {
    this.state.set(fieldMatchKey(field, sport), JSON.stringify(match));
  }
}
