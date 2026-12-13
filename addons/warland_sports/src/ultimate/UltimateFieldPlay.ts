import { system, world, type Entity, type Player } from "@minecraft/server";
import { ActionBar } from "../core/ActionBar.js";
import { hasAnyDisc } from "./DiscHolder.js";
import { establishFieldPivot, fieldHeldDiscSlot } from "./UltimateFieldPivot.js";
import { teamOf } from "../core/Teams.js";
import type { FieldMatch } from "../core/FieldMatch.js";
import type { MatchIdentity, MatchMember } from "../core/MatchContracts.js";
import {
  inUltimateCourt, readUltimateFieldMatch, sameUltimateMatch, tryReleaseUltimateMatch, ultimateCourtAvailable,
  ultimateDiagnostic, ultimateMember, ultimateMembers, ultimateNotice, ultimatePointSide, ultimatePullZone, updateUltimateMatch
} from "./UltimateFieldData.js";
import { requireUltimateByField, ultimateModeGeneration } from "./UltimateMode.js";

export interface UltimateThrow extends MatchIdentity {
  thrower: MatchMember;
  red: number;
  blue: number;
  pull: FieldMatch["pull"];
  lastPointOperation?: string;
  operation: string;
  generation: number;
}

interface Reception {
  flight: UltimateThrow;
  player: Player;
  receiver: MatchMember;
  possession: string;
  until: number;
}

const session = Math.random().toString(36).slice(2);
let sequence = 0;
const receptions = new Map<string, Reception>();
const pullsOnGround = new Map<string, UltimateThrow>();
interface UnconfirmedPoint {
  reception: Reception;
  ids: string[];
  until: number;
}
const unconfirmedPoints = new Map<string, UnconfirmedPoint>();
let seenGeneration: number | undefined;

export function resetFieldPlayOnModeChange(): void {
  const generation = ultimateModeGeneration();
  if (seenGeneration !== generation) {
    seenGeneration = generation;
    receptions.clear();
    pullsOnGround.clear();
    unconfirmedPoints.clear();
  }
}

export function ultimateThrowContext(player: Player): UltimateThrow | undefined {
  resetFieldPlayOnModeChange();
  requireUltimateByField();
  const thrower = ultimateMember(player);
  if (!thrower || !inUltimateCourt(player.dimension, thrower.field, player.location)) return;
  if (!ultimateCourtAvailable(player.dimension, thrower.field)) {
    ultimateNotice(thrower, "§eUltimate: cancha no verificable o solapada. Este lanzamiento es de práctica.", player.id);
    return;
  }
  const match = readUltimateFieldMatch(thrower.field);
  if (!match || match.status !== "active" || match.serial !== thrower.serial) return;
  return {
    field: thrower.field, serial: thrower.serial, thrower, red: match.red, blue: match.blue, pull: match.pull,
    lastPointOperation: match.lastPointOperation, operation: `${session}:${++sequence}`, generation: ultimateModeGeneration()
  };
}

export function fieldThrowAllowed(player: Player): boolean {
  try {
    const member = ultimateMember(player);
    if (!member || !inUltimateCourt(player.dimension, member.field, player.location)) return true;
    const match = readUltimateFieldMatch(member.field);
    if (!match?.pull) {
      if (fieldHeldDiscSlot(player, member) === player.selectedSlotIndex) return true;
      player.sendMessage("§eUltimate: selecciona el disco de la jugada para lanzar.");
      return false;
    }
    if (match.pull === member.team && ultimatePullZone(player, member.field, match)) return true;
    player.sendMessage(match.pull === member.team
      ? "§eUltimate: colócate en tu zona de saque para lanzar."
      : "§eUltimate: espera el saque del otro equipo.");
    return false;
  } catch { return false; }
}

export function contactTeam(actor: Entity, flight?: UltimateThrow): ReturnType<typeof teamOf> {
  if (!flight || actor.typeId !== "minecraft:player") return teamOf(actor);
  try {
    const member = ultimateMember(actor as Player);
    return member && sameUltimateMatch(member, flight) ? member.team : null;
  } catch { return null; }
}

function currentMember(id: string, saved: MatchMember): boolean {
  const current = ultimateMembers.get(id);
  return !!current && sameUltimateMatch(saved, current) && saved.team === current.team && saved.revision === current.revision;
}

function verifiedReceiver(flight: UltimateThrow, player: Player): MatchMember | null {
  const member = ultimateMember(player);
  if (!member || !sameUltimateMatch(member, flight) || !inUltimateCourt(player.dimension, flight.field, player.location)) return null;
  return member;
}

function samePlay(match: FieldMatch, flight: UltimateThrow): boolean {
  return match.status === "active" && match.red === flight.red && match.blue === flight.blue &&
    match.pull === flight.pull && match.lastPointOperation === flight.lastPointOperation;
}

/** Cap the flight and ground reservation to this point, mode and match. */
export function livePull(flight?: UltimateThrow): flight is UltimateThrow {
  if (!flight?.pull || flight.pull !== flight.thrower.team || flight.generation !== ultimateModeGeneration()) return false;
  const match = readUltimateFieldMatch(flight.field);
  return !!match && match.serial === flight.serial && samePlay(match, flight) && currentMember(flight.thrower.id, flight.thrower);
}

