import { togglePreference, venuePreferences } from './VenuePreferences.js';
import { hasCompletedBestiary } from './BestiaryProgress.js';
import { CommandPermissionLevel, CustomCommandSource, CustomCommandStatus, Player, system } from '@minecraft/server';
import { ActionFormData, FormCancelationReason } from '@minecraft/server-ui';
import { clearOwnedCamera, hasOwnedCamera } from './Presentation.js';
import { cameraLease, setReducedCameraMotion, usesReducedCameraMotion } from './VenueCamera.js';
import { MSG } from '../config/Messages.js';
import { openEquipmentGuide, openRecentVenueEvents } from './VenueReferenceMenu.js';
const opening = new Set();
function returnOwnCamera(p) {
    if (!p.isValid)
        return;
    p.sendMessage(clearOwnedCamera(p, true) ? MSG.cameraReturning : '[Venue] No tienes una toma activa de Venue.');
}
export async function openCameraOptions(p) {
    if (!p.isValid || opening.has(p.id))
        return;
    opening.add(p.id);
    try {
        for (let attempt = 0; attempt < 8 && p.isValid; attempt++) {
            const active = hasOwnedCamera(p), lease = cameraLease(p), reduced = usesReducedCameraMotion(p);
            const form = new ActionFormData().title('WL / Cámara de Venue')
                .body('Movimiento reducido suaviza el planeo y evita sacudidas y fundidos del meteorito. Los avisos de peligro permanecen visibles.');
            form.button(reduced ? 'Movimiento reducido: activado' : 'Movimiento reducido: desactivado');
            if (active)
                form.button('Salir de mi toma');
            const settings = venuePreferences(p), extra = [];
            function choice(key, label) {
                form.button(label + ' · ' + (settings[key] ? 'Sí' : 'No'));
                extra.push(key);
            }
            choice('cinematics', 'Cinemáticas de eventos');
            choice('beacon', 'Estrellas de eventos y guía de colosos');
            choice('ambient', 'Ambiente de colosos');
            choice('music', 'Música de combate');
            choice('particles', 'Partículas decorativas');
            const unlocked = hasCompletedBestiary(p);
            if (unlocked)
                choice('trail', 'Estela de armadura');
            else
                form.button('Estela · completa los 5 colosos');
            const history = (active ? 2 : 1) + extra.length + (unlocked ? 0 : 1);
            form.button('Historial de eventos').button('Guía de equipo').button('Cerrar');
            const answer = await form.show(p);
            if (!p.isValid)
                return;
            if (answer.cancelationReason === FormCancelationReason.UserBusy) {
                if (attempt < 7)
                    await new Promise(done => system.runTimeout(done, 5));
                continue;
            }
            if (answer.canceled)
                return;
            if (answer.selection === history || answer.selection === history + 1) {
                await new Promise(done => system.run(done));
                if (answer.selection === history)
                    await openRecentVenueEvents(p);
                else
                    await openEquipmentGuide(p);
                return;
            }
            if (answer.selection === 0) {
                setReducedCameraMotion(p, !reduced);
                p.sendMessage('[Venue] Movimiento reducido ' + (!reduced ? 'activado.' : 'desactivado.'));
            }
            else if (active && answer.selection === 1) {
                if (cameraLease(p) === lease)
                    returnOwnCamera(p);
                else
                    p.sendMessage('[Venue] La toma cambió. Vuelve a abrir las opciones de cámara.');
            }
            else if (answer.selection !== undefined) {
                const index = answer.selection - (active ? 2 : 1), key = extra[index];
                if (key) {
                    if (key === 'trail' && !hasCompletedBestiary(p))
                        return;
                    if (venuePreferences(p)[key] === settings[key])
                        togglePreference(p, key);
                    if (attempt < 7)
                        continue;
                }
                else if (!unlocked && index === extra.length) {
                    p.sendMessage('[Venue] Completa un encuentro de cada especie. Consulta tu Bestiario al agacharte.');
                }
            }
            return;
        }
        if (p.isValid)
            p.sendMessage(MSG.formUnavailable);
    }
    catch {
        if (p.isValid)
            p.sendMessage(MSG.formUnavailable);
    }
    finally {
        opening.delete(p.id);
    }
}
export function registerCameraOptions(commands) {
    const entries = [
        { name: 'warland:venue_camara', description: 'Salir de mi toma de Venue', action: returnOwnCamera },
        { name: 'warland:venue_vista', description: 'Opciones, historial y guía de Venue', action: openCameraOptions }
    ];
    for (const { name, description, action } of entries)
        commands.registerCommand({
            name, description, permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false
        }, origin => {
            const p = origin.sourceEntity;
            if (origin.sourceType !== CustomCommandSource.Entity || origin.sourceBlock || !(p instanceof Player))
                return { status: CustomCommandStatus.Failure, message: 'Este comando se usa como jugador.' };
            const lease = cameraLease(p);
            system.run(() => {
                if (!p.isValid)
                    return;
                if (action === returnOwnCamera && cameraLease(p) !== lease) {
                    p.sendMessage('[Venue] La toma cambió. Vuelve a pedir salir de la cámara.');
                    return;
                }
                void action(p);
            });
            return { status: CustomCommandStatus.Success };
        });
}
