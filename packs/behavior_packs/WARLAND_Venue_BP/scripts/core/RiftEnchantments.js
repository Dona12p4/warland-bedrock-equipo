import { ELYTRA, ZEPHYR, ZEPHYR_MARK } from '../config/Zephyr.js';
import { FORGE_RECIPES, ASSEMBLY_RECIPES } from '../equipment/ForgePlan.js';
export const RIFT_ENCHANTMENTS = {
    astral_siphon: 'Sifón Astral',
    kinetic_leap: 'Impulso Cinético',
    counter_aegis: 'Égida de Contraataque',
    hook_reach: 'Alcance de fibra',
    hook_reel: 'Carrete veloz',
    zephyr_current: 'Corriente sostenida',
    zephyr_burst: 'Segunda ráfaga',
};
export const ENCHANT_COST = { apply: [5, 10], merge: 6 };
export const rankKey = (id) => 'warland_venue:' + id;
export const HOOK_BOOKS = ['hook_reach', 'hook_reel'];
export const CLOAK_BOOKS = ['zephyr_current', 'zephyr_burst'];
// Only these three were issued with two lines of lore in older seasons.
const oldBooks = new Set(['astral_siphon','kinetic_leap','counter_aegis']);
export const hadShortLore = id => oldBooks.has(id);
const equipmentBooks = new Set([...oldBooks, ...HOOK_BOOKS, ...CLOAK_BOOKS]);
export const equipmentBookLore = (id) => equipmentBooks.has(id) ? 'warland_venue.book.' + id : undefined;
export const enchantLabel = (id, rank) => RIFT_ENCHANTMENTS[id] + ' ' + (rank === 1 ? 'I' : 'II');
const venueEquipment = new Set([...Object.values(FORGE_RECIPES), ...Object.values(ASSEMBLY_RECIPES)].map(r => r.outputId));
const siphonWeapons = new Set([FORGE_RECIPES.spear.outputId, FORGE_RECIPES.scythe.outputId, FORGE_RECIPES.bow.outputId,
    FORGE_RECIPES.telluric_hammer.outputId, ASSEMBLY_RECIPES.chitin_staff.outputId, ASSEMBLY_RECIPES.daggers.outputId]);
export const isRiftRepairable = (typeId) => venueEquipment.has(typeId);
export function isZephyrWing(item) {
    return item.typeId === ELYTRA && item.getDynamicProperty(ZEPHYR_MARK) === true;
}
export function acceptsEnchant(id, target) {
    const typeId = typeof target === 'string' ? target : target.typeId;
    if (id === 'zephyr_current' || id === 'zephyr_burst')
        return typeId === ZEPHYR.cloak || (typeof target !== 'string' && isZephyrWing(target));
    if (id === 'hook_reach' || id === 'hook_reel')
        return typeId === 'warland_venue:molt_hook';
    if (id === 'astral_siphon')
        return siphonWeapons.has(typeId) || typeId === 'minecraft:bow' ||
            /^minecraft:(wooden|stone|copper|iron|golden|diamond|netherite)_(sword|axe)$/.test(typeId);
    const suffix = id === 'kinetic_leap' ? 'boots' : 'chestplate';
    return typeId.endsWith('_' + suffix) && (venueEquipment.has(typeId) ||
        /^minecraft:(leather|chainmail|copper|iron|golden|diamond|netherite)_/.test(typeId) && typeId.split('_').length === 2);
}
export function readRiftRank(item, id) {
    if (!item || !acceptsEnchant(id, item))
        return 0;
    const value = item.getDynamicProperty(rankKey(id));
    return value === 1 || value === 2 ? value : 0;
}
