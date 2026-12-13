import * as bedrock from "@minecraft/server";
import { knownCenters, rememberCenter } from "../soccer/FieldRegistry.js";
import { installStadium, pavingGround } from "./Stadium.js";
import { writeWorldConfirmed } from "./ConfirmedWorldState.js";
import { markingRuns } from "./FieldMarkings.js";
import { pitchLayout } from "./PitchLayout.js";
// The stored digit identifies the original terrain in this append-only palette.
const terrainIds = [...pavingGround];
const groundColumns = 65 * 37;
const same = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
const dimensionKey = (dim) => dim.id.replace(/[^a-z0-9_]/gi, "_");
const coord = (p) => `X ${p.x}, Y ${p.y}, Z ${p.z}`;
function registry(dim) {
    const raw = bedrock.world.getDynamicProperty("warland:soccer_centers_" + dimensionKey(dim));
    if (raw === undefined)
        return [];
    if (typeof raw === "string") {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.every(p => p && [p.x, p.y, p.z].every(Number.isInteger)))
            return list;
    }
    throw Error("Revisa el registro de canchas antes de construir.");
}
function checked(dim, pos) {
    const block = dim.getBlock(pos);
    if (!block)
        throw Error("Carga la zona en " + coord(pos) + ".");
    return block;
}
function reserveKey(dim, center) {
    return `warland:pitch_build_${dimensionKey(dim)}_${center.x}_${center.y}_${center.z}`;
}
function checkPendingNeighbors(dim, center, key) {
    const prefix = "warland:pitch_build_" + dimensionKey(dim) + "_";
    for (const other of bedrock.world.getDynamicPropertyIds()) {
        if (other === key || !other.startsWith(prefix))
            continue;
        const offsets = other.slice(prefix.length).split("_").map(Number);
        if (offsets.length === 3 && Math.abs(center.x - offsets[0]) <= 72 &&
            Math.abs(center.z - offsets[2]) <= 58 && Math.abs(center.y - offsets[1]) <= 10)
            throw Error("Esta ubicación se cruza con otra construcción de estadio pendiente.");
    }
}
function preparePitch(dim, center, snapshot) {
    const plan = pitchLayout();
    const changes = [];
    const palette = new Map();
    let ground = "";
    const goalChanges = new Set();
    for (let x = -32; x <= 32; x++)
        for (let z = -18; z <= 18; z++) {
            const index = (x + 32) * 37 + z + 18;
            let originalTerrain = snapshot ? Number(snapshot[index]) : -1;
            for (let y = 0; y <= 10; y++) {
                const pos = { x: center.x + x, y: center.y + y, z: center.z + z };
                const block = checked(dim, pos);
                const cell = plan.get([x, y, z].join(","));
                if (y === 0) {
                    if (!snapshot)
                        originalTerrain = terrainIds.indexOf(block.typeId);
                    if (originalTerrain < 0 || originalTerrain >= terrainIds.length)
                        throw Error("Se necesita suelo natural y llano en " + coord(pos) + ".");
                    ground += String(originalTerrain);
                    if (!cell && block.typeId !== terrainIds[originalTerrain])
                        throw Error("El terreno cambió en " + coord(pos) + ".");
                }
                if (!cell) {
                    if (y > 0 && !block.isAir)
                        throw Error("Despeja el espacio de juego en " + coord(pos) + ".");
                    continue;
                }
                const paletteKey = cell.typeId + JSON.stringify(cell.states ?? {});
                let expected = palette.get(paletteKey);
                if (!expected) {
                    expected = bedrock.BlockPermutation.resolve(cell.typeId, cell.states);
                    palette.set(paletteKey, expected);
                }
                if (snapshot && block.permutation.matches(cell.typeId, expected.getAllStates()))
                    continue;
                if (y === 0 ? block.typeId !== terrainIds[originalTerrain] : !block.isAir)
                    throw Error("Hay un bloque ajeno en " + coord(pos) + ".");
                changes.push({ block, expected });
                if (y > 0)
                    goalChanges.add([x, y, z].join(","));
            }
        }
    if (goalChanges.size) {
        for (const e of dim.getEntities({ location: { x: center.x - 34, y: center.y, z: center.z - 10 },
            volume: { x: 69, y: 6, z: 21 } })) {
            const p = e.location, x = Math.floor(p.x) - center.x, y = Math.floor(p.y) - center.y, z = Math.floor(p.z) - center.z;
            for (let dx = -1; dx <= 1; dx++)
                for (let dz = -1; dz <= 1; dz++)
                    for (let dy = 0; dy <= 2; dy++)
                        if (goalChanges.has([x + dx, y + dy, z + dz].join(",")))
                            throw Error("Despeja la portería de jugadores y entidades.");
        }
    }
    return { ground, changes };
}
/** Legacy standard fields may still have the six turf tiles that the repaint operation upgrades. */
function verifyExistingPitch(dim, center) {
    const legacy = new Map();
    for (const run of markingRuns()) {
        if (run.oldTile)
            legacy.set([run.x, 0, run.z].join(","), "warland:" + run.oldTile + "_block");
    }
    for (const [key, cell] of pitchLayout()) {
        const pos = { x: center.x + cell.x, y: center.y + cell.y, z: center.z + cell.z };
        const block = checked(dim, pos);
        if (block.typeId !== cell.typeId && block.typeId !== legacy.get(key))
            throw Error("La cancha registrada tiene una baldosa o portería incompleta en " + coord(pos) + ".");
    }
}
/** Ground-block coordinates, all chunks loaded. Only a confirmed whole-site preflight can begin construction. */
export function createCompleteStadium(dim, center) {
    try {
        if (![center.x, center.y, center.z].every(Number.isInteger))
            throw Error("El centro debe ser un bloque.");
        const key = reserveKey(dim, center);
        checkPendingNeighbors(dim, center, key);
        const saved = bedrock.world.getDynamicProperty(key);
        if (saved !== undefined && (typeof saved !== "string" || saved.length !== groundColumns || !/^\d+$/.test(saved)))
            throw Error("Revisa el registro de la construcción pendiente.");
        const persisted = registry(dim), cached = knownCenters(dim);
        if (persisted.some(p => !cached.some(q => same(p, q))) ||
            cached.some(p => !(saved && same(p, center)) && !persisted.some(q => same(p, q))))
            throw Error("Espera a que se confirme el registro de las demás canchas.");
        if (!saved && persisted.some(p => same(p, center))) {
            if (checked(dim, center).typeId !== "warland:center_spot_block")
                throw Error("Ya existe un registro en este punto, pero falta el centro de la cancha.");
            verifyExistingPitch(dim, center);
            return installStadium(dim, center, "north");
        }
        const preview = installStadium(dim, center, "north", true);
        if (preview)
            return preview;
        const { ground, changes } = preparePitch(dim, center, saved);
        if (!saved)
            writeWorldConfirmed(key, ground);
        for (const { block, expected } of changes)
            block.setPermutation(expected);
        rememberCenter(dim, center);
        if (!registry(dim).some(p => same(p, center))) {
            // A failed normal write leaves the new centre in the registry cache. Confirm it before accepting the field.
            writeWorldConfirmed("warland:soccer_centers_" + dimensionKey(dim), JSON.stringify(knownCenters(dim)));
        }
        const result = installStadium(dim, center, "north");
        if (/^(Estadio instalado|Esta cancha ya tiene un estadio)/.test(result)) {
            bedrock.world.setDynamicProperty(key, undefined);
            return "Cancha de 61 × 37 lista. " + result;
        }
        return result;
    }
    catch (error) {
        return "No se pudo crear el estadio. " + (error instanceof Error ? error.message : String(error));
    }
}
bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id !== "warland:create_stadium" || event.sourceEntity?.typeId !== "minecraft:player")
        return;
    const player = event.sourceEntity;
    // Both vanilla entry points (/function and /scriptevent) require operator-level command permissions.
    if (event.message !== "operator_function" && !player.hasTag("warland_field_editor")) {
        player.sendMessage("Usa /function warland_sports/crear_estadio como operador.");
        return;
    }
    const { x, y, z } = player.location;
    player.sendMessage(createCompleteStadium(player.dimension, { x: Math.floor(x), y: Math.floor(y) - 1, z: Math.floor(z) }));
});
