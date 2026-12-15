import { riftMenu } from './VoidRift.js';
import { colossiMenu } from './Colossi.js';
import { programmingMenu, smithEventMenu } from './EventMenus.js';
import { eventSearchBusy } from './EventSchedule.js';
import { UI } from "../config/Interface.js";
import { ADMIN_FLAGS } from '../config/Settings.js';
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { showForm } from "./Forms.js";
import { MSG } from "../config/Messages.js";
import { hasOwnedCamera, clearOwnedCamera } from "./Presentation.js";
import { giveSamples, sampleReport, releaseHeldSample } from "./InventoryLab.js";
import { requireVenueOperator as admin } from "./Permissions.js";
import { giveForgeSamples, getForgeSamplesStatus } from './Forge.js';
import { FORGE_MSG } from '../config/ForgeMessages.js';
import { zephyrDiagnosticMenu } from './ZephyrDiagnosticMenu.js';
import { openSmithPreview, previewSmithParcel, closeSmithPreview } from './SmithPreview.js';
import { SMITH_PREVIEW_MSG as SMITH } from '../config/SmithPreviewMessages.js';
function sameEvent(v, id) { if (v.state.event?.id !== id)
    throw Error(MSG.menuChanged); }
export async function menu(p, v) {
    admin(p);
    const eventId = v.state.event?.id;
    const form = new ActionFormData().title('WL > Activar eventos').body('Eventos del mundo');
    const actions = [];
    // Iconos de la Bitácora por entrada; las demás usan el de misión.
    const icons = { 'Meteorito': 'craft', 'Grietas del Vacío': 'sanctuary', 'Colosos errantes': 'mob_sculk', 'Herrero y campamento': 'plot' };
    const button = (label, action) => { form.button(label, 'textures/ui/bitacora/' + (icons[label] ?? 'quest')); actions.push(action); };
    if (hasOwnedCamera(p))
        button(UI.returnCamera, () => { if (!hasOwnedCamera(p))
            return; clearOwnedCamera(p, true); p.sendMessage(MSG.cameraReturning); });
    if (v.isSearching()) {
        const token = v.searchToken();
        button(UI.cancel, () => { if (v.searchToken() !== token || !v.isSearching())
            throw Error(MSG.menuChanged); v.cancel(); });
    }
    if (v.state.event && !['cleaning', 'rollback', 'conflict'].includes(v.state.event.phase))
        button(UI.cancel, () => { sameEvent(v, eventId); v.cancel(); });
    if (v.state.event?.phase === 'conflict')
        button(UI.recovery, () => { sameEvent(v, eventId); return recovery(p, v); });
    const back = () => menu(p, v);
    button('Meteorito', () => meteorDevelopment(p, v));
    button('Herrero y campamento', () => smithPreviewMenu(p, v));
    button('Colosos errantes', () => colossiMenu(p, back));
    button('Grietas del Vacío', () => riftMenu(p, back));
    button('Programación de eventos', () => programmingMenu(p, back));
    button('Diagnóstico de capa (Céfiro)', () => zephyrDiagnosticMenu(p, back));
    const r = await showForm(p, form);
    if (!r || r.canceled)
        return;
    admin(p);
    if (r.selection !== undefined)
        await actions[r.selection]?.();
}
async function meteorDevelopment(p, v) {
    admin(p);
    const labels = { enabled: UI.event, reduced: UI.short, camera: UI.camera, diagnostics: UI.diagnostics };
    const form = new ActionFormData().title('Meteorito').body(v.menuStatus());
    const actions = [];
    const button = (label, action) => { form.button(label); actions.push(action); };
    if (!v.state.event && !v.fault && !v.isSearching()) {
        button(UI.start, () => v.start());
        button(UI.randomMeteor, () => v.startRandom());
    }
    ADMIN_FLAGS.forEach(flag => button(`${labels[flag]}: ${v.state.settings[flag] ? 'ON' : 'OFF'}`, async () => { v.setFlag(flag, !v.state.settings[flag]); await meteorDevelopment(p, v); }));
    button(UI.siteHere, async () => {
        const answer = await showForm(p, new MessageFormData().title(UI.siteTitle).body(UI.siteBody).button1(UI.back).button2(UI.siteAuthorize));
        if (answer && !answer.canceled && answer.selection === 1) {
            admin(p);
            v.authorizeSite(p);
        }
    });
    button(UI.inventory, () => inventoryMenu(p, v));
    button(UI.back, () => menu(p, v));
    const r = await showForm(p, form);
    if (!r || r.canceled)
        return;
    admin(p);
    if (r.selection !== undefined)
        await actions[r.selection]?.();
}
export async function inventoryMenu(p, v) {
    admin(p);
    const r = await showForm(p, new ActionFormData().title(UI.inventoryTitle).body(UI.inventoryBody)
        .button(UI.samplesGet).button(UI.samplesReport)
        .button(UI.sampleRelease).button(UI.back));
    if (!r || r.canceled)
        return;
    admin(p);
    if (r.selection === 3)
        return meteorDevelopment(p, v);
    if (v.state.event)
        throw Error(UI.eventBeforeSamples);
    if (r.selection === 0)
        giveSamples(p);
    else if (r.selection === 1)
        p.sendMessage(sampleReport(p));
    else if (r.selection === 2)
        releaseHeldSample(p);
}
export async function smithPreviewMenu(p, v) {
    admin(p);
    const sampleStatus = getForgeSamplesStatus(p);
    const r = await showForm(p, new ActionFormData().title(SMITH.title).body(SMITH.body)
        .button(SMITH.open).button(SMITH.close).button(sampleStatus.state === 'delivered' ? UI.forgeRepeat : UI.forgeSamples).button('Visitas y recuperación').button('Previsualizar aquí').button(SMITH.back));
    if (!r || r.canceled)
        return;
    admin(p);
    if (r.selection === 0) {
        if (eventSearchBusy())
            throw Error(SMITH.busy);
        if (v.state.event || v.isSearching())
            throw Error(SMITH.duringEvent);
        await openSmithPreview(p, v.state.settings.exclusions);
    }
    else if (r.selection === 1)
        closeSmithPreview(p);
    else if (r.selection === 2) {
        if (v.state.event || v.isSearching())
            throw Error(UI.forgeDuringEvent);
        if (sampleStatus.state === 'delivered' && sampleStatus.repeatToken) {
            const answer = await showForm(p, new MessageFormData().title(FORGE_MSG.samplesRepeatTitle).body(FORGE_MSG.samplesRepeatBody).button1(UI.back).button2(FORGE_MSG.samplesRepeatConfirm));
            if (answer && !answer.canceled && answer.selection === 1) {
                admin(p);
                if (v.state.event || v.isSearching())
                    throw Error(UI.forgeDuringEvent);
                giveForgeSamples(p, { repeatCompleted: true, expectedReceiptId: sampleStatus.repeatToken });
            }
        }
        else
            giveForgeSamples(p);
    }
    else if (r.selection === 3)
        await smithEventMenu(p, v);
    else if (r.selection === 4)
        await previewSmithParcel(p, () => v.state.settings.exclusions, () => !v.fault && !v.state.event && !v.isSearching() && !eventSearchBusy());
    else
        await menu(p, v);
}
async function recovery(p, v) {
    const eventId = v.state.event?.id;
    const r = await showForm(p, new ActionFormData().title(UI.recoveryTitle).body(v.status())
        .button(UI.retry).button(UI.preserve).button(UI.back));
    if (!r || r.canceled)
        return;
    admin(p);
    sameEvent(v, eventId);
    if (r.selection === 0)
        v.retry(false);
    else if (r.selection === 1)
        v.retry(true);
    else
        await menu(p, v);
}