function pullReceiver(flight: UltimateThrow, player: Player, onGround: boolean): MatchMember | null {
  const member = onGround ? ultimateMember(player) : verifiedReceiver(flight, player);
  return member && member.team !== flight.pull && sameUltimateMatch(member, flight) &&
    ultimateCourtAvailable(player.dimension, flight.field) ? member : null;
}

export function canReceivePull(flight: UltimateThrow, player: Player): boolean {
  return !!pullReceiver(flight, player, false);
}

function rejected(flight: UltimateThrow | undefined, message: string, player: Player): void {
  ultimateNotice(flight, `§eUltimate: ${message}`, player.id, ...(flight ? [flight.thrower.id] : []));
  ultimateDiagnostic(message);
}

function acceptPull(flight: UltimateThrow, player: Player, receiver: MatchMember, possession: string): void {
  if (!flight.pull || flight.pull !== flight.thrower.team || receiver.team === flight.pull) {
    rejected(flight, "el saque lo lanza el equipo que anotó y lo recibe el contrario.", player);
    return;
  }
  const consume = () => updateUltimateMatch(flight, match =>
    samePlay(match, flight) ? { ...match, pull: null } : null);
  try {
    let confirmed = false;
    try { confirmed = !!consume(); }
    catch {
      const actual = readUltimateFieldMatch(flight.field);
      confirmed = actual?.serial === flight.serial && actual.status === "active" && actual.pull === null &&
        actual.red === flight.red && actual.blue === flight.blue && actual.lastPointOperation === flight.lastPointOperation;
      if (!confirmed) throw Error("Saque no confirmado");
    }
    if (confirmed) {
      establishFieldPivot(player, possession || undefined);
      ultimateNotice(flight, `§b${player.name} recibió el saque. Pivote activo al apoyar los pies.`, player.id);
    }
    else rejected(flight, "el saque ya cambió. Consulta la ficha.", player);
  } catch { rejected(flight, "no se confirmó el saque. Consulta la ficha y, si sigue pendiente, repítelo.", player); }
}

export function rememberUltimateGroundPull(id: string, flight: UltimateThrow | undefined, invalidated: boolean): void {
  if (invalidated || !flight?.pull || flight.pull !== flight.thrower.team || flight.generation !== ultimateModeGeneration()) return;
  pullsOnGround.set(id, flight);
  if (pullsOnGround.size > 512) {
    const oldest = pullsOnGround.keys().next().value;
    if (oldest !== undefined) pullsOnGround.delete(oldest);
  }
}

export function groundPullAvailable(player: Player, id: string): boolean {
  resetFieldPlayOnModeChange();
  const flight = pullsOnGround.get(id);
  if (!livePull(flight) || pullReceiver(flight, player, true)) return true;
  player.sendMessage("§eDisco de saque reservado al rival de este partido.");
  return false;
}

export function fieldDiscPickedUp(player: Player, id: string, delivered: boolean, possession = ""): void {
  resetFieldPlayOnModeChange();
  const flight = pullsOnGround.get(id);
  pullsOnGround.delete(id);
  if (livePull(flight)) {
    const receiver = pullReceiver(flight, player, true);
    if (receiver && delivered) acceptPull(flight, player, receiver, possession);
    else rejected(flight, "no se confirmó la recogida del saque por un rival.", player);
    return;
  }
  noticeUnverifiedPull(player);
}

function noticeUnverifiedPull(player: Player): void {
  try {
    const member = ultimateMember(player);
    if (member && inUltimateCourt(player.dimension, member.field, player.location) && readUltimateFieldMatch(member.field)?.pull) {
      ultimateNotice(member, "§eUltimate: disco sin saque verificable. El saque sigue pendiente. El equipo que anotó puede repetirlo.", player.id);
    }
  } catch { rejected(undefined, "no se pudo verificar el saque. Consulta la ficha.", player); }
}

export function fieldDiscCaught(flight: UltimateThrow | undefined, player: Player, delivered: boolean, invalidated: boolean, possession: string, airborne: boolean): boolean {
  try {
    if (!flight) { noticeUnverifiedPull(player); return false; }
    if (!delivered || invalidated) { rejected(flight, "la entrega del disco o la recepción no admite una jugada oficial.", player); return false; }
    if (flight.generation !== ultimateModeGeneration() || !currentMember(flight.thrower.id, flight.thrower)) {
      rejected(flight, "el partido o la afiliación del lanzador cambió.", player);
      return false;
    }
    const receiver = verifiedReceiver(flight, player);
    if (!receiver || !ultimateCourtAvailable(player.dimension, flight.field)) {
      rejected(flight, "el receptor o la cancha no corresponde al mismo partido.", player);
      return false;
    }
    if (flight.pull) { acceptPull(flight, player, receiver, possession); return false; }
    if (receiver.team !== flight.thrower.team || receiver.id === flight.thrower.id) {
      rejected(flight, "la recepción no puntúa. Para anotar, recibe un pase de un compañero.", player);
      return false;
    }
    const reception = { flight, player, receiver, possession, until: system.currentTick + 100 };
    if (airborne) { receptions.set(player.id, reception); return false; }
    return award(reception);
  } catch { rejected(flight, "no se pudo verificar la recepción.", player); return false; }
}

