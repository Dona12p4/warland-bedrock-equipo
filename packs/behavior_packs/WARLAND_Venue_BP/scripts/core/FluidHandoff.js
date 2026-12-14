import { plantWater } from './AquaticPlants.js';
import { sameBlock } from './Types.js';
import { liquidKind, sameLiquid } from './Fluids.js';
/** Se ejecuta sólo al crear el plan. Nunca cambia orden/IDs de un evento guardado.
 * Los destinos que ya son aire/líquido no añaden 335 comprobaciones a la caída.
 * El paso final sí los comprueba de nuevo antes de colocar sólidos. */
export function prepareClearPlan(e) {
    if (!e.contactPlan)
        throw Error('clear-plan-contact');
    const indices = [], gates = [];
    let start = 0;
    for (const gate of e.contactPlan.gates) {
        for (let i = start; i < gate.end; i++) {
            const cell = e.cells[i];
            const target = cell.after.type === 'minecraft:air' || liquidKind(cell.after.type) ? cell.after :
                cell.cleanupTarget && liquidKind(cell.cleanupTarget.type) ? cell.cleanupTarget :
                    liquidKind(cell.before.type) ? cell.before : plantWater(cell.before) ?? { type: 'minecraft:air', states: {} };
            if (sameBlock(cell.before, target) || sameLiquid(cell.before, target))
                continue;
            cell.intermediate = { type: target.type, states: { ...target.states } };
            indices.push(i);
        }
        if (indices.length > (gates.at(-1)?.end ?? 0))
            gates.push({ tick: gate.tick, end: indices.length });
        start = gate.end;
    }
    return { indices, gates };
}
export function clearEnd(e, tick) {
    let end = 0;
    for (const gate of e.clearPlan?.gates ?? []) {
        if (gate.tick > tick)
            break;
        end = gate.end;
    }
    return end;
}
export function confirmedIntermediate(cell, current) {
    return cell.cleared === true && !!cell.intermediate && (sameBlock(current, cell.intermediate) || sameLiquid(current, cell.intermediate));
}
/** Agua que entra después de un despeje confirmado de Venue. No autoriza lava,
 * un sólido ajeno ni una celda que todavía no hayamos retirado. */
export function floodedClear(cell, current) {
    return cell.cleared === true && cell.intermediate?.type === 'minecraft:air' &&
        !current.protected && !current.preserve && liquidKind(current.type) === 'water';
}
