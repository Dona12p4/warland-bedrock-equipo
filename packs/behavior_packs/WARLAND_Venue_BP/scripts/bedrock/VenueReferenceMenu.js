import { system } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { equipmentGuide } from '../config/EquipmentGuide.js';
import { recentVenueEventsText } from './RecentVenueEvents.js';
const nextTick = () => new Promise(done => system.run(done));
export async function openRecentVenueEvents(p) {
    if (!p.isValid)
        return;
    await new ActionFormData().title('WL / Historial de eventos').body(recentVenueEventsText()).button('Cerrar').show(p);
}
export async function openEquipmentGuide(p) {
    if (!p.isValid)
        return;
    const guide = new ActionFormData().title('WL / Guía de equipo').body('Elige un grupo para consultar sus usos y efectos.');
    for (const section of equipmentGuide)
        guide.button(section.title);
    const choice = await guide.button('Cerrar').show(p);
    if (!p.isValid || choice.canceled || choice.selection === undefined)
        return;
    const section = equipmentGuide[choice.selection];
    if (!section)
        return;
    for (;;) {
        await nextTick();
        if (!p.isValid)
            return;
        const menu = new ActionFormData().title('WL / ' + section.title).body('Elige qué consultar.');
        for (const item of section.entries)
            menu.button(item.title);
        const selection = await menu.button('Cerrar').show(p);
        if (!p.isValid || selection.canceled || selection.selection === undefined)
            return;
        const item = section.entries[selection.selection];
        if (!item)
            return;
        await nextTick();
        if (!p.isValid)
            return;
        const detail = await new ActionFormData().title('WL / ' + item.title).body(item.body).button('Volver').button('Cerrar').show(p);
        if (detail.canceled || detail.selection !== 0)
            return;
    }
}
