import { world, type Player } from "@minecraft/server";
import { FieldMatchStore, type FieldIdentity, type FieldMatch, type FieldTeam } from "../core/FieldMatch.js";
import { SoccerMembership, type Member } from "../core/SoccerMembership.js";
import { confirmedMatchStorage } from "./ConfirmedWorldState.js";
import { sportsWorldState } from "./WorldStateAdapter.js";

const CONFIG = "warland:soccer_lot_a_v1", MEMBERS = "warland:soccer_memberships_v1", DIAGNOSTIC = "warland:soccer_diagnostic_v1";
interface Config { version: 1; teams: boolean; scoring: boolean; epoch: number }
const initial: Config = { version: 1, teams: true, scoring: true, epoch: 0 };
const FORCE_MATCH_TEAMS = true;
const FORCE_MEMBER_SCORING = true;
function config(): Config {
  const raw = confirmedMatchStorage.read(CONFIG);
  if (raw === undefined) return { ...initial };
  const c = JSON.parse(raw) as Config;
  if (!c || c.version !== 1 || typeof c.teams !== "boolean" || typeof c.scoring !== "boolean" || !Number.isSafeInteger(c.epoch) || c.epoch < 0) throw Error("Configuración de fútbol incompatible");
  return c;
}
// An unreadable configuration must not silently fall back to permissive scoring.
export function soccerTeamsEnabled(): boolean {
  try { const saved = config(); return FORCE_MATCH_TEAMS || saved.teams; }
  catch { return true; }
}
export function soccerScoringEnabled(): boolean {
  try {
    const saved = config();
    return (FORCE_MATCH_TEAMS || saved.teams) && (FORCE_MEMBER_SCORING || saved.scoring);
  } catch { return true; }
}
export function soccerRulesEpoch(): number { return config().epoch; }
export function setSoccerSwitch(key: "teams" | "scoring", enabled: boolean): void {
  const c = config();
  if (c[key] === enabled) return;
  if (c.epoch === Number.MAX_SAFE_INTEGER) throw Error("Límite de cambios de reglas");
  c[key] = enabled; c.epoch++; confirmedMatchStorage.write(CONFIG, JSON.stringify(c));
}
export function soccerDiagnosticEnabled(player: Player): boolean { try { return player.getDynamicProperty(DIAGNOSTIC) === true; } catch { return false; } }
export function setSoccerDiagnostic(player: Player, enabled: boolean): void { player.setDynamicProperty(DIAGNOSTIC, enabled); }
export function soccerDiagnostic(message: string, actor?: Player): void {
  for (const player of world.getAllPlayers()) {
    try { if (player.id === actor?.id || soccerDiagnosticEnabled(player)) player.sendMessage(`§7[Fútbol] ${message}`); } catch {}
  }
}

const strictState = {
  string(key: string, fallback = ""): string {
    if (sportsWorldState.hasPending(key)) throw Error("El marcador anterior está pendiente de guardado");
    return confirmedMatchStorage.read(key) ?? fallback;
  },
  set(key: string, value: number | string): void {
    if (sportsWorldState.hasPending(key)) throw Error("El marcador anterior está pendiente de guardado");
    if (typeof value !== "string") throw Error("Dato de partido inválido");
    confirmedMatchStorage.write(key, value);
  }
};
export const strictSoccerMatches = new FieldMatchStore(strictState);
export function readSoccerMatch(field: FieldIdentity): FieldMatch | null { return strictSoccerMatches.read(field, "soccer"); }
export const soccerMembers = new SoccerMembership({ read: () => confirmedMatchStorage.read(MEMBERS), write: value => confirmedMatchStorage.write(MEMBERS, value) }, readSoccerMatch);
export function membership(player: Player): Member | null { return soccerMembers.get(player.id); }
export function membersOf(field: FieldIdentity, serial: number): Member[] { return soccerMembers.list(field, serial); }
export function joinSoccer(player: Player, field: FieldIdentity, serial: number, team: FieldTeam): Member {
  if (player.typeId !== "minecraft:player") throw Error("Solo jugadores pueden unirse");
  return soccerMembers.join(player.id, player.name, field, serial, team);
}
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (!initialSpawn || !soccerTeamsEnabled()) return;
  try { soccerMembers.refreshName(player.id, player.name); } catch { /* Preserve the stored name and retry on a later join. */ }
});
