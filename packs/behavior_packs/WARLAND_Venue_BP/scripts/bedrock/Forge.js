import { snapshot, copyEquipmentData } from './EquipmentConversion.js';
import { world, system, ItemStack } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { Journal, writeConfirmed } from '../core/Persistence.js';
import { FORGE_MSG as M, FORGE_SAMPLE_LORE, forgePreview, forgeDaggersPreview, forgeStatusText } from '../config/ForgeMessages.js';
import { FORGE_RECIPES, ASSEMBLY_RECIPES, isAssembly, ForgeError, canonical, sameItem, makeForgePlan, makeAssemblyPlan } from '../equipment/ForgePlan.js';
import { applyForge, recoverForge, assertForgeRecord } from '../equipment/ForgeRecovery.js';
import { requireVenueOperator, isVenueOperator } from './Permissions.js';
import { FORGE_FUEL, FORGE_RECEIPT, withForgeFuel, assertPurchase, applyPurchase, recoverPurchase, retryPurchase } from '../equipment/ForgePurchase.js';
import { isCameraActive } from './Presentation.js';
import { smithForgeToken, smithVisitId } from './SmithPreview.js';
import { SMITH_VISIT as VISIT, SMITH_VISIT_TEXT as VT } from '../config/SmithVisit.js';
import { assertQuota, quotaUsed, creditQuota } from '../core/SmithVisit.js';
import { FORGE_CATALOG as C, FORGE_OFFERS, SAMPLE_OFFERS, FORGE_ICONS, offerLabel, offerCost, pieceLabel } from '../config/ForgeCatalog.js';
const TAG = 'warland_venue:forge_lab', SESSION = 'warland_venue:forge_session';
const SAMPLE = 'warland_venue:forge_sample';
const PAUSE = 'warland_venue:forge_test_pause', PAUSED = 'warland_venue:forge_test_paused';
class ForgeTestPause extends Error {
}
const ui = new Map(), blocked = new Set();
let registered = false, serial = 0;
let session;
const token = () => `${Date.now().toString(36)}-${++serial}`;
const notify = (p, text) => { if (p.isValid)
    p.sendMessage(text); };
function inventory(p) {
    const c = p.getComponent('minecraft:inventory')?.container;
    if (!c || c.size !== 36)
        throw new ForgeError('metadata');
    return c;
}
function sample(item, base = false) {
    if (!item?.getLore().includes(FORGE_SAMPLE_LORE))
        return false;
    const marker = item.getDynamicProperty(SAMPLE);
    return !base || (typeof marker === 'string' && marker.length > 0);
}
function candidate(base, recipe) {
    let output;
    try {
        output = new ItemStack(FORGE_RECIPES[recipe].outputId, 1);
    }
    catch {
        throw Error(M.unavailableItem);
    }
    if (base.amount !== 1 || base.typeId !== FORGE_RECIPES[recipe].baseId)
        throw new ForgeError('changed');
    return copyEquipmentData(base, output);
}
// Sondas nativas reutilizan exactamente la prevalidación de producción, sin cobrar ni abrir UI.
export { candidate as prepareForgeCandidate, snapshot as snapshotForgeItem };
function journal(p) { return new Journal(world, assertForgeRecord, `warland_venue:forge:${p.id}`); }
function purchaseJournal(p) { return new Journal(p, assertPurchase, 'warland_venue:forge_purchase'); }
/** Recupera desde la pieza nativa todavía presente, nunca desde un NBT parcial reconstruido. */
function quotaJournal(p) { return new Journal(p, assertQuota, VISIT.quotaKey); }
function settleQuota(p, r) { if (r.stage === 'committed' && r.visitId) {
    const j = quotaJournal(p), q = j.read();
    if (!q?.visits.find(v => v.id === r.visitId)?.receipts.includes(r.id))
        j.write(creditQuota(q, r.visitId, r.id));
} }
function quotaLine(p, id) { return id ? `Forjas disponibles en esta visita: ${VISIT.limit - quotaUsed(quotaJournal(p).read(), id)}/${VISIT.limit}\n\n` : ''; }
function checkQuota(p, id) { if (id && quotaUsed(quotaJournal(p).read(), id) >= VISIT.limit)
    throw Error(VT.full); }
