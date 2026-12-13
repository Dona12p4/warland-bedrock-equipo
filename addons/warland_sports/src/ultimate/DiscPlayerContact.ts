import type { Entity, Player, Vector3 } from "@minecraft/server";
import { teamOf, type Team } from "../core/Teams.js";
import { dummyReceiverEnabled } from "../bedrock/TestDummyTools.js";

type Contact = { player: Player; point: Vector3; t: number; kind: "catch"; dummy: false } |
  { player: Entity; point: Vector3; t: number; kind: "block"; dummy: boolean } |
  { player: Entity; point: Vector3; t: number; kind: "catch"; dummy: true };
interface FlightContactInfo {
  owner: string; team: Team | null; ticks: number; origin: Vector3;
  resolveTeam?: (actor: Entity) => ReturnType<typeof teamOf>;
  pullReceiver?: (player: Player) => boolean;
  deflected: boolean; ignoredPlayer?: string; ignoreUntil?: number;
}

/** Earliest intersection with a vertical cylinder around a player's body. */
function intersection(from: Vector3, to: Vector3, body: Vector3, radius: number): number | null {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const x = from.x - body.x, z = from.z - body.z;
  const a = dx * dx + dz * dz, b = 2 * (x * dx + z * dz), c = x * x + z * z - radius * radius;
  let begin = 0, end = 1;
  if (a < 1e-9) { if (c > 0) return null; }
  else {
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;
    const root = Math.sqrt(discriminant);
    begin = Math.max(begin, (-b - root) / (2 * a));
    end = Math.min(end, (-b + root) / (2 * a));
  }
  const low = body.y - 0.2, high = body.y + 2.15;
  if (Math.abs(dy) < 1e-9) { if (from.y < low || from.y > high) return null; }
  else {
    const aY = (low - from.y) / dy, bY = (high - from.y) / dy;
    begin = Math.max(begin, Math.min(aY, bY));
    end = Math.min(end, Math.max(aY, bY));
  }
  return begin <= end && end >= 0 && begin <= 1 ? Math.max(0, begin) : null;
}

/** Check the full segment, including the first moments after a throw. */
export function findDiscPlayerContact(from: Vector3, to: Vector3, players: Player[], flight: FlightContactInfo, dummies: Entity[] = []): Contact | null {
  let best: Contact | null = null;
  const candidates = [...players.map(player => ({ player, dummy: false as const })), ...dummies.map(player => ({ player, dummy: true as const }))];
  for (const candidate of candidates) {
    const { player, dummy } = candidate;
    if (flight.pullReceiver && (dummy || !flight.pullReceiver(player as Player))) continue;
    if (player.id === flight.owner && flight.ticks <= 20) continue;
    if (player.id === flight.ignoredPlayer && flight.ticks <= (flight.ignoreUntil ?? 0)) continue;
    const position = player.location;
    const team = (flight.resolveTeam ?? teamOf)(player);
    // A nearby opponent marking the thrower can block, regardless of whether
    // the optional stall-count helper is enabled.
    const marker = !flight.pullReceiver && !flight.deflected && flight.ticks <= 8 && !!flight.team && !!team && team !== flight.team &&
      Math.hypot(position.x - flight.origin.x, position.y - flight.origin.y, position.z - flight.origin.z) <= 3.2;
    if (dummy && !marker && (!dummyReceiverEnabled(player) || team !== flight.team || flight.deflected)) continue;
    const t = intersection(from, to, position, marker ? 0.8 : 1.25);
    if (t === null) continue;
    const kind = marker ? "block" : "catch";
    if (best && (t > best.t + 1e-7 || (Math.abs(t - best.t) <= 1e-7 && (best.kind === "block" || kind !== "block")))) continue;
    const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
    best = kind === "block" ? { player, t, kind, point, dummy } : dummy ? { player, t, kind, point, dummy: true } : { player: player as Player, t, kind, point, dummy: false };
  }
  return best;
}
