export type FieldSport = "soccer" | "ultimate";
export type FieldTeam = "red" | "blue";
export interface FieldIdentity { dimension: string; x: number; y: number; z: number }
export interface MatchIdentity { field: FieldIdentity; serial: number }
export interface MatchScore { red: number; blue: number }
export interface OptionalMatchClock { get(match: FieldIdentity, serial: number): { remainingMs: number } | undefined }
export interface MatchNotices { notify(message: string, recipients: ReadonlySet<string>): void }
export interface MatchMember extends MatchIdentity { id: string; name: string; team: FieldTeam; revision: number }

export interface PendingMatchStorage {
  string(key: string, fallback?: string): string;
  set(key: string, value: number | string): void;
  hasPending(key: string): boolean;
}

export interface ConfirmedMatchStorage {
  read(key: string): string | undefined;
  write(key: string, value: string): void;
}

export function sameMatchField(a: FieldIdentity, b: FieldIdentity): boolean {
  return a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z;
}
