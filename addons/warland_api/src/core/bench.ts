// Banco de pruebas del coordinador (0.2.0): lógica pura (sin @minecraft/*). El adaptador Bedrock
// (src/bedrock/Bench.ts) recibe el comando, programa la apertura de la demo con la SDK y muestra los mensajes.
//
//   /scriptevent warland_ui:test abrir <player|system> <segundos> [jugador]
//   /scriptevent warland_ui:test estado
//
// `abrir` espera <segundos> y pide al coordinador la interfaz demo (`[WLUI1|warland_ui|demo]`) para el jugador
// nombrado (o quien lanza el comando) con ese initiator. Así se prueba el arbitraje con un menú ya abierto, que es
// justo cuando el jugador no puede escribir comandos: `system` contra un menú abierto debe dar busy; `player`,
// revoke al propietario anterior y la demo.
import { stripCodes } from '../../sdk/tokens.js';
import type { SessionSnapshot } from './coordinator.js';

export const BENCH_COMMAND_ID = 'warland_ui:test';
export const BENCH_MAX_SECONDS = 60;
export const DEMO_INTERFACE_ID = 'demo';
export const DEMO_PAGE_ID = 'inicio';
export const BENCH_TAG = '[Warland UI test]';
export const BENCH_USAGE = 'uso: /scriptevent warland_ui:test abrir <player|system> <segundos 0-60> [jugador] | estado';

export type BenchInitiator = 'player' | 'system';
export type BenchCommand =
  | { kind: 'abrir'; initiator: BenchInitiator; seconds: number; playerName: string | undefined }
  | { kind: 'estado' }
  | { kind: 'error'; text: string };

export function parseBenchCommand(message: unknown): BenchCommand {
  if (typeof message !== 'string') return { kind: 'error', text: BENCH_USAGE };
  const words = message.trim().split(/\s+/).filter((w) => w.length > 0);
  const verb = words[0]?.toLowerCase();
  if (verb === 'estado' && words.length === 1) return { kind: 'estado' };
  if (verb !== 'abrir') return { kind: 'error', text: BENCH_USAGE };
  const initiator = words[1]?.toLowerCase();
  if (initiator !== 'player' && initiator !== 'system') return { kind: 'error', text: `initiator debe ser player o system. ${BENCH_USAGE}` };
  const raw = words[2];
  if (raw === undefined || !/^\d{1,3}$/.test(raw) || Number(raw) > BENCH_MAX_SECONDS) {
    return { kind: 'error', text: `segundos debe ser un entero de 0 a ${BENCH_MAX_SECONDS}. ${BENCH_USAGE}` };
  }
  // El nombre puede llevar espacios; se aceptan comillas alrededor.
  const rest = words.slice(3).join(' ').replace(/^"(.*)"$/, '$1').trim();
  return { kind: 'abrir', initiator, seconds: Number(raw), playerName: rest.length > 0 ? rest : undefined };
}

/** Sesión de otro propietario que una apertura de la demo encontraría (undefined si está libre o es la demo). */
export function foreignSession(session: SessionSnapshot | undefined, now: number): SessionSnapshot | undefined {
  if (session === undefined || session.leaseUntil <= now || session.owner === 'warland_ui') return undefined;
  return session;
}

const who = (s: SessionSnapshot): string => `${stripCodes(s.owner)}/${stripCodes(s.interfaceId)}`;

export function scheduledText(initiator: BenchInitiator, seconds: number, target: string): string {
  return `${BENCH_TAG} abrir demo como ${initiator} para ${stripCodes(target)} en ${seconds} s`;
}

export function grantedText(target: string, session: SessionSnapshot | undefined): string {
  return session === undefined
    ? `${BENCH_TAG} ${stripCodes(target)}: demo abierta SIN sesión del coordinador (modo degradado)`
    : `${BENCH_TAG} ${stripCodes(target)}: concedida (sesión ${stripCodes(session.sessionId)}, generación ${session.generation})`;
}

export function revokedText(target: string, addonId: string, interfaceId: string, generation: number): string {
  return `${BENCH_TAG} ${stripCodes(target)}: revoke a ${stripCodes(addonId)}/${stripCodes(interfaceId)} (generación ${generation})`;
}

export function rejectedText(target: string, reason: string, holder: SessionSnapshot | undefined): string {
  const r = stripCodes(reason);
  if (r === 'busy') {
    return `${BENCH_TAG} ${stripCodes(target)}: busy, ${holder ? `${who(holder)} sigue abierto` : 'otro menú tiene la sesión'}; la demo no se abre`;
  }
  if (r === 'user_busy') return `${BENCH_TAG} ${stripCodes(target)}: error user_busy (otro formulario no coordinado abierto tras 3 intentos)`;
  return `${BENCH_TAG} ${stripCodes(target)}: error ${r}`;
}

export function demoBody(initiator: BenchInitiator, requestedBy: string): string {
  return [
    `Abierta por el banco de pruebas (initiator ${initiator}).`,
    `Pedida por ${stripCodes(requestedBy)}.`,
    'Si ves este panel, la ruta solo-marca funciona.',
  ].join('\n');
}

/** Resumen de sesiones y leases para `estado`: [línea corta para la actionbar, ...líneas de chat]. */
export function stateLines(
  snapshot: { sessions: SessionSnapshot[]; registered: { addonId: string; interfaces: string[] }[] },
  now: number,
  nameOf: (playerId: string) => string,
  selfId: string,
): string[] {
  const live = snapshot.sessions.filter((s) => s.leaseUntil > now);
  const mine = live.find((s) => s.playerId === selfId);
  const secs = (s: SessionSnapshot): number => Math.max(0, Math.round((s.leaseUntil - now) / 1000));
  const short = `${BENCH_TAG} sesiones ${live.length}${mine ? ` · tú: ${who(mine)} gen ${mine.generation} (${secs(mine)} s)` : ' · tú: libre'}`;
  const lines = [short];
  const reg = snapshot.registered.map((c) => `${stripCodes(c.addonId)}[${c.interfaces.map(stripCodes).join(',')}]`).join(' ');
  lines.push(`${BENCH_TAG} registrados: ${reg || 'ninguno'}`);
  if (live.length === 0) lines.push(`${BENCH_TAG} sin sesiones activas`);
  for (const s of live) {
    lines.push(`${BENCH_TAG} ${stripCodes(nameOf(s.playerId))}: ${who(s)} gen ${s.generation}, pila ${s.stack.length}, lease ${secs(s)} s`);
  }
  return lines;
}

/**
 * 0.2.1: ventana en la que un revoke de otro propietario se atribuye a una apertura del banco, por jugador.
 * La entrada se limpia al consumirse (revoke) y también al vencer (expire), para no acumular jugadores.
 */
export class RevokeExpectations {
  private readonly until = new Map<string, number>();
  get size(): number { return this.until.size; }
  /** Registra la expectativa y devuelve su límite (para pasarlo a expire). */
  expect(playerId: string, now: number, windowMs: number): number {
    const deadline = now + windowMs;
    this.until.set(playerId, deadline);
    return deadline;
  }
  /** true si había una expectativa vigente; la entrada se borra siempre. */
  consume(playerId: string, now: number): boolean {
    const deadline = this.until.get(playerId);
    this.until.delete(playerId);
    return deadline !== undefined && deadline >= now;
  }
  /** Borra la entrada solo si sigue siendo la del límite dado (una expectativa posterior no se pisa). */
  expire(playerId: string, deadline: number): void {
    if (this.until.get(playerId) === deadline) this.until.delete(playerId);
  }
}
