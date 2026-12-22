import { speciesLabels } from '../core/EventSchedule.js';
import { world } from '@minecraft/server';
import { ActionFormData, ModalFormData } from '@minecraft/server-ui';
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
        const r = await showForm(p, new ActionFormData().title('WL / Programación de eventos').body(scheduleSummary())
            .button('Meteorito').button('Herrero').button('Colosos errantes').button('Grietas del Vacío').button(back ? 'Volver' : 'Cerrar'));
        if (!r || r.canceled || r.selection === undefined)
            return;
        requireVenueOperator(p);
        if (r.selection === 4)
            return back?.();
        await editSchedule(p, r.selection);
    }
}
// Changes stay local to this player until Save. The clock can also be
// edited by another operator while the player is choosing a value.
const clockArt = 'textures/ui/bitacora/';
const clockPages = ['Meteorito', 'Herrero', 'Colosos errantes', 'Grietas del Vacío'];
const hours = ['Intervalo en horas', 1, 720];
const scheduleRows = [
    [['Aparición automática'], hours],
    [['Visitas del herrero'], ['Aparición automática'], ['Disparador', ['Horas', 'Meteoritos']], hours,
     ['Meteoritos por visita', 1, 20], ['Estancia en minutos', 30, 45]],
    [['Aparición automática'], hours, ['Criatura', species.map(k => speciesLabels[k])]],
    [['Aparición automática'], hours, ['Ensayo en 1 minuto']]
];
async function editSchedule(p, selection) {
    const keys = settingsFields[selection], rows = scheduleRows[selection];
    if (!rows || !keys) return;
    requireVenueOperator(p);
    const s = {...eventSettings()};
    const values = selection === 0 ? [s.meteorAuto, s.meteorHours]
        : selection === 1 ? [s.visits, s.smithAuto, s.smithMode === 'hours' ? 0 : 1, s.smithHours, s.smithMeteors, s.smithMinutes]
        : selection === 2 ? [s.colossiAuto, s.colossiHours, species.indexOf(s.colossiSpecies)]
        : [s.riftAuto, s.riftHours, false];
    const validate = () => {
        requireVenueOperator(p);
        const current = eventSettings();
        if (keys.some(key => current[key] !== s[key]))
            throw Error('[Venue] La programación cambió mientras editabas. Abre el menú de nuevo.');
    };
    const help = ['Elige la frecuencia de los intentos.',
        'Con las visitas apagadas solo queda el respaldo manual.',
        'El hábitat debe estar a 256 bloques o más de todos los jugadores.',
        'El ensayo se programa al guardar.'][selection];
    let warning = '';
    for (;;) {
        validate();
        const form = new ActionFormData().title('WL / Programación · ' + clockPages[selection]).body(warning || help);
        warning = '';
        rows.forEach(([label, choice], i) => {
            const value = choice === undefined ? (values[i] ? '§aSí' : '§7No')
                : Array.isArray(choice) ? choice[values[i]] : values[i];
            form.button(label + ' · ' + value, clockArt + (choice === undefined ? 'quest' : Array.isArray(choice) ? 'next' : 'clock'));
        });
        const r = await showForm(p, form.button('Guardar', clockArt+'craft').button('Cancelar', clockArt+'back'));
        if (!r || r.canceled || !Number.isInteger(r.selection)) return;
        validate();
        const i = r.selection;
        if (i === rows.length) break;
        if (!rows[i]) return;
        const [label, choice, limit] = rows[i];
        if (choice === undefined) {
            values[i] = !values[i];
        } else if (Array.isArray(choice)) {
            const list = new ActionFormData().title('WL / ' + label).body('Elige una opción');
            choice.forEach((text, n) => list.button(text, clockArt + (n === values[i] ? 'quest' : 'next')));
            const pick = await showForm(p, list.button('Volver', clockArt+'back'));
            if (!pick || pick.canceled) return;
            if (Number.isInteger(pick.selection) && choice[pick.selection]) values[i] = pick.selection;
        } else {
            const prompt = label + ' · ' + choice + '–' + limit;
            const value = await showForm(p, new ModalFormData().title('WL_VALUE|' + prompt)
                .textField(prompt, String(values[i]), { defaultValue: String(values[i]) }).submitButton('Aplicar'));
            if (!value || value.canceled || !value.formValues) return;
            const next = Number(String(value.formValues[0]).trim().replace(',', '.'));
            if (!Number.isFinite(next) || next < choice || next > limit || (limit !== 720 && !Number.isInteger(next)))
                warning = '§c' + prompt + (limit === 720 ? '' : ' · Solo números enteros');
            else values[i] = next;
        }
    }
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
    const r = await showForm(p, new ActionFormData().title('WL / Visitas y recuperación del Herrero').body(smithCampStatus() + (eventSearchBusy() ? ' · buscando un claro' : ''))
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
        const a = await showForm(p, new ActionFormData().title('WL / Ensayo con muestras').body('La próxima compra de muestra se pausará después de cobrar una ranura. No uses objetos propios. Reconecta para recuperar, o usa Revisar forjas. La prueba ocupa un cupo solo si termina la compra.').button('Cancelar').button('Armar ensayo'));
        if (a && !a.canceled && a.selection === 1)
            armForgeRecoveryTest(p);
    }
}
async function recoveryMenu(p) {
    requireVenueOperator(p);
    const players = world.getAllPlayers();
    const f = new ActionFormData().title('WL / Revisar forjas · jugadores conectados').body('Solo se reintentan estados conocidos. No se borran recibos ni se devuelven objetos a ciegas.');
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
    const a = await showForm(p, new ActionFormData().title('WL / Recuperación de forja').body(report).button('Cerrar').button('Reintentar estados conocidos'));
    if (a && !a.canceled && a.selection === 1) {
        requireVenueOperator(p);
        if (!target.isValid || forgeRecoveryReport(target) !== report)
            throw Error('[Venue] El inventario/recibo cambió. Revisa de nuevo.');
        retryForgeRecovery(p, target);
    }
}
