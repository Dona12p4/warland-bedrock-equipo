import { ActionFormData } from '@minecraft/server-ui';
import { RIFT_ENCHANTMENTS, rankKey } from '../core/RiftEnchantments.js';
import { showForm } from './Forms.js';
import { requireVenueOperator } from './Permissions.js';
import { bookModeLabel, giveBookSamples, openHeldRiftBook, cycleBookMode } from './RiftBookTrial.js';
import { isBookSample } from './RiftAnvilTransaction.js';
function inspectHeld(p) {
    const item = p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex);
    if (!item)
        throw Error('Sostén la pieza que quieres inspeccionar.');
    const enchants = item.getComponent('minecraft:enchantable')?.getEnchantments().map(e => e.type.id + ' ' + e.level);
    const ranks = Object.entries(RIFT_ENCHANTMENTS).flatMap(([id, label]) => {
        const rank = item.getDynamicProperty(rankKey(id));
        return rank === undefined ? [] : [label + ' ' + rank];
    });
    p.sendMessage('[Libros] ' + (item.nameTag ?? item.typeId) + ' · marca de muestra ' + (isBookSample(item) ? 'presente' : 'ausente') +
        '\nRangos: ' + (ranks.join(', ') || 'ninguno') + ' · Vanilla: ' + (enchants?.join(', ') || 'ninguno') +
        '\nDesgaste: ' + (item.getComponent('minecraft:durability')?.damage ?? 0) + ' · Descripción: ' + (item.getLore().join(' / ') || 'vacía'));
}
export async function riftTrialMenu(p) {
    requireVenueOperator(p);
    const form = new ActionFormData().title('WL / Libros de Warland').body('Para aplicar o fusionar un libro, agáchate y toca piedra o tierra. Lleva la pieza en la mochila.')
        .button('Recibir muestras de libros y equipo').button('Inspeccionar la pieza en mano')
        .button('Abrir el libro en mano').button('Cambiar modo · ' + bookModeLabel())
        .button('Recibir gancho y libros de muestra').button('Recibir capa y libros de muestra').button('Cerrar');
    const answer = await showForm(p, form);
    if (answer?.selection === undefined || answer.canceled)
        return;
    requireVenueOperator(p);
    switch (answer.selection) {
        case 0:
            giveBookSamples(p);
            break;
        case 1:
            inspectHeld(p);
            break;
        case 2:
            await openHeldRiftBook(p);
            break;
        case 3:
            cycleBookMode(p);
            p.sendMessage('[Libros] Modo: ' + bookModeLabel() + '.');
            break;
        case 4:
            giveBookSamples(p, 'hook');
            break;
        case 5:
            giveBookSamples(p, 'cloak');
            break;
    }
}
