import { UI } from "../config/Interface.js";
import { ItemStack, EnchantmentTypes } from "@minecraft/server";
import { IDS } from "../config/Constants.js";
const MARKER = UI.sampleMarker;
// Solo crea muestras nuevas en ranuras libres. Nunca modifica pertenencias existentes,
// restaura copias del inventario ni mata al jugador. No es custodia regional de producción.
export function giveSamples(player) {
    const container = player.getComponent('minecraft:inventory')?.container;
    if (!container || container.emptySlotsCount < 4)
        throw Error(UI.fourSlots);
    if (player.getDynamicProperty('warland_venue:samples_issued'))
        throw Error(UI.alreadyIssued);
    const specs = [{ id: IDS.fragment, n: 16, keep: true }, { id: 'minecraft:diamond_pickaxe', n: 1, keep: true },
        { id: 'minecraft:diamond_helmet', n: 1, keep: true }, { id: 'minecraft:cobblestone', n: 8, keep: false }];
    const stacks = specs.map((s, i) => {
        const item = new ItemStack(s.id, s.n);
        item.keepOnDeath = s.keep;
        item.nameTag = `Ensayo Venue ${i + 1}${s.keep ? ' · conservar' : ' · control'}`;
        item.setLore([MARKER, `Muestra ${i + 1} · ${s.keep ? 'keepOnDeath=true' : 'keepOnDeath=false'}`]);
        if (s.id === 'minecraft:diamond_pickaxe') {
            const durability = item.getComponent('minecraft:durability');
            if (durability)
                durability.damage = 17;
            const enchantable = item.getComponent('minecraft:enchantable'), unbreaking = EnchantmentTypes.get('unbreaking');
            if (enchantable && unbreaking)
                enchantable.addEnchantment({ type: unbreaking, level: 2 });
        }
        return item;
    });
    // Marcar antes de entregar: si ocurre un fallo parcial, no repetir ni inventar entregas.
    player.setDynamicProperty('warland_venue:samples_issued', true);
    for (const item of stacks)
        if (container.addItem(item))
            throw Error(UI.partialSamples);
    player.sendMessage(UI.samplesIssued);
}
export function sampleReport(player) {
    const container = player.getComponent('minecraft:inventory')?.container;
    const lines = [UI.reportHeader];
    for (let i = 0; i < (container?.size ?? 0); i++) {
        const item = container.getItem(i);
        if (!item?.getLore().includes(MARKER))
            continue;
        lines.push(`${item.nameTag}: ${item.typeId} ×${item.amount}, conservar=${item.keepOnDeath}, desgaste=${item.getComponent('minecraft:durability')?.damage ?? '-'}`);
    }
    return lines.join('\n');
}
export function releaseHeldSample(player) {
    const c = player.getComponent('minecraft:inventory')?.container, slot = player.selectedSlotIndex, item = c?.getItem(slot);
    if (!item?.getLore().includes(MARKER))
        throw Error(UI.holdSample);
    item.keepOnDeath = false;
    c.setItem(slot, item);
    player.sendMessage(UI.sampleReleased);
}
