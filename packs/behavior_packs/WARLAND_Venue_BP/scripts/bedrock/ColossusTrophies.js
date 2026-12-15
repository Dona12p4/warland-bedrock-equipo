import { ItemStack } from '@minecraft/server';
import { creatures } from '../core/Colossi.js';
import { readBestiaryProgress } from './BestiaryProgress.js';
const property = (kind) => 'warland_venue:trophy_claim_' + kind;
let canDeliver = () => false;
export function bindTrophyDelivery(check) { canDeliver = check; }
export function hasPendingTrophy(p, kind) {
    return p.isValid && Object.hasOwn(creatures, kind) && p.getDynamicProperty(property(kind)) === undefined &&
        (readBestiaryProgress(p).species[kind]?.completed ?? 0) > 0;
}
export function claimTrophy(p, kind) {
    if (!hasPendingTrophy(p, kind))
        return;
    if (!canDeliver(p)) {
        p.sendMessage('[Venue] Termina la operación de inventario antes de reclamar.');
        return;
    }
    const bag = p.getComponent('minecraft:inventory')?.container;
    if (!bag)
        return;
    let slot = 0;
    while (slot < bag.size && bag.getItem(slot))
        slot++;
    if (slot === bag.size) {
        p.sendMessage('[Venue] Libera una casilla. El trofeo sigue en tu Bestiario.');
        return;
    }
    const key = property(kind), item = new ItemStack('warland_venue:trophy_' + kind, 1);
    // Reserve before delivery. An interrupted write must never repeat the reward automatically.
    try {
        p.setDynamicProperty(key, 'reserved:' + slot);
        if (p.getDynamicProperty(key) !== 'reserved:' + slot)
            throw Error('Reserva sin confirmar');
        if (bag.getItem(slot)) {
            p.setDynamicProperty(key);
            return;
        }
        bag.setItem(slot, item);
        if (bag.getItem(slot)?.typeId !== item.typeId)
            throw Error('No se confirmó la entrega');
        p.setDynamicProperty(key, true);
        if (p.getDynamicProperty(key) !== true)
            throw Error('Recibo sin confirmar');
    }
    catch (error) {
        console.warn('[Venue/trofeos] ' + kind + ' · reserva pendiente, casilla ' + slot + ' ' + String(error));
        p.sendMessage('[Venue] Entrega pendiente de revisión. Avisa a un operador.');
        return;
    }
    p.sendMessage('[Venue] Trofeo recibido · ' + creatures[kind].name + '.');
}
