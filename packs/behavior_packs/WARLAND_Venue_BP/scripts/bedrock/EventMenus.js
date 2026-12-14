import { speciesLabels } from '../core/EventSchedule.js';
import { world } from '@minecraft/server';
import { ActionFormData, ModalFormData, MessageFormData } from '@minecraft/server-ui';
import { showForm } from './Forms.js';
import { requireVenueOperator } from './Permissions.js';
import { eventSettings } from './EventSettings.js';
import { scheduleSummary, updateSchedule, requestSmithSearch, cancelSmithSearch, eventSearchBusy } from './EventSchedule.js';
import { shortSmithVisit, closeSmithPreview, smithBusy, smithCampStatus } from './SmithPreview.js';
import { forgeRecoveryReport, retryForgeRecovery, armForgeRecoveryTest } from './Forge.js';
const species = ['biome', 'geode_colossus', 'astral_centipede', 'coastal_crab', 'golden_owl', 'gorilla'];
const settingsFields = [
    ['meteorAuto', 'meteorHours'],
    ['smithAuto', 'visits', 'smithMode', 'smithHours', 'smithMeteors', 'smithMinutes'],
    ['colossiAuto', 'colossiHours', 'colossiSpecies'],
    ['riftAuto', 'riftHours', 'nextRift']
];
export async function programmingMenu(p, back) {
    requireVenueOperator(p);
    for (;;) {
        const r = await showForm(p, new ActionFormData().title('Programación de eventos').body(scheduleSummary())
            .button('Meteorito').button('Herrero').button('Colosos errantes').button('Grietas del Vacío').button(back ? 'Volver' : 'Cerrar'));
        if (!r || r.canceled || r.selection === undefined)
            return;
        requireVenueOperator(p);
        if (r.selection === 4)
            return back?.();
        await editSchedule(p, r.selection);
    }
}
async function editSchedule(p, selection) {
    const keys = settingsFields[selection];
    if (!keys)
        return;
    const s = eventSettings();
    const form = new ModalFormData();
    if (selection === 0)
        form.title('Programación · Meteorito').toggle('Aparición automática', { defaultValue: s.meteorAuto }).textField('Intervalo entre intentos (1–720 horas)', '168', { defaultValue: String(s.meteorHours) });
    else if (selection === 1)
        form.title('Programación · Herrero').toggle('Visitas del herrero (respaldo manual si OFF)', { defaultValue: s.visits }).toggle('Aparición automática', { defaultValue: s.smithAuto }).dropdown('Disparador', ['Intervalo de horas', 'Cantidad de meteoritos completados'], { defaultValueIndex: s.smithMode === 'hours' ? 0 : 1 }).textField('Intervalo de horas (1–720)', '48', { defaultValue: String(s.smithHours) }).textField('Meteoritos por visita (1–20)', '3', { defaultValue: String(s.smithMeteors) }).textField('Estancia (30–45 minutos)', '35', { defaultValue: String(s.smithMinutes) });
    else if (selection === 2)
        form.title('Programación · Colosos').toggle('Aparición automática', { defaultValue: s.colossiAuto })
            .textField('Intervalo (1–720 horas)', '24', { defaultValue: String(s.colossiHours) })
            .dropdown('Criatura (Geoda en sabana, Ciempiés en desierto, Crustáceo en costa, Búho en cumbres)', species.map(k => speciesLabels[k]), { defaultValueIndex: species.indexOf(s.colossiSpecies) });
    else
        form.title('Programación · Grietas del Vacío').toggle('Aparición automática', { defaultValue: s.riftAuto })
            .textField('Intervalo entre intentos (1–720 horas)', '24', { defaultValue: String(s.riftHours) })
            .toggle('Ensayar el próximo intento en 1 minuto', { defaultValue: false });
    const a = await showForm(p, form);
    if (!a || a.canceled || !a.formValues)
        return;
    requireVenueOperator(p);
    if (keys.some(key => eventSettings()[key] !== s[key]))
        throw Error('[Venue] La programación cambió mientras editabas. Abre el menú de nuevo.');
    const values = a.formValues;
    if (selection === 0)
        updateSchedule(p, { meteorAuto: values[0] === true, meteorHours: Number(values[1]) });
    else if (selection === 1)
        updateSchedule(p, { visits: values[0] === true, smithAuto: values[1] === true, smithMode: values[2] === 0 ? 'hours' : 'meteors', smithHours: Number(values[3]), smithMeteors: Number(values[4]), smithMinutes: Number(values[5]) });
    else if (selection === 3)
        updateSchedule(p, { riftAuto: values[0] === true, riftHours: Number(values[1]) }, values[2] === true);
    else {
        const selected = species[Number(values[2])];
        if (!selected)
            throw Error('[Venue] Selecciona una criatura.');
        updateSchedule(p, { colossiAuto: values[0] === true, colossiHours: Number(values[1]), colossiSpecies: selected });
    }
}
export async function smithEventMenu(p, v) {
    requireVenueOperator(p);
    const r = await showForm(p, new ActionFormData().title('Visitas y recuperación del Herrero').body(smithCampStatus() + (eventSearchBusy() ? ' · buscando un claro' : ''))
        .button('Visita corta delante de mí · 3 min').button('Buscar visita aleatoria · 200–800 bloques').button('Cancelar búsqueda / retirar visita').button('Programación de eventos').button('Revisar forjas pendientes').button('Ensayo de recuperación · mis muestras').button('Cerrar'));
    if (!r || r.canceled)
        return;
    requireVenueOperator(p);
    if (r.selection === 0) {
        if (v.state.event || v.isSearching() || eventSearchBusy())
            throw Error('[Venue] Termina el evento o búsqueda actual.');
        await shortSmithVisit(p, v.state.settings.exclusions);
    }
    if (r.selection === 1)
        await requestSmithSearch(p, v);
    if (r.selection === 2) {
        cancelSmithSearch();
        if (smithBusy())
            closeSmithPreview(p);
    }
    if (r.selection === 3)
        await programmingMenu(p);
    if (r.selection === 4)
        await recoveryMenu(p);
    if (r.selection === 5) {
        const a = await showForm(p, new MessageFormData().title('Ensayo con muestras').body('La próxima compra de muestra se pausará después de cobrar una ranura. No uses objetos propios. Reconecta para recuperar, o usa Revisar forjas. La prueba ocupa un cupo solo si termina la compra.').button1('Cancelar').button2('Armar ensayo'));
        if (a && !a.canceled && a.selection === 1)
            armForgeRecoveryTest(p);
    }
}
async function recoveryMenu(p) {
    requireVenueOperator(p);
    const players = world.getAllPlayers();
    const f = new ActionFormData().title('Revisar forjas · jugadores conectados').body('Solo se reintentan estados conocidos. No se borran recibos ni se devuelven objetos a ciegas.');
    for (const target of players)
        f.button(target.name);
    f.button('Cerrar');
    const r = await showForm(p, f);
    if (!r || r.canceled || r.selection === undefined)
        return;
    requireVenueOperator(p);
    const target = players[r.selection];
    if (!target?.isValid)
        return;
    const report = forgeRecoveryReport(target);
    const a = await showForm(p, new MessageFormData().title('Recuperación de forja').body(report).button1('Cerrar').button2('Reintentar estados conocidos'));
    if (a && !a.canceled && a.selection === 1) {
        requireVenueOperator(p);
        if (!target.isValid || forgeRecoveryReport(target) !== report)
            throw Error('[Venue] El inventario/recibo cambió. Revisa de nuevo.');
        retryForgeRecovery(p, target);
    }
}
