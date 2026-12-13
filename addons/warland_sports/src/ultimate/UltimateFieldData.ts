import { system, world, type Dimension, type Player, type Vector3 } from "@minecraft/server";
import { confirmedMatchStorage } from "../bedrock/ConfirmedWorldState.js";
import { FieldMatchStore, fieldMatchKey, type FieldMatch } from "../core/FieldMatch.js";
import { FieldMembership } from "../core/FieldMembership.js";
import { sameMatchField, type FieldIdentity, type FieldTeam, type MatchMember, type MatchIdentity, type MatchNotices } from "../core/MatchContracts.js";
import { soccerFieldAvailability } from "../soccer/FieldRegistry.js";
import { requireUltimateByField, ultimateByFieldEnabled } from "./UltimateMode.js";

export type UltimateObjective = 5 | 10 | 15 | null;
const MEMBERS = "warland:ultimate_field_members_v1";
const DIAGNOSTIC = "warland:ultimate_field_diagnostic_v1";
const POINT_TILES = new Set(["warland:penalty_area_block", "warland:goal_area_block", "warland:penalty_spot_block"]);

const matches = new FieldMatchStore({
  string: (key, fallback = "") => confirmedMatchStorage.read(key) ?? fallback,
  set(key, value) {
    if (typeof value !== "string") throw Error("Partido incompatible");
    confirmedMatchStorage.write(key, value);
  }
});

export function readUltimateFieldMatch(field: FieldIdentity): FieldMatch | null {
  const match = matches.read(field, "ultimate");
  if (match && ![5, 10, 15, null].includes(match.objective as UltimateObjective)) throw Error("Objetivo de Ultimate no verificable");
  return match;
}

export const ultimateMembers = new FieldMembership({
  read: () => confirmedMatchStorage.read(MEMBERS),
  write: value => confirmedMatchStorage.write(MEMBERS, value)
}, readUltimateFieldMatch);

export function ultimateDimensions(dimension: Dimension, field: FieldIdentity): { length: number; width: number } | null {
  if (dimension.id !== field.dimension || dimension.getBlock(field)?.typeId !== "warland:center_spot_block") return null;
  const east = dimension.getBlock({ ...field, x: field.x + 30 });
  if (!east) return null;
  const length = east.typeId === "warland:goal_line_block" ? 30 : 15;
  for (const direction of [-1, 1]) {
    if (dimension.getBlock({ x: field.x + direction * length, y: field.y, z: field.z })?.typeId !== "warland:goal_line_block") return null;
    if (![2, 3, 5, 7].some(offset => POINT_TILES.has(dimension.getBlock({ x: field.x + direction * (length - offset), y: field.y, z: field.z })?.typeId ?? ""))) return null;
  }
  return { length, width: length === 30 ? 18 : 9 };
}

export function ultimateCourtAvailable(dimension: Dimension, field: FieldIdentity): boolean {
  return soccerFieldAvailability(dimension, field) === "available" && !!ultimateDimensions(dimension, field);
}

export function inUltimateCourt(dimension: Dimension, field: FieldIdentity, position: Vector3, margin = 0): boolean {
  if (dimension.id !== field.dimension || Math.abs(position.x - field.x - 0.5) > 30.5 + margin ||
      Math.abs(position.z - field.z - 0.5) > 18.5 + margin || position.y < field.y || position.y > field.y + 5) return false;
  const size = ultimateDimensions(dimension, field);
  return !!size && Math.abs(position.x - field.x - 0.5) <= size.length + 0.5 + margin &&
    Math.abs(position.z - field.z - 0.5) <= size.width + 0.5 + margin;
}

export function ultimatePointSide(player: Player, field: FieldIdentity): number {
  const p = player.location;
  if (Math.floor(p.y - 0.42) !== field.y || !inUltimateCourt(player.dimension, field, p)) return 0;
  for (const dx of [-0.27, 0.27]) for (const dz of [-0.27, 0.27]) {
    const tile = player.dimension.getBlock({ x: Math.floor(p.x + dx), y: field.y, z: Math.floor(p.z + dz) });
    if (!tile || !POINT_TILES.has(tile.typeId)) return 0;
  }
  return Math.sign(p.x - field.x - 0.5);
}

