import { system } from '@minecraft/server';
import { ActionFormData, FormCancelationReason, uiManager } from '@minecraft/server-ui';
import { enchantLabel } from '../core/RiftEnchantments.js';
import { claimRiftLoot, inspectRiftLoot } from './RiftLoot.js';
const titles = { altar: 'Cofre Astral Sellado', provisions: 'Cofre de provisiones', materials: 'Cofre de materiales' };
const labels = {
    'warland_meteor:astral_repair_core': ['Núcleo de Reparación Astral', 'items/warland_meteor_astral_repair_core'],
    'minecraft:amethyst_shard': ['Fragmento de amatista', 'items/amethyst_shard'],
    'minecraft:echo_shard': ['Fragmento de eco', 'items/echo_shard'],
    'minecraft:wither_rose': ['Rosa de Wither', 'blocks/flower_wither_rose'],
    'minecraft:blaze_powder': ['Polvo de blaze', 'items/blaze_powder'],
    'minecraft:bread': ['Pan', 'items/bread'],
    'minecraft:cooked_beef': ['Filete cocinado', 'items/beef_cooked'],
    'minecraft:golden_apple': ['Manzana de oro', 'items/apple_golden'],
    'minecraft:arrow': ['Flecha', 'items/arrow'],
    'minecraft:emerald': ['Esmeralda', 'items/emerald'],
    'minecraft:gold_ingot': ['Lingote de oro', 'items/gold_ingot'],
    'minecraft:enchanted_book': ['Libro encantado', 'items/book_enchanted'],
};
const enchants = { protection: 'Protección', unbreaking: 'Irrompibilidad', sharpness: 'Filo', power: 'Poder', looting: 'Botín' };
function describe(drop) {
    const [label, path] = labels[drop.type] ?? [drop.type, ''];
    let name = label;
    if (drop.book)
        name = enchantLabel(drop.book, 1);
    if (drop.vanilla) {
        const { id, level } = drop.vanilla;
        name = (enchants[id] ?? id) + ' ' + (['', 'I', 'II', 'III', 'IV', 'V'][level] ?? level);
    }
    return { label: name + ' ×' + drop.quantity, icon: drop.book ? 'textures/ui/warland_venue/events/' + drop.book : path ? 'textures/' + path : undefined };
}
const sessions = new Map();
function chestSound(p, sound) {
    try {
        p.playSound(sound, { volume: .6 });
    }
    catch { /* The inventory remains usable without audio. */ }
}
export function forgetRiftChest(playerId) { sessions.delete(playerId); }
export function closeRiftChest(p) {
    if (sessions.delete(p.id) && p.isValid)
        uiManager.closeAllForms(p);
}
// A late response belongs only to the chest, player and visit that opened it.
export async function openRiftChest(p, eventId, source, canUse) {
    const id = p.id, token = Symbol();
    if (sessions.has(id) || !canUse())
        return;
    sessions.set(id, token);
    const current = () => sessions.get(id) === token && p.isValid && canUse();
    let notice = '', busy = 0;
    try {
        chestSound(p, 'random.chestopen');
        while (current()) {
            const view = inspectRiftLoot(p, eventId, source);
            if (view.status === 'retry') {
                p.sendMessage('[Grieta] ' + view.message);
                break;
            }
            const rows = view.status === 'ready' ? view.rows : [];
            const free = p.getComponent('minecraft:inventory')?.container?.emptySlotsCount;
            const hint = notice || (rows.length ? 'Toca una pila para recogerla.' : 'Ya recogiste todo el botín de este cofre.');
            const deadline = rows.length ? '\nAl cerrar la grieta se pierde lo que dejes en el cofre.' : '';
            const form = new ActionFormData().title('WL / ' + titles[source]).body(hint + deadline +
                (free === undefined ? '' : '\nEspacios libres en tu mochila: ' + free));
            for (const { drop } of rows) {
                const item = describe(drop);
                form.button(item.label, item.icon);
            }
            if (rows.length > 1)
                form.button('Recoger todo');
            form.button('Cerrar');
            const answer = await form.show(p);
            if (!current())
                break;
            if (answer.cancelationReason === FormCancelationReason.UserBusy) {
                if (++busy > 5) {
                    p.sendMessage('[Grieta] Cierra la ventana actual y vuelve a tocar el cofre.');
                    break;
                }
                await new Promise(resolve => system.runTimeout(resolve, 4));
                continue;
            }
            if (answer.canceled || answer.selection === undefined)
                break;
            busy = 0;
            const selected = rows[answer.selection], all = rows.length > 1 && answer.selection === rows.length;
            if (!selected && !all)
                break;
            const result = claimRiftLoot(p, eventId, source, selected?.index);
            if (result.status === 'delivered') {
                const items = (selected ? [selected] : rows).map(r => describe(r.drop).label).join(', ');
                notice = 'Recogiste ' + items + '.';
                if (all || rows.length === 1) {
                    p.sendMessage('[Grieta] ' + notice);
                    break;
                }
            }
            else if (result.status === 'full') {
                notice = 'Falta espacio. Puedes elegir otra pila o cerrar el cofre y volver.';
            }
            else {
                notice = result.message;
                if (result.status === 'retry') {
                    p.sendMessage('[Grieta] ' + notice);
                    break;
                }
            }
        }
    }
    catch (error) {
        if (p.isValid) {
            console.warn('[Venue/grieta/cofre] ' + error);
            p.sendMessage('[Grieta] No se pudo mostrar el cofre. Vuelve a tocarlo.');
        }
    }
    finally {
        if (sessions.get(id) === token) {
            sessions.delete(id);
            if (p.isValid)
                chestSound(p, 'random.chestclosed');
        }
    }
}
