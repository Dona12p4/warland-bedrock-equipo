import { isZephyrWing } from '../core/RiftEnchantments.js';
import { ButtonState, EquipmentSlot, GameMode, InputButton, system } from '@minecraft/server';
import { ZEPHYR } from '../config/Zephyr.js';
// Temporary, read-only sampling for one operator; the timer exists only during their test.
const active = new Set();
export function traceCreativeAscent(p) {
    if (p.getGameMode() !== GameMode.Creative)
        throw Error('Cambia a creativo para medir el ascenso.');
    if (active.has(p.id))
        throw Error('Ya hay una medición de vuelo en curso.');
    const id = p.id, dimension = p.dimension.id, start = system.currentTick;
    active.add(id);
    p.sendMessage('[Vuelo] Midiendo 10 s. Activa el vuelo y mantén Saltar.');
    let previous = p.location.y;
    const samples = [];
    let flying = 0, jump = 0, down = 0, stopped = 0, cloakTicks = 0, heldFlying = 0;
    function finish() { system.clearRun(timer); active.delete(id); }
    const timer = system.runInterval(() => {
        try {
            if (!p.isValid || p.dimension.id !== dimension || p.getGameMode() !== GameMode.Creative) {
                finish();
                return;
            }
            const y = p.location.y, dy = y - previous, pressed = p.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed;
            const airborne = p.isFlying;
            if (airborne)
                flying++;
            if (pressed)
                jump++;
            if (pressed && airborne) {
                heldFlying++;
                if (dy < -.03)
                    down++;
                else if (Math.abs(dy) <= .03)
                    stopped++;
            }
            const slot = p.getComponent('minecraft:equippable')?.getEquipmentSlot(EquipmentSlot.Chest);
            if (slot?.hasItem() && (slot.typeId === ZEPHYR.cloak || isZephyrWing(slot)))
                cloakTicks++;
            previous = y;
            const elapsed = system.currentTick - start;
            if (elapsed % 10 === 0)
                samples.push(y.toFixed(1));
            if (elapsed < 200)
                return;
            console.warn('[Venue/vuelo] vuelo=' + flying + ' salto=' + jump + ' ambos=' + heldFlying + ' conCapa=' + cloakTicks +
                ' bajaConSalto=' + down + ' pausaConSalto=' + stopped + ' Y cada 10 ticks=' + samples.join(','));
            p.sendMessage('[Vuelo] Medición guardada en el registro del servidor.');
        }
        catch (error) {
            console.warn('[Venue/vuelo] Medición interrumpida: ' + String(error));
        }
        finish();
    }, 1);
}
