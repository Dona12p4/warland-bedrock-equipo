import * as bedrock from "@minecraft/server";
/** Explicit migration journal, separate from the room/storage schemas. No inventory access. */
export function installLockerBench(dim, center, side, width) {
    const key = "warland:bench_v1_" + [dim.id.replace(/[^a-z0-9_]/gi, "_"), center.x, center.y, center.z].join("_");
    const raw = bedrock.world.getDynamicProperty(key);
    if (raw !== undefined && raw !== "pending" && raw !== "installed")
        throw Error("Registro de banco no reconocido.");
    if (raw === "installed")
        return "Banco ya actualizado; se conservan sus modificaciones posteriores.";
    const direction = side === "north" ? -1 : 1;
    const old = bedrock.BlockPermutation.resolve("minecraft:oak_slab");
    const cells = [];
    for (let depth = 2; depth <= 4; depth++)
        for (let x = -1; x <= 1; x++) {
            const position = { x: center.x + x, y: center.y + 2, z: center.z + direction * (width + 4 + depth) };
            const block = dim.getBlock(position);
            if (!block)
                throw Error("Carga el banco completo antes de actualizar.");
            const target = x === 0 ? bedrock.BlockPermutation.resolve("warland:locker_bench", {
                "warland:part": depth === 3 ? "middle" : (direction * (depth - 3) < 0 ? "north" : "south")
            }) : bedrock.BlockPermutation.resolve("minecraft:air");
            const matches = (p) => block.permutation.matches(p.type.id, p.getAllStates());
            if (block.isWaterlogged || (!matches(old) && !(raw === "pending" && matches(target))))
                throw Error("Banco modificado: se conserva íntegro. No coincide el patrón original en " + Object.values(position).join(", ") + ".");
            cells.push({ block, target, matches });
        }
    const save = (value) => {
        try {
            bedrock.world.setDynamicProperty(key, value);
        }
        catch (error) {
            if (bedrock.world.getDynamicProperty(key) !== value)
                throw error;
        }
        if (bedrock.world.getDynamicProperty(key) !== value)
            throw Error("No se confirmó el registro del banco; repite la actualización.");
    };
    if (raw === undefined)
        save("pending");
    for (const { block, target, matches } of cells) {
        if (matches(target))
            continue;
        block.setPermutation(target);
        if (!matches(target))
            throw Error("No se confirmó una pieza del banco; repite la actualización.");
    }
    save("installed");
    return "Banco 1 × 3 instalado, con dos apoyos y pasillos despejados.";
}
