import { system } from '@minecraft/server';

// Retry only journal reads and idempotent preflight writes. Listener setup,
// player recovery and physical effects must never be repeated by this loop.
export function journalStartup(prepare, accept, failed) {
    const delays = [20, 100, 600];
    let attempts = 0;
    function read() {
        let saved;
        try { saved = prepare(); }
        catch (error) {
            const delay = delays[attempts++];
            failed(error, delay !== undefined);
            if (delay !== undefined) system.runTimeout(read, delay);
            return;
        }
        accept(saved);
    }
    read();
}
