import type { FieldIdentity, FieldMatch, FieldTeam } from "./FieldMatch.js";
import { sameMatchField, type MatchMember } from "./MatchContracts.js";

export type Member = MatchMember;
export interface MembershipStore { read(): string | undefined; write(value: string): void }
interface Data { version: 1; revision: number; members: Record<string, Member> }
function validField(v: FieldIdentity): boolean {
  return !!v && typeof v.dimension === "string" && !!v.dimension && v.dimension.length <= 80 && [v.x, v.y, v.z].every(Number.isSafeInteger);
}
function parse(raw: string | undefined): Data {
  if (raw === undefined) return { version: 1, revision: 0, members: {} };
  const v = JSON.parse(raw) as Data;
  if (!v || v.version !== 1 || !Number.isSafeInteger(v.revision) || v.revision < 0 || !v.members || typeof v.members !== "object" || Array.isArray(v.members)) throw Error("Registro de miembros incompatible");
  for (const [id, m] of Object.entries(v.members)) {
    if (!id || !m || m.id !== id || typeof m.name !== "string" || !validField(m.field) || !Number.isSafeInteger(m.serial) || m.serial < 1 || (m.team !== "red" && m.team !== "blue") || !Number.isSafeInteger(m.revision) || m.revision < 1) throw Error("Registro de miembros corrupto");
  }
  return v;
}
/** One authoritative record makes changing fields a single write. */
export class FieldMembership {
  constructor(private readonly store: MembershipStore, private readonly match: (field: FieldIdentity) => FieldMatch | null) {}
  private read(): Data { return parse(this.store.read()); }
  private commit(data: Data): void {
    const raw = JSON.stringify(data);
    // Conservative encoded-size guard; do not truncate or delete names/members.
    if (encodeURIComponent(raw).replace(/%[0-9A-F]{2}/gi, "x").length > 16000) throw Error("Registro de miembros lleno");
    this.store.write(raw);
  }
  get(id: string): Member | null {
    const members = this.read().members;
    const m = Object.prototype.hasOwnProperty.call(members, id) ? members[id] : undefined;
    if (!m) return null;
    const current = this.match(m.field);
    return current?.status === "active" && current.serial === m.serial ? { ...m, field: { ...m.field } } : null;
  }
  list(field: FieldIdentity, serial: number): Member[] {
    const current = this.match(field);
    if (!current || current.status !== "active" || current.serial !== serial) return [];
    return Object.values(this.read().members).filter(m => m.serial === serial && sameMatchField(m.field, field)).map(m => ({ ...m, field: { ...m.field } }));
  }
  join(id: string, name: string, field: FieldIdentity, serial: number, team: FieldTeam): Member {
    if (!id || !validField(field) || (team !== "red" && team !== "blue")) throw Error("Afiliación inválida");
    const match = this.match(field);
    if (!match || match.status !== "active" || match.serial !== serial) throw Error("El partido cambió");
    const data = this.read();
    if (data.revision === Number.MAX_SAFE_INTEGER) throw Error("Límite de revisiones");
    const m: Member = { id, name, field: { ...field }, serial, team, revision: ++data.revision };
    Object.defineProperty(data.members, id, { value: m, writable: true, enumerable: true, configurable: true });
    this.commit(data); return m;
  }
  leave(id: string): boolean {
    const data = this.read();
    if (!Object.prototype.hasOwnProperty.call(data.members, id)) return false;
    delete data.members[id]; this.commit(data); return true;
  }
  releaseFinished(field: FieldIdentity, serial: number): void {
    const match = this.match(field);
    if (!match || match.status !== "finished" || match.serial !== serial) throw Error("Cierre no confirmado");
    const data = this.read(); let changed = false;
    for (const [id, member] of Object.entries(data.members)) {
      if (member.serial === serial && sameMatchField(member.field, field)) { delete data.members[id]; changed = true; }
    }
    if (changed) this.commit(data);
  }
  refreshName(id: string, name: string): void {
    const data = this.read(), m = Object.prototype.hasOwnProperty.call(data.members, id) ? data.members[id] : undefined;
    if (!m || m.name === name) return;
    m.name = name; this.commit(data);
  }
}
