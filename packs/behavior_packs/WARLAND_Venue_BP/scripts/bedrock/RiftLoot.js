import { makeRiftBook } from './RiftBooks.js';
import { EnchantmentTypes, ItemStack, ItemLockMode } from '@minecraft/server';
import { placeLoot, rollExplorationLoot, rollRiftLoot } from '../core/RiftLoot.js';
import { writeConfirmed } from '../core/Persistence.js';
const PENDING = 'warland_venue:rift_loot_pending';
const receipt = (id) => 'warland_venue:rift_loot_paid_' + id;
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
    if ((c.source ?? 'altar') !== source || typeof c.id !== 'string' || !Array.isArray(c.drops) || c.drops.length < 1 || c.drops.length > 36 ||
        !validIndices(c.taken ?? [], c.drops) || (c.selected !== undefined && (!validIndices(c.selected, c.drops) || !c.selected.length ||
        c.selected.some(i => c.taken?.includes(i)))) ||
        !['rolled', 'staging', 'committed'].includes(c.phase) ||
        (c.phase !== 'rolled' && (!Array.isArray(c.slots) || !c.slots.length || c.slots.some(a => !Number.isInteger(a.slot) || a.slot < 0 || a.slot >= 36 || !Number.isInteger(a.reward) || !c.drops[a.reward] || c.taken?.includes(a.reward) || (c.selected && !c.selected.includes(a.reward)) ||
            !Number.isInteger(a.after) || !Number.isInteger(a.before) || a.before < 0 || a.after <= a.before))))
        throw Error('Registro de botín incompatible.');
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
function cleanMarked(held, s, amount) {
    if (held.amount !== s.after || held.lockMode !== ItemLockMode.slot || !held.keepOnDeath)
        throw Error('Marca de entrega alterada.');
    if (!amount)
        return undefined;
    held.amount = amount;
    held.setLore(held.getRawLore().slice(0, -1));
    held.lockMode = ItemLockMode.none;
    held.keepOnDeath = false;
    return held;
}
function complete(p, c, selection = c.selected ?? remaining(c)) {
    const bag = p.getComponent('minecraft:inventory')?.container;
    if (!bag || bag.size !== 36)
        throw Error('Inventario inaccesible.');
    if (c.phase !== 'committed') {
        // Revert only our marked staging writes after interruption. Replan against
        // the inventory as it exists now; never replace an unrelated slot.
        for (const s of c.slots ?? []) {
            const held = bag.getItem(s.slot);
            if (held && staged(held, c, s))
                writeSlot(bag, s.slot, cleanMarked(held, s, s.before));
        }
        if (c.phase === 'staging') {
            c = { id: c.id, source: c.source, drops: c.drops, taken: c.taken, phase: 'rolled' };
            save(p, c);
        }
        const items = selection.map(index => materializeRiftLoot(c.drops[index]));
        const held = Array.from({ length: bag.size }, (_, slot) => bag.getItem(slot));
        const placements = placeLoot(items.map(i => ({ quantity: i.amount, max: i.maxAmount })), held.map(i => i?.amount ?? 0), (slot, i) => { const h = held[slot]; return h.lockMode === ItemLockMode.none && !h.keepOnDeath && h.isStackableWith(items[i]); });
        if (!placements)
            return result('full', 'Haz espacio en tu inventario para retirar esa selección.');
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
            for (const s of slots) {
                const h = bag.getItem(s.slot);
                if (h && staged(h, c, s))
                    writeSlot(bag, s.slot, cleanMarked(h, s, s.before));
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
            writeSlot(bag, s.slot, cleanMarked(held, s, s.after));
    }
    const taken = [...(c.taken ?? []), ...selection];
    if (taken.length < c.drops.length) {
        save(p, { id: c.id, source: c.source, drops: c.drops, taken, phase: 'rolled' });
        return result('delivered', 'Pila entregada en tu inventario.');
    }
    writeConfirmed(p, receipt(c.id), '1');
    p.setDynamicProperty(pendingKey(c.source), undefined);
    return result('delivered', c.source && c.source !== 'altar' ? 'Botín de exploración entregado en tu inventario.' : 'Botín del Cofre Astral entregado en tu inventario.');
}
function failed(e) {
    console.warn('[Venue/Grieta] Cobro pendiente: ' + String(e));
    return result('retry', 'El botín está reservado. Vuelve a intentar el cobro.');
}
export function recoverPendingRiftLoot(p) {
    try {
        for (const source of sources) {
            const c = read(p, source);
            if (c && c.phase !== 'rolled')
                return complete(p, c);
        }
    }
    catch (e) {
        return failed(e);
    }
}
function reserve(p, eventId, source) {
    const recovered = recoverPendingRiftLoot(p);
    if (recovered && recovered.status !== 'delivered')
        return { status: 'retry', message: recovered.message };
    const id = source === 'altar' ? eventId : eventId + '_' + source;
    if (p.getDynamicProperty(receipt(id)) === '1')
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
