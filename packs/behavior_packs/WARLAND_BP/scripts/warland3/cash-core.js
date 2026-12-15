import { postCash } from './domain.js';
export const CASH_MAX = 2147483647;
export const CASH_COIN = 'warland:warcoin';
export const CASH_DEPOSIT_SLOTS = 16;
export function cashAmount(value) { const text = String(value).trim(); if (!/^[1-9][0-9]{0,9}$/.test(text))
    throw Error('Escribe una cantidad entera mayor que cero, sin puntos ni comas.'); const n = Number(text); if (!Number.isSafeInteger(n) || n > CASH_MAX)
    throw Error('Cantidad demasiado grande.'); return n; }
// Each issue is an immutable, serialised bearer claim. A cloned item cannot mint
// another claim. The account journal and prepared operation recover idempotently.
export class CashLedger {
    store;
    repo;
    constructor(store, repo) {
        this.store = store;
        this.repo = repo;
    }
    read(key) { const v = this.store.get(key); return v === undefined ? undefined : JSON.parse(v); }
    write(key, value) { this.store.set(key, JSON.stringify(value)); }
    operation(id) { return this.read('warland:cash_op_' + id); }
    serial(op, index) { return op.id + '_' + index; }
    note(serial) { if (typeof serial !== 'string' || !/^c[1-9][0-9]*_[01]$/.test(serial))
        return; const [id, index] = serial.split('_'), op = this.operation(id), out = op?.outputs[Number(index)]; if (!out || !['committed','delivered'].includes(op?.phase) || this.store.get('warland:cash_spent_' + serial))
        return; return { ...out, serial, issuer: op.owner }; }
    execute(owner, delta, inputs, outputs, kind, coins = 0, delivery, secure) {
        if (!Number.isSafeInteger(delta) || new Set(inputs).size !== inputs.length || inputs.length > 36 || outputs.length > 2)
            throw Error('Operación inválida.');
        if (!Number.isSafeInteger(coins) || Math.abs(coins) > CASH_MAX || (coins !== 0 && !delivery))
            throw Error('Entrega de monedas inválida.');
        if (delivery) {
            const slots = new Set();
            let moved = 0;
            if (!delivery.player || !delivery.edits.length || delivery.edits.length > 36 + CASH_DEPOSIT_SLOTS)
                throw Error('Entrega vacía.');
            for (const e of delivery.edits) {
                const key = e.target + ':' + e.slot;
                if (!['player', 'entity'].includes(e.target) || slots.has(key) || !Number.isInteger(e.slot) || e.slot < 0 || e.slot > 35 || (e.target === 'entity' && (!delivery.entity || e.slot >= CASH_DEPOSIT_SLOTS)))
                    throw Error('Ranura inválida.');
                slots.add(key);
                for (const item of [e.before, e.after])
                    if (item && (!Number.isInteger(item.amount) || item.amount < 1 || item.amount > (item.type === CASH_COIN ? 64 : 1)))
                        throw Error('Pila inválida.');
                if (e.after && e.after.type !== CASH_COIN)
                    throw Error('Salida inválida.');
                if (e.before && e.before.type !== CASH_COIN && (e.before.type !== 'warland:warcoins_fisicos' || !inputs.includes(e.before.serial ?? '')))
                    throw Error('Entrada inválida.');
                moved += (e.after?.type === CASH_COIN ? e.after.amount : 0) - (e.before?.type === CASH_COIN ? e.before.amount : 0);
            }
            if (moved !== coins)
                throw Error('La entrega no conserva las monedas.');
        }
        this.ensureIndex();
        if (this.pending(owner).length || (delivery?.entity && this.attached(delivery.entity)))
            throw Error('Recupera primero la operación pendiente.');
        const account = this.repo.get(owner);
        if (!account)
            throw Error('No existe la cuenta.');
        if (account.balance + delta < 0 || account.balance + delta > CASH_MAX)
            throw Error('Warcoins insuficientes o saldo fuera de rango.');
        let total = 0;
        for (const id of inputs) {
            const note = this.note(id);
            if (!note)
                throw Error('Estos Warcoins ya se usaron o no son válidos.');
            total += note.value;
        }
        for (const n of outputs)
            cashAmount(n.value);
        if (outputs.reduce((sum, n) => sum + n.value, 0) + coins !== total - delta)
            throw Error('La operación no conserva el valor.');
        const seq = Number(this.store.get('warland:cash_sequence') ?? 0) + 1;
        if (!Number.isSafeInteger(seq))
            throw Error('Límite de operaciones.');
        this.store.set('warland:cash_sequence', String(seq));
        const op = { id: 'c' + seq, owner, delta, inputs, outputs, kind, at: Date.now(), phase: 'prepared', txId: owner + '_' + (account.sequence + 1), ...(delivery ? { coins, delivery } : {}) };
        // An unmarked old withdrawal may have been delivered by a previous build.
        if (delivery && (kind === 'withdraw_coins' || kind === 'legacy_to_coins')) op.handoff = 'ready';
        if (delivery?.vault && (kind !== 'deposit_coins' || typeof secure !== 'function'))
            throw Error('Falta custodiar la consignación.');
        this.saveOperation(op);
        try {
            // Credit only after the real items are inaccessible to the open UI.
            if (delivery?.vault) secure(op);
            this.commit(op);
            return op;
        } catch (cause) {
            // Never retry a debit/credit after an exception. The account save may
            // already have succeeded even though writing its receipt failed.
            const saved = this.settle(this.operation(op.id));
            if (saved.phase === 'committed') return saved;
            throw cause;
        }
    }
    commit(op) {
        if (op.phase !== 'prepared')
            return;
        for (const serial of op.inputs) {
            const lock = this.store.get('warland:cash_spent_' + serial);
            if (lock && lock !== op.id)
                throw Error('Conflicto de moneda; operación retenida.');
            this.store.set('warland:cash_spent_' + serial, op.id);
        }
        this.repo.flush(op.owner);
        const existing = this.read('warland3:transaction_' + op.txId);
        if (existing?.operation !== 'cash:' + op.id) {
            // An unrelated time/mission credit can precede recovery after a restart.
            const a = this.repo.get(op.owner);
            op.txId = op.owner + '_' + (a.sequence + 1);
            this.write('warland:cash_op_' + op.id, op);
            this.repo.mutate(op.owner, a => postCash(a, op.delta, op.at, 'cash:' + op.id, JSON.stringify({ kind: op.kind, inputs: op.inputs, outputs: op.outputs, ...(op.delivery ? { coins: op.coins } : {}) })));
        }
        this.saveOperation({ ...op, phase: 'committed' });
        op.phase = 'committed';
    }
    // Derive the last acknowledged issue from the journal already being read
    // at startup. Do not add a separate world write that can itself be lost.
    rememberDeposit(op, index = this.lastDeposit) {
        const origin=op.delivery?.source;
        if (!origin || !op.delivery.vault || op.kind!=='deposit_coins' ||
            !['committed','delivered'].includes(op.phase))return;
        const seq=Number(op.id.slice(1));
        if ((index.get(origin)?.seq??0)<seq)
            index.set(origin,{seq,id:op.id,owner:op.owner,nonce:op.delivery.nonce});
    }
    rememberIssue(op, index = this.lastIssue) {
        if (op.phase !== 'delivered' || op.handoff !== 'issuing' ||
            !['withdraw_coins','legacy_to_coins'].includes(op.kind)) return;
        const seq = Number(op.id.slice(1)), previous = index.get(op.owner);
        if (!previous || previous.seq < seq)
            index.set(op.owner,{seq,stamp:this.stamp(op)});
    }
    stamp(op) { return JSON.stringify([op.id,op.owner,op.txId,op.at,op.coins,op.kind]); }
    // One compact routing page per 64 terminal records. Never infer a
    // balance, payment or completion from this secondary ownership witness.
    closedOwner(id,writeOwner) {
        const n=Number(id.slice(1));
        if(!Number.isSafeInteger(n)||n<1||id!=='c'+n)throw Error('Recibo inválido.');
        const page=Math.floor((n-1)/64),key='warland:cash_closed_'+page;
        const raw=this.read(key),rows=raw===undefined?{}:raw;
        if(!rows||typeof rows!=='object'||Array.isArray(rows)||Object.entries(rows).some(([k,v])=>
            !/^c[1-9][0-9]*$/.test(k)||Math.floor((Number(k.slice(1))-1)/64)!==page||
            typeof v!=='string'||!v))throw Error('Índice de cierres inválido.');
        if(writeOwner!==undefined){
            if(!writeOwner||typeof writeOwner!=='string'||(rows[id] && rows[id]!==writeOwner))
                throw Error('Cierre de otra cuenta.');
            rows[id]=writeOwner;
            this.write(key,rows);
        }
        return rows[id];
    }
    // The journal stays authoritative. Only unsettled IDs are indexed in memory.
    ensureIndex() {
        if (this.active) return;
        const active = new Map(), lastIssue = new Map(), lastDeposit = new Map();
        const keys = this.store.keys(), prefix='warland:cash_op_', witness='warland:cash_guard_';
        const ids=new Set();
        for(const key of keys){
            if(key.startsWith(prefix)) ids.add(key.slice(prefix.length));
            if(key.startsWith(witness)) ids.add(key.slice(witness.length));
        }
        const guarded=new Set(keys.filter(k=>k.startsWith(witness)));
        const terminalGuards=[];
        for(const id of ids){
            let op;
            try { op=this.read(prefix+id); }
            catch { op=undefined; }
            const guard=guarded.has(witness+id) ? this.read(witness+id) : undefined;
            if(guarded.has(witness+id) && (guard?.id!==id || typeof guard.owner!=='string' || !guard.owner ||
                !(guard.entity===null || typeof guard.entity==='string' && guard.entity)))
                throw Error('Resguardo sin identificar. No se ha movido efectivo.');
            if (!op || !/^c[1-9][0-9]*$/.test(id) || op.id!==id || !op.owner ||
                !['prepared','committed','delivered','aborted'].includes(op.phase)) {
                // With no trustworthy owner, do not grant anyone access to the box.
                const owner=guard?.owner??this.closedOwner(id);
                if(!owner)throw Error('Registro de cajero ilegible. No se ha movido efectivo.');
                active.set(id,{owner,entity:guard?.entity??undefined,blocked:true});
                console.warn('[WARLAND_CASH_HELD] '+id+' Registro ilegible, reserva aislada.');
                continue;
            }
            if (guard && (op.owner!==guard.owner || (op.delivery?.entity??null)!==guard.entity))
                throw Error('Resguardos incompatibles. No se ha movido efectivo.');
            if(guard && (op.phase==='delivered'||op.phase==='aborted'))
                terminalGuards.push({id,owner:op.owner,record:this.store.get(prefix+id),witness:this.store.get(witness+id)});
            this.rememberIssue(op,lastIssue);
            this.rememberDeposit(op,lastDeposit);
            if (op.legacyHold===true && op.phase==='committed' && op.kind==='deposit_coins' && !op.delivery?.vault) {
                active.set(op.id,{owner:op.owner,blocked:true});
                continue;
            }
            if (op.phase === 'prepared' || op.phase === 'committed')
                active.set(op.id, {owner:op.owner, entity:op.delivery?.entity});
        }
        this.closuresToRetry=terminalGuards;
        this.lastDeposit = lastDeposit;
        this.lastIssue = lastIssue;
        this.active = active;
    }
    saveOperation(op) {
        const guard='warland:cash_guard_'+op.id;
        if(op.phase==='prepared' && !this.active.has(op.id)){
            // Persist routing separately before the account, serial or inventory can
            // change. Keep the guard until terminal routing is recorded.
            if(this.store.get(guard)!==undefined || this.store.get('warland:cash_op_'+op.id)!==undefined)
                throw Error('Ya existe una operación con ese identificador.');
            this.active.set(op.id,{owner:op.owner,entity:op.delivery?.entity,blocked:true});
            try {
                this.write(guard,{id:op.id,owner:op.owner,entity:op.delivery?.entity??null});
                this.write('warland:cash_op_' + op.id, op);
            } catch (cause) {
                // No account, serial or container has been touched yet. Undo only
                // a reservation created by *this* invocation, never an old one.
                if (this.store.get('warland:cash_op_'+op.id)===undefined) {
                    this.store.set(guard,undefined);
                    this.active.delete(op.id);
                } else if (this.store.get('warland:cash_op_'+op.id)===JSON.stringify(op)) {
                    this.active.set(op.id,{owner:op.owner,entity:op.delivery?.entity});
                }
                throw cause;
            }
        } else this.write('warland:cash_op_' + op.id, op);
        this.rememberDeposit(op);
        if (op.phase === 'prepared' || op.phase === 'committed')
            this.active.set(op.id, {owner:op.owner, entity:op.delivery?.entity});
        else {
            this.rememberIssue(op);
            this.active.delete(op.id);
            // Keep the open guard if persisting the compact page fails.
            // A routing failure must not re-run a completed transfer.
            try {
                this.closedOwner(op.id,op.owner);
                this.store.set(guard,undefined);
            }
            catch { console.warn('[WARLAND_CASH_GUARD] '+op.id+' cierre con resguardo original.'); }
        }
    }
    receipt(op, account) {
        if (!account || account.id !== op.owner) throw Error('Falta la cuenta de la operación.');
        const tx = this.read('warland3:transaction_' + op.txId) ?? account.pending.find(t => t.id === op.txId);
        if (tx && tx.operation === 'cash:' + op.id && tx.accountId === op.owner &&
            tx.id === op.txId && tx.delta === op.delta && tx.at === op.at) return true;
        // When another posting took this exact sequence, our unconfirmed
        // preparation cannot also own it. Never infer this from a missing row.
        if (tx && tx.id === op.txId && tx.accountId === op.owner && tx.operation &&
            tx.operation !== 'cash:' + op.id && !account.recentOperations.includes('cash:' + op.id) &&
            !account.pending.some(t=>t.operation==='cash:' + op.id) &&
            Number.isSafeInteger(account.sequence)) {
            // If other activity followed the reserved sequence, only dismiss the
            // preparation when all intervening receipts identify other postings.
            const first = Number(op.txId.slice(op.owner.length + 1));
            if (Number.isSafeInteger(first) && first >= 1 && op.txId === op.owner+'_'+first &&
                first <= account.sequence && account.sequence-first < 128) {
                for (let n = first; n <= account.sequence; n++) {
                    const id = op.owner+'_'+n;
                    const row = n === first ? tx : this.read('warland3:transaction_'+id) ?? account.pending.find(t=>t.id===id);
                    if (!row || row.accountId !== op.owner || row.id !== id || !row.operation || row.operation === 'cash:'+op.id)
                        throw Error('Falta comprobar un movimiento de la cuenta.');
                }
                return false;
            }
        }
        if (tx || account.recentOperations.includes('cash:' + op.id) ||
            op.txId !== op.owner + '_' + (account.sequence + 1))
            throw Error('El recibo de la operación requiere revisión.');
        return false;
    }
    settle(op) {
        if (op.phase !== 'prepared') return op;
        const posted = this.receipt(op, this.repo.get(op.owner));
        for (const serial of op.inputs) {
            const key = 'warland:cash_spent_' + serial;
            const holder = this.store.get(key);
            if (posted && holder !== op.id) throw Error('La reserva de moneda requiere revisión.');
            if (!posted && holder === op.id) this.store.set(key, undefined);
        }
        const resolved = {...op, phase:posted ? 'committed' : 'aborted'};
        this.saveOperation(resolved);
        return resolved;
    }
    beginHandoff(op, delivery = op.delivery) {
        const current = this.operation(op.id);
        if (!current || current.phase !== 'committed' || current.handoff !== 'ready' ||
            current.owner !== op.owner || current.txId !== op.txId || current.delivery?.player !== op.owner ||
            !this.receipt(current, this.repo.get(op.owner))) throw Error('No se ha podido validar el retiro.');
        // Never replay an ambiguous write. Native coins have no identity.
        if (delivery?.player!==op.owner || delivery.entity || this.stamp(current)!==this.stamp(op))
            throw Error('El plan del retiro cambió.');
        this.saveOperation({...current, delivery, handoff:'issuing'});
        op.delivery = delivery;
        op.handoff = 'issuing';
    }
    complete(op) {
        if (op.phase !== 'committed' || this.operation(op.id)?.phase !== 'committed')
            throw Error('La entrega ya se completó o falta confirmar.');
        this.saveOperation({ ...op, phase:'delivered' });
        op.phase = 'delivered';
    }
    recover() {
        this.ensureIndex();
        // Index construction and administrative inspection remain read only.
        // Compact interrupted routing only when both original records match.
        for(const item of this.closuresToRetry??[]){
            const key='warland:cash_guard_'+item.id;
            try{
                if(this.store.get(key)!==item.witness || this.store.get('warland:cash_op_'+item.id)!==item.record)continue;
                this.closedOwner(item.id,item.owner);
                this.store.set(key,undefined);
            }catch{/* Invalid pages or unavailable storage retain the original guard. */}
        }
        this.closuresToRetry=undefined;
        for (const [id,ref] of this.active) {
            if(ref.blocked) continue;
            try { this.settle(this.operation(id)); }
            catch (e) { console.warn('[WARLAND_CASH_HELD] ' + id + ' ' + e); }
        }
    }
    pending(owner) {
        this.ensureIndex();
        const list = [];
        for (const [id, ref] of this.active) {
            if (ref.owner !== owner) continue;
            if(ref.blocked)throw Error('Operación '+id+' pendiente de revisión.');
            const op = this.settle(this.operation(id));
            if (op.phase === 'committed') list.push(op);
        }
        return list;
    }
    // Never settle a transaction in a restricted before-event.
    hasHold(owner, entity) {
        if (!this.active) return true;
        for (const ref of this.active.values())
            if (ref.owner === owner || entity && ref.entity === entity) return true;
        return false;
    }
    attached(entity) {
        this.ensureIndex();
        let found;
        for (const [id, ref] of this.active) {
            if (!entity || ref.entity !== entity) continue;
            if(ref.blocked)throw Error('Operación '+id+' pendiente de revisión.');
            const op = this.settle(this.operation(id));
            if (op.phase !== 'committed') continue;
            if (found) throw Error('Hay más de una entrega para esta caja.');
            found = op;
        }
        return found;
    }
    holdLegacyDeposit(op,owner,entity) {
        if(op.phase!=='committed' || op.kind!=='deposit_coins' || op.delivery?.vault ||
            op.delivery?.entity!==entity || op.owner!==owner || op.delivery?.player!==owner ||
            this.attached(entity)?.id!==op.id || !this.receipt(op,this.repo.get(owner)))
            throw Error('Revisa la operación pendiente.');
        // No trusted proof of collection. Keep the original record, receipt,
        // owner and guard. Isolate any leftovers before the next user can open the terminal.
        this.saveOperation({...op,legacyHold:true});
        this.active.set(op.id,{owner,blocked:true});
        console.warn('[WARLAND_CASH_LEGACY] '+op.id+' Requiere conciliación.');
    }
    // A confirmed deposit only consumes escrow slots. It needs no player
    // inventory, reassignment of funds or second credit, even after disconnect.
    checkDeposit(record, owner, entity, box, snapshot, equivalent, custody) {
        const op = this.attached(entity), plan = op?.delivery;
        if (!op || op.id !== record.id || op.owner !== owner || op.kind !== 'deposit_coins' ||
            !entity || plan?.entity !== entity || plan.player !== owner || !plan.edits?.length ||
            op.outputs.length || !this.receipt(op, this.repo.get(owner)))
            throw Error('No se pudo verificar la consignación.');
        if (plan.vault && (!custody || custody.id!==entity || custody.typeId!=='warland:cajero_resguardo' ||
            custody.getDynamicProperty('warland:cash_owner')!==owner ||
            custody.getDynamicProperty('warland:cash_escrow')!==op.id))
            throw Error('La reserva privada no coincide con el recibo.');
        const verified=!!plan.vault && custody.getDynamicProperty('warland:cash_checked')===op.id;
        const slots = new Set(), clear = [], serials = new Set();
        let coins = 0, total = 0;
        for (const edit of plan.edits) {
            const {slot, before} = edit;
            if (edit.target !== 'entity' || edit.after !== undefined || !Number.isInteger(slot) ||
                slot < 0 || slot >= CASH_DEPOSIT_SLOTS || slots.has(slot) || !before)
                throw Error('Ranura de depósito inválida.');
            slots.add(slot);
            if (before.type === CASH_COIN && Number.isInteger(before.amount) && before.amount >= 1 && before.amount <= 64) {
                coins += before.amount;
                total += before.amount;
            } else if (before.type === 'warland:warcoins_fisicos' && before.amount === 1 &&
                    /^c[1-9][0-9]*_[01]$/.test(before.serial) && op.inputs.includes(before.serial) &&
                    !serials.has(before.serial) && this.store.get('warland:cash_spent_' + before.serial) === op.id) {
                const [issuer, n] = before.serial.split('_');
                const issued = this.operation(issuer);
                if (!['delivered','committed'].includes(issued?.phase)) throw Error('Falta la emisión original.');
                total += cashAmount(issued.outputs[n].value);
                serials.add(before.serial);
            } else throw Error('Valor de depósito inválido.');
            const actual = snapshot(box.getItem(slot));
            // Only a sealed, private vault can prove that a previous attempt
            // validated all inputs. Empty public slots never prove collection.
            if (actual === undefined && verified) continue;
            if (actual === undefined) throw Error('Consignación '+op.id+' pendiente de revisión.');
            if (!equivalent(actual, before)) throw Error('El contenido del cajero cambió.');
            clear.push(slot);
        }
        if (op.coins !== -coins || serials.size !== op.inputs.length || total !== op.delta)
            throw Error('La consignación no coincide con el recibo.');
        return {op,plan,clear,slots,verified};
    }
    finishDeposit(record, owner, entity, box, snapshot, equivalent, custody) {
        const {op,plan,clear,slots,verified}=this.checkDeposit(record,owner,entity,box,snapshot,equivalent,custody);
        if (plan.vault && !verified) custody.setDynamicProperty('warland:cash_checked',op.id);
        for (const slot of clear) box.setItem(slot);
        for (const slot of slots) if (box.getItem(slot)) throw Error('Quedan monedas en resguardo.');
        this.complete(op);
        record.phase = op.phase;
    }
    supply() { let value = 0, notes = 0; for (const key of this.store.keys())
        if (key.startsWith('warland:cash_op_')) {
            const op = this.read(key);
            for (let i = 0; i < op.outputs.length; i++) {
                const n = this.note(this.serial(op, i));
                if (n) {
                    value += n.value;
                    notes++;
                }
            }
        } return { value, notes }; }
}
