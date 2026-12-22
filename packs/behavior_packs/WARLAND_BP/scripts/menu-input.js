import {world, system} from '@minecraft/server';

export const MENU_USE_ITEMS = new Set(['warland:administracion', 'warland:menu', 'warland:misiones', 'warland:territorios', 'warland:corazones']);

// A genuine item-use component gives air/touch use without pretending to be food.
// All input paths share a short debounce: one press must open only one form.
export function registerMenuInput(open, onLeave) {
    const recent = new Map(), pending = new Map();
    function use(player, item) {
        if (!player || !MENU_USE_ITEMS.has(item?.typeId)) return false;
        const id = player.id, tick = system.currentTick;
        if (pending.has(id) || tick - (recent.get(id) ?? -Infinity) < 8) return true;
        recent.set(id, tick);
        const token = {};
        pending.set(id, token);
        system.run(() => {
            if (pending.get(id) !== token) return;
            pending.delete(id);
            if (player.isValid) void open(player);
        });
        return true;
    }
    system.beforeEvents.startup.subscribe(({itemComponentRegistry}) => {
        itemComponentRegistry.registerCustomComponent('warland:menu_use', {
            onUse: e => { use(e.source, e.itemStack); },
            onUseOn: e => { use(e.source, e.itemStack); },
        });
    });
    // Protected areas cancel the underlying item action. Opening this read-only
    // menu still needs the BEFORE notification; never undo another guard's cancel.
    world.beforeEvents.itemUse.subscribe(e => { use(e.source, e.itemStack); });
    world.afterEvents.itemUse.subscribe(e => { use(e.source, e.itemStack); });
    world.beforeEvents.playerInteractWithBlock.subscribe(e => {
        if (use(e.player, e.itemStack)) e.cancel = true;
    });
    world.beforeEvents.playerInteractWithEntity.subscribe(e => {
        if (e.target.typeId === 'warland:cajero') return;
        if (use(e.player, e.itemStack)) e.cancel = true;
    });
    world.beforeEvents.playerLeave.subscribe(({player}) => {
        recent.delete(player.id); pending.delete(player.id);
        onLeave?.(player.id);
    });
}