function outcome(reception: Reception, match: FieldMatch, ids: string[]): void {
  const { flight, player } = reception;
  const end = match.status === "finished";
  const summary = `Rojo ${match.red} - ${match.blue} Azul`;
  ultimateNotice(undefined, end ? `§6Partido de Ultimate finalizado · ${summary} · Punto de ${player.name}.`
    : `§6¡PUNTO ULTIMATE! §f${player.name} · ${summary}. ${match.pull === "red" ? "Rojo" : "Azul"} saca. Colóquense en su nueva zona de saque.`, ...ids);
  try { ActionBar.show(player, end ? `§6Final · ${summary}` : "§6¡PUNTO ULTIMATE!"); } catch {}
  try { player.dimension.playSound("warland.preview.point", player.location, { volume: 0.8 }); } catch {}
  if (end) tryReleaseUltimateMatch(flight);
}

function award(reception: Reception): boolean {
  const { flight, player, receiver } = reception;
  requireUltimateByField();
  if (!currentMember(flight.thrower.id, flight.thrower) || !currentMember(player.id, receiver) ||
      !verifiedReceiver(flight, player) || !ultimateCourtAvailable(player.dimension, flight.field)) {
    rejected(flight, "la afiliación o la cancha cambió antes de confirmar el punto.", player);
    return false;
  }
  const side = ultimatePointSide(player, flight.field);
  if (!side) { rejected(flight, "recepción fuera de la zona de anotación.", player); return false; }
  const ids = ultimateMembers.list(flight.field, flight.serial).map(member => member.id);
  let result: FieldMatch | null;
  try {
    result = updateUltimateMatch(flight, match => {
      if (!samePlay(match, flight) || (side > 0) !== ((receiver.team === "red") === match.redPositive)) return null;
      const score = match[receiver.team] + 1;
      if (!Number.isSafeInteger(score)) return null;
      const finished = match.objective != null && score >= match.objective;
      return {
        ...match, [receiver.team]: score, lastPointOperation: flight.operation,
        status: finished ? "finished" : "active", redPositive: finished ? match.redPositive : !match.redPositive,
        pull: finished ? null : receiver.team
      };
    });
  } catch {
    // Reconcile the same token from disk. Never issue a second mutation for this play.
    unconfirmedPoints.set(flight.operation, { reception, ids, until: system.currentTick + 100 });
    rejected(flight, "guardado del punto sin confirmar. Consulta el marcador antes de continuar.", player);
    return true; // Reserve audio for confirmation of this same operation.
  }
  if (!result) { rejected(flight, "zona de defensa, saque pendiente o jugada ya resuelta. Consulta la ficha.", player); return false; }
  outcome(reception, result, ids);
  return true;
}

export function tickFieldReceptions(): void {
  resetFieldPlayOnModeChange();
  for (const [id, data] of receptions) {
    try {
      if (!data.player.isValid()) { receptions.delete(id); continue; }
      if (system.currentTick > data.until) { receptions.delete(id); rejected(data.flight, "no se confirmó el aterrizaje.", data.player); continue; }
      if (data.player.isOnGround === false) continue;
      const held = hasAnyDisc(data.player, data.possession);
      if (held === undefined) continue;
      receptions.delete(id);
      if (held) award(data);
      else rejected(data.flight, "conserva el disco recibido hasta aterrizar para anotar.", data.player);
    } catch {
      if (!receptions.has(id)) rejected(data.flight, "no se pudo confirmar el punto al aterrizar.", data.player);
    }
  }
  for (const [token, attempt] of unconfirmedPoints) {
    if (system.currentTick > attempt.until) { unconfirmedPoints.delete(token); continue; }
    try {
      const match = readUltimateFieldMatch(attempt.reception.flight.field);
      unconfirmedPoints.delete(token);
      if (match?.serial === attempt.reception.flight.serial && match.lastPointOperation === token) outcome(attempt.reception, match, attempt.ids);
    } catch { /* Retry only the read. */ }
  }
}

export function finishUltimateField(context: MatchIdentity): boolean {
  const ids = ultimateMembers.list(context.field, context.serial).map(member => member.id);
  const finish = (match: FieldMatch): FieldMatch | null => match.status === "active" ? { ...match, status: "finished", pull: null } : null;
  let result: FieldMatch | null;
  try { result = updateUltimateMatch(context, finish); }
  catch {
    const actual = readUltimateFieldMatch(context.field);
    if (actual?.serial !== context.serial || actual.status !== "finished") throw Error("Cierre sin confirmar. Consulta la ficha y vuelve a intentar.");
    result = actual;
  }
  if (!result) return false;
  ultimateNotice(undefined, `§6Partido de Ultimate finalizado · Rojo ${result.red} - ${result.blue} Azul`, ...ids);
  tryReleaseUltimateMatch(context);
  return true;
}
