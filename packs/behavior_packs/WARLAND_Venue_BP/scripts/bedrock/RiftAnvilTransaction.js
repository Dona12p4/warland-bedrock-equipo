import { ItemLockMode } from '@minecraft/server';
import { writeConfirmed } from '../core/Persistence.js';
import { ENCHANT_COST, acceptsEnchant, rankKey, hadShortLore } from '../core/RiftEnchantments.js';
import { canonical } from '../equipment/ForgePlan.js';
import { snapshotForgeItem } from './Forge.js';
import { anvilLore, applyRiftEnchant, makeRiftBook, readRiftBook } from './RiftBooks.js';
const KEY = 'warland_venue:rift_anvil', PREFIX = '§0WV-Y:';
export const hasPendingRiftAnvil = (p) => p.getDynamicProperty(KEY) !== undefined;
const inventory = (p) => { const c = p.getComponent('minecraft:inventory')?.container; if (c?.size !== 36)
    throw Error('Inventario inaccesible.'); return c; };
const signature = (item) => canonical([snapshotForgeItem(item), item.getLore(), item.getComponent('minecraft:dyeable')?.color]);
const save = (p, r) => writeConfirmed(p, KEY, JSON.stringify(r));
const success = (message) => ({ ok: true, message });
const failure = (message) => ({ ok: false, message });
function transform(item, op) {
    if (op.kind === 'apply')
        return applyRiftEnchant(item, op.id, op.rank);
    if (op.kind === 'combine') {
        const book = makeRiftBook(op.id, 2);
        if (op.sampleOutput || isBookSample(item))
            markBookSample(book);
        return book;
    }
    const out = item.clone(), durability = out.getComponent('minecraft:durability');
    if (!durability || !durability.damage)
        throw Error('La pieza ya está reparada.');
    durability.damage = 0;
    return out;
}
function seal(item, mark) {
    const lore = anvilLore(item);
    if (lore.length >= 20)
        throw Error('El yunque necesita una línea de descripción libre para reservar la pieza.');
    const out = item.clone();
    out.setLore([...lore, mark]);
    out.lockMode = ItemLockMode.slot;
    out.keepOnDeath = true;
    if (!marked(out, mark) || signature(unseal(out, item.keepOnDeath)) !== signature(item))
        throw Error('El yunque no puede reservar esta pieza sin alterar sus datos.');
    return out;
}
function marked(item, mark) {
    return !!item && item.getLore().at(-1) === mark && item.lockMode === ItemLockMode.slot && item.keepOnDeath;
}
function unseal(item, keep) {
    const out = item.clone();
    out.setLore(anvilLore(out).slice(0, -1));
    out.lockMode = ItemLockMode.none;
    out.keepOnDeath = keep;
    return out;
}
function writeSlot(c, slot, item) {
    c.setItem(slot, item);
    const current = c.getItem(slot);
    if ((current ? signature(current) : '') !== (item ? signature(item) : ''))
        throw Error('Escritura de ranura no confirmada.');
}
function removeJournal(p) {
    p.setDynamicProperty(KEY, undefined);
    if (p.getDynamicProperty(KEY) !== undefined)
        throw Error('Cierre del yunque sin confirmar.');
}
function read(p) {
    const raw = p.getDynamicProperty(KEY);
    if (raw === undefined)
        return;
    if (typeof raw !== 'string')
        throw Error('Registro incompatible.');
    const r = JSON.parse(raw);
    if (!r || !['prepare', 'pay', 'transform', 'commit'].includes(r.phase) || !['combine', 'apply', 'repair'].includes(r.kind) ||
        typeof r.token !== 'string' || !r.token || r.targetSlot === r.ingredientSlot ||
        ![r.targetSlot, r.ingredientSlot].every(s => Number.isInteger(s) && s >= 0 && s < 36) ||
        ![r.levels, r.level, r.xp, r.progress, r.capacity].every(n => Number.isInteger(n) && n >= 0) ||
        (r.debitStarted !== undefined && typeof r.debitStarted !== 'boolean') ||
        (r.xpReview !== undefined && (r.phase !== 'pay' || !r.levels ||
            ![r.xpReview?.level, r.xpReview?.xp].every(n => Number.isInteger(n) && n >= 0))) ||
        ![r.targetSignature, r.ingredientSignature, r.outputSignature].every(s => typeof s === 'string' && s.length > 0) ||
        ![r.targetKeep, r.ingredientKeep, r.outputKeep].every(b => typeof b === 'boolean'))
        throw Error('Registro incompleto.');
    return r;
}
const experience = p => ({ level: p.level, xp: p.getTotalXp(), progress: p.xpEarnedAtCurrentLevel, capacity: p.totalXpNeededForNextLevel });
function paymentState(r, now, chargedHere = false) {
    if (r.xpReview !== undefined || !r.capacity || r.levels > r.level) return 'review';
    if (r.debitStarted === false && now.level === r.level && now.xp === r.xp && now.progress === r.progress && now.capacity === r.capacity)
        return 'before';
    // Neither a legacy pay record nor an interrupted debit proves who changed XP.
    // Only the synchronous call that just removed the levels can confirm payment.
    if (!chargedHere || r.debitStarted !== true) return 'review';
    if (now.level === r.level - r.levels && now.xp < r.xp && now.capacity > 0 &&
        Math.abs(now.progress - r.progress * now.capacity / r.capacity) <= 1.5)
        return 'paid';
    return 'review';
}
// Looking at the report must never resume an operation or charge a player.
export function inspectRiftAnvilIssues(p) {
    try {
        const r = read(p);
        if (!r || r.phase !== 'pay' || !r.levels) return [];
        const now = experience(p);
        if (paymentState(r, now) !== 'review') return [];
        const describe = x => 'nivel ' + x.level + ' · ' + x.xp + ' XP';
        return ['Yunque · Cobro sin confirmar · coste ' + r.levels + ' niveles · ranuras ' +
            (r.targetSlot + 1) + ' y ' + (r.ingredientSlot + 1) + '.\nGuardado · ' + describe(r) +
            (r.xpReview ? '\nAl detectar el cambio · ' + describe(r.xpReview) : '') +
            '\nActual · ' + describe(now) + '. No repitas el cobro. Los objetos siguen reservados.'];
    }
    catch { return ['Yunque · No se pudo verificar la operación pendiente.']; }
}
function resume(p, r) {
    const c = inventory(p), tmark = PREFIX + r.token + ':t', mmark = PREFIX + r.token + ':m';
    if (r.phase === 'prepare') {
        // Nothing has been charged. Restore only the inputs still held in escrow.
        for (const [slot, mark, keep] of [[r.targetSlot, tmark, r.targetKeep], [r.ingredientSlot, mmark, r.ingredientKeep]]) {
            const held = c.getItem(slot);
            if (marked(held, mark))
                writeSlot(c, slot, unseal(held, keep));
        }
        removeJournal(p);
        return success('Operación interrumpida antes del cobro. Puedes volver a elegir.');
    }
    if (r.phase === 'pay' || r.phase === 'transform') {
        const t = c.getItem(r.targetSlot), m = c.getItem(r.ingredientSlot);
        if (!marked(t, tmark) || !marked(m, mmark) || signature(unseal(m, r.ingredientKeep)) !== r.ingredientSignature)
            throw Error('Una ranura reservada cambió.');
        const original = unseal(t, r.targetKeep);
        if (r.phase === 'pay') {
            if (signature(original) !== r.targetSignature)
                throw Error('La pieza reservada cambió.');
            if (r.levels) {
                let now = experience(p), chargedHere = false;
                if (paymentState(r, now) === 'before') {
                    // If the next save fails after addLevels, earning those levels
                    // again must not allow a second debit on the next login.
                    r = { ...r, debitStarted: true };
                    save(p, r);
                    p.addLevels(-r.levels);
                    chargedHere = true;
                    now = experience(p);
                }
                if (paymentState(r, now, chargedHere) !== 'paid') {
                    // A later return to either XP value is not evidence of payment.
                    if (r.xpReview === undefined)
                        save(p, { ...r, xpReview: { level: now.level, xp: now.xp } });
                    return failure('No se pudo confirmar el cobro del yunque. Pide revisión a un administrador.');
                }
            }
            r = { ...r, phase: 'transform' };
            save(p, r);
        }
        if (signature(original) === r.targetSignature) {
            const out = transform(original, r);
            // A pre-update merge journal expects exactly the old two-line result.
            // The saved signature must still match before anything is released.
            if (r.kind === 'combine' && hadShortLore(r.id) && signature(out) !== r.outputSignature)
                out.setLore(anvilLore(out).slice(0, 2));
            if (signature(out) !== r.outputSignature)
                throw Error('El resultado cambió.');
            writeSlot(c, r.targetSlot, seal(out, tmark));
        }
        const transformed = c.getItem(r.targetSlot);
        if (!marked(transformed, tmark) || signature(unseal(transformed, r.outputKeep)) !== r.outputSignature)
            throw Error('Resultado sin confirmar.');
        r = { ...r, phase: 'commit' };
        save(p, r);
    }
    // Once committed, an absent mark means this slot has already been released.
    // Finish the material first. The result stays locked through that write.
    const m = c.getItem(r.ingredientSlot);
    if (marked(m, mmark)) {
        const rest = unseal(m, r.ingredientKeep);
        if (signature(rest) !== r.ingredientSignature)
            throw Error('El material reservado cambió.');
        if (rest.amount > 1) {
            rest.amount--;
            writeSlot(c, r.ingredientSlot, rest);
        }
        else
            writeSlot(c, r.ingredientSlot);
    }
    const t = c.getItem(r.targetSlot);
    if (marked(t, tmark)) {
        const out = unseal(t, r.outputKeep);
        if (signature(out) !== r.outputSignature)
            throw Error('La pieza reservada cambió.');
        writeSlot(c, r.targetSlot, out);
    }
    removeJournal(p);
    return success('Trabajo del yunque completado.');
}
export function recoverRiftAnvil(p) {
    try {
        const r = read(p);
        if (r)
            return resume(p, r);
    }
    catch (error) {
        console.warn('[Venue/Yunque] ' + String(error));
        return failure('El yunque conserva la operación pendiente.');
    }
}
const SAMPLE = 'warland_venue:rift_book_sample';
export const isBookSample = (item) => item?.getDynamicProperty(SAMPLE) === true;
export function markBookSample(item) { item.setDynamicProperty(SAMPLE, true); return item; }
// A book is consumed. Check all metadata before accepting it as currency, including older loot
// whose literal or localized lore was wrapped by the reward journal.
function unwrapped(line) {
    while (Object.keys(line).length === 1 && line.rawtext?.length === 1)
        line = line.rawtext[0];
    return line;
}
function standardBook(item) {
    if (!item || item.amount !== 1 || item.lockMode !== ItemLockMode.none)
        return;
    const book = readRiftBook(item);
    if (!book)
        return;
    const expected = makeRiftBook(book.id, book.rank);
    if (isBookSample(item))
        markBookSample(expected);
    const lines = expected.getRawLore(), raw = item.getRawLore();
    const legacy = hadShortLore(book.id) && raw.length === 2 && lines.length === 3;
    if ((!legacy && raw.length !== lines.length) || !raw.every((line, i) => canonical(unwrapped(line)) === canonical(unwrapped(lines[i]))))
        return;
    const comparable = item.clone();
    comparable.setLore([]);
    expected.setLore([]);
    if (signature(comparable) === signature(expected))
        return book;
}
export function bookChoices(p, samplesOnly = false) {
    return inspectBookSlots(p, samplesOnly);
}
function inspectBookSlots(p, samplesOnly, onlySlot) {
    if (hasPendingRiftAnvil(p))
        throw Error('Tienes una operación pendiente.');
    const bag = inventory(p), ingredientSlot = p.selectedSlotIndex, ingredient = bag.getItem(ingredientSlot);
    const held = standardBook(ingredient);
    if (!held || !ingredient || (samplesOnly && !isBookSample(ingredient)))
        return [];
    const choices = [], ingredientSignature = signature(ingredient);
    if (onlySlot !== undefined && (!Number.isInteger(onlySlot) || onlySlot < 0 || onlySlot >= bag.size))
        return [];
    const end = onlySlot === undefined ? bag.size : onlySlot + 1;
    for (let targetSlot = onlySlot ?? 0; targetSlot < end; targetSlot++) {
        if (targetSlot === ingredientSlot)
            continue;
        const target = bag.getItem(targetSlot);
        if (!target || target.amount !== 1 || (samplesOnly && !isBookSample(target)) || target.lockMode !== ItemLockMode.none)
            continue;
        const other = standardBook(target);
        const combine = held.rank === 1 && other?.rank === 1 && other.id === held.id;
        const old = target.getDynamicProperty(rankKey(held.id));
        if (!combine && (!acceptsEnchant(held.id, target) || (old !== undefined && old !== 1)))
            continue;
        const upgrading = !combine && old === 1;
        const rank = combine || upgrading ? 2 : held.rank;
        choices.push({ kind: combine ? 'combine' : 'apply', id: held.id, rank, upgrading, ingredientSlot, targetSlot,
            ...(combine ? { sampleOutput: isBookSample(target) || isBookSample(ingredient) } : {}),
            targetSignature: signature(target), ingredientSignature, levels: combine ? ENCHANT_COST.merge : ENCHANT_COST.apply[rank - 1] });
    }
    return choices;
}
export function executeBookChoice(p, op, samplesOnly = false) {
    try {
        const [match] = inspectBookSlots(p, samplesOnly, op.targetSlot);
        if (!match || canonical(match) !== canonical(op))
            return failure('La selección cambió. Vuelve a elegir.');
        if (p.level < op.levels)
            return failure('No tienes suficientes niveles.');
        const bag = inventory(p), target = bag.getItem(op.targetSlot), ingredient = bag.getItem(op.ingredientSlot);
        const output = transform(target, op);
        const r = { ...op, phase: 'prepare', token: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
            targetKeep: target.keepOnDeath, ingredientKeep: ingredient.keepOnDeath, outputKeep: output.keepOnDeath,
            outputSignature: signature(output), level: p.level, xp: p.getTotalXp(), progress: p.xpEarnedAtCurrentLevel, capacity: p.totalXpNeededForNextLevel };
        const heldTarget = seal(target, PREFIX + r.token + ':t'), heldIngredient = seal(ingredient, PREFIX + r.token + ':m');
        seal(output, PREFIX + r.token + ':t');
        save(p, r);
        writeSlot(bag, r.targetSlot, heldTarget);
        writeSlot(bag, r.ingredientSlot, heldIngredient);
        r.phase = 'pay';
        r.debitStarted = false;
        save(p, r);
        const result = resume(p, r);
        if (!result.ok)
            return result;
        const label = op.kind === 'combine' ? 'Libro de nivel II creado' : 'Encantamiento de nivel ' + (op.rank === 1 ? 'I' : 'II') + ' aplicado';
        return success(label + '. Coste: ' + op.levels + ' niveles.');
    }
    catch (error) {
        console.warn('[Venue/Libros] ' + String(error));
        if (hasPendingRiftAnvil(p))
            return failure('Operación pendiente de revisión. Vuelve a entrar para recuperarla.');
        return failure(error instanceof Error ? error.message : String(error));
    }
}
