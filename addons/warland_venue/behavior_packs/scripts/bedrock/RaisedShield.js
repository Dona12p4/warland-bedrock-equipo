import { EquipmentSlot } from '@minecraft/server';
export function facingRaisedShield(player, source) {
    if (!player.isSneaking || player.getItemCooldown('shield') > 0)
        return false;
    const eq = player.getComponent('minecraft:equippable');
    if (!eq || ![EquipmentSlot.Offhand, EquipmentSlot.Mainhand].some(slot => eq.getEquipment(slot)?.typeId === 'minecraft:shield'))
        return false;
    const p = player.location, look = player.getViewDirection();
    return (source.x - p.x) * look.x + (source.z - p.z) * look.z >= 0;
}
