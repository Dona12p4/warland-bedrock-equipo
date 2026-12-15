import { GameMode, ItemStack, system, world } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { CLOAK_BOOKS, HOOK_BOOKS, enchantLabel } from '../core/RiftEnchantments.js';
import { writeConfirmed } from '../core/Persistence.js';
import { canDescribeArmor } from './Forge.js';
import { requireVenueOperator } from './Permissions.js';
import { bookChoices, executeBookChoice, isBookSample, markBookSample, recoverRiftAnvil } from './RiftAnvilTransaction.js';
import { makeRiftBook, readRiftBook } from './RiftBooks.js';
const setting = 'warland_venue:rift_book_trial';
export function bookMode() {
    const mode = world.getDynamicProperty(setting);
    return mode === 'off' || mode === 'samples' ? mode : 'personal';
}
export const bookModeLabel = () => ({ off: 'apagados', samples: 'solo muestras', personal: 'equipo propio' }[bookMode()]);
export function cycleBookMode(p) {
    requireVenueOperator(p);
    writeConfirmed(world, setting, { personal: 'samples', samples: 'off', off: 'personal' }[bookMode()]);
}
const picking = new Set();
const neutral = new Set(['minecraft:stone', 'minecraft:cobblestone', 'minecraft:dirt', 'minecraft:grass_block', 'minecraft:deepslate']);
export function giveBookSamples(p, kit = 'standard') {
    requireVenueOperator(p);
    const bag = p.getComponent('minecraft:inventory')?.container;
    const samples = [];
    const books = kit === 'cloak' ? CLOAK_BOOKS : kit === 'hook' ? HOOK_BOOKS : ['astral_siphon', 'kinetic_leap', 'counter_aegis'];
    for (const id of books) {
        // Three copies allow both application I and fusion for an upgrade to II.
        for (let n = 0; n < 3; n++)
            samples.push(markBookSample(makeRiftBook(id, 1)));
    }
    if (kit !== 'standard') {
        const sample = markBookSample(new ItemStack(kit === 'hook' ? 'warland_venue:molt_hook' : 'warland_meteor:zephyr_cloak'));
        sample.nameTag = kit === 'hook' ? 'Muestra · Gancho de muda' : 'Muestra · Capa de los Céfiros';
        samples.push(sample);
    }
    else
        for (const type of ['wooden_sword', 'leather_boots', 'leather_chestplate']) {
            const piece = markBookSample(new ItemStack('minecraft:' + type));
            piece.nameTag = 'Muestra · ' + ({ wooden_sword: 'Espada', leather_boots: 'Botas', leather_chestplate: 'Pechera' }[type]);
            samples.push(piece);
        }
    if (!bag || bag.emptySlotsCount < samples.length)
        throw Error('Deja ' + samples.length + ' ranuras libres para las muestras.');
    for (const sample of samples)
        if (bag.addItem(sample))
            throw Error('Faltó espacio para las muestras.');
    p.sendMessage('[Libros] Muestras entregadas. Agáchate con un libro y toca piedra o tierra.');
}
async function choose(p, slot) {
    const id = p.id;
    if (picking.has(id))
        return;
    picking.add(id);
    try {
        if (bookMode() === 'off' || p.selectedSlotIndex !== slot || p.getGameMode() === GameMode.Spectator)
            return;
        if (!canDescribeArmor(p))
            throw Error('Termina primero la operación del herrero.');
        const recovered = recoverRiftAnvil(p);
        if (recovered && !recovered.ok)
            throw Error(recovered.message);
        const choices = bookChoices(p, bookMode() === 'samples'), bag = p.getComponent('minecraft:inventory')?.container;
        if (!choices.length)
            throw Error('Lleva en la mochila una pieza compatible o un segundo libro I igual. Usa libros de Warland sin modificaciones.');
        const held = readRiftBook(bag?.getItem(slot));
        if (!bag || !held)
            return;
        const form = new ActionFormData().title('WL / ' + enchantLabel(held.id, held.rank))
            .body('Toca la pieza para encantarla o el segundo libro para fusionarlo. Niveles disponibles: ' + p.level);
        const targets = choices.map(c => {
            const item = bag.getItem(c.targetSlot);
            if (!item)
                throw Error('La selección cambió. Vuelve a elegir.');
            const label = c.kind === 'combine' ? [{ text: enchantLabel(held.id, 1) }] : [{ translate: item.localizationKey }];
            label.push({ text: ' · ranura ' + (c.targetSlot + 1) });
            if (c.kind === 'apply' && item.nameTag)
                label.push({ text: ' · «' + item.nameTag.replace(/[\r\n]+/g, ' ') + '§r»' });
            let action = 'Aplicar ' + enchantLabel(c.id, c.rank);
            if (c.kind === 'combine')
                action = 'Fusionar a nivel II';
            if (c.upgrading)
                action = 'Mejorar ' + enchantLabel(c.id, 1) + ' → II';
            form.button({ rawtext: [...label, { text: '\n' + action + ' · ' + c.levels + ' niveles' }] });
            return label;
        });
        form.button('Cerrar');
        const answer = await form.show(p);
        if (!p.isValid)
            return;
        if (answer.cancelationReason === FormCancelationReason.UserBusy)
            throw Error('Cierra la otra ventana y vuelve a tocar el bloque.');
        if (answer.canceled || answer.selection === undefined)
            return;
        const choice = choices[answer.selection];
        if (!choice)
            return;
        if (bookMode() === 'off' || !canDescribeArmor(p) || p.getGameMode() === GameMode.Spectator)
            throw Error('Operación suspendida.');
        const result = executeBookChoice(p, choice, bookMode() === 'samples');
        if (result.ok && choice.kind === 'apply') {
            p.sendMessage({ rawtext: [{ text: '[Libros] ' + enchantLabel(choice.id, choice.rank) + ' aplicado a ' }, ...targets[answer.selection],
                    { text: '. Coste: ' + choice.levels + ' niveles.' }] });
        }
        else
            p.sendMessage('[Libros] ' + result.message);
    }
    catch (error) {
        if (p.isValid)
            p.sendMessage('[Libros] ' + (error instanceof Error ? error.message : String(error)));
    }
    finally {
        picking.delete(id);
    }
}
export function openHeldRiftBook(p) {
    if (bookMode() === 'off')
        throw Error('Los libros de Warland están apagados.');
    const held = p.getComponent('minecraft:inventory')?.container?.getItem(p.selectedSlotIndex);
    if (!readRiftBook(held))
        throw Error('Sostén un libro de Warland.');
    return choose(p, p.selectedSlotIndex);
}
export function registerTrialBooks() {
    world.beforeEvents.playerInteractWithBlock.subscribe(e => {
        if (e.cancel || !e.player.isSneaking || !neutral.has(e.block.typeId) || bookMode() === 'off' || !readRiftBook(e.itemStack))
            return;
        const p = e.player, slot = p.selectedSlotIndex, sample = isBookSample(e.itemStack);
        e.cancel = true;
        if (e.isFirstEvent)
            system.run(() => {
                if (!p.isValid)
                    return;
                if (bookMode() !== 'samples' || sample)
                    void choose(p, slot);
                else
                    p.sendMessage('[Libros] Este lote admite solo las muestras de Desarrollo.');
            });
    });
}
