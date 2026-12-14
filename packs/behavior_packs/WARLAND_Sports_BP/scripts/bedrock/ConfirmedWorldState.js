import { world } from "@minecraft/server";
/** Read through the world, including after a setter throws with uncertain outcome. */
export function writeWorldConfirmed(key, value) {
    try {
        world.setDynamicProperty(key, value);
    }
    catch (error) {
        if (world.getDynamicProperty(key) !== value)
            throw error;
    }
    if (world.getDynamicProperty(key) !== value)
        throw Error("No se pudo confirmar el guardado");
}
export const confirmedMatchStorage = {
    read(key) {
        const value = world.getDynamicProperty(key);
        if (value === undefined)
            return undefined;
        if (typeof value !== "string")
            throw Error(`Datos incompatibles: ${key}`);
        return value;
    },
    write(key, value) {
        try {
            world.setDynamicProperty(key, value);
        }
        catch (error) {
            if (confirmedMatchStorage.read(key) !== value)
                throw error;
        }
        if (confirmedMatchStorage.read(key) !== value)
            throw Error("No se pudo confirmar el guardado");
    }
};
