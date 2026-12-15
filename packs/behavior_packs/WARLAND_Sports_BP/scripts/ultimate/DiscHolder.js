import { EquipmentSlot } from "@minecraft/server";
const DISC_ITEMS = new Set(["warland:frisbee", "warland:frisbee_red", "warland:frisbee_white", "warland:frisbee_gold"]);
export const DISC_POSSESSION = "warland:ultimate_possession";
/** Undefined means the inventory is unavailable, not that the player lost possession. */
export function hasAnyDisc(player, possession) {
    const slot = discSlot(player, possession);
    return slot === undefined ? undefined : slot >= 0;
}
export function discSlot(player, possession) {
    try {
        const container = player.getComponent("minecraft:inventory")?.container;
        if (!container)
            return undefined;
        for (let slot = 0; slot < container.size; slot++) {
            const item = container.getItem(slot);
            if (item && DISC_ITEMS.has(item.typeId) && (!possession || item.getDynamicProperty(DISC_POSSESSION) === possession))
                return slot;
        }
        return -1;
    }
    catch {
        return undefined;
    }
}
export function hasDiscSpace(player) {
    try {
        const container = player.getComponent("minecraft:inventory")?.container;
        if (!container)
            return false;
        for (let slot = 0; slot < container.size; slot++)
            if (!container.getItem(slot))
                return true;
    }
    catch { }
    return false;
}
/** Approximation until matches track the live disc independently of inventory items. */
export function hasSelectedDisc(player) {
    const item = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex)
        ?? player.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand);
    return !!item && DISC_ITEMS.has(item.typeId);
}
export function selectedDiscState(player) {
    try {
        const inventory = player.getComponent("minecraft:inventory")?.container;
        if (!inventory)
            return undefined;
        return DISC_ITEMS.has(inventory.getItem(player.selectedSlotIndex)?.typeId ?? "");
    }
    catch {
        return undefined;
    }
}
