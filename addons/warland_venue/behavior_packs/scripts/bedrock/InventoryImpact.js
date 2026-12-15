import { world, system, EquipmentSlot, ItemLockMode } from '@minecraft/server';
import { Journal } from '../core/Persistence.js';
import { tickPlayers } from './TickPlayers.js';
const MARK = 'WV-IP:', MAX_BYTES = 90_000, IDLE_TICKS = 100;
const equipment = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet, EquipmentSlot.Offhand];
const active = new Set(), warnings = new Map();
// Solo un registro en reposo puede dormir. Cada transacción y reconexión invalida el atajo;
// los registros preparados, armados o ilegibles conservan la cadencia original de reintento.
const idleUntil = new Map();
world.afterEvents.playerSpawn.subscribe(({ player }) => idleUntil.delete(player.id));
world.afterEvents.playerLeave.subscribe(({ playerId }) => idleUntil.delete(playerId));
let serial = 0;
const json = (v) => JSON.stringify(v);
const reason = (e) => e instanceof Error ? e.message : String(e);
const cloneLore = (lore) => JSON.parse(json(lore));
function validate(value) {
    const l = value;
    if (!l || l.version !== 1 || typeof l.playerId !== 'string' || !['prepared', 'armed', 'idle'].includes(l.stage) ||
        !Array.isArray(l.entries) || l.entries.length > 59 || json(l).length > MAX_BYTES)
        throw Error('Registro de inventario incompatible.');
    if (l.stage === 'idle' && l.entries.length)
        throw Error('Registro de inventario incompatible.');
    const tokens = new Set(), addresses = new Set();
    for (const e of l.entries) {
        if (!e || typeof e.address !== 'string' || typeof e.token !== 'string' || !e.token.startsWith(MARK) || e.token.length > 50 ||
            typeof e.typeId !== 'string' || !Number.isSafeInteger(e.amount) || e.amount < 1 || e.amount > 255 || typeof e.keep !== 'boolean' ||
            !Object.values(ItemLockMode).includes(e.lock) || !Array.isArray(e.lore) || e.lore.length >= 20 ||
            (e.name !== undefined && typeof e.name !== 'string') || (e.done !== undefined && typeof e.done !== 'boolean') ||
            (e.releaseReady !== undefined && typeof e.releaseReady !== 'boolean') || tokens.has(e.token) || addresses.has(e.address))
            throw Error('Registro de inventario incompatible.');
        tokens.add(e.token);
        addresses.add(e.address);
    }
}
function journal(player) {
    return new Journal(world, validate, `warland_venue:impact_inventory:${player.id}`);
}
function read(player, j) {
    const l = j.read();
    if (l && l.playerId !== player.id)
        throw Error('Registro de inventario de otro jugador.');
    return l;
}
function places(player) {
    const container = player.getComponent('minecraft:inventory')?.container;
    const equipped = player.getComponent('minecraft:equippable');
    if (!container || !equipped || !Number.isSafeInteger(container.size) || container.size > 54)
        throw Error('No se pudo comprobar inventario y equipo.');
    const result = [];
    for (let i = 0; i < container.size; i++)
        result.push({ address: `inventory:${i}`, slot: container.getSlot(i) });
    for (const position of equipment)
        result.push({ address: `equipment:${position}`, slot: equipped.getEquipmentSlot(position) });
    return result; // Mainhand ya está en el hotbar; no tratarla dos veces.
}
function cursor(player) {
    const component = player.getComponent('minecraft:cursor_inventory');
    if (!component)
        throw Error('No se pudo comprobar el objeto del cursor.');
    return component.item;
}
function health(player) {
    const value = player.getComponent('minecraft:health')?.currentValue;
    if (typeof value !== 'number' || !Number.isFinite(value))
        throw Error('No se pudo comprobar la salud.');
    return value;
}
function confirmed(write, readBack, expected) {
    try {
        write();
    }
    catch (error) {
        if (json(readBack()) !== json(expected))
            throw error;
    }
    if (json(readBack()) !== json(expected))
        throw Error('Cambio de inventario no confirmado.');
}
function tokenIn(lore, token) { return lore.some(line => line.text === token); }
function unchanged(place, e) {
    const item = place?.slot.getItem();
    return !!item && item.typeId === e.typeId && item.amount === e.amount && item.nameTag === e.name &&
        place.slot.keepOnDeath === e.keep && place.slot.lockMode === e.lock && json(place.slot.getRawLore()) === json(e.lore);
}
function restore(player, j, ledger) {
    const current = places(player), held = cursor(player), heldLore = held?.getRawLore() ?? [];
    const matches = new Map();
    for (const place of current) {
        if (!place.slot.hasItem())
            continue;
        for (const line of place.slot.getRawLore())
            if (typeof line.text === 'string' && line.text.startsWith(MARK)) {
                const list = matches.get(line.text) ?? [];
                list.push(place);
                matches.set(line.text, list);
            }
    }
    const errors = [], remove = [];
    for (const e of ledger.entries) {
        if (e.done)
            continue;
        try {
            const found = matches.get(e.token) ?? [];
            if (tokenIn(heldLore, e.token))
                throw Error('Un objeto protegido está en el cursor; guarda el objeto para recuperar sus banderas.');
            if (found.length > 1)
                throw Error('Hay un marcador de inventario duplicado; se conserva el registro.');
            const place = found[0];
            if (!place) {
                // releaseReady se guarda DESPUÉS de comprobar ambas banderas y ANTES
                // de quitar el token. Un corte tras quitarlo no debe tocar otra pila.
                if (e.releaseReady || (ledger.stage === 'prepared' && unchanged(current.find(p => p.address === e.address), e)) ||
                    (ledger.stage === 'armed' && e.typeId === 'minecraft:totem_of_undying')) {
                    e.done = true;
                    continue;
                }
                throw Error('Falta un objeto protegido; no se recreará ni se modificará otra pila.');
            }
            const slot = place.slot;
            if (e.releaseReady) {
                if (slot.keepOnDeath !== e.keep || slot.lockMode !== e.lock)
                    throw Error('Las banderas cambiaron durante la recuperación.');
            }
            else {
                confirmed(() => { slot.keepOnDeath = e.keep; }, () => slot.keepOnDeath, e.keep);
                confirmed(() => { slot.lockMode = e.lock; }, () => slot.lockMode, e.lock);
                e.releaseReady = true;
            }
            remove.push({ e, place });
        }
        catch (error) {
            errors.push(reason(error));
        }
    }
    // Guardar el avance incluso con entradas ambiguas, sin borrar su registro.
    j.write(ledger);
    for (const { e, place } of remove)
        try {
            const lore = place.slot.getRawLore();
            if (!tokenIn(lore, e.token))
                throw Error('El marcador cambió durante la recuperación.');
            // Quitar solo nuestro marcador conserva también cambios de lore ajenos.
            const restored = lore.filter(line => line.text !== e.token);
            confirmed(() => place.slot.setLore(restored), () => place.slot.getRawLore(), restored);
            e.done = true;
        }
        catch (error) {
            errors.push(reason(error));
        }
    if (ledger.entries.every(e => e.done))
        j.write({ version: 1, playerId: player.id, stage: 'idle', entries: [] });
    else
        j.write(ledger);
    if (errors.length)
        throw Error(errors[0]);
}
function warn(player, text) {
    const previous = warnings.get(player.id), now = Date.now();
    if (previous?.text === text && now - previous.at < 30_000)
        return;
    warnings.set(player.id, { text, at: now });
    console.warn(`[Venue inventario] ${player.id}: ${text}`);
    try {
        player.sendMessage(`[Venue] Recuperación de inventario pendiente: ${text}`);
    }
    catch { /* Reentrada. */ }
}
export function withImpactInventory(player, effect) {
    if (active.has(player.id))
        return { applied: false, reason: 'Ya hay un impacto de inventario en curso.' };
    idleUntil.delete(player.id);
    active.add(player.id);
    const j = journal(player);
    let invoked = false, applied = false;
    try {
        if (!player.isValid || health(player) <= 0)
            return { applied: false, reason: 'El jugador no está disponible para el impacto.' };
        const prior = read(player, j);
        if (prior && prior.stage !== 'idle')
            return { applied: false, reason: 'Hay una recuperación de inventario pendiente.' };
        if (cursor(player))
            return { applied: false, reason: 'Guarda el objeto del cursor: este golpe se omitió para protegerlo.' };
        const current = places(player), entries = [];
        const nonce = `${Date.now().toString(36)}.${(++serial).toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
        for (const p of current) {
            const item = p.slot.getItem();
            if (!item)
                continue;
            const lore = cloneLore(p.slot.getRawLore());
            if (lore.length >= 20)
                throw Error('Un objeto tiene el lore lleno; no se puede marcar este golpe de forma reversible.');
            if (lore.some(line => typeof line.text === 'string' && line.text.startsWith(MARK)))
                throw Error('Un objeto ya tiene un marcador de inventario pendiente.');
            const enchants = item.getComponent('minecraft:enchantable')?.getEnchantments() ?? [];
            if (enchants.some(e => /vanish|binding|curse/i.test(e.type.id)))
                throw Error('Un objeto tiene una maldición sin conservación comprobada; se omitió este golpe.');
            entries.push({ address: p.address, token: `${MARK}${nonce}.${entries.length}`, typeId: item.typeId,
                amount: item.amount, name: item.nameTag, keep: p.slot.keepOnDeath, lock: p.slot.lockMode, lore });
        }
        const ledger = { version: 1, playerId: player.id, stage: 'prepared', entries };
        j.write(ledger); // Intención durable ANTES de cualquier cambio de objeto.
        for (const e of entries) {
            const p = current.find(p => p.address === e.address);
            if (!unchanged(p, e))
                throw Error('El inventario cambió antes de prepararlo.');
            const lore = [...e.lore, { text: e.token }];
            confirmed(() => p.slot.setLore(lore), () => p.slot.getRawLore(), lore);
            confirmed(() => { p.slot.keepOnDeath = true; }, () => p.slot.keepOnDeath, true);
            confirmed(() => { p.slot.lockMode = ItemLockMode.slot; }, () => p.slot.lockMode, ItemLockMode.slot);
        }
        if (cursor(player))
            throw Error('El cursor cambió durante la preparación.');
        // Releer TODAS las ranuras: no basta verificar las que estaban ocupadas
        // al principio si otro sistema introdujo una pila en una ranura vacía.
        const seen = new Set();
        for (const p of places(player)) {
            const item = p.slot.getItem();
            if (!item)
                continue;
            const lore = p.slot.getRawLore(), matching = entries.filter(e => tokenIn(lore, e.token));
            const e = matching[0];
            if (matching.length !== 1 || !e || seen.has(e.token) || e.address !== p.address || item.typeId !== e.typeId ||
                item.amount !== e.amount || item.nameTag !== e.name || !p.slot.keepOnDeath || p.slot.lockMode !== ItemLockMode.slot)
                throw Error('No se confirmó la protección de todas las ranuras.');
            seen.add(e.token);
        }
        if (seen.size !== entries.length)
            throw Error('Una pertenencia cambió durante la preparación.');
        ledger.stage = 'armed';
        j.write(ledger); // Nunca se repite effect al recuperar.
        invoked = true;
        applied = effect();
        if (player.isValid && health(player) > 0)
            restore(player, j, ledger);
        return { applied, ...(!applied ? { reason: 'El jugador no recibió daño; no se repetirá este golpe.' } : {}) };
    }
    catch (error) {
        let message = reason(error);
        try {
            const ledger = read(player, j);
            if (ledger && ledger.stage !== 'idle' && player.isValid && health(player) > 0)
                restore(player, j, ledger);
        }
        catch (recoveryError) {
            message += ` Recuperación pendiente: ${reason(recoveryError)}`;
            warn(player, reason(recoveryError));
        }
        return { applied, reason: (invoked ? 'El resultado del golpe o su recuperación requiere revisión. ' : 'Golpe omitido: ') + message };
    }
    finally {
        active.delete(player.id);
    }
}
export function tickImpactInventory(players = tickPlayers()) {
    for (const player of players) {
        if (active.has(player.id) || (idleUntil.get(player.id) ?? 0) > system.currentTick)
            continue;
        try {
            const j = journal(player), ledger = read(player, j);
            if (!ledger || ledger.stage === 'idle') {
                idleUntil.set(player.id, system.currentTick + IDLE_TICKS);
                continue;
            }
            if (!player.isValid || health(player) <= 0)
                continue;
            restore(player, j, ledger);
            warnings.delete(player.id);
        }
        catch (error) {
            warn(player, reason(error));
        }
    }
}
export function hasPendingImpact(p) {
    try {
        return (read(p, journal(p))?.stage ?? 'idle') !== 'idle';
    }
    catch {
        return true;
    }
}
