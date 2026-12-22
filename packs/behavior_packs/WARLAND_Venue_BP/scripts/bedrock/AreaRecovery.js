import { system } from '@minecraft/server';

// Only requests that failed can leave a delayed ticket. A retry may reuse
// the same name at different coordinates, so never adopt such a ticket.
const pendingAreas = new Map();

// Only fixed slots (camp, rift, search and the two colossus slots) may
// switch names. A timed-out operation still owns its physical name.
// One alternate per slot is enough to keep working through a lost response.
const fixedSlots = new Map();
export function currentVenueSlot(id) {
    return fixedSlots.get(id) ?? id;
}
export function nextVenueSlot(manager, id) {
    const alternate = id + '_wlretry';
    if (!fixedSlots.has(id)) {
        // This suffix belongs exclusively to Venue. After a script reload
        // its coordinates cannot be trusted. Recreate from the journal.
        if (manager.hasTickingArea(alternate)) manager.removeTickingArea(alternate);
        fixedSlots.set(id, id);
    }
    const current = currentVenueSlot(id);
    const owner = pendingAreas.get(current);
    if (!owner?.rejected || owner.settled) return current;
    const next = current === id ? alternate : id;
    const previous = pendingAreas.get(next);
    if (previous && !previous.settled)
        throw Error('Se está esperando al motor en las dos zonas temporales.');
    if (manager.hasTickingArea(next)) manager.removeTickingArea(next);
    fixedSlots.set(id, next);
    return next;
}
const meteorId = /^warland_venue_meteor_[0-9]+$/;
let meteorLimitReported = false;
function checkMeteorBudget(id) {
    if (!meteorId.test(id)) return;
    let live = 0;
    for (const [name, token] of pendingAreas)
        if (!token.settled && meteorId.test(name)) live++;
    if (live < 8) {
        meteorLimitReported = false;
        return;
    }
    if (!meteorLimitReported) {
        console.warn('[Venue/carga] Ocho cargas de meteorito esperan respuesta del motor.');
        meteorLimitReported = true;
    }
    throw Error('Demasiadas cargas de meteorito pendientes.');
}

export function venueAreaReady(manager, id) {
    const prior = pendingAreas.get(id);
    if (prior && (!prior.rejected || !prior.settled))
        throw Error('Ya se está cargando la zona temporal.');
    if (!manager.hasTickingArea(id))
        return false;
    if (!prior)
        return true;
    manager.removeTickingArea(id);
    return false;
}

export async function createVenueArea(manager, id, options) {
    if (venueAreaReady(manager, id))
        throw Error('La zona temporal ya está ocupada.');
    checkMeteorBudget(id);
    const token = { rejected: false, settled: true };
    pendingAreas.set(id, token);
    let timer;
    const discard = () => {
        if (pendingAreas.get(id) !== token) return;
        try {
            if (manager.hasTickingArea(id)) manager.removeTickingArea(id);
        } catch (failure) {
            console.warn('[Venue/carga] ' + String(failure));
        }
    };
    // A timeout ends the wait, not the native operation. Never retire an
    // unsettled name, even for a meteor with an apparently unique serial.
    // If it finishes late, start a fresh bounded cleanup window from settlement.
    const sweep = () => {
        if (pendingAreas.get(id) !== token) return;
        for (const delay of [2, 20, 100, 240])
            system.runTimeout(discard, delay);
        if (token.settled && meteorId.test(id))
            system.runTimeout(() => {
                discard();
                if (pendingAreas.get(id) === token) pendingAreas.delete(id);
            }, 1200);
    };
    const settled = () => {
        token.settled = true;
        if (token.rejected) {
            discard();
            sweep();
        }
    };
    try {
        // Do not let a lost response hold the global event queue forever.
        const creation = manager.createTickingArea(id, options);
        // Timing out does not cancel the native request. Do not lend its
        // name to another site until the original operation settles.
        token.settled = false;
        const observed = Promise.resolve(creation).then(settled, error => {
            settled();
            throw error;
        });
        const deadline = new Promise((_, reject) => {
            timer = system.runTimeout(() => reject(Error('La zona temporal tardó demasiado en cargar.')), 600);
        });
        await Promise.race([observed, deadline]);
        pendingAreas.delete(id);
    }
    catch (error) {
        token.rejected = true;
        sweep();
        throw error;
    }
    finally {
        if (timer !== undefined) system.clearRun(timer);
    }
}
