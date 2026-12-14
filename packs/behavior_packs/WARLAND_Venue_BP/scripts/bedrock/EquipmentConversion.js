import { canonical, ForgeError, proportionalDamage } from '../equipment/ForgePlan.js';
export function snapshot(item) {
    if (!item)
        return null;
    const durability = item.getComponent('minecraft:durability');
    const enchants = item.getComponent('minecraft:enchantable')?.getEnchantments().map(e => ({ id: e.type.id, level: e.level })).sort((a, b) => a.id.localeCompare(b.id)) ?? [];
    const properties = Object.fromEntries(item.getDynamicPropertyIds().sort().map(k => [k, item.getDynamicProperty(k)]));
    return { typeId: item.typeId, amount: item.amount, metadata: {
            name: item.nameTag ?? null, lore: item.getRawLore(), keep: item.keepOnDeath, lock: item.lockMode,
            canDestroy: item.getCanDestroy().sort(), canPlaceOn: item.getCanPlaceOn().sort(), properties, enchants,
            durability: durability ? { damage: durability.damage, max: durability.maxDurability, unbreakable: durability.unbreakable } : null,
        } };
}
export function copyEquipmentData(base, output, wearPolicy = 'proportional') {
    // Otros componentes mutables no tienen serialización garantizada para estas dos piezas.
    if (base.getComponent('minecraft:dyeable') || base.getRawLore().some(x => canonical(x).includes('WV-IP:')))
        throw new ForgeError('metadata');
    const before = snapshot(base);
    try {
        output.nameTag = base.nameTag;
        output.setLore(base.getRawLore());
        output.keepOnDeath = base.keepOnDeath;
        output.lockMode = base.lockMode;
        output.setCanDestroy(base.getCanDestroy());
        output.setCanPlaceOn(base.getCanPlaceOn());
        for (const key of base.getDynamicPropertyIds())
            output.setDynamicProperty(key, base.getDynamicProperty(key));
        const source = base.getComponent('minecraft:durability'), target = output.getComponent('minecraft:durability');
        if (!source || !target)
            throw new ForgeError('incompatible');
        if (wearPolicy === 'keepDamage' && source.damage > target.maxDurability)
            throw new ForgeError('incompatible');
        target.damage = wearPolicy === 'keepDamage' ? source.damage : proportionalDamage(source.damage, source.maxDurability, target.maxDurability);
        target.unbreakable = source.unbreakable;
        const enchants = base.getComponent('minecraft:enchantable')?.getEnchantments() ?? [];
        const enchantable = output.getComponent('minecraft:enchantable');
        if (enchants.length && !enchantable)
            throw new ForgeError('incompatible');
        for (const enchant of enchants) {
            if (!enchantable.canAddEnchantment(enchant))
                throw new ForgeError('incompatible');
            enchantable.addEnchantment(enchant);
        }
        const after = snapshot(output);
        const expected = { ...before.metadata, durability: { damage: target.damage, max: target.maxDurability, unbreakable: source.unbreakable } };
        if (canonical(expected) !== canonical(after.metadata))
            throw new ForgeError('metadata');
    }
    catch (error) {
        if (error instanceof ForgeError)
            throw error;
        throw new ForgeError('metadata');
    }
    return output;
}
