import { naturalAquaticChange } from './AquaticPlants.js';
import { sameBlock } from "./Types.js";
import { IDS } from "../config/Constants.js";
import { sameLiquid, liquidKind } from './Fluids.js';
import { naturalLeafChange, naturalVineChange } from './Vegetation.js';
import { confirmedIntermediate, floodedClear } from './FluidHandoff.js';
export function reconcileWrite(cell, current) {
    if (sameBlock(current, cell.after))
        return "already";
    if (floodedClear(cell, current))
        return cell.after.type === 'minecraft:air' ? 'already' : 'write';
    if (confirmedIntermediate(cell, current))
        return 'write';
    if (sameBlock(current, cell.before) || sameLiquid(current, cell.before))
        return "write";
    return "conflict";
}
export function owns(current, slot) {
    return [IDS.rock, IDS.core].includes(current.type) && current.states[IDS.slot] === slot;
}
export function cleanupDecision(cell, current, slot, rollback, environment, preserveFluids = false, excavatedFluids = false, formationV2 = false, confirmedWrite = false) {
    // Antes de la masa, el aire/líquido confirmado también es una escritura nuestra.
    if (rollback && confirmedIntermediate(cell, current))
        return sameBlock(current, cell.before) || sameLiquid(current, cell.before) ? 'skip' : 'restore';
    if (rollback && cell.intermediate && (naturalVineChange(cell.before, current) || naturalAquaticChange(cell.before, current)))
        return 'skip';
    // Una inundación posterior no restaura tierra sobre el agua ni bloquea el journal.
    if (preserveFluids && floodedClear(cell, current))
        return 'skip';
    if (rollback && cell.cleared && !cell.touched)
        return sameBlock(current, cell.before) || sameLiquid(current, cell.before) ? 'skip' : 'conflict';
    // El anillo aprobado es parte de la cicatriz; jamás se retira ni se reconstruye tras confirmar.
    if (!rollback && formationV2 && cell.kind === 'decoration' && cell.restoreOnCleanup === false)
        return 'skip';
    // Una hoja borrada por una escritura confirmada no es una hoja que decayó por sí sola.
    // El prefijo cursor acredita la confirmación; touched también incluye intentos inciertos.
    if (rollback && formationV2 && confirmedWrite && cell.kind === 'excavate' && cell.after.type === 'minecraft:air' && sameBlock(current, cell.after) && !sameBlock(current, cell.before))
        return 'restore';
    // Nuevo cráter: deshacer el líquido que el propio plan escribió sobre suelo.
    // No confundirlo con una inundación de una celda que iba a contener roca/aire.
    if (rollback && excavatedFluids && cell.kind === 'excavate' && sameLiquid(current, cell.after) && !sameLiquid(current, cell.before))
        return 'restore';
    // Cuerpo superficial: una celda minada que se inunda no se vuelve a escribir ni repone mineral.
    if (preserveFluids && liquidKind(current.type))
        return 'skip';
    if (preserveFluids && naturalLeafChange(cell.before, current))
        return 'skip';
    if (rollback) {
        if (sameBlock(current, cell.before) || sameLiquid(current, cell.before))
            return "skip";
        if (sameBlock(current, cell.after) || owns(current, slot))
            return "restore";
        return "conflict";
    }
    if (cell.kind === "excavate" || current.type === "minecraft:air")
        return "skip";
    if (sameLiquid(current, cell.before))
        return 'skip';
    if (cell.restoreOnCleanup && (environment === 'water' || environment === 'lava') && liquidKind(current.type) === environment)
        return 'skip';
    // Los cuerpos sumergidos no crean una cubeta de aire al retirarlos.
    return owns(current, slot) ? (cell.restoreOnCleanup ? 'restore' : 'remove') : "conflict";
}
