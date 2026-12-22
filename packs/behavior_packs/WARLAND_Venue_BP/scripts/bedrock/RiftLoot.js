import { makeRiftBook } from './RiftBooks.js';
import { EnchantmentTypes, ItemStack, ItemLockMode } from '@minecraft/server';
import { placeLoot, rollExplorationLoot, rollRiftLoot } from '../core/RiftLoot.js';
import { writeConfirmed } from '../core/Persistence.js';
const PENDING = 'warland_venue:rift_loot_pending';
// Only the active event can open a chest. Retain a short history per
// source for late answers and replays, without adding keys every day.
// Existing worlds can still have the individual immutable receipts.
const receipt = id => 'warland_venue:rift_loot_paid_' + id;
const logKey = source => 'warland_venue:rift_loot_history_' + (source ?? 'altar');
const historySize = 32;
const chestName = { altar: 'Cofre Astral', provisions: 'Cofre de provisiones', materials: 'Cofre de materiales' };
class LootReview extends Error {}
function history(p, source) {
    const raw = p.getDynamicProperty(logKey(source));
    if (raw === undefined) return [];
    let ids;
    try { ids = typeof raw === 'string' && JSON.parse(raw); }
    catch { /* El historial ilegible nunca equivale a una lista vacía. */ }
    if (!Array.isArray(ids) || ids.length > historySize || ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length)
        throw new LootReview(chestName[source ?? 'altar'] + ' · Historial de cobros ilegible. Pide revisión a un administrador.');
    return ids;
}
function paid(p, source, id) {
    return p.getDynamicProperty(receipt(id)) === '1' || history(p, source).includes(id);
}
function confirmPayment(p, c) {
    const ids = history(p, c.source);
    if (!ids.includes(c.id)) {
        ids.push(c.id);
        writeConfirmed(p, logKey(c.source), JSON.stringify(ids.slice(-historySize)));
    }
    writeConfirmed(p, pendingKey(c.source), undefined);
}
const sources = ['altar', 'provisions', 'materials'];
const pendingKey = (source = 'altar') => source === 'altar' ? PENDING : PENDING + '_' + source;
const result = (status, message) => ({ status, message });
export function materializeRiftLoot(d) {
    if (d.book)
        return makeRiftBook(d.book, 1);
    const item = new ItemStack(d.type, d.quantity);
    if (d.vanilla) {
        const enchant = item.getComponent('minecraft:enchantable'), type = EnchantmentTypes.get(d.vanilla.id);
        if (!enchant || !type)
            throw Error('Encantamiento inaccesible.');
        enchant.addEnchantment({ type, level: d.vanilla.level });
        if (enchant.getEnchantment(type)?.level !== d.vanilla.level)
            throw Error('Nivel del libro sin confirmar.');
    }
    return item;
}
function remaining(c) {
    return c.drops.map((_, index) => index).filter(index => !c.taken?.includes(index));
}
function validIndices(indices, drops) {
    return Array.isArray(indices) && indices.length === new Set(indices).size && indices.every(i => Number.isInteger(i) && i >= 0 && i < drops.length);
}
function read(p, source) {
    const raw = p.getDynamicProperty(pendingKey(source));
    if (raw === undefined)
        return;
    if (typeof raw !== 'string')
        throw Error('Registro incompatible.');
    const c = JSON.parse(raw);
    if ((c.source ?? 'altar') !== source || typeof c.id !== 'string' || !c.id ||
        !Array.isArray(c.drops) || c.drops.length < 1 || c.drops.length > 36 ||
        c.drops.some(d => typeof d?.type !== 'string' || !Number.isInteger(d.quantity) || d.quantity < 1 || d.quantity > 64) ||
        (c.phase === 'rolled' && (c.slots !== undefined || c.selected !== undefined || c.review !== undefined)) ||
        !validIndices(c.taken ?? [], c.drops) || (c.selected !== undefined && (!validIndices(c.selected, c.drops) || !c.selected.length ||
        c.selected.some(i => c.taken?.includes(i)))) ||
        !['rolled', 'staging', 'committed'].includes(c.phase) ||
        (c.phase !== 'rolled' && (!Array.isArray(c.slots) || !c.slots.length || c.slots.some(a => !Number.isInteger(a.slot) || a.slot < 0 || a.slot >= 36 || !Number.isInteger(a.reward) || !c.drops[a.reward] || c.taken?.includes(a.reward) || (c.selected && !c.selected.includes(a.reward)) ||
            !Number.isInteger(a.after) || !Number.isInteger(a.before) || a.before < 0 || a.after <= a.before))))
        throw Error('Registro de botín incompatible.');
    if (c.phase !== 'rolled') {
        const chosen = c.selected ?? remaining(c);
        if (c.review !== undefined && (!Number.isInteger(c.review?.amount) || !c.slots.some(s => s.slot === c.review.slot)))
            throw Error('Revisión de entrega incompatible.');
        if (c.slots.length > 36 || new Set(c.slots.map(s => s.slot)).size !== c.slots.length ||
            c.slots.some(s => s.after > 64) || chosen.some(i => c.slots.reduce((n, s) =>
                s.reward === i ? n + s.after - s.before : n, 0) !== c.drops[i].quantity))
            throw Error('Plan de entrega incompatible.');
    }
    return c;
}
const save = (p, c) => writeConfirmed(p, pendingKey(c.source), JSON.stringify(c));
const mark = (id, slot) => '§0WV-COFRE:' + id + ':' + slot;
function staged(item, c, s) {
    return item?.getLore().at(-1) === mark(c.id, s.slot);
}
function same(a, b) {
    if (!a || !b)
        return a === b;
    if (a.typeId !== b.typeId || a.amount !== b.amount || a.lockMode !== b.lockMode || a.keepOnDeath !== b.keepOnDeath ||
        a.nameTag !== b.nameTag || JSON.stringify(a.getLore()) !== JSON.stringify(b.getLore()))
        return false;
    for (const key of ['warland_venue:book_enchantment', 'warland_venue:book_level'])
        if (a.getDynamicProperty(key) !== b.getDynamicProperty(key))
            return false;
    const enchant = (i) => i.getComponent('minecraft:enchantable')?.getEnchantments().map(e => [e.type.id, e.level]);
    return JSON.stringify(enchant(a)) === JSON.stringify(enchant(b));
}
function writeSlot(bag, slot, item) {
    try {
        bag.setItem(slot, item);
    }
    catch (error) {
        if (!same(bag.getItem(slot), item))
            throw error;
    }
    if (!same(bag.getItem(slot), item))
        throw Error('Escritura de inventario no confirmada.');
}
function validMark(held, c, s) {
    // Never refill a partially consumed stack. Before the commit point,
    // however, a changed amount cannot be rolled back unambiguously.
    return held.typeId === c.drops[s.reward].type && Number.isInteger(held.amount) &&
        held.amount >= 1 && held.amount <= s.after && (c.phase === 'committed' || held.amount === s.after) &&
        held.lockMode === ItemLockMode.slot && held.keepOnDeath;
}
function cleanMarked(held, c, s) {
    if (!validMark(held, c, s))
        throw Error('Marca de entrega alterada.');
    const amount = c.phase === 'committed' ? held.amount : s.before;
    if (!amount)
        return undefined;
    held.amount = amount;
    held.setLore(held.getRawLore().slice(0, -1));
    held.lockMode = ItemLockMode.none;
    held.keepOnDeath = false;
    return held;
}
function changedSlot(bag, c) {
    for (const s of c.slots) {
        const held = bag.getItem(s.slot);
        if (held && staged(held, c, s) && !validMark(held, c, s))
            return { slot: s.slot, amount: held.amount };
    }
}
// Check the entire plan before touching even the first stack. Keep the evidence in
// the same journal so a later change or loss of the mark cannot authorize a replay.
function checkPlan(p, bag, c) {
    if (!c.slots) return;
    if (c.review === undefined) {
        const review = changedSlot(bag, c);
        if (!review) return;
        save(p, { ...c, review });
    }
    throw new LootReview(chestName[c.source ?? 'altar'] + ' · Una pila cambió durante la entrega. Pide revisión a un administrador.');
}
// Read-only. In particular, do not call reserve(), which rolls or recovers rewards.
export function inspectRiftLootIssues(p) {
    const issues = [];
    for (const source of sources) {
        const name = chestName[source];
        try { history(p, source); }
        catch { issues.push(name + ' · Historial de cobros ilegible. No vuelvas a entregar el botín.'); }
        try {
            const c = read(p, source);
            if (!c || c.phase === 'rolled') continue;
            const bag = p.getComponent('minecraft:inventory')?.container;
            if (bag?.size !== 36) throw Error('Inventario inaccesible.');
            const conflict = c.review ?? changedSlot(bag, c);
            if (!conflict) continue;
            const s = c.slots.find(row => row.slot === conflict.slot);
            const item = bag.getItem(s.slot);
            issues.push(name + ' · ' + (c.phase === 'staging' ? 'Entrega sin confirmar' : 'Entrega confirmada') +
                ' · Ranura ' + (s.slot + 1) + ' · antes ' + s.before + ' · prevista ' + s.after +
                ' · al detectar el cambio ' + conflict.amount + ' · actual ' + (item?.amount ?? 0) +
                '. Revisa la pila y su marca antes de intervenir. Los trofeos siguen en espera.');
        }
        catch { issues.push(name + ' · No se pudo verificar la entrega pendiente.'); }
    }
    return issues;
}
function complete(p, c, selection = c.selected ?? remaining(c)) {
    const bag = p.getComponent('minecraft:inventory')?.container;
    if (!bag || bag.size !== 36)
        throw Error('Inventario inaccesible.');
    checkPlan(p, bag, c);
    if (c.phase !== 'committed') {
        // Revert only our marked staging writes after interruption. Replan against
        // the inventory as it exists now; never replace an unrelated slot.
        for (const s of c.slots ?? []) {
            const held = bag.getItem(s.slot);
            if (held && staged(held, c, s))
                writeSlot(bag, s.slot, cleanMarked(held, c, s));
        }
        // Persist the replacement plan in one write only after a fit.
        // 'rolled' would erase the player's confirmed selection on failure.
        const items = selection.map(index => materializeRiftLoot(c.drops[index]));
        const held = Array.from({ length: bag.size }, (_, slot) => bag.getItem(slot));
        const placements = placeLoot(items.map(i => ({ quantity: i.amount, max: i.maxAmount })), held.map(i => i?.amount ?? 0), (slot, i) => { const h = held[slot]; return h.lockMode === ItemLockMode.none && !h.keepOnDeath && h.isStackableWith(items[i]); });
        if (!placements)
            return result('full', c.phase === 'staging'
                ? 'Tu selección sigue reservada. Libera espacio para completar la entrega.'
                : 'Haz espacio en tu inventario para retirar esa selección.');
        const slots = placements.map(s => ({ ...s, reward: selection[s.reward] }));
        c = { ...c, phase: 'staging', selected: selection, slots };
        save(p, c);
        try {
            for (const s of placements) {
                const item = (held[s.slot] ?? items[s.reward]).clone();
                item.amount = s.after;
                item.setLore([...item.getRawLore(), mark(c.id, s.slot)]);
                item.lockMode = ItemLockMode.slot;
                item.keepOnDeath = true;
                writeSlot(bag, s.slot, item);
            }
        }
        catch (error) {
            checkPlan(p, bag, c);
            for (const s of slots) {
                const h = bag.getItem(s.slot);
                if (h && staged(h, c, s))
                    writeSlot(bag, s.slot, cleanMarked(h, c, s));
            }
            throw error;
        }
        c = { ...c, phase: 'committed' };
        save(p, c);
    }
    // All rewards existed at the commit point. A missing mark from now on means
    // this slot was already unlocked; it must never be issued a second time.
    for (const s of c.slots) {
        const held = bag.getItem(s.slot);
        if (held && staged(held, c, s))
            writeSlot(bag, s.slot, cleanMarked(held, c, s));
    }
    const taken = [...(c.taken ?? []), ...selection];
    if (taken.length < c.drops.length) {
        save(p, { id: c.id, source: c.source, drops: c.drops, taken, phase: 'rolled' });
        return result('delivered', 'Pila entregada en tu inventario.');
    }
    confirmPayment(p, c);
    return result('delivered', c.source && c.source !== 'altar' ? 'Botín de exploración entregado en tu inventario.' : 'Botín del Cofre Astral entregado en tu inventario.');
}
function failed(e) {
    console.warn('[Venue/Grieta] Cobro pendiente: ' + String(e));
    if (e instanceof LootReview) return result('retry', e.message);
    return result('retry', 'El botín está reservado. Vuelve a intentar el cobro.');
}
export function recoverPendingRiftLoot(p) {
    // A full bag cannot prevent unlocking another already committed stack.
    // An error must still prevent reserve from overwriting that transaction.
    let delivered, waiting, error;
    for (const source of sources) {
        try {
            const c = read(p, source);
            if (!c || c.phase === 'rolled') continue;
            if (c.phase === 'staging' && paid(p, source, c.id))
                throw Error('El plan de entrega ya tiene un recibo.');
            // Do not release a confirmed stack if its receipt cannot be reconciled.
            if (c.phase === 'committed') history(p, source);
            const res = complete(p, c);
            if (res.status === 'delivered') delivered = res;
            else waiting = res;
        }
        catch (e) { error = failed(e); }
    }
    return error ?? waiting ?? delivered;
}
function reserve(p, eventId, source) {
    const recovered = recoverPendingRiftLoot(p);
    if (recovered && recovered.status !== 'delivered')
        return { status: 'retry', message: recovered.message };
    const id = source === 'altar' ? eventId : eventId + '_' + source;
    if (!sources.includes(source) || typeof eventId !== 'string' || !eventId)
        throw Error('Cofre de grieta incompatible.');
    if (paid(p, source, id))
        return { status: 'already', message: source === 'altar' ?
                'Ya reclamaste el botín de esta grieta.' : 'Ya reclamaste este cofre de exploración.' };
    const pending = read(p, source);
    if (pending?.id === id)
        return pending;
    const drops = source === 'altar' ? rollRiftLoot() : rollExplorationLoot(source);
    const c = { id, source, drops, phase: 'rolled' };
    save(p, c);
    return c;
}
export function inspectRiftLoot(p, eventId, source = 'altar') {
    try {
        const c = reserve(p, eventId, source);
        if ('status' in c)
            return c;
        return { status: 'ready', rows: remaining(c).map(index => ({ index, drop: c.drops[index] })) };
    }
    catch (e) {
        return { status: 'retry', message: failed(e).message };
    }
}
export function claimRiftLoot(p, eventId, source = 'altar', index) {
    try {
        const c = reserve(p, eventId, source);
        if ('status' in c)
            return c;
        const available = remaining(c);
        if (index !== undefined && !available.includes(index))
            return result('already', 'Esa pila ya no está disponible.');
        return complete(p, c, index === undefined ? available : [index]);
    }
    catch (e) {
        return failed(e);
    }
}
export function hasRiftLootTransaction(p) {
    try {
        return sources.some(source => { const claim = read(p, source); return !!claim && claim.phase !== 'rolled'; });
    }
    catch {
        return true;
    }
}
