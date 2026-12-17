// Cableado puro del coordinador de Warland API: eventos entrantes -> coordinador -> eventos salientes.
// Sin dependencias de @minecraft/*: el adaptador Bedrock implementa Host (src/bedrock/Coordinator.ts).

import { EVENTS, encodeMessage } from '../../sdk/protocol.js';
import { createCoordinator } from './coordinator.js';
import type { Coordinator, CoordinatorDeps, Effect } from './coordinator.js';

export interface Host {
  sendEvent(id: string, message: string): void; // system.sendScriptEvent
  // trusted = el origen es un script (sendScriptEvent), no un comando /scriptevent de jugador.
  onEvent(handler: (id: string, message: string, trusted: boolean) => void): void;
  onPlayerLeave(handler: (playerId: string) => void): void;
  everyTicks(ticks: number, fn: () => void): void; // system.runInterval
  isOnline(playerId: string): boolean;
  now(): number;
}

export interface WireOptions {
  leaseMs?: number;
  bootId?: string;
  sweepTicks?: number; // 20
  coordinatorFactory?: (deps: CoordinatorDeps) => Coordinator; // pruebas
}
export interface Wired { coordinator: Coordinator; errors(): number }

export const DEFAULT_SWEEP_TICKS = 20;
const INCOMING: ReadonlySet<string> = new Set([EVENTS.register, EVENTS.open, EVENTS.navigate, EVENTS.result, EVENTS.close]);

export function wireCoordinator(host: Host, opts: WireOptions = {}): Wired {
  let errorCount = 0;
  const fail = (): void => { errorCount += 1; };
  const bootId = opts.bootId ?? `b${Math.abs(Math.floor(host.now())).toString(36).slice(-10)}`;
  const deps: CoordinatorDeps = {
    now: () => host.now(),
    bootId,
    knownPlayer: (playerId) => host.isOnline(playerId),
    onError: fail,
  };
  if (opts.leaseMs !== undefined) deps.leaseMs = opts.leaseMs;
  const coordinator = (opts.coordinatorFactory ?? createCoordinator)(deps);

  const emit = (effects: Effect[]): void => {
    for (const effect of effects) {
      try { host.sendEvent(effect.event, encodeMessage(effect.payload)); } catch { fail(); }
    }
  };
  const guarded = (fn: () => void): void => { try { fn(); } catch { fail(); } };

  host.onEvent((id, message, trusted) => {
    if (!trusted || !INCOMING.has(id)) return;
    guarded(() => emit(coordinator.handle(id, message)));
  });
  host.onPlayerLeave((playerId) => guarded(() => coordinator.playerLeft(playerId)));
  host.everyTicks(opts.sweepTicks ?? DEFAULT_SWEEP_TICKS, () => guarded(() => { coordinator.expire(); }));

  return { coordinator, errors: () => errorCount };
}
