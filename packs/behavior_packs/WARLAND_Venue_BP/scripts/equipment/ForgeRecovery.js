import { FORGE_RECIPES, ASSEMBLY_RECIPES, isAssembly, canonical, sameItem } from './ForgePlan.js';
export function assertForgeRecord(value) {
    const r = value;
    if (!r || r.schema !== 1 || typeof r.id !== 'string' || !r.id || typeof r.playerId !== 'string' || !['prepared', 'applying', 'committed', 'aborted', 'conflict'].includes(r.stage) || !Number.isInteger(r.applied) || !r.plan || !(isAssembly(r.plan.recipe) || Object.hasOwn(FORGE_RECIPES, r.plan.recipe)) || !Array.isArray(r.plan.changes) || r.plan.changes.length < 2 || r.plan.changes.length > 37 || r.applied < 0 || r.applied > r.plan.changes.length || canonical(r).length > 100000)
        throw Error('Diario de forja incompatible.');
    const slots = new Set();
    for (const c of r.plan.changes) {
        if (!c || !Number.isInteger(c.slot) || c.slot < 0 || c.slot >= 36 || slots.has(c.slot))
            throw Error('Ranura de forja incompatible.');
        slots.add(c.slot);
        for (const item of [c.before, c.after])
            if (item !== null && (!item || typeof item.typeId !== 'string' || !Number.isInteger(item.amount) || item.amount < 1 || item.amount > 255 || !item.metadata || typeof item.metadata !== 'object'))
                throw Error('Objeto de forja incompatible.');
        const emptyDelivery = isAssembly(r.plan.recipe) && c === r.plan.changes.at(-1) && c.slot === r.plan.baseSlot;
        if ((!c.before && !emptyDelivery) || sameItem(c.before, c.after))
            throw Error('Cambio de forja inválido.');
    }
    if (!slots.has(r.plan.baseSlot))
        throw Error('Pieza base ausente.');
    if (isAssembly(r.plan.recipe)) {
        assertAssemblyPlan(r.plan, r.plan.recipe);
        if ((r.stage === 'committed' && r.applied !== r.plan.changes.length) || (r.stage === 'aborted' && r.applied !== 0))
            throw Error('Progreso de forja incompatible.');
        return;
    }
    const recipe = FORGE_RECIPES[r.plan.recipe], base = r.plan.changes.find(c => c.slot === r.plan.baseSlot);
    if (base.before?.typeId !== recipe.baseId || base.before.amount !== 1 || base.after?.typeId !== recipe.outputId || base.after.amount !== 1 || base !== r.plan.changes.at(-1))
        throw Error('Conversión de forja incompatible.');
    let paid = 0;
    for (const c of r.plan.changes) {
        if (c === base)
            continue;
        if (c.before?.typeId !== recipe.materialId || (c.after && (c.after.typeId !== c.before.typeId || canonical(c.after.metadata) !== canonical(c.before.metadata))) || (c.after?.amount ?? 0) >= c.before.amount)
            throw Error('Material de forja incompatible.');
        paid += c.before.amount - (c.after?.amount ?? 0);
    }
    if (paid !== recipe.count || (r.stage === 'committed' && r.applied !== r.plan.changes.length) || (r.stage === 'aborted' && r.applied !== 0))
        throw Error('Progreso de forja incompatible.');
}
/** Cuenta ingredientes incluso si la entrega reutiliza una pila consumida.
 * No admite convertir sobrantes en armas, cambiar metadata ni crear otras salidas.
 */
function assertAssemblyPlan(plan, id) {
    const spec = ASSEMBLY_RECIPES[id];
    const delivery = plan.changes.at(-1);
    if (delivery.slot !== plan.baseSlot || delivery.after?.typeId !== spec.outputId || delivery.after.amount !== 1)
        throw Error('Entrega de fabricación incompatible.');
    const paid = new Map(spec.ingredients.map(i => [i.typeId, 0]));
    for (const c of plan.changes) {
        if (!c.before) {
            if (c !== delivery)
                throw Error('Hueco de forja incompatible.');
            continue;
        }
        if (!paid.has(c.before.typeId))
            throw Error('Ingrediente de fabricación incompatible.');
        const remaining = c === delivery ? null : c.after;
        if (remaining && (remaining.typeId !== c.before.typeId || canonical(remaining.metadata) !== canonical(c.before.metadata)))
            throw Error('Metadata de ingrediente alterada.');
        const count = c.before.amount - (remaining?.amount ?? 0);
        if (count <= 0)
            throw Error('Cantidad de ingrediente incompatible.');
        paid.set(c.before.typeId, paid.get(c.before.typeId) + count);
    }
    for (const ingredient of spec.ingredients)
        if (paid.get(ingredient.typeId) !== ingredient.count)
            throw Error('Coste de fabricación incompatible.');
}
/** Nunca escribe inventario al recuperar: un estado parcial requiere revisión humana. */
export function recoverForge(record, read) {
    assertForgeRecord(record);
    if (['committed', 'aborted', 'conflict'].includes(record.stage))
        return record;
    const before = record.plan.changes.every(c => sameItem(read(c.slot), c.before));
    const after = record.plan.changes.every(c => sameItem(read(c.slot), c.after));
    return { ...record, stage: after ? 'committed' : before && record.applied === 0 ? 'aborted' : 'conflict', applied: after ? record.plan.changes.length : record.applied };
}
/** Síncrono no significa atómico en disco: save/read verifican solo el estado visible al script. */
export function applyForge(record, io) {
    assertForgeRecord(record);
    if (record.stage !== 'prepared' || record.applied !== 0)
        throw Error('Operación ya iniciada.');
    for (const c of record.plan.changes)
        if (!sameItem(io.read(c.slot), c.before))
            throw Error('Inventario cambió antes de registrar.');
    let current = { ...record };
    io.save(current);
    current = { ...current, stage: 'applying' };
    io.save(current);
    for (const c of current.plan.changes) {
        if (!sameItem(io.read(c.slot), c.before))
            throw Error('Inventario divergente durante forja.');
        try {
            io.write(c);
        }
        catch (error) {
            if (!sameItem(io.read(c.slot), c.after))
                throw error;
        }
        if (!sameItem(io.read(c.slot), c.after))
            throw Error('Escritura de inventario no confirmada.');
        current = { ...current, applied: current.applied + 1 };
        io.save(current);
    }
    current = { ...current, stage: 'committed' };
    io.save(current);
    return current;
}
