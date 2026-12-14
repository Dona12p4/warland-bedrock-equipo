import { world } from "@minecraft/server";
import { writeWorldConfirmed } from "../bedrock/ConfirmedWorldState.js";
import { sportsWorldState } from "../bedrock/WorldStateAdapter.js";
const MODE = "warland:ultimate_by_field_v1";
export const GLOBAL_ULTIMATE_ACTIVE = "warland:ultimate_match_active";
let lastMode;
let generation = 0;
function readMode() {
    const raw = world.getDynamicProperty(MODE);
    if (raw !== undefined && typeof raw !== "boolean")
        throw Error("Modo de Ultimate no verificable");
    const enabled = raw === true;
    if (lastMode !== undefined && lastMode !== enabled)
        generation++;
    lastMode = enabled;
    return enabled;
}
/** An unreadable setting must never grant access to global writes. */
export function ultimateByFieldEnabled() {
    try {
        return readMode();
    }
    catch {
        return true;
    }
}
export function ultimateModeGeneration() {
    ultimateByFieldEnabled();
    return generation;
}
export function requireUltimateByField() {
    if (!readMode())
        throw Error("Ultimate por cancha está desactivado.");
}
export function setUltimateByField(enabled) {
    const previous = readMode();
    if (previous === enabled)
        return false;
    let worldSessionClosed = false;
    if (enabled) {
        // Flush any earlier pending write before confirming D5 against world storage.
        sportsWorldState.number(GLOBAL_ULTIMATE_ACTIVE);
        if (sportsWorldState.hasPending(GLOBAL_ULTIMATE_ACTIVE))
            throw Error("El estado de la sesión mundial tiene un guardado pendiente.");
        const active = world.getDynamicProperty(GLOBAL_ULTIMATE_ACTIVE);
        if (active !== undefined && (typeof active !== "number" || !Number.isSafeInteger(active) || active < 0)) {
            throw Error("La sesión mundial no es verificable.");
        }
        if (active) {
            try {
                writeWorldConfirmed(GLOBAL_ULTIMATE_ACTIVE, 0);
            }
            catch {
                throw Error("C sigue apagado. No se pudo confirmar el cierre mundial. Consulta su estado y vuelve a intentar.");
            }
            worldSessionClosed = true;
        }
    }
    try {
        writeWorldConfirmed(MODE, enabled);
        if (readMode() !== enabled)
            throw Error("Modo no confirmado.");
    }
    catch {
        let actual;
        try {
            actual = readMode();
        }
        catch {
            throw Error(worldSessionClosed ? "Sesión mundial cerrada. El modo quedó sin confirmar. Reabre herramientas y consulta el estado." : "Modo sin confirmar. Reabre herramientas y consulta el estado.");
        }
        if (actual === enabled)
            return worldSessionClosed;
        if (worldSessionClosed)
            throw Error("La sesión mundial quedó cerrada y C sigue apagado. Vuelve a activar C.");
        throw Error("El modo de Ultimate no cambió. Inténtalo de nuevo.");
    }
    return worldSessionClosed;
}