function purchaseIO(p, record, c = inventory(p), initialOutput) {
    return {
        read: i => { if (p.getDynamicProperty(PAUSED) === record.id)
            throw new ForgeTestPause('Ensayo pausado.'); return snapshot(c.getItem(i)); }, save: r => { purchaseJournal(p).write(r); settleQuota(p, r); },
        write: change => {
            let output;
            if (change.slot === record.plan.baseSlot) {
                output = initialOutput?.clone();
                if (!output) {
                    if (isAssembly(record.plan.recipe)) {
                        output = new ItemStack(ASSEMBLY_RECIPES[record.plan.recipe].outputId);
                        if (record.sample) {
                            output.setLore([FORGE_SAMPLE_LORE]);
                            output.setDynamicProperty(SAMPLE, record.id);
                        }
                    }
                    else {
                        const base = c.getItem(change.slot);
                        if (!base)
                            throw new ForgeError('changed');
                        output = candidate(base, record.plan.recipe);
                    }
                    output.setDynamicProperty(FORGE_RECEIPT, record.id);
                }
            }
            else if (change.after) {
                const item = c.getItem(change.slot);
                if (!item)
                    throw new ForgeError('changed');
                output = item.clone();
                output.amount = change.after.amount;
            }
            if (!sameItem(snapshot(output), change.after))
                throw new ForgeError('metadata');
            c.setItem(change.slot, output);
            if (p.getDynamicProperty(PAUSE) === true && record.sample) {
                p.setDynamicProperty(PAUSE, undefined);
                p.setDynamicProperty(PAUSED, record.id);
                throw new ForgeTestPause('Ensayo pausado después de la primera escritura.');
            }
        },
    };
}
// Sondas aisladas usan el mismo adaptador sobre un contenedor nativo desechable.
export { purchaseIO as forgePurchasePort };
function reconcile(p) {
    if (p.getDynamicProperty(PAUSED))
        return false;
    if (blocked.has(p.id))
        return false;
    try {
        const j = journal(p), old = j.read();
        if (old) {
            if (old.playerId !== p.id)
                throw Error('Diario de otro jugador.');
            const c = inventory(p), next = recoverForge(old, slot => snapshot(c.getItem(slot)));
            if (next !== old)
                j.write(next);
            if (next.stage === 'conflict') {
                blocked.add(p.id);
                notify(p, M.conflict);
                return false;
            }
        }
        const purchase = purchaseJournal(p).read();
        if (purchase) {
            if (purchase.playerId !== p.id)
                throw Error('Compra de otro jugador.');
            const next = recoverPurchase(purchase, purchaseIO(p, purchase));
            settleQuota(p, next);
            if (next.stage === 'conflict') {
                blocked.add(p.id);
                notify(p, M.conflict);
                return false;
            }
            if (!['committed', 'aborted'].includes(purchase.stage) && next.stage === 'committed')
                notify(p, M.recovered);
        }
        return true;
    }
    catch (error) {
        blocked.add(p.id);
        console.warn(`[Venue/forja] ${p.id}: ${String(error)}`);
        notify(p, M.conflict);
        return false;
    }
}
function own(entity) { return entity.isValid && entity.hasTag(TAG) && typeof entity.getDynamicProperty(SESSION) === 'string'; }
export { own as isForgeProtected };
function available(p, npc, s) {
    if (!p.isValid || !npc.isValid || isCameraActive(p) || s.entityId !== npc.id)
        return false;
    if (s.camp) {
        if (smithForgeToken(npc) !== s.token)
            return false;
    }
    else if (!session || session.token !== s.token || session.entityId !== npc.id || !own(npc) || npc.getDynamicProperty(SESSION) !== s.token)
        return false;
    if (p.dimension.id !== npc.dimension.id)
        return false;
    const a = p.location, b = npc.location;
    return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= 36 && ((p.getComponent('minecraft:health')?.currentValue ?? 0) > 0);
}
async function show(p, npc, s, form) {
    for (let attempt = 0; attempt < 4; attempt++) {
        if (!available(p, npc, s))
            throw Error(M.unavailable);
        const response = await form.show(p);
        if (!available(p, npc, s))
            throw Error(M.unavailable);
        if (response.cancelationReason !== FormCancelationReason.UserBusy)
            return response;
        if (attempt === 0)
            notify(p, M.busy);
        if (attempt < 3)
            await new Promise(resolve => system.runTimeout(resolve, 5));
    }
    notify(p, M.busyEnd);
    return undefined;
}
async function selectOffer(p, npc, s) {
    while (available(p, npc, s)) {
        const catalog = new ActionFormData().title('WL / ' + C.title).body(quotaLine(p, smithVisitId(npc)) + C.body);
        for (const id of FORGE_OFFERS)
            catalog.button(`${offerLabel(id)}\n${offerCost(id)}`, FORGE_ICONS[id]);
        catalog.button(C.close);
        const choice = await show(p, npc, s, catalog);
        if (!choice || choice.canceled || choice.selection === undefined)
            return;
        const id = FORGE_OFFERS[choice.selection];
        if (!id)
            return;
        if (isAssembly(id))
            return { id, slot: -1, original: null };
        const c = inventory(p), options = [];
        for (let slot = 0; slot < c.size; slot++) {
            const item = c.getItem(slot);
            if (item?.typeId !== FORGE_RECIPES[id].baseId)
                continue;
            const wear = item.getComponent('minecraft:durability');
            const enchants = item.getComponent('minecraft:enchantable')?.getEnchantments().map(e => `${e.type.id} ${e.level}`).join(', ') ?? '';
            options.push({ slot, original: snapshot(item), label: pieceLabel(slot, item.nameTag, wear?.damage ?? 0, wear?.maxDurability ?? 0, enchants) + (sample(item, true) ? ' · muestra' : ' · propia') });
        }
        // Una sola pieza no necesita una ventana de elección. La fotografía sigue
        // vinculada a su ranura y se revalida antes de cobrar, igual que con varias.
        if (options.length === 1)
            return { id, ...options[0] };
        const pieces = new ActionFormData().title('WL / ' + C.pieceTitle).body(options.length ? `${offerLabel(id)}\n${C.pieceBody}` : C.noPiece);
        for (const item of options)
            pieces.button(item.label, FORGE_ICONS[id]);
        pieces.button(C.back);
        const picked = await show(p, npc, s, pieces);
        if (!picked || picked.canceled || picked.selection === undefined)
            return;
        const item = options[picked.selection];
        if (item)
            return { id, ...item };
    }
}
async function interact(p, npc, s = session) {
    if (!s || !available(p, npc, s)) {
        notify(p, M.unavailable);
        return;
    }
    if (ui.has(p.id)) {
        notify(p, M.busy);
        return;
    }
    const uiToken = Symbol();
    ui.set(p.id, uiToken);
    let started = false;
    try {
        if (!reconcile(p)) {
            notify(p, M.pending);
            return;
        }
        const visitId = s.camp ? smithVisitId(npc) : undefined;
        checkQuota(p, visitId);
        const selected = s.camp ? await selectOffer(p, npc, s) : undefined;
        if (s.camp && !selected)
            return;
        const c = inventory(p), slot = selected?.slot ?? p.selectedSlotIndex, original = selected ? selected.original : snapshot(c.getItem(slot));
        const offer = selected?.id ?? (original?.typeId === 'minecraft:stick' ? 'daggers' :
            ['spear', 'scythe', 'bow'].find(key => FORGE_RECIPES[key].baseId === original?.typeId));
        if (!offer) {
            notify(p, M.holdBase);
            return;
        }
        const assembly = isAssembly(offer) ? offer : undefined;
        const recipe = isAssembly(offer) ? undefined : offer;
        const items = Array.from({ length: c.size }, (_, i) => c.getItem(i));
        const base = slot >= 0 ? items[slot] : undefined;
        if (slot >= 0 && !sameItem(snapshot(base), original))
            throw new ForgeError('changed');
        const hasSamples = assembly && ASSEMBLY_RECIPES[assembly].ingredients.every(ingredient => items.reduce((n, item) => n + (item?.typeId === ingredient.typeId && sample(item) ? item.amount : 0), 0) >= ingredient.count);
        const personal = !!s.camp && (assembly ? !hasSamples : !sample(base, true));
        if ((!assembly || !s.camp) && !sample(base, !assembly) && !personal) {
            notify(p, M.samplesOnly);
            return;
        }
        if (p.getDynamicProperty(PAUSE) === true && (personal || !isVenueOperator(p)))
            throw Error('[Venue] El ensayo de recuperación requiere muestras y un operador.');
        const purchaseId = token();
        const output = assembly ? new ItemStack(ASSEMBLY_RECIPES[assembly].outputId) : candidate(base, recipe);
        if (assembly && !personal) {
            output.setLore([FORGE_SAMPLE_LORE]);
            output.setDynamicProperty(SAMPLE, purchaseId);
        }
        if (s.camp)
            output.setDynamicProperty(FORGE_RECEIPT, purchaseId);
        const label = assembly ? ASSEMBLY_RECIPES[assembly].label : FORGE_RECIPES[recipe].label;
        // Solo cobra materiales del mismo origen que la pieza: propios o muestras.
        // Un null filtrado puede ocultar equipo personal: los huecos vienen del inventario real.
        const emptySlots = [];
        const slots = items.map((item, i) => {
            if (item === undefined) {
                emptySlots.push(i);
                return null;
            }
            return i === slot || (personal ? !sample(item) : sample(item)) ? snapshot(item) : null;
        });
        let plan;
        try {
            plan = assembly ? makeAssemblyPlan(assembly, slots, snapshot(output), emptySlots) : makeForgePlan(recipe, slot, slots, snapshot(output));
        }
        catch (error) {
            if (assembly && error instanceof ForgeError && error.code === 'incompatible')
                throw Error(assembly === 'daggers' ? M.daggersSpace : '[Venue] Deja una ranura vacía para el báculo o usa las cantidades exactas de materiales.');
            throw error;
        }
        if (s.camp)
            plan = withForgeFuel(plan, slots);
        let preview = forgeDaggersPreview();
        if (!assembly) {
            const r = FORGE_RECIPES[recipe], wear = base.getComponent('minecraft:durability');
            const names = base.getComponent('minecraft:enchantable')?.getEnchantments().map(e => `${e.type.id} ${e.level}`).join(', ') ?? '';
            preview = forgePreview(r.label, r.count, r.materialId === FORGE_RECIPES.spear.materialId, original.metadata.name, wear.damage, wear.maxDurability, names);
        }
        if (s.camp) {
            const wear = output.getComponent('minecraft:durability');
            const enchants = output.getComponent('minecraft:enchantable')?.getEnchantments().map(e => `${e.type.id} ${e.level}`).join(', ') || 'Ninguno';
            preview = `Entregas: ${offerCost(offer)} (${personal ? 'equipo propio' : 'muestras'}).\nRecibes: ${label}`;
            if (!assembly)
                preview += `\nPieza elegida (ranura ${slot + 1}): ${base.nameTag || 'Sin nombre personalizado'}\nEncantamientos: ${enchants}`;
            if (/_(helmet|chestplate|leggings|boots)$/.test(offer))
                preview += '\nEl adorno de herrería de la pieza base se pierde. Si tu pieza lleva una plantilla que deseas conservar, pulsa Cancelar.';
            if (wear)
                preview += `\nDesgaste del resultado: ${wear.damage}/${wear.maxDurability}`;
        }
        const confirmation = new ActionFormData().title('WL / ' + (s.camp ? C.title : M.title)).body(preview);
        confirmation.button(s.camp ? `${M.confirm}\nRecibes: ${label}` : M.confirm, s.camp ? FORGE_ICONS[offer] : undefined).button(M.cancel);
        const choice = await show(p, npc, s, confirmation);
        if (!choice || choice.canceled || choice.selection !== 0)
            return;
        if (!available(p, npc, s) || (!s.camp && p.selectedSlotIndex !== slot))
            throw new ForgeError('changed');
        if (!reconcile(p))
            throw new ForgeError('pending');
        checkQuota(p, visitId);
        const current = inventory(p);
        if (slot >= 0 && !sameItem(snapshot(current.getItem(slot)), original))
            throw new ForgeError('changed');
        for (const change of plan.changes)
            if (!sameItem(snapshot(current.getItem(change.slot)), change.before))
                throw new ForgeError('changed');
        if (s.camp) {
            const record = { schema: 2, id: purchaseId, playerId: p.id, sample: !personal, ...(visitId ? { visitId } : {}), stage: 'prepared', applied: 0, plan };
            started = true;
            applyPurchase(record, purchaseIO(p, record, current, output));
            notify(p, M.success(label));
            forgeFeedback(p, offer);
            return;
        }
        // Clones completos se usan solo durante esta llamada síncrona; nunca se reconstruyen al recuperar.
        const writes = new Map();
        for (const change of plan.changes) {
            if (change.slot === plan.baseSlot) {
                writes.set(change.slot, output);
                continue;
            }
            const item = current.getItem(change.slot);
            if (change.after) {
                const reduced = item.clone();
                reduced.amount = change.after.amount;
                writes.set(change.slot, reduced);
            }
            else
                writes.set(change.slot, undefined);
        }
        const record = { schema: 1, id: token(), playerId: p.id, stage: 'prepared', applied: 0, plan };
        started = true;
        applyForge(record, { read: i => snapshot(current.getItem(i)), write: change => current.setItem(change.slot, writes.get(change.slot)), save: value => journal(p).write(value) });
        notify(p, M.success(label));
    }
    catch (error) {
        if (error instanceof ForgeTestPause) {
            notify(p, '[Venue] Ensayo pausado: reconecta para recuperar, o pide al operador Revisar forjas. No muevas los objetos implicados.');
            return;
        }
        if (started) {
            const recovered = reconcile(p);
            if (!recovered)
                notify(p, M.conflict);
            else if (s.camp && purchaseJournal(p).read()?.stage !== 'committed')
                notify(p, M.changed);
            else if (!s.camp)
                notify(p, M.conflict);
            console.warn(`[Venue/forja] ${p.id}: ${String(error)}`);
        }
        else
            notify(p, error instanceof ForgeError ? (s.camp && error.code === 'materials' ? M.purchaseMaterials : M[error.code]) : error instanceof Error ? error.message : M.metadata);
    }
    finally {
        if (ui.get(p.id) === uiToken)
            ui.delete(p.id);
    }
}
function removeOwnedLoaded() {
    for (const id of ['overworld', 'nether', 'the_end']) {
        try {
            for (const entity of world.getDimension(id).getEntities({ tags: [TAG] }))
                if (own(entity))
                    entity.remove();
        }
        catch (error) {
            console.warn(`[Venue/forja] Retirada pendiente en ${id}: ${String(error)}`);
        }
    }
}
/** Llamar una sola vez desde worldLoad; no crea ni abre una sesión de producción. */
export function registerForge() {
    if (registered)
        return;
    registered = true;
    session = undefined;
    removeOwnedLoaded();
    world.beforeEvents.playerInteractWithEntity.subscribe(event => {
        const campToken = smithForgeToken(event.target);
        if (!campToken && !own(event.target))
            return;
        event.cancel = true;
        const p = event.player, npc = event.target;
        system.run(() => {
            if (!p.isValid)
                return;
            if (campToken) {
                void interact(p, npc, { token: campToken, entityId: npc.id, camp: true });
                return;
            }
            if (!session || session.entityId !== npc.id) {
                if (own(npc))
                    npc.remove();
                notify(p, M.unavailable);
                return;
            }
            void interact(p, npc);
        });
    });
    world.beforeEvents.entityHurt.subscribe(event => { if (own(event.hurtEntity))
        event.cancel = true; });
    world.afterEvents.playerSpawn.subscribe(event => { if (event.initialSpawn)
        system.run(() => { if (event.player.isValid) {
            event.player.setDynamicProperty(PAUSED, undefined);
            event.player.setDynamicProperty(PAUSE, undefined);
            reconcile(event.player);
        } }); });
    world.afterEvents.playerLeave.subscribe(event => { ui.delete(event.playerId); blocked.delete(event.playerId); });
    // Huérfanos en chunks que estaban descargados se retiran al volver a cargarse.
    world.afterEvents.entityLoad.subscribe(event => { const entity = event.entity; if (own(entity) && (!session || session.entityId !== entity.id))
        system.run(() => { if (own(entity) && (!session || session.entityId !== entity.id))
            entity.remove(); }); });
    for (const p of world.getAllPlayers())
        reconcile(p);
}
export function canDescribeArmor(p) {
    if (blocked.has(p.id) || p.getDynamicProperty(PAUSED))
        return false;
    return [journal(p).read(), purchaseJournal(p).read()].every(r => !r || r.stage === 'committed' || r.stage === 'aborted');
}
export function openForgeLaboratory(p) {
    requireVenueOperator(p);
    if (session) {
        const entity = world.getEntity(session.entityId);
        if (entity && own(entity)) {
            notify(p, M.alreadyOpen);
            return;
        }
    }
    const d = p.getViewDirection(), at = { x: p.location.x + d.x * 2, y: p.location.y, z: p.location.z + d.z * 2 };
    const feet = p.dimension.getBlock(at), head = p.dimension.getBlock({ ...at, y: at.y + 1 }), floor = p.dimension.getBlock({ ...at, y: at.y - 1 });
    if (!feet?.isAir || !head?.isAir || !floor || floor.isAir || floor.isLiquid)
        throw Error(M.needSpace);
    const npc = p.dimension.spawnEntity('minecraft:villager_v2', at), s = { token: token(), entityId: npc.id };
    try {
        npc.addTag(TAG);
        writeConfirmed(npc, SESSION, s.token);
        npc.nameTag = M.title;
        session = s;
        notify(p, M.opened);
    }
    catch (error) {
        if (npc.isValid)
            npc.remove();
        session = undefined;
        throw error;
    }
}
export function closeForgeLaboratory(p) {
    requireVenueOperator(p);
    session = undefined;
    removeOwnedLoaded();
    notify(p, M.closed);
}
const sampleReceiptKey = (p) => `warland_venue:forge_samples:${p.id}`;
function readSampleReceipt(p) {
    const raw = world.getDynamicProperty(sampleReceiptKey(p));
    if (raw === undefined)
        return;
    if (typeof raw !== 'string')
        throw Error('Recibo de muestras incompatible.');
    const r = JSON.parse(raw);
    if (!r || r.schema !== 1 || typeof r.id !== 'string' || !r.id || r.id.length > 100 || r.playerId !== p.id || !['issuing', 'delivered'].includes(r.stage) || !Number.isInteger(r.applied) || r.applied < 0 || !Array.isArray(r.slots) || ![4, 6, 7, 8].includes(r.slots.length) || new Set(r.slots).size !== r.slots.length || r.applied > r.slots.length || r.slots.some(s => !Number.isInteger(s) || s < 0 || s >= 36) || !Array.isArray(r.items) || r.items.length !== r.slots.length || (r.stage === 'delivered' && r.applied !== r.slots.length))
        throw Error('Recibo de muestras incompatible.');
    return r;
}
function pendingForge(p) {
    if (blocked.has(p.id))
        return true;
    const record = journal(p).read();
    const purchase = purchaseJournal(p).read();
    return (!!record && (record.playerId !== p.id || !['committed', 'aborted'].includes(record.stage))) || !!purchase && (purchase.playerId !== p.id || !['committed', 'aborted'].includes(purchase.stage));
}
/** Consulta de solo lectura; el token identifica una entrega terminada concreta, no el inventario actual. */
export function getForgeSamplesStatus(p) {
    requireVenueOperator(p);
    try {
        if (pendingForge(p))
            return { state: 'pending' };
        const receipt = readSampleReceipt(p);
        return !receipt ? { state: 'none' } : receipt.stage === 'delivered' ? { state: 'delivered', repeatToken: receipt.id } : { state: 'pending' };
    }
    catch {
        return { state: 'invalid' };
    }
}
/** Una entrega nueva requiere confirmación con el ID vigente; nunca repara/repite entregas inciertas. */
export function giveForgeSamples(p, options) {
    requireVenueOperator(p);
    if (isCameraActive(p)) {
        notify(p, M.unavailable);
        return;
    }
    const receiptKey = sampleReceiptKey(p);
    let previous;
    try {
        if (pendingForge(p)) {
            notify(p, M.pending);
            return;
        }
        previous = readSampleReceipt(p);
    }
    catch {
        notify(p, M.samplesReview);
        return;
    }
    if (previous?.stage === 'issuing') {
        notify(p, M.samplesReview);
        return;
    }
    if (options) {
        if (options.repeatCompleted !== true || !previous || previous.stage !== 'delivered' || options.expectedReceiptId !== previous.id) {
            notify(p, M.samplesStale);
            return;
        }
    }
    else if (previous) {
        notify(p, M.samplesAlready);
        return;
    }
    const c = inventory(p), free = [];
    for (let slot = 0; slot < c.size && free.length < 8; slot++)
        if (c.getItem(slot) === undefined)
            free.push(slot);
    if (free.length !== 8) {
        notify(p, M.samplesSpace);
        return;
    }
    const id = token(), items = [new ItemStack(FORGE_RECIPES.spear.baseId), new ItemStack(FORGE_RECIPES.scythe.baseId), new ItemStack(FORGE_RECIPES.spear.materialId, 2), new ItemStack(FORGE_RECIPES.scythe.materialId, 5), new ItemStack(FORGE_RECIPES.bow.baseId), new ItemStack('minecraft:arrow', 64), new ItemStack('minecraft:stick', 2), new ItemStack(FORGE_FUEL.typeId, FORGE_FUEL.count * SAMPLE_OFFERS.length)];
    items.forEach((item, index) => { item.setLore([FORGE_SAMPLE_LORE]); if (index < 2 || index === 4)
        item.setDynamicProperty(SAMPLE, id); });
    const receipt = { schema: 1, id, playerId: p.id, stage: 'issuing', applied: 0, slots: free, items: items.map(snapshot), ...(previous ? { previousId: previous.id } : {}) };
    try {
        if (previous) {
            // Historial inmutable: una confirmación antigua no autoriza sobrescribir otro recibo.
            const historyKey = `${receiptKey}:history:${previous.id}`, raw = world.getDynamicProperty(receiptKey);
            if (typeof raw !== 'string' || canonical(readSampleReceipt(p)) !== canonical(previous))
                throw Error('Recibo de muestras cambió.');
            const history = world.getDynamicProperty(historyKey);
            if (history !== undefined && history !== raw)
                throw Error('Historial de muestras divergente.');
            if (history === undefined)
                writeConfirmed(world, historyKey, raw);
        }
        // Recibo anterior a la primera escritura: issuing/parcial nunca autoriza otra entrega.
        writeConfirmed(world, receiptKey, JSON.stringify(receipt));
        for (let i = 0; i < items.length; i++) {
            const slot = free[i], item = items[i];
            if (c.getItem(slot) !== undefined)
                throw Error('Ranura de muestra ocupada.');
            try {
                c.setItem(slot, item);
            }
            catch (error) {
                if (!sameItem(snapshot(c.getItem(slot)), snapshot(item)))
                    throw error;
            }
            if (!sameItem(snapshot(c.getItem(slot)), snapshot(item)))
                throw Error('Muestra no confirmada.');
            receipt.applied = i + 1;
            writeConfirmed(world, receiptKey, JSON.stringify(receipt));
        }
        receipt.stage = 'delivered';
        writeConfirmed(world, receiptKey, JSON.stringify(receipt));
        notify(p, M.samplesDelivered);
    }
    catch (error) {
        // No retirar lo entregado ni dar lo faltante; el administrador conserva el recibo para revisión.
        console.warn(`[Venue/muestras] ${p.id}: ${String(error)}`);
        notify(p, M.samplesReview);
    }
}
export function forgeStatus() { return forgeStatusText(!!session, blocked.size); }
function forgeFeedback(p, offer) {
    try {
        p.playSound('random.anvil_use', { volume: .65, pitch: 1 });
        const dark = offer === 'scythe' || offer === 'daggers' || offer.startsWith('astral_dark_');
        p.dimension.spawnParticle(dark ? 'warland_venue:smith_sparks_sombra' : 'warland_venue:smith_sparks_luz', { x: p.location.x, y: p.location.y + 1, z: p.location.z });
    }
    catch { /* No altera el resultado de una compra ya confirmada. */ }
}
export function armForgeRecoveryTest(p) {
    requireVenueOperator(p);
    if (p.getDynamicProperty(PAUSE) === true) {
        p.setDynamicProperty(PAUSE, undefined);
        p.sendMessage('[Venue] Ensayo de recuperación desarmado.');
        return;
    }
    if (!reconcile(p))
        throw Error(M.pending);
    p.setDynamicProperty(PAUSE, true);
    p.sendMessage('[Venue] Ensayo armado: tu próxima compra de MUESTRA se pausará tras un cobro. Después reconecta o usa Revisar forjas. No uses equipo propio.');
}
export function forgeRecoveryReport(p) {
    const r = purchaseJournal(p).read();
    if (!r)
        return `${p.name}: sin recibo de compra nuevo.`;
    const c = inventory(p);
    const changes = r.plan.changes, last = changes.length - 1;
    const delivery = changes[last], slot = delivery.slot + 1;
    const current = changes.map(ch => snapshot(c.getItem(ch.slot)));
    // El registro confirma un prefijo. Solo la siguiente escritura puede estar en duda.
    // La presencia actual de la pieza es un dato separado y limitado a esta ranura.
    const piece = current[last];
    const identified = piece?.typeId === delivery.after.typeId && piece.metadata.properties?.[FORGE_RECEIPT] === r.id;
    const lines = [p.name + ' · ' + r.id + ' · ' + r.stage + ' · ' + r.plan.recipe];
    if (r.stage === 'aborted')
        lines.push('Compra cancelada.');
    else if (r.applied < last)
        lines.push('Sin llegar al paso de entrega.');
    else
        lines.push(r.applied === last ? 'Entrega sin confirmar.' : 'Entrega confirmada en el recibo.');
    if (identified)
        lines.push('Pieza con este recibo en la ranura ' + slot + '.');
    else if (r.applied >= last)
        lines.push('La pieza no se identifica en la ranura ' + slot + '. Comprueba si se movió.');
    if (r.stage === 'conflict' && r.applied < last && (!r.cursorState || r.cursorState === 'unknown'))
        lines.push('No consta si se cobró la ranura ' + (changes[r.applied].slot + 1) + '.');
    if (r.stage === 'conflict' || r.stage === 'applying')
        lines.push('Conserva los objetos sin moverlos y revisa el recibo antes de reintentar.');
    return lines.join('\n') + '\n' + changes.map((ch, i) => {
        const now = current[i];
        const known = sameItem(now, ch.after) ? 'después' : sameItem(now, ch.before) ? 'antes' : 'AJENA';
        return `Ranura ${ch.slot + 1}: ${known}. Actual: ${now?.typeId ?? 'vacía'} ×${now?.amount ?? 0}; antes ${ch.before?.typeId ?? 'vacía'} ×${ch.before?.amount ?? 0}; después ${ch.after?.typeId ?? 'vacía'} ×${ch.after?.amount ?? 0}.`;
    }).join('\n');
}
export function retryForgeRecovery(admin, p) {
    requireVenueOperator(admin);
    if (ui.has(p.id))
        throw Error(M.busy);
    const old = journal(p).read();
    if (old?.stage === 'conflict')
        throw Error('[Venue] Conflicto de recibo antiguo: requiere revisión específica; no se borra.');
    const r = purchaseJournal(p).read();
    if (!r) {
        admin.sendMessage(forgeRecoveryReport(p));
        return;
    }
    p.setDynamicProperty(PAUSED, undefined);
    p.setDynamicProperty(PAUSE, undefined);
    world.setDynamicProperty('warland_venue:forge_last_review', JSON.stringify({ actor: admin.id, player: p.id, receipt: r.id, at: Date.now() }));
    const result = retryPurchase(r, purchaseIO(p, r));
    settleQuota(p, result);
    if (result.stage === 'conflict') {
        blocked.add(p.id);
        admin.sendMessage(forgeRecoveryReport(p));
        return;
    }
    blocked.delete(p.id);
    admin.sendMessage(`[Venue] Revisión terminada: ${result.stage}. Sin cobros ni entregas repetidos.`);
    if (result.stage === 'committed')
        notify(p, M.recovered);
}
