// Cableado puro del coordinador de Warland API: eventos entrantes -> coordinador -> eventos salientes.
// Sin dependencias de @minecraft/*: el adaptador Bedrock implementa Host (src/bedrock/Coordinator.ts).
import { EVENTS, encodeMessage } from '../../sdk/protocol.js';
import { createCoordinator } from './coordinator.js';
export const DEFAULT_SWEEP_TICKS = 20;
const INCOMING = new Set([EVENTS.register, EVENTS.open, EVENTS.navigate, EVENTS.result, EVENTS.close]);
export function wireCoordinator(host, opts = {}) {
    let errorCount = 0;
    const fail = () => { errorCount += 1; };
    const bootId = opts.bootId ?? `b${Math.abs(Math.floor(host.now())).toString(36).slice(-10)}`;
    const deps = {
        now: () => host.now(),
        bootId,
        knownPlayer: (playerId) => host.isOnline(playerId),
        onError: fail,
    };
    if (opts.leaseMs !== undefined)
        deps.leaseMs = opts.leaseMs;
    const coordinator = (opts.coordinatorFactory ?? createCoordinator)(deps);
    const emit = (effects) => {
        for (const effect of effects) {
            try {
                host.sendEvent(effect.event, encodeMessage(effect.payload));
            }
            catch {
                fail();
            }
        }
    };
    const guarded = (fn) => { try {
        fn();
    }
    catch {
        fail();
    } };
    host.onEvent((id, message, trusted) => {
        if (!trusted || !INCOMING.has(id))
            return;
        guarded(() => emit(coordinator.handle(id, message)));
    });
    host.onPlayerLeave((playerId) => guarded(() => coordinator.playerLeft(playerId)));
    host.everyTicks(opts.sweepTicks ?? DEFAULT_SWEEP_TICKS, () => guarded(() => { coordinator.expire(); }));
    return { coordinator, errors: () => errorCount };
}
