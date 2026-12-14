import { ItemStack } from '@minecraft/server';
import { acceptsEnchant, enchantLabel, equipmentBookLore, rankKey, RIFT_ENCHANTMENTS } from '../core/RiftEnchantments.js';
export { readRiftRank } from '../core/RiftEnchantments.js';
const bookId = 'warland_venue:book_enchantment', bookLevel = 'warland_venue:book_level';
export function readRiftBook(item) {
    if (item?.typeId !== 'minecraft:enchanted_book')
        return;
    const id = item.getDynamicProperty(bookId), rank = item.getDynamicProperty(bookLevel);
    if (typeof id === 'string' && Object.hasOwn(RIFT_ENCHANTMENTS, id) && (rank === 1 || rank === 2))
        return { id: id, rank };
}
export function makeRiftBook(id, rank) {
    if (!Object.hasOwn(RIFT_ENCHANTMENTS, id) || (rank !== 1 && rank !== 2))
        throw Error('Identidad de libro desconocida.');
    const item = new ItemStack('minecraft:enchanted_book'), name = enchantLabel(id, rank);
    item.nameTag = name;
    const detail = equipmentBookLore(id);
    item.setLore(['§7Encantamiento de Warland 3', name, ...(detail ? [{ translate: detail }] : [])]);
    item.setDynamicProperty(bookId, id);
    item.setDynamicProperty(bookLevel, rank);
    return item;
}
// Bedrock returns both strings and translated lines as RawMessage. Preserve their original encoding.
export function anvilLore(item) {
    const plain = item.getLore();
    return item.getRawLore().map((raw, i) => typeof raw.text === 'string' && raw.text === plain[i] ? raw.text : raw);
}
export function applyRiftEnchant(target, id, rank) {
    if (!acceptsEnchant(id, target) || target.amount !== 1)
        throw Error('La pieza no es compatible.');
    const key = rankKey(id), old = target.getDynamicProperty(key);
    if (old !== undefined && (old !== 1 || rank !== 2))
        throw Error('La pieza ya tiene ese nivel o uno superior.');
    const output = target.clone(), lore = anvilLore(output);
    const line = (n) => '§d' + enchantLabel(id, n);
    const previous = old === 1 ? lore.findIndex(l => (typeof l === 'string' ? l : l.text) === line(1)) : -1;
    if (previous >= 0)
        lore[previous] = line(rank);
    else
        lore.push(line(rank));
    output.setLore(lore);
    output.setDynamicProperty(key, rank);
    return output;
}
