import { ForgeError, canonical, sameItem } from './ForgePlan.js';
import { assertForgeRecord } from './ForgeRecovery.js';
// Contrato de esquema 2: el combustible pertenece al mismo plan que los lingotes.
export const FORGE_FUEL = { typeId: 'minecraft:blaze_powder', count: 2 };
export const FORGE_RECEIPT = 'warland_venue:forge_purchase_id';
export function withForgeFuel(plan, slots) {
    let remaining = FORGE_FUEL.count;
    const fuel = [];
    for (let slot = 0; slot < slots.length && remaining; slot++) {
        const item = slots[slot];
        if (!item || item.typeId !== FORGE_FUEL.typeId)
            continue;
        if (plan.changes.some(c => c.slot === slot) || !Number.isInteger(item.amount) || item.amount < 1)
            throw new ForgeError('changed');
        const paid = Math.min(item.amount, remaining);
        remaining -= paid;
        fuel.push({ slot, before: item, after: paid === item.amount ? null : { ...item, amount: item.amount - paid } });
    }
    if (remaining)
        throw new ForgeError('materials');
    return { ...plan, changes: [...plan.changes.slice(0, -1), ...fuel, plan.changes.at(-1)] };
}
export function assertPurchase(value) {
    const r = value;
    if (!r || r.schema !== 2 || typeof r.sample !== 'boolean' || !r.plan || !Array.isArray(r.plan.changes) || !Number.isInteger(r.applied) || r.applied < 0 || r.applied > r.plan.changes.length)
        throw Error('Recibo de compra incompatible.');
    if (r.cursorState !== undefined && (r.stage !== 'conflict' || r.applied >= r.plan.changes.length || !['before','after','unknown'].includes(r.cursorState)))
        throw Error('Estado de cobro incompatible.');
    if (r.visitId !== undefined && (typeof r.visitId !== 'string' || !r.visitId || r.visitId.length > 160))
        throw Error('Visita de compra incompatible.');
    const slots = new Set();
    let paid = 0;
    const changes = [];
    for (const c of r.plan.changes) {
        if (!c || !Number.isInteger(c.slot) || c.slot < 0 || c.slot >= 36 || slots.has(c.slot))
            throw Error('Ranura de compra incompatible.');
        slots.add(c.slot);
        if (c.before?.typeId !== FORGE_FUEL.typeId) {
            changes.push(c);
            continue;
        }
        if (c.slot === r.plan.baseSlot || !Number.isInteger(c.before.amount) || c.before.amount < 1 || c.before.amount > 64 || !c.before.metadata)
            throw Error('Combustible incompatible.');
        if (c.after !== null && (!c.after || c.after.typeId !== FORGE_FUEL.typeId || !Number.isInteger(c.after.amount) || c.after.amount < 1 || c.after.amount >= c.before.amount || canonical(c.after.metadata) !== canonical(c.before.metadata)))
            throw Error('Resto de combustible incompatible.');
        paid += c.before.amount - (c.after?.amount ?? 0);
    }
    if (paid !== FORGE_FUEL.count || r.plan.changes.at(-1)?.slot !== r.plan.baseSlot || canonical(r).length > 100000)
        throw Error('Coste de combustible incompatible.');
    // El validador anterior conserva exactamente sus reglas; no se reinterpreta esquema 1.
    const applied = r.plan.changes.slice(0, r.applied).filter(c => c.before?.typeId !== FORGE_FUEL.typeId).length;
    assertForgeRecord({ ...r, schema: 1, applied, plan: { ...r.plan, changes } });
    if (r.stage === 'committed' && r.applied !== r.plan.changes.length || r.stage === 'aborted' && r.applied !== 0)
        throw Error('Progreso de compra incompatible.');
    const result = r.plan.changes.at(-1).after;
    if (result?.metadata.properties?.[FORGE_RECEIPT] !== r.id)
        throw Error('Salida sin recibo propio.');
}
const terminal = (r) => ['committed', 'aborted', 'conflict'].includes(r.stage);
/** Solo transiciones before -> after. No devuelve materiales ni reconstruye piezas perdidas. */
function finish(record, io) {
    let current = { ...record, stage: 'applying' };
    io.save(current);
    // Recovery has already confirmed the paid prefix. Replaying it would
    // lower the saved cursor if another interruption happens during recovery.
    for (let i = current.applied; i < current.plan.changes.length; i++) {
        const change = current.plan.changes[i], now = io.read(change.slot);
        if (!sameItem(now, change.after)) {
            if (!sameItem(now, change.before))
                throw new ForgeError('changed');
            try {
                io.write(change);
            }
            catch (error) {
                if (!sameItem(io.read(change.slot), change.after))
                    throw error;
            }
            if (!sameItem(io.read(change.slot), change.after))
                throw Error('Compra no confirmada.');
        }
        current = { ...current, applied: i + 1 };
        io.save(current);
    }
    current = { ...current, stage: 'committed' };
    io.save(current);
    return current;
}
export function applyPurchase(record, io) {
    assertPurchase(record);
    if (record.stage !== 'prepared' || record.applied !== 0)
        throw Error('Compra ya iniciada.');
    if (!record.plan.changes.every(c => sameItem(io.read(c.slot), c.before)))
        throw new ForgeError('changed');
    io.save(record);
    return finish(record, io);
}
/** Debe ejecutarse antes de permitir otra compra; jamás cobrar sobre un tercer estado. */
export function recoverPurchase(record, io) {
    assertPurchase(record);
    if (terminal(record))
        return record;
    const states = record.plan.changes.map(c => {
        const item = io.read(c.slot);
        return { before: sameItem(item, c.before), after: sameItem(item, c.after) };
    });
    let stage;
    // A crash between write and save can leave just one unconfirmed slot.
    // Empty or reduced stacks further ahead are not evidence of payment.
    // Likewise, never collect a confirmed charge from a replenished slot.
    if (states.every(s => s.before))
        stage = 'aborted';
    else if (states.some((s, index) => {
        if (index < record.applied) return !s.after;
        if (index === record.applied && record.stage === 'applying') return !s.before && !s.after;
        return !s.before;
    }))
        stage = 'conflict';
    else if (states.every(s => s.after))
        stage = 'committed';
    if (stage) {
        const result = { ...record, stage, applied: stage === 'committed' ? record.plan.changes.length : stage === 'aborted' ? 0 : record.applied };
        // The first conflict is the last trustworthy observation of the
        // in-flight slot. Do not reinterpret a later edit as a payment.
        if (stage === 'conflict' && states[record.applied]) {
            const s = states[record.applied];
            // A third stack size cannot establish whether payment occurred.
            // A prepared record, on the other hand, has never begun writing.
            result.cursorState = record.stage === 'prepared' || s.before ? 'before' : s.after ? 'after' : 'unknown';
        }
        io.save(result);
        return result;
    }
    return finish(record, io);
}
/** Revisión explícita: solo reabre un conflicto si TODAS las ranuras vuelven a estados conocidos. */
export function retryPurchase(record, io) {
    assertPurchase(record);
    if (record.stage !== 'conflict')
        return recoverPurchase(record, io);
    if (!record.plan.changes.every(c => sameItem(io.read(c.slot), c.before) || sameItem(io.read(c.slot), c.after)))
        return record;
    const change = record.plan.changes[record.applied];
    const { cursorState, ...receipt } = record;
    // Receipts predating the observation also lack proof. Keep the original
    // record and all items untouched for a separate, evidenced review.
    if (change && (!cursorState || cursorState === 'unknown' || !sameItem(io.read(change.slot), change[cursorState])))
        return record;
    return recoverPurchase({ ...receipt, stage: 'applying' }, io);
}
