import { operator } from './operators.js';
import { world, system, Player, ItemStack, GameMode, CommandPermissionLevel, CustomCommandStatus } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { cashWithdrawalForm } from './cajero-inventory-view.js';
import { CashLedger, cashAmount, CASH_COIN, CASH_DEPOSIT_SLOTS } from './warland3/cash-core.js';
import { insuredItem } from './warland3/insurance.js';
import { bedrockSeasonStore } from './warland3/bedrock-store.js';
import { updateWarcoinSidebar } from './warcoins-sidebar.js';
const ATM = 'warland:cajero', VAULT = 'warland:cajero_resguardo', ITEM = 'warland:warcoins_fisicos', SERIAL = 'warland:cash_serial', SESSION = 'warland:cash_session';
const CONTROL = 'warland:cajero_control', UI_SLOT = 'warland:cash_ui_slot', UI_ENTITY = 'warland:cash_ui_entity', UI_NONCE = 'warland:cash_ui_nonce';
const sites = [{ x: 1252, y: 71, z: -1369, yaw: 90 }, { x: 1229, y: 71, z: -1369, yaw: -90 }];
const inventory = (e) => e.getComponent('minecraft:inventory')?.container;
const serial = (i) => i?.typeId === ITEM ? i.getDynamicProperty(SERIAL) : undefined;
// The reservation is the only proof of ownership before the first deposit.
const recoveryKey = e => 'warland:cash_claim_' + e.id;
// Emergency ownership witness when both dynamic-property writers are unavailable.
// The tag lives on the actual ATM. Never recover by proximity, name or contents.
const rescuePrefix='wl_cash_hold_';
function rescueLease(e) {
    const tags=e.getTags?.().filter(t=>t.startsWith(rescuePrefix))??[];
    if (!tags.length) return;
    if (tags.length !== 1) throw Error('Hay reservas de emergencia incompatibles.');
    const tag=tags[0], [entity,owner,nonce,at,phase]=JSON.parse(tag.slice(rescuePrefix.length));
    if (entity!==e.id || typeof owner!=='string' || !owner || typeof nonce!=='string' || !nonce ||
        !Number.isSafeInteger(at) || at<=0) throw Error('Titular de la reserva sin verificar.');
    return {tag,owner,nonce,at,phase:phase==='armed'?'armed':'open'};
}
function preserveLease(e, next){
    if (!e.addTag || !e.getTags || readSession(e)) return;
    const tag=rescuePrefix+JSON.stringify([e.id,next.owner,next.nonce,next.at,next.phase]);
    if(tag.length>240 || !e.addTag(tag) || rescueLease(e)?.tag!==tag)
        throw Error('No se pudo conservar la reserva de emergencia.');
}
function readSession(e) {
    const raw = e.getDynamicProperty(SESSION) ?? world.getDynamicProperty(recoveryKey(e));
    const backup=rescueLease(e);
    // Older tags had no phase. Assume those could still be open.
    if (raw === undefined) return backup && {owner:backup.owner,nonce:backup.nonce,at:backup.at,phase:backup.phase};
    const s = typeof raw === 'string' && JSON.parse(raw);
    if (backup && (s?.owner!==backup.owner || s?.nonce!==backup.nonce))
        throw Error('La reserva de emergencia pertenece a otra operación.');
    if (!s?.owner || !s.nonce) throw Error('Reserva de cajero sin identificar.');
    return s;
}
function writeSession(e, value) {
    const backup=rescueLease(e);
    if (backup && value!==undefined) {
        const next=JSON.parse(value);
        if (backup.owner!==next.owner || backup.nonce!==next.nonce) throw Error('La caja está en recuperación.');
    }
    try { persistSession(e,value); }
    catch(err){
        if(backup?.phase==='armed' && value!==undefined && JSON.parse(value).phase==='open'){
            const open=rescuePrefix+JSON.stringify([e.id,backup.owner,backup.nonce,backup.at,'open']);
            if(e.addTag(open))e.removeTag(backup.tag);
        }
        throw err;
    }
    if(backup && !e.removeTag(backup.tag)) throw Error('Falta cerrar la reserva de emergencia.');
}
function persistSession(e, value) {
    const key = recoveryKey(e);
    // Keep a single writer for the whole lease. Never overwrite a conflicting
    // primary session or leave a second record behind when returning the items.
    if (world.getDynamicProperty(key) !== undefined) {
        if (e.getDynamicProperty(SESSION) !== undefined) throw Error('Hay dos reservas para la misma caja.');
        world.setDynamicProperty(key, value);
        return;
    }
    try { e.setDynamicProperty(SESSION, value); }
    catch (err) {
        if (value === undefined || e.getDynamicProperty(SESSION) !== undefined) throw err;
        world.setDynamicProperty(key, value);
    }
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const canManageCajero = (p) => operator(p);
export function createCajeroBank(ctx) {
    const bank = new CashLedger(bedrockSeasonStore, ctx.w3.repo), busy = new Set(), migrationQueue = new Set(), reservations = new Map();
    const warned = new Set(), mismatches = new Map(), openLeases = new Map();
    const heldVaults=new Map(), missingReturns=new Map(), closing=new Map();
    let recovered = false, placementChecked = false, uiCounter = 0;
    const audit = (p, action, extra) => console.warn('[WARLAND_AUDIT] ' + JSON.stringify({ schema: 2, category: 'economy', action, outcome: 'confirmed', at: Date.now(), player: p.name, nameTag: p.nameTag, dimension: p.dimension.id, position: p.location, ...extra }));
    function ensure(p) { if (!ctx.ready() || !recovered)
        throw Error('El cajero está iniciando.'); if (p.getGameMode() === GameMode.Spectator || p.getComponent('minecraft:health').currentValue <= 0)
        throw Error('No puedes usar el cajero en espectador.'); return ctx.w3.ensure(p).id; }
    function publish(p) { const r = ctx.recordFor(p); r.coins = ctx.w3.repo.get(r.id).balance; ctx.persistPlayer(r); updateWarcoinSidebar(r); }
    function controls(e) {
        const box = inventory(e);
        if (!box || box.size < 27)
            return;
        const s = readSession(e);
        const balance = s ? ctx.w3.repo.get(s.owner)?.balance ?? 0 : 0;
        for (let slot = 16; slot < 27; slot++) {
            const old = box.getItem(slot);
            if (old && old.typeId !== CONTROL)
                continue;
            const name = slot === 25 ? '§0Saldo: ' + balance.toLocaleString('es-CO') + ' WC' : slot === 24 ? (s?.status ?? '§0Coloca tus Warcoins') : '§r';
            if (old?.nameTag === name && old.getDynamicProperty(UI_NONCE) === (s?.nonce ?? 'idle'))
                continue;
            const item = new ItemStack(CONTROL);
            item.nameTag = name;
            item.setDynamicProperty(UI_SLOT, slot);
            item.setDynamicProperty(UI_ENTITY, e.id);
            item.setDynamicProperty(UI_NONCE, s?.nonce ?? 'idle');
            box.setItem(slot, item);
        }
    }
    function physical(id) { const n = bank.note(id); if (!n)
        throw Error('Warcoins no válidos.'); const item = new ItemStack(ITEM, 1); item.setDynamicProperty(SERIAL, id); item.nameTag = '§6Warcoins · §e' + n.value.toLocaleString('es-CO'); item.setLore(['§7Valor: ' + n.value + ' WC', '§7Se convierte al recogerlo', '§8Moneda física de WARLAND']); return item; }
    function notes(inv) { const result = []; const seen = new Set(); for (let i = 0; i < inv.size; i++) {
        const n = bank.note(serial(inv.getItem(i)));
        if (n && !seen.has(n.serial)) {
            seen.add(n.serial);
            result.push({ slot: i, ...n });
        }
    } return result; }
    function flushOutputs(p, op, extra) {
        const inv = inventory(p);
        for (const box of [inv, ...(extra ? [extra] : [])])
            for (let i = 0; i < box.size; i++) {
                const id = serial(box.getItem(i));
                if (typeof id === 'string' && op.inputs.includes(id))
                    box.setItem(i);
            }
        for (let i = 0; i < op.outputs.length; i++) {
            const id = bank.serial(op, i);
            if (!bank.note(id))
                continue;
            if (notes(inv).some(n => n.serial === id))
                continue;
            const slot = inv.firstEmptySlot();
            if (slot === undefined) {
                ctx.message(p, '§eLibera un espacio: tus Warcoins pendientes siguen guardados en el cajero.');
                publish(p);
                return false;
            }
            inv.setItem(slot, physical(id));
        }
        bank.complete(op);
        publish(p);
        return true;
    }
    function recoverPlayer(p) { const owner = ensure(p);
        const pending=bank.pending(owner);
        // A separate frozen return must never prevent closing an already
        // credited, independently verifiable escrow. Do not release the hold.
        if(heldVaults.has(owner))for(const op of pending)
            if(op.delivery?.vault && !heldVaults.get(owner).has(op.delivery.entity))
                finishCoins(p,op,true);
        verifyHandoff(p,owner,pending);
        for (const op of pending)
        if (!(op.delivery ? finishCoins(p, op) : flushOutputs(p, op)))
            return false; const collected = collectReturns(p); migrateLegacy(p); return collected; }
    // Native coins have identical metadata and no serial: Bedrock owns splitting,
    // merging, dropping and storage. Legacy serials remain redeemable only once.
    function coin(p, amount = 1) { const i = new ItemStack(CASH_COIN, amount); return insuredItem(i, !!ctx.w3.repo.get(ctx.recordFor(p).id)?.insurance) ?? i; }
    function snapshot(i) { if (!i)
        return; const id = serial(i); return { type: i.typeId, amount: i.amount, name: i.nameTag, lore: i.getLore(), keep: i.keepOnDeath, lock: i.lockMode, ...(typeof id === 'string' ? { serial: id } : {}), canPlace: i.getCanPlaceOn(), canDestroy: i.getCanDestroy() }; }
    function equivalent(a, b) {
        // Insurance may reconcile between reconnect and recovery. Its own marker
        // is not evidence that a player changed the monetary contents of a slot.
        const clean = (v) => v && ({ ...v, keep: undefined, lore: v.lore.filter(x => x !== '§r§8Seguro WARLAND§r') });
        return JSON.stringify(clean(a)) === JSON.stringify(clean(b));
    }
    function restoreCoin(p, s) { if (!s)
        return; const i = new ItemStack(CASH_COIN, s.amount); i.nameTag = s.name; i.setLore(s.lore); i.keepOnDeath = s.keep; i.lockMode = s.lock; i.setCanPlaceOn(s.canPlace); i.setCanDestroy(s.canDestroy); return insuredItem(i, !!ctx.w3.repo.get(ctx.recordFor(p).id)?.insurance) ?? i; }
    // One outstanding operation per account. Keep only the last acknowledgement
    // on that player. World journal, Player inventory and Player properties can
    // be saved separately, so an unresolved in-flight transfer must stay held.
    const handoffKey = 'warland:cash_handoff_v2';
    function verifyHandoff(p,owner,pending) {
        if(heldVaults.has(owner))throw Error('Resguardo en revisión. Avisa a administración.');
        const seen=p.getDynamicProperty(handoffKey), last=bank.lastIssue.get(owner);
        if (seen===last?.stamp || pending.some(op=>op.delivery && !op.delivery.entity &&
            (seen===bank.stamp(op) || seen==='pending:'+bank.stamp(op)))) {
            mismatches.delete(owner);
            return;
        }
        // Either side could be newer. Never infer a repayment from the count
        // in the bag or overwrite an unmatched receipt with a later payment.
        let code=last?'c'+last.seq:'sin referencia';
        if(typeof seen==='string')try{
            const [id]=JSON.parse(seen.replace(/^pending:/,''));
            if(/^c[1-9][0-9]*$/.test(id))code=id;
        }catch{}
        if (!mismatches.has(owner)) {
            console.warn('[WARLAND_CASH_MISMATCH] '+code+' Comprobar recibo de la cuenta.');
            system.run(()=>{
                for(const admin of world.getAllPlayers())
                    if(admin.isValid && canManageCajero(admin))ctx.message(admin,'§eCajero · Recibo en revisión. Usa /warland:cajerorevision.');
            });
        }
        mismatches.set(owner,code);
        throw Error('Recibo de cajero '+code+' en revisión. Avisa a administración.');
    }
    function issueCoins(p, id) {
        const op = bank.operation(id), owner = ctx.recordFor(p).id, plan = op?.delivery;
        const hold = () => {
            if (!warned.has(id)) {
                warned.add(id);
                console.warn('[WARLAND_CASH_REVIEW] '+id+' Entrega retenida. Comprobar inventario y recibo.');
                system.run(()=>{
                    for(const admin of world.getAllPlayers()){
                        if(admin.isValid && canManageCajero(admin))
                            ctx.message(admin,'§eCajero · Revisa la operación '+id+' con /warland:cajerorevision.');
                    }
                });
            }
            throw Error('Operación '+id+' pendiente de revisión. Avisa a administración con ese código.');
        };
        if (!op || op.owner !== owner || op.phase !== 'committed' || plan?.player !== owner ||
            plan.entity || !['withdraw_coins','legacy_to_coins'].includes(op.kind) ||
            !plan.edits?.length || plan.edits.length > 36 || op.outputs.length ||
            !bank.receipt(op,ctx.w3.repo.get(owner))) return hold();
        verifyHandoff(p,owner,[op]);
        const stamp = bank.stamp(op);
        const marker=p.getDynamicProperty(handoffKey);
        if (marker==='pending:'+stamp) return hold();
        const acknowledged = marker === stamp;
        if (!acknowledged) {
            // Only new, unstarted deliveries have positive proof that there was
            // no inventory write. Older versions cannot supply that proof.
            if (op.handoff !== 'ready') return hold();
            const inv=inventory(p), targets=new Set(), writes=[];
            let moved=0, notes=0, changed=false;
            for(const e of plan.edits){
                if (!inv || e.target !== 'player' || !Number.isInteger(e.slot) || e.slot < 0 ||
                    e.slot >= inv.size || targets.has(e.slot)) return hold();
                targets.add(e.slot);
                if (e.before?.type === ITEM) {
                    if (++notes > 1 || op.kind !== 'legacy_to_coins' || e.before.amount !== 1 ||
                        !op.inputs.includes(e.before.serial) ||
                        bedrockSeasonStore.get('warland:cash_spent_'+e.before.serial)!==op.id) return hold();
                } else if (e.before && e.before.type !== CASH_COIN) return hold();
                const before=e.before?.type===CASH_COIN ? e.before.amount : 0, after=e.after?.amount??0;
                if (!Number.isInteger(before)||before<0||before>64||!Number.isInteger(after)||after<before||
                    after>64||(e.after && (e.after.type!==CASH_COIN||!after))) return hold();
                if (!equivalent(snapshot(inv.getItem(e.slot)),e.before)) changed=true;
                moved+=after-before;
                writes.push({slot:e.slot,stack:restoreCoin(p,e.after),expected:e.after});
            }
            if (moved!==op.coins || notes!==op.inputs.length ||
                (op.kind==='withdraw_coins' ? (notes!==0||moved!==-op.delta) : notes!==1)) return hold();
            let delivery=plan;
            if (notes) {
                const [issuer,n]=op.inputs[0].split('_'), source=bank.operation(issuer);
                if (!['committed','delivered'].includes(source?.phase) ||
                    source.outputs?.[Number(n)]?.value!==moved+op.delta) return hold();
            }
            if (changed) {
                // Nothing has been written yet. Replan against current free
                // slots, and consume only the exact serial for a conversion.
                let remove=-1;
                if (notes) {
                    for (let i=0;i<inv.size;i++) {
                        const note=inv.getItem(i);
                        if(serial(note)!==op.inputs[0])continue;
                        if (remove!==-1 || note.amount!==1)return hold();
                        remove=i;
                    }
                    if(remove<0)return hold();
                }
                if(capacity(p,remove)<moved)throw Error('Libera espacio para recoger el retiro '+id+'.');
                delivery=coinPlan(p,moved,remove);
                writes.length=0;
                for(const e of delivery.edits)writes.push({slot:e.slot,stack:restoreCoin(p,e.after),expected:e.after});
            }
            bank.beginHandoff(op,delivery);
            p.setDynamicProperty(handoffKey,'pending:'+stamp);
            if (p.getDynamicProperty(handoffKey)!=='pending:'+stamp) return hold();
            // No yield between inventory writes and the player's acknowledgement.
            for(const w of writes)inv.setItem(w.slot,w.stack);
            for(const w of writes)if(!equivalent(snapshot(inv.getItem(w.slot)),w.expected))return hold();
            p.setDynamicProperty(handoffKey,stamp);
            if (p.getDynamicProperty(handoffKey)!==stamp) return hold();
        }
        // A moved, traded or spent stack must never be materialised again.
        bank.complete(op);
        warned.delete(id);
        publish(p);
        return true;
    }
    function finishCoins(p, op, keepOpen = false) {
        const plan = op.delivery;
        if (!plan || plan.player !== ctx.recordFor(p).id)
            throw Error('Entrega de otra cuenta.');
        if (!plan.entity) {
            const paid=issueCoins(p,op.id);
            op.phase='delivered';
            return paid;
        }
        // Online and disconnected owners share the same escrow validation.
        const terminal=world.getEntity(plan.entity), box=terminal && inventory(terminal);
        if(!box)throw Error('Vuelve al cajero de la operación pendiente.');
        if (plan.vault) {
            bank.finishDeposit(op,op.owner,plan.entity,box,snapshot,equivalent,terminal);
            retireVault(terminal,op.owner);
            publish(p);
            return true;
        }
        if(terminal.typeId!==ATM || readSession(terminal)?.owner!==op.owner)throw Error('La caja no está reservada por esa cuenta.');
        bank.finishDeposit(op,op.owner,plan.entity,box,snapshot,equivalent);
        publish(p);
        if (!keepOpen && terminal && readSession(terminal)?.owner === op.owner)
            release(terminal, p);
        return true;
    }
    function capacity(p, removeSlot = -1) { const inv = inventory(p), template = coin(p); let n = 0; for (let i = 0; i < inv.size; i++) {
        const item = i === removeSlot ? undefined : inv.getItem(i);
        n += !item ? 64 : item.isStackableWith(template) ? Math.max(0, 64 - item.amount) : 0;
    } return n; }
    function coinPlan(p, amount, removeSlot = -1) {
        const inv = inventory(p), template = coin(p), edits = [];
        let left = amount;
        // Fill existing partial stacks first, then empty slots. Keep the native item
        // properties of stacks that are topped up, including insurance and name.
        for (const empty of [false, true])
            for (let slot = 0; slot < inv.size; slot++) {
                const before = inv.getItem(slot), effective = slot === removeSlot ? undefined : before;
                if ((!effective) !== empty || effective && !effective.isStackableWith(template))
                    continue;
                const add = Math.min(left, 64 - (effective?.amount ?? 0));
                if (!add && slot !== removeSlot)
                    continue;
                const after = effective || add ? effective?.clone() ?? template.clone() : undefined;
                if (after)
                    after.amount = (effective?.amount ?? 0) + add;
                edits.push({ target: 'player', slot, before: snapshot(before), after: snapshot(after) });
                left -= add;
            }
        if (left)
            throw Error('No caben todas las monedas en el inventario.');
        if (removeSlot >= 0 && !edits.some(e => e.slot === removeSlot))
            edits.push({ target: 'player', slot: removeSlot, before: snapshot(inv.getItem(removeSlot)) });
        return { player: ctx.recordFor(p).id, edits };
    }
    function withdraw(p, amount) {
        const owner = ensure(p);
        cashAmount(amount);
        if (!recoverPlayer(p))
            throw Error('Recoge primero lo pendiente.');
        if (amount > capacity(p))
            throw Error('No caben esas monedas. Retira una cantidad menor.');
        const op = bank.execute(owner, -amount, [], [], 'withdraw_coins', amount, coinPlan(p, amount));
        finishCoins(p, op);
        audit(p, 'cash_withdraw', { operation: op.id, amount });
        return op;
    }
    function migrateLegacy(p) {
        const owner = ensure(p), inv = inventory(p);
        verifyHandoff(p,owner,[]);
        let converted = 0, credited = 0;
        for (const n of notes(inv)) {
            const amount = Math.min(n.value, capacity(p, n.slot)), excess = n.value - amount;
            const op = bank.execute(owner, excess, [n.serial], [], 'legacy_to_coins', amount, coinPlan(p, amount, n.slot));
            finishCoins(p, op);
            converted += amount;
            credited += excess;
            audit(p, 'cash_migration', { operation: op.id, amount, banked: excess });
        }
        if (credited)
            ctx.message(p, `§7Monedas convertidas; ${credited} WC quedaron en tu cuenta.`);
        return { converted, credited };
    }
    function owned(p, e) { const s = readSession(e); return s?.owner === ctx.recordFor(p).id; }
    function returnKey(id) { return 'warland:cash_return_' + id; }
    function vaultProblem(owner,id) {
        if (!heldVaults.has(owner))heldVaults.set(owner,new Set());
        const cases=heldVaults.get(owner);
        if(!cases.has(id))console.warn('[WARLAND_CASH_VAULT] Resguardo en revisión, sin devolución automática.');
        cases.add(id);
    }
    function inspectVault(vault) {
        if (!vault?.isValid || vault.typeId!==VAULT) return;
        const owner=vault.getDynamicProperty('warland:cash_owner');
        if (typeof owner!=='string' || !owner) {
            console.warn('[WARLAND_CASH_VAULT] Resguardo sin titular.');
            return;
        }
        try {
            const ref=vault.getDynamicProperty('warland:cash_escrow');
            const op=ref!==undefined ? bank.operation(ref) : undefined;
            const ids=JSON.parse(world.getDynamicProperty(returnKey(owner))??'[]');
            if (vault.getDynamicProperty('warland:cash_frozen')===true || !Array.isArray(ids) ||
                !ids.includes(vault.id) || (ref!==undefined && (!op || op.id!==ref || op.owner!==owner ||
                    op.kind!=='deposit_coins' || !op.delivery?.vault || op.delivery.entity!==vault.id))) {
                vaultProblem(owner,vault.id);
            } else {
                const cases=heldVaults.get(owner);
                if(cases?.delete(vault.id) && !cases.size)heldVaults.delete(owner);
            }
        } catch {vaultProblem(owner,vault.id);}
    }
    // An entity can outlive the world's last journal save. Check loaded vaults
    // once at startup and again when previously unloaded chunks become visible.
    world.afterEvents.entityLoad?.subscribe(({entity})=>{
        if(entity.typeId===VAULT)system.run(()=>{if(recovered)inspectVault(entity);});
    });
    function hasReturns(owner) {
        const raw=world.getDynamicProperty(returnKey(owner));
        if (raw===undefined)return false;
        const ids=JSON.parse(raw);
        if(!Array.isArray(ids))throw Error('Revisa el resguardo de la cuenta.');
        const waiting=missingReturns.get(owner);
        return ids.some(id=>!waiting?.has(id) || !!world.getEntity(id));
    }
    function newVault(e,owner,frozen=false) {
        const raw=world.getDynamicProperty(returnKey(owner));
        const ids=raw===undefined ? [] : JSON.parse(raw);
        if (!Array.isArray(ids) || ids.some(id=>typeof id!=='string'))
            throw Error('Revisa los objetos pendientes de la cuenta.');
        const vault=e.dimension.spawnEntity(VAULT,e.location);
        try {
            vault.setDynamicProperty('warland:cash_owner',owner);
            if (frozen) {
                vault.setDynamicProperty('warland:cash_frozen',true);
                vaultProblem(owner,vault.id);
            }
            world.setDynamicProperty(returnKey(owner),JSON.stringify([...ids,vault.id]));
            return vault;
        }catch(err){vault.remove();throw err;}
    }
    function retireVault(vault,owner) {
        const box=inventory(vault);
        if (!box || vault.typeId!==VAULT || vault.getDynamicProperty('warland:cash_owner')!==owner)
            throw Error('No se pudo validar el resguardo.');
        for(let i=0;i<box.size;i++)if(box.getItem(i))throw Error('Resguardo pendiente de revisión.');
        const raw=world.getDynamicProperty(returnKey(owner));
        if(typeof raw==='string') {
            const left=JSON.parse(raw).filter(id=>id!==vault.id);
            world.setDynamicProperty(returnKey(owner),left.length?JSON.stringify(left):undefined);
        }
        vault.remove();
    }
    function collectReturns(p) {
        const owner = ctx.recordFor(p).id, raw = world.getDynamicProperty(returnKey(owner));
        if (raw===undefined){missingReturns.delete(owner);return true;}
        if (typeof raw!=='string')throw Error('Revisa la lista de devoluciones.');
        const ids = JSON.parse(raw), remaining = [], missing = new Set();
        if (!Array.isArray(ids) || ids.some(id=>typeof id!=='string') || new Set(ids).size!==ids.length)
            throw Error('Revisa la lista de devoluciones.');
        for (const id of ids) {
            const vault = world.getEntity(id);
            if (!vault) {
                remaining.push(id);
                // Never infer deletion from an unloaded chunk. Keep its claim,
                // but a missing ordinary return is not a pending cash posting.
                if (!bank.attached(id))missing.add(id);
                continue;
            }
            if (vault.typeId!==VAULT || vault.getDynamicProperty('warland:cash_owner')!==owner)
                throw Error('El resguardo no pertenece a tu cuenta.');
            inspectVault(vault);
            if (heldVaults.has(owner))throw Error('Resguardo en revisión. Avisa a administración.');
            if(bank.attached(id)){remaining.push(id);continue;}
            const escrow=vault.getDynamicProperty('warland:cash_escrow');
            if(escrow!==undefined){
                const op=bank.operation(escrow);
                if (op?.owner!==owner || op.delivery?.entity!==id || op.kind!=='deposit_coins' || !op.delivery.vault)
                    throw Error('No se pudo validar la custodia.');
                // A credited deposit is never a return. Interrupted final cleanup
                // may leave its empty container here, but cannot grant a refund.
                if (op.phase==='delivered') {
                    retireVault(vault,owner);
                    continue;
                }
                if (op.phase!=='aborted'){remaining.push(id);continue;}
            }
            const box = inventory(vault);
            let retained = false;
            for (let slot = 0; slot < box.size; slot++)
                if (box.getItem(slot)) {
                    const left = box.transferItem(slot, inventory(p));
                    if (left)
                        box.setItem(slot, left);
                    if (box.getItem(slot))
                        retained = true;
                }
            if (retained)remaining.push(id);
            else retireVault(vault,owner);
        }
        if (missing.size) {
            if(!missingReturns.has(owner))ctx.message(p,'§eHay objetos en un resguardo sin cargar. Vuelve al cajero de origen. Si continúa, avisa a administración.');
            missingReturns.set(owner,missing);
        } else missingReturns.delete(owner);
        return remaining.length===missing.size;
    }
    function matchesPosting(s,posted){
        return posted?.owner===s.owner && posted.nonce===s.nonce &&
            (s.lastDeposit===posted.id || s.sealing===posted.id);
    }
    function securedHold(e,s,posted){
        if(!matchesPosting(s,posted))return false;
        try {
            const pending=bank.pending(s.owner);
            if(pending.length!==1 || pending[0].id!==posted.id)return false;
            const op=pending[0],plan=op.delivery;
            if(!plan?.vault || plan.source!==e.id || plan.nonce!==s.nonce)return false;
            const vault=world.getEntity(plan.entity);
            if(!vault?.isValid || vault.getDynamicProperty('warland:cash_frozen')===true)return false;
            const ids=JSON.parse(world.getDynamicProperty(returnKey(s.owner))??'[]');
            if(!Array.isArray(ids) || !ids.includes(vault.id))return false;
            bank.checkDeposit(op,s.owner,vault.id,inventory(vault),snapshot,equivalent,vault);
            return true;
        } catch {return false;}
    }
    function release(e, p) {
        const s = readSession(e);
        if (!s)
            return;
        const box = inventory(e), pending = bank.attached(e.id);
        if (pending) {
            if (pending.owner !== s.owner) throw Error('El cajero pertenece a otra operación.');
            const empty=Array.from({length:box.size},(_,i)=>box.getItem(i)).every(i=>!i||i.typeId===CONTROL);
            const incomplete=pending.delivery?.edits?.some(({slot})=>!box.getItem(slot));
            if (empty || incomplete)bank.holdLegacyDeposit(pending,s.owner,e.id);
            else if (!p?.isValid) bank.finishDeposit(pending, s.owner, e.id, box, snapshot, equivalent);
            else finishCoins(p, pending, true);
        }
        const posted=bank.lastDeposit.get(e.id);
        const stale=posted?.owner===s.owner && posted.nonce===s.nonce && !matchesPosting(s,posted);
        const frozen=stale || (bank.hasHold(s.owner) && !securedHold(e,s,posted)) ||
            mismatches.has(s.owner) || heldVaults.has(s.owner) ||
            (p?.isValid && ctx.recordFor(p).id===s.owner &&
             p.getDynamicProperty(handoffKey)!==bank.lastIssue.get(s.owner)?.stamp);
        for (let slot = 0; !frozen && slot < box.size; slot++) {
            if (box.getItem(slot)?.typeId === CONTROL)
                continue;
            const id = serial(box.getItem(slot));
            if (typeof id === 'string') {
                const spent = bedrockSeasonStore.get('warland:cash_spent_' + id), op = spent ? bank.operation(spent) : undefined;
                if (op?.owner === s.owner && ['deposit','deposit_coins'].includes(op.kind) && op.inputs.includes(id) && ['committed','delivered'].includes(op.phase))
                    box.setItem(slot);
            }
            if (box.getItem(slot) && p?.isValid && ctx.recordFor(p).id === s.owner) {
                const left = box.transferItem(slot, inventory(p));
                if (left)
                    box.setItem(slot, left);
            }
        }
        const retained = Array.from({ length: box.size }, (_, slot) => slot).filter(slot => { const i = box.getItem(slot); return i && i.typeId !== CONTROL; });
        if (retained.length) {
            const vault = newVault(e,s.owner,frozen);
            for (const slot of retained) {
                const left = box.transferItem(slot, inventory(vault));
                if (left)
                    box.setItem(slot, left);
                if (box.getItem(slot))
                    throw Error('No se pudo guardar el objeto; ranura retenida.');
            }
            if (p?.isValid)
                ctx.message(p, frozen?'§eResguardo en revisión. Avisa a administración.':'§eTus objetos quedan guardados. Libera espacio y vuelve a tocar el cajero para recogerlos.');
        }
        writeSession(e, undefined);
        e.nameTag = 'Cajero';
        reservations.delete(e.id);
        openLeases.delete(e.id);
        closing.delete(e.id);
        controls(e);
    }
    function beginDeposit(p, e) {
        if (reservations.has(e.id)) throw Error('Cajero reservado. Espera un momento.');
        ensure(p); if (!recoverPlayer(p))
        throw Error('Libera espacio para recoger tus objetos pendientes.'); const s = readSession(e); if (s && s.owner !== ctx.recordFor(p).id)
        throw Error('Otra persona está usando el cajero.'); const box = inventory(e); if (!s)
        for (let slot = 0; slot < Math.min(CASH_DEPOSIT_SLOTS, box.size); slot++)
            if (box.getItem(slot))
                throw Error('Hay objetos pendientes de recuperación.'); writeSession(e, JSON.stringify({ lastDeposit:s?.lastDeposit,sealing:s?.sealing,owner: ctx.recordFor(p).id, name: p.name, phase: 'armed', at: Date.now(), nonce: s?.nonce ?? Date.now().toString(36) + '_' + (++uiCounter) })); e.nameTag = 'Cajero'; controls(e); }
    function depositValue(item) { if (item?.typeId === CASH_COIN && item.amount >= 1 && item.amount <= 64)
        return item.amount; const n = bank.note(serial(item)); return item?.amount === 1 ? n?.value : undefined; }
    function deposit(p, e) {
        const owner = ensure(p);
        if (!owned(p, e))
            throw Error('Esta ranura pertenece a otra persona.');
        const box = inventory(e), inputs = [], edits = [];
        let value = 0, native = 0;
        for (let slot = 0; slot < Math.min(CASH_DEPOSIT_SLOTS, box.size); slot++) {
            const item = box.getItem(slot);
            if (!item)
                continue;
            const amount = depositValue(item);
            if (!amount)
                throw Error('Solo se pueden consignar Warcoins válidos. Retira los otros objetos.');
            value += amount;
            if (item.typeId === CASH_COIN)
                native += amount;
            else
                inputs.push(bank.note(serial(item)).serial);
            edits.push({ target: 'entity', slot, before: snapshot(item) });
        }
        if (!value)
            throw Error('Coloca tus Warcoins antes de confirmar.');
        verifyHandoff(p,owner,[]);
        if (bank.hasHold(owner,e.id) || hasReturns(owner))
            throw Error('Cierra el cajero para recuperar lo pendiente.');
        // Freeze the exact items before credit, using the same private inventory
        // as offline returns. A delayed receipt must never lock the public ATM.
        const session=readSession(e),nonce=session?.nonce,previous=bank.lastDeposit.get(e.id);
        if(!nonce || previous?.owner===owner && previous.nonce===nonce && !matchesPosting(session,previous))
            throw Error('La consignación anterior requiere revisión.');
        const vault=newVault(e,owner);
        let op;
        try {
            op=bank.execute(owner,value,inputs,[],'deposit_coins',-native,
                {player:owner,entity:vault.id,vault:true,source:e.id,nonce,edits},record=>{
                    const safe=inventory(vault);
                    vault.setDynamicProperty('warland:cash_escrow',record.id);
                    for(const {slot,before} of edits) {
                        if (safe.getItem(slot) || !equivalent(snapshot(box.getItem(slot)),before))
                            throw Error('La consignación cambió. Vuelve a intentarlo.');
                        box.swapItems(slot,slot,safe);
                        if(box.getItem(slot) || !equivalent(snapshot(safe.getItem(slot)),before))
                            throw Error('No se pudo guardar la consignación.');
                    }
                    // Save the empty-slot witness before credit. Both the prior
                    // posting and this attempt remain identifiable if it aborts.
                    const sealed={...session,lastDeposit:matchesPosting(session,previous)?previous.id:undefined,sealing:record.id};
                    writeSession(e,JSON.stringify(sealed));
                    if(readSession(e)?.sealing!==record.id)throw Error('No se pudo comprobar el resguardo.');
                });
        } catch (err) {
            // Only an empty or definitively aborted vault can be returned.
            try { collectReturns(p); }
            catch (problem) { console.warn('[WARLAND_CASH_ESCROW] '+problem); }
            throw err;
        }
        finishCoins(p, op, true);
        const s = readSession(e);
        if (s) {
            s.lastDeposit=op.id;
            delete s.sealing;
            s.status = '§2Consignaste ' + value + ' WC';
            writeSession(e, JSON.stringify(s));
        }
        controls(e);
        audit(p, 'cash_deposit', { operation: op.id, amount: value, slots: edits.length });
        return op;
    }
    function checkRemoval(p, e) {
        if (!canManageCajero(p))
            throw Error('Solo administradores.');
        ensure(p);
        if (!e.isValid || e.typeId !== ATM)
            throw Error('Ese cajero ya no está disponible.');
        if (p.dimension.id !== e.dimension.id || distance(p.location, e.location) > 6)
            throw Error('Acércate al cajero.');
        if (readSession(e) || reservations.has(e.id))
            throw Error('Termina o cancela la consignación antes de quitarlo.');
        const box = inventory(e);
        if (!box)
            throw Error('No se pudo comprobar la ranura.');
        for (let slot = 0; slot < box.size; slot++)
            if (box.getItem(slot) && box.getItem(slot)?.typeId !== CONTROL)
                throw Error('Vacía las casillas antes de quitar el cajero.');
        // Pending deliveries may still need this entity, even without an active UI.
        if (bank.attached(e.id))
            throw Error('Hay una operación pendiente en este cajero.');
    }
    function removeTerminal(p, e) {
        checkRemoval(p, e);
        const entityId = e.id, position = e.location, dimension = e.dimension.id;
        e.remove();
        // Keep the lobby placement record: an intentional removal must survive restart.
        audit(p, 'cash_terminal_removed', { entityId, dimension, position });
        ctx.message(p, '§aCajero quitado.');
    }
    async function confirmRemoval(p, e) {
        checkRemoval(p, e);
        const r = await new ActionFormData().title('WL * Quitar cajero').body('Se quitará este cajero. Los saldos se conservan.').button('Cancelar','textures/items/warcoins').button('Confirmar','textures/ui/bitacora/quest').show(p);
        if (!r.canceled && r.selection === 1 && p.isValid)
            removeTerminal(p, e);
    }
    async function show(p, e) {
        if (busy.has(p.id))
            return;
        busy.add(p.id);
        try {
            const owner = ensure(p);
            if (!recoverPlayer(p)) {
                ctx.message(p, '§eLibera un espacio o vuelve al cajero donde dejaste el objeto.');
                return;
            }
            const a = ctx.w3.repo.get(owner);
            const admin = canManageCajero(p), form = new ActionFormData().title('WL > Cajero').body(`Saldo\n§6${a.balance} WC`).button('Retirar','textures/items/warcoins').button('Consignar · 16 casillas','textures/ui/bitacora/plots');
            if (admin)
                form.button('Quitar cajero','textures/ui/bitacora/close');
            const r = await form.button('Cerrar','textures/ui/bitacora/back').show(p);
            if (r.canceled || !p.isValid || !e.isValid)
                return;
            if (p.dimension.id !== e.dimension.id || distance(p.location, e.location) > 6)
                throw Error('Acércate al cajero.');
            if (r.selection === 0)
                await showWithdrawal(p, e);
            else if (r.selection === 1) {
                beginDeposit(p, e);
                ctx.message(p, '§7Toca el cajero para colocar tus Warcoins.');
            }
            else if (admin && r.selection === 2)
                await confirmRemoval(p, e);
        }
        catch (err) {
            ctx.message(p, '§c' + (err instanceof Error ? err.message : String(err)));
        }
        finally {
            busy.delete(p.id);
        }
    }
    async function showWithdrawal(p, e) {
        if (!p.isValid || !e.isValid || p.dimension.id !== e.dimension.id || distance(p.location, e.location) > 6)
            return;
        const owner = ensure(p);
        if (!recoverPlayer(p))
            throw Error('Libera espacio para recoger lo pendiente.');
        const f = await cashWithdrawalForm(p, ctx.w3.repo.get(owner).balance).show(p);
        if (f.canceled || !p.isValid)
            return;
        if (!e.isValid || distance(p.location, e.location) > 6 || p.dimension.id !== e.dimension.id)
            throw Error('Acércate al cajero.');
        const n = cashAmount(f.formValues?.[0]);
        withdraw(p, n);
        ctx.message(p, '§aRetiraste ' + n + ' WC físicos.');
    }
    function placeLobby() {
        if (placementChecked)
            return;
        const d = world.getDimension('overworld');
        const prior = world.getDynamicProperty('warland:cash_lobby_atm');
        if (typeof prior === 'string') {
            placementChecked = true;
            return;
        }
        for (const spot of sites) {
            try {
                let safe = true;
                for (const x of [spot.x - 1, spot.x])
                    for (const z of [spot.z - 1, spot.z]) {
                        const floor = d.getBlock({ x, y: spot.y - 1, z });
                        if (!floor || floor.isAir || floor.isLiquid || /slab|stairs/.test(floor.typeId))
                            safe = false;
                        for (let y = spot.y; y < spot.y + 3; y++)
                            if (!d.getBlock({ x, y, z })?.isAir)
                                safe = false;
                    }
                if (!safe)
                    continue;
                const previous = d.getEntities({ type: ATM, location: spot, maxDistance: 2 })[0];
                const entity = previous ?? d.spawnEntity(ATM, spot);
                entity.setRotation({ x: 0, y: spot.yaw });
                entity.nameTag = 'Cajero de Warcoins';
                entity.addTag('warland_lobby_atm');
                world.setDynamicProperty('warland:cash_lobby_atm', JSON.stringify({ ...spot, id: entity.id }));
                placementChecked = true;
                console.warn('[WARLAND_CAJERO_PLACED] ' + JSON.stringify(spot));
                return;
            }
            catch { }
        }
    }
    // Creative attack uses the audited path too. Never break a reserved terminal.
    world.afterEvents.entityHitEntity.subscribe(({damagingEntity:p,hitEntity:atm})=>{
        if(atm.typeId!==ATM||p.typeId!=='minecraft:player'||p.getGameMode()!==GameMode.Creative||!canManageCajero(p))return;
        confirmRemoval(p,atm).catch(err=>ctx.message(p,'§e'+err.message));
    });
    // Keep a reservation between the read-only interaction event and the
    // writable container event. Bind the owner BEFORE refreshing UI or funds.
    function bindReservation(atm, token) {
        const session = readSession(atm);
        if (session) {
            if (session.owner !== token.owner) throw Error('Cajero ocupado.');
            if(token.reopening && !token.open && !token.closed){
                // The old panel closed. If Bedrock never opens its successor,
                // ordinary reservation expiry may safely reclaim the lease.
                session.phase='armed';session.at=token.at;delete session.closePending;
                writeSession(atm,JSON.stringify(session));
                token.reopening=false;
            }
            return session;
        }
        if (reservations.get(atm.id) !== token) throw Error('Falta la reserva de la caja.');
        const next = {owner:token.owner,name:token.name,phase:token.open?'open':'armed',at:token.at,nonce:token.nonce};
        try { writeSession(atm, JSON.stringify(next)); }
        catch (err) { preserveLease(atm,next); throw err; }
        return next;
    }
    world.beforeEvents.playerInteractWithEntity.subscribe(e => {
        if (e.cancel || (e.target.typeId !== ATM && e.target.typeId !== VAULT)) return;
        e.cancel = true;
        if (e.target.typeId === VAULT) return;
        const p = e.player, atm = e.target;
        try {
            if (!ctx.ready() || !recovered) {
                system.run(()=>{if(p.isValid)ctx.message(p,warned.has('journal')?'§eEl cajero está en revisión. Avisa a administración.':'§eEl cajero está iniciando. Si tarda, avisa a administración.');});
                return;
            }
            if (p.getGameMode() === GameMode.Spectator || !(p.getComponent('minecraft:health')?.currentValue > 0)) return;
            const s = readSession(atm), id = p.getDynamicProperty('warland:player_id');
            const pending = reservations.get(atm.id);
            if ((s && (!id || s.owner !== id)) || pending) {
                const mine = id && pending?.owner === id && (!s || s.owner === id);
                const note = mine ? '§eEstamos procesando tu sesión. Vuelve a intentarlo en un momento.' : '§eOtra persona está usando este cajero.';
                system.run(() => { if (p.isValid) ctx.message(p, note); });
                return;
            }
            if (p.isSneaking && canManageCajero(p) && !s) {
                system.run(() => {
                    if (!p.isValid || !atm.isValid) return;
                    if (p.getGameMode() !== GameMode.Creative) return show(p, atm);
                    confirmRemoval(p, atm).catch(err => ctx.message(p,'§e'+err.message));
                });
                return;
            }
            if (!id || bank.hasHold(id,atm.id) || mismatches.has(id) || p.getDynamicProperty(handoffKey)!==bank.lastIssue.get(id)?.stamp || heldVaults.has(id) || hasReturns(id)) {
                system.run(() => { try {
                    if (!p.isValid || !atm.isValid) return;
                    const held=bank.attached(atm.id);
                    if (held && held.owner !== ensure(p)) throw Error('Cajero en recuperación.');
                    if (!recoverPlayer(p)) throw Error('Libera espacio para recoger tus objetos.');
                    ctx.message(p,'§7Toca de nuevo el cajero.');
                } catch (err) { ctx.message(p,'§c'+String(err)); } });
                return;
            }
            if (!ctx.w3.repo.get(id)) throw Error('No se pudo comprobar la cuenta.');
            const box=inventory(atm);
            if (!box || box.size<27) throw Error('No se pudo comprobar el cajero.');
            if (!s) for(let slot=0;slot<CASH_DEPOSIT_SLOTS;slot++)
                if(box.getItem(slot)) throw Error('Hay objetos pendientes de recuperación.');
            const token={player:p.id,owner:id,name:p.name,at:Date.now(),nonce:s?.nonce??(Date.now().toString(36)+'_'+(++uiCounter))};
            const key=atm.id;
            system.run(() => {
                if(reservations.get(key)!==token || !atm.isValid)return;
                try {
                    bindReservation(atm,token);
                    if (!token.closed) reservations.delete(key);
                    controls(atm);
                } catch(err) {
                    // Retain the claim for the periodic recovery pass. The
                    // restricted interaction has already allowed the container.
                    console.warn('[WARLAND_CASH_RESERVATION] '+err);
                }
            });
            // Session nonce protects the financial history. A distinct,
            // short-lived close ticket identifies just one panel lifetime.
            if(closing.delete(key)||s?.closePending===true){
                token.reopening=true;
                openLeases.delete(key);
            }
            reservations.set(key,token);
            e.cancel=false;
        } catch(err) {
            e.cancel=true;
            system.run(()=>{if(p.isValid)ctx.message(p,'§c'+String(err));});
        }
    });
    world.afterEvents.entityContainerOpened.subscribe(({entity,openSource}) => {
        if (entity.typeId!==ATM) return;
        const p=openSource.entity;
        if (!(p instanceof Player)) return;
        try {
            const token=reservations.get(entity.id);
            if (token && token.player!==p.id) throw Error('Caja reservada por otra persona.');
            if (token) token.open=true;
            const s=token ? bindReservation(entity,token) : readSession(entity);
            if (!s || s.owner!==p.getDynamicProperty('warland:player_id')) throw Error('No se pudo validar la reserva.');
            closing.delete(entity.id);
            if(token)token.closed=false;
            s.phase='open';delete s.closePending;
            openLeases.set(entity.id,s.nonce);
            writeSession(entity, JSON.stringify(s));
            if (token && !token.closed) reservations.delete(entity.id);
            controls(entity);
        } catch(err) { ctx.message(p,'§c'+String(err)); }
    });
    world.afterEvents.entityContainerClosed.subscribe(({entity,closeSource})=>{
        if(entity.typeId!==ATM || !(closeSource.entity instanceof Player))return;
        const p=closeSource.entity,key=entity.id;
        try {
            const owner=p.getDynamicProperty('warland:player_id');
            const token=reservations.get(key),s=readSession(entity);
            if(!owner || (token && (token.player!==p.id || token.owner!==owner)) ||
                (s && s.owner!==owner) || (!token && !s))return;
            if(token)token.closed=true;
            const ticket={owner,nonce:s?.nonce??token.nonce};
            // A verified close ends the live panel now. If the entity
            // unloads during the delay, its stored close must win over
            // any in-memory opening from this same lease on return.
            if(openLeases.get(key)===ticket.nonce)openLeases.delete(key);
            closing.set(key,ticket);
            // A script reload cancels the timer. Persist the close on its
            // own lease so recovery cannot expire another active panel.
            if(s)try{writeSession(entity,JSON.stringify({...s,closePending:true}));}
            catch(err){console.warn('[WARLAND_CASH_CLOSE_MARK] '+err);}
            system.runTimeout(()=>{
                if(closing.get(key)!==ticket)return;
                try {
                    if(!entity.isValid){closing.delete(key);return;}
                    const current=readSession(entity);
                    if(!current || owner!==current.owner || current.nonce!==ticket.nonce){
                        closing.delete(key);return;
                    }
                    const next=current.withdraw;
                    release(entity,p.isValid?p:undefined);
                    if(next && p.isValid)system.runTimeout(()=>{
                        if(p.isValid && entity.isValid && !reservations.has(key) && !openLeases.has(key))
                            showWithdrawal(p,entity).catch(err=>ctx.message(p,'§c'+String(err)));
                    },5);
                }catch(err){
                    ticket.retry=true;
                    console.warn('[WARLAND_CAJERO_RETURN] '+String(err));
                }
            },3);
        }catch(err){console.warn('[WARLAND_CAJERO_CLOSE] '+String(err));}
    });
    function controlDrop(p, item) {
        if (item.typeId !== CONTROL)
            return false;
        const id = item.getDynamicProperty(UI_ENTITY), slot = item.getDynamicProperty(UI_SLOT), nonce = item.getDynamicProperty(UI_NONCE);
        if (typeof id !== 'string' || (slot !== 16 && slot !== 17) || typeof nonce !== 'string')
            return false;
        const e = world.getEntity(id);
        if (!e?.isValid || e.typeId !== ATM)
            return false;
        const s = readSession(e);
        if (!s || s.nonce !== nonce || s.phase !== 'open' || s.owner !== ensure(p) || p.dimension.id !== e.dimension.id || distance(p.location, e.location) > 6 || inventory(e).getItem(slot))
            return false;
        controls(e);
        if (slot === 16) {
            const op = deposit(p, e);
            ctx.message(p, '§aConsignaste ' + op.delta + ' WC.');
        }
        else {
            s.withdraw = true;
            writeSession(e, JSON.stringify(s));
        }
        return true;
    }
    world.afterEvents.entityItemDrop.subscribe(({ entity, items }) => {
        if (!(entity instanceof Player))
            return;
        items.forEach(dropped => {
            const item = dropped.getComponent('minecraft:item')?.itemStack?.clone();
            if (item?.typeId !== CONTROL)
                return;
            system.run(() => { try {
                if (dropped.isValid)
                    dropped.remove();
                if (entity.isValid)
                    controlDrop(entity, item);
            }
            catch (err) {
                if (entity.isValid) {
                    const text = err instanceof Error ? err.message : String(err);
                    ctx.message(entity, '§c' + text);
                    const id = item.getDynamicProperty(UI_ENTITY), e = typeof id === 'string' ? world.getEntity(id) : undefined;
                    if (e?.isValid && owned(entity, e)) {
                        const s = readSession(e);
                        s.status = '§c' + (text.includes('Solo se pueden') ? 'Solo se aceptan Warcoins' : text.includes('Coloca') ? 'Coloca tus Warcoins' : 'Revisa el mensaje del cajero');
                        writeSession(e, JSON.stringify(s));
                        controls(e);
                    }
                }
            } });
        });
    });
    world.beforeEvents.itemUse.subscribe(e => { if (e.itemStack.typeId !== ITEM)
        return; e.cancel = true; const p = e.source; system.run(() => { if (p.isValid)
        try {
            recoverPlayer(p);
        }
        catch (err) {
            ctx.message(p, '§c' + (err instanceof Error ? err.message : String(err)));
        } }); });
    world.afterEvents.playerInventoryItemChange.subscribe(({ player, itemStack }) => { if (itemStack?.typeId !== ITEM || migrationQueue.has(player.id))
        return; migrationQueue.add(player.id); system.runTimeout(() => { migrationQueue.delete(player.id); if (!player.isValid || busy.has(player.id) || !recovered)
        return; try {
        recoverPlayer(player);
    }
    catch { } }, 8); });
    world.afterEvents.playerLeave.subscribe(({ playerId }) => { busy.delete(playerId); migrationQueue.delete(playerId); });
    function recoverOnJoin(player) {
        if (!player.isValid) return;
        try { recoverPlayer(player); }
        catch (err) {
            console.warn('[WARLAND_CASH_JOIN] '+err);
            ctx.message(player,'§eCajero · '+(err instanceof Error ? err.message : 'Entrega pendiente. Avisa a administración.'));
        }
    }
    world.afterEvents.playerSpawn.subscribe(({player,initialSpawn})=>{
        if(initialSpawn) system.run(()=>{ if (recovered) recoverOnJoin(player); });
    });
    system.runInterval(() => {
        if (!ctx.ready())
            return;
        if (!recovered) {
            try {
                bank.recover();
                for(const dim of ['overworld','nether','the_end'])
                    for(const vault of world.getDimension(dim).getEntities({type:VAULT}))inspectVault(vault);
                recovered = true;
                warned.delete('journal');
                for(const player of world.getAllPlayers())recoverOnJoin(player);
            }
            catch (e) {
                if (!warned.has('journal')) { warned.add('journal'); console.warn('[WARLAND_CAJERO_RECOVERY] ' + e); }
                return;
            }
        }
        if (world.getAllPlayers().some(p => p.dimension.id === 'minecraft:overworld' && distance(p.location, sites[0]) < 80))
            placeLobby();
        for (const dim of ['overworld', 'nether', 'the_end'])
            for (const e of world.getDimension(dim).getEntities({ type: ATM })) {
                try {
                    const token=reservations.get(e.id);
                    const s=token ? bindReservation(e,token) : readSession(e);
                    if (!s) { openLeases.delete(e.id); closing.delete(e.id); controls(e); continue; }
                    if ((s.phase!=='open'||(s.closePending&&!closing.has(e.id))) && (token?.open || openLeases.get(e.id)===s.nonce)) {
                        s.phase='open';delete s.closePending;
                        writeSession(e,JSON.stringify(s));
                    }
                    if (token && s.nonce !== token.nonce) throw Error('Reserva modificada durante la recuperación.');
                    if (token && !token.closed) {
                        reservations.delete(e.id);
                        controls(e);
                    }
                    const p = world.getAllPlayers().find(p => p.getDynamicProperty('warland:player_id') === s.owner);
                    const ticket=closing.get(e.id);
                    const retry=ticket?.retry && ticket.owner===s.owner && ticket.nonce===s.nonce;
                    const interruptedClose=!ticket&&!token&&s.closePending===true&&!openLeases.has(e.id);
                    if (interruptedClose || retry || token?.closed || !p || p.dimension.id !== e.dimension.id || distance(p.location, e.location) > 8 ||
                        p.getGameMode() === GameMode.Spectator || (s.phase !== 'open' && Date.now() - s.at >= 120000))
                        release(e,p);
                } catch(err) {
                    // A single held or unreadable terminal cannot block its neighbours.
                    if (!warned.has(e.id)) { warned.add(e.id); console.warn('[WARLAND_CASH_RETRY] '+e.id+' '+err); }
                    continue;
                }
                warned.delete(e.id);
            }
    }, 40);
    system.beforeEvents.startup.subscribe(({ customCommandRegistry: r }) => r.registerCommand({ name: 'warland:cajero', description: 'Abrir el cajero cercano', permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false }, o => { const p = o.sourceEntity; if (!(p instanceof Player))
        return { status: CustomCommandStatus.Failure }; system.run(() => { const e = p.dimension.getEntities({ type: ATM, location: p.location, maxDistance: 6, closest: 1 })[0]; if (e)
        show(p, e);
    else
        ctx.message(p, '§eAcércate al cajero del lobby.'); }); return { status: CustomCommandStatus.Success }; }));
    // Diagnosis is strictly read-only. Never settle a hold while displaying it.
    function cashReview(p){
        if (!canManageCajero(p)) throw Error('Solo administradores.');
        if (!bank.active || !recovered) return 'El diario no está disponible. Revisa el registro del servidor.';
        const rows=[];
        for(const [account,cases] of heldVaults)rows.push('Resguardo en revisión · Cuenta '+account+' · '+cases.size);
        for(const [account,ids] of missingReturns)rows.push('Resguardo sin cargar · Cuenta '+account+' · '+ids.size);
        for(const [account,code] of mismatches)rows.push(code+' · Recibo distinto al del mundo · Cuenta '+account);
        for(const [id,ref] of bank.active){
            let label='Registro en revisión';
            if(!ref.blocked)try{
                const op=bank.operation(id);
                if(op?.owner===ref.owner) {
                    const type=op.kind==='withdraw_coins'?'Retiro':op.kind==='deposit_coins'?'Consignación':'Conversión';
                    const state=op.phase==='prepared'?'Comprobar saldo':op.handoff==='issuing'?'Comprobar recibo del jugador':'Entrega pendiente';
                    label=type+' · '+Math.abs(op.delta)+' WC · '+state;
                }
            }catch{}
            rows.push(id+' · '+label);
        }
        return rows.length ? rows.join('\n') : 'No hay operaciones pendientes.';
    }
    system.beforeEvents.startup.subscribe(({customCommandRegistry:r})=>r.registerCommand({
        name:'warland:cajerorevision',description:'Revisar operaciones de cajero pendientes',permissionLevel:CommandPermissionLevel.Any,cheatsRequired:false
    },o=>{
        const p=o.sourceEntity;
        if(!(p instanceof Player) || !canManageCajero(p))return {status:CustomCommandStatus.Failure};
        system.run(()=>{if(p.isValid && canManageCajero(p))ctx.message(p,cashReview(p));});
        return {status:CustomCommandStatus.Success};
    }));
    return { bank, cashReview, withdraw, deposit, capacity, migrateLegacy, finishCoins, beginDeposit, release, collectReturns, recoverPlayer, physical, placeLobby, show, removeTerminal, checkRemoval, controlDrop, controls, get ready() { return recovered; } };
}