export function ultimatePullZone(player: Player, field: FieldIdentity, match: FieldMatch): boolean {
  if (!match.pull) return false;
  const redDefendsPositive = !match.redPositive;
  return ultimatePointSide(player, field) === ((match.pull === "red") === redDefendsPositive ? 1 : -1);
}

export function ultimateMember(player: Player): MatchMember | null {
  if (player.typeId !== "minecraft:player") return null;
  return ultimateMembers.get(player.id);
}

export function sameUltimateMatch(a: MatchIdentity, b: MatchIdentity): boolean {
  return a.serial === b.serial && sameMatchField(a.field, b.field);
}

export function joinUltimateField(player: Player, field: FieldIdentity, serial: number, team: FieldTeam): MatchMember {
  requireUltimateByField();
  if (player.typeId !== "minecraft:player" || !ultimateCourtAvailable(world.getDimension(field.dimension), field)) throw Error("Cancha de Ultimate no verificable o solapada.");
  return ultimateMembers.join(player.id, player.name, field, serial, team);
}

export function startUltimateField(field: FieldIdentity, objective: UltimateObjective): FieldMatch | null {
  requireUltimateByField();
  if (![5, 10, 15, null].includes(objective) || !ultimateCourtAvailable(world.getDimension(field.dimension), field)) throw Error("Comprueba el centro y ambas zonas de Ultimate. La cancha no puede solaparse con otra.");
  const previous = readUltimateFieldMatch(field);
  if (previous?.status === "finished") ultimateMembers.releaseFinished(field, previous.serial);
  return matches.start(field, "ultimate", { objective });
}

export function ultimateDiagnosticEnabled(player: Player): boolean {
  try { return player.getDynamicProperty(DIAGNOSTIC) === true; } catch { return false; }
}

export function setUltimateDiagnostic(player: Player, enabled: boolean): void {
  player.setDynamicProperty(DIAGNOSTIC, enabled);
}

const notices: MatchNotices = {
  notify(message, recipients) {
    try {
      for (const player of world.getAllPlayers()) {
        try { if (recipients.has(player.id)) player.sendMessage(message); } catch {}
      }
    } catch { console.warn(message); }
  }
};

export function ultimateNotice(context: MatchIdentity | undefined, message: string, ...participants: string[]): void {
  const ids = new Set(participants);
  if (context) {
    try { for (const member of ultimateMembers.list(context.field, context.serial)) ids.add(member.id); } catch {}
  }
  notices.notify(message, ids);
}

export function ultimateDiagnostic(message: string): void {
  try {
    const recipients = world.getAllPlayers().filter(ultimateDiagnosticEnabled).map(player => player.id);
    notices.notify(`§7[Ultimate] ${message}`, new Set(recipients));
  } catch { console.warn(`[Warland Ultimate] ${message}`); }
}

export function updateUltimateMatch(context: MatchIdentity, change: (match: FieldMatch) => FieldMatch | null): FieldMatch | null {
  requireUltimateByField();
  readUltimateFieldMatch(context.field);
  return matches.update(context.field, "ultimate", context.serial, change);
}

const pendingCleanup = new Map<string, MatchIdentity>();

export function tryReleaseUltimateMatch(context: MatchIdentity): void {
  const key = fieldMatchKey(context.field, "ultimate");
  try {
    ultimateMembers.releaseFinished(context.field, context.serial);
    pendingCleanup.delete(key);
  } catch (error) {
    pendingCleanup.set(key, context);
    console.warn(`[Warland Ultimate] Limpieza de miembros pendiente: ${error}`);
  }
}

system.runInterval(() => {
  if (!pendingCleanup.size || !ultimateByFieldEnabled()) return;
  for (const [key, context] of pendingCleanup) {
    try {
      requireUltimateByField();
      const match = readUltimateFieldMatch(context.field);
      if (!match || match.serial !== context.serial) { pendingCleanup.delete(key); continue; }
      ultimateMembers.releaseFinished(context.field, context.serial);
      pendingCleanup.delete(key);
    } catch { /* A failed cleanup never revives members of a finished serial. */ }
  }
}, 100);
