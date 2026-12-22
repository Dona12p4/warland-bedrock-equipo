import { ActionFormData } from '@minecraft/server-ui';
import { showForm } from './Forms.js';
import { requireVenueOperator } from './Permissions.js';
import { ZEPHYR_DIAGNOSTICS } from '../core/ZephyrGlide.js';
import { names, setZephyrDiagnostic, zephyrDiagnostic } from './ZephyrDiagnostic.js';
export async function zephyrDiagnosticMenu(p, back) {
    requireVenueOperator(p);
    const form = new ActionFormData().title('WL / Diagnóstico de capa (Céfiro)')
        .body('Modo actual: ' + names[zephyrDiagnostic()] + '\nSolo para probar el temblor de cámara. «Normal»: caída lenta sin impulso vertical. «Clásico»: planeo anterior (para comparar). «Sin pose»: normal sin animación de postura.');
    for (const m of ZEPHYR_DIAGNOSTICS)
        form.button((m === zephyrDiagnostic() ? '● ' : '') + names[m]);
    form.button('Volver');
    const r = await showForm(p, form);
    if (!r || r.canceled)
        return;
    requireVenueOperator(p);
    const mode = ZEPHYR_DIAGNOSTICS[r.selection ?? -1];
    if (!mode)
        return back();
    setZephyrDiagnostic(mode);
    p.sendMessage('[Venue] Diagnóstico de capa: ' + names[mode] + '.');
    return zephyrDiagnosticMenu(p, back);
}
