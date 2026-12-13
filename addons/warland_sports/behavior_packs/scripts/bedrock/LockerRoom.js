import { installLockerBench } from "./LockerBench.js";
import * as bedrock from "@minecraft/server";
import { knownCenters, soccerFieldAvailability } from "../soccer/FieldRegistry.js";
import { installLockerStorage, operateLocker, lockerInterior, lockerPair, lockerColumn, OLD_LOCKER_LABEL } from "./LockerStorage.js";
const support = new Set([
    "grass_block", "grass", "dirt", "dirt_with_roots", "coarse_dirt", "podzol", "stone",
    "granite", "diorite", "andesite", "cobblestone", "deepslate", "sand", "sandstone", "gravel",
    "bedrock", "smooth_stone", "stone_bricks", "polished_andesite", "quartz_block", "smooth_quartz"
].map(id => "minecraft:" + id));
export function safeGround(block) {
    return support.has(block.typeId) || /^minecraft:[a-z_]+_(concrete|planks|terracotta)$/.test(block.typeId);
}
function material(x, y, depth, side) {
    const edge = Math.abs(x);
    if (depth === -1)
        return y === 1 && edge <= 2 ? ["quartz_slab"] : undefined;
    if (y === 1)
        return ["smooth_quartz"];
    if (y === 5)
        return [edge === 2 && depth >= 1 && depth <= 6 ? "sea_lantern" : "smooth_quartz"];
    if (edge === 5)
        return [depth === 0 || depth === 7 ? "polished_andesite" : "light_gray_concrete"];
    if (depth === 7) {
        if (y === 3 && edge <= 3)
            return [x < 0 ? "red_terracotta" : x > 0 ? "cyan_terracotta" : "smooth_quartz"];
        return ["white_concrete"];
    }
    if (edge === 4 && depth >= 1 && depth <= 6) {
        if (y === 4)
            return ["spruce_planks"];
        return ["warland:locker_panel", panelStates(x, y)];
    }
    if (edge <= 1 && depth >= 2 && depth <= 4 && y === 2)
        return ["oak_slab"];
    if (x === 0 && depth === 6) {
        if (y === 2)
            return ["ender_chest", { "minecraft:cardinal_direction": side === "north" ? "south" : "north" }];
        if (y === 4)
            return ["wall_sign", { facing_direction: side === "north" ? 3 : 2 }];
    }
    return undefined;
}
// Default legacy remains renderable until an editor explicitly updates a registered room.
function panelStates(x, y) {
    return { "warland:door": (y === 2 ? "lower_" : "upper_") + (x < 0 ? "east" : "west") };
}
function legacyPanel(block) {
    if (block.typeId !== "warland:locker_panel")
        return false;
    const state = block.permutation.getAllStates()["warland:door"];
    return state === "legacy" || state === undefined;
}
function checkedBlock(dimension, position) {
    const block = dimension.getBlock(position);
    if (!block)
        throw Error("Acércate al lateral de la cancha para cargar toda la sala.");
    return block;
}
export function fieldHalfWidth(dimension, center) {
    const goal = (offset) => checkedBlock(dimension, { ...center, x: center.x + offset }).typeId === "warland:goal_line_block";
    const large = Number(goal(-30)) + Number(goal(30));
    const compact = Number(goal(-15)) + Number(goal(15));
    if (large === 2 && compact === 0)
        return 18;
    if (large === 0 && compact === 2)
        return 9;
    throw Error("No se reconocen las líneas de una cancha de 61 × 37 o 31 × 19.");
}
function checkNeighborFields(dim, center, minZ, maxZ) {
    for (const other of knownCenters(dim)) {
        if (other.x === center.x && other.y === center.y && other.z === center.z)
            continue;
        if (other.y > center.y + 5 || other.y + 4 < center.y ||
            Math.abs(other.x - center.x) > 39 || other.z < minZ - 20 || other.z > maxZ + 20)
            continue;
        if (checkedBlock(dim, other).typeId !== "warland:center_spot_block")
            continue;
        const width = fieldHalfWidth(dim, other), length = width === 18 ? 30 : 15;
        if (Math.abs(other.x - center.x) <= length + 9 && other.z >= minZ - width - 2 && other.z <= maxZ + width + 2)
            throw Error("Ese lateral se cruza con otra cancha. Prueba el lado opuesto.");
    }
}
const label = OLD_LOCKER_LABEL;
function readRecord(key) {
    const value = bedrock.world.getDynamicProperty(key);
    if (value === undefined)
        return;
    if (typeof value === "string") {
        const data = JSON.parse(value);
        if (data && (data.side === "north" || data.side === "south") && (data.width === 18 || data.width === 9) &&
            (data.phase === "pending" || data.phase === "installed")) {
            if (data.storage !== undefined && (data.storage !== "pending" && data.storage !== "ender" ||
                !Array.isArray(data.storageColumns) || !data.storageColumns.length ||
                data.storageColumns.some((i) => typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= 12) ||
                new Set(data.storageColumns).size !== data.storageColumns.length))
                throw Error("Registro de taquillas no reconocido.");
            return data;
        }
    }
    throw Error("El registro del vestidor no se puede interpretar.");
}
function roomKey(dim, center) {
    return "warland:locker_v1_" + [dim.id.replace(/[^a-z0-9_]/gi, "_"), center.x, center.y, center.z].join("_");
}
export function lockerRoomRecord(dim, center) {
    return readRecord(roomKey(dim, center));
}
function saveRecord(key, record) {
    const value = JSON.stringify(record);
    try {
        bedrock.world.setDynamicProperty(key, value);
    }
    catch (error) {
        if (bedrock.world.getDynamicProperty(key) !== value)
            throw error;
    }
    if (bedrock.world.getDynamicProperty(key) !== value)
        throw Error("No se pudo confirmar el registro. Repite la instalación.");
}
function sameBlock(block, expected) {
    return block.permutation.matches(expected.type.id, expected.getAllStates());
}
/** The command handler supplies the field beneath the editor. Returns a player-facing status. */
export function installLockerRoom(dim, center, side, previewNewField = false) {
    try {
        if (!previewNewField && soccerFieldAvailability(dim, { ...center, dimension: dim.id }) !== "available")
            return "La cancha debe estar registrada, cargada y separada de las demás.";
        const key = roomKey(dim, center);
        const record = readRecord(key);
        const width = previewNewField ? 18 : fieldHalfWidth(dim, center);
        if (record && record.width !== width)
            return "La cancha cambió de tamaño. Revisa su vestidor antes de reinstalar.";
        if (record?.phase === "pending" && record.side !== side)
            return "Hay una instalación pendiente. Repite la función del lado " + (record.side === "north" ? "norte." : "sur.");
        const direction = (record?.side ?? side) === "north" ? -1 : 1;
        const frontZ = center.z + direction * (width + 4);
        const point = (x, y, depth) => ({ x: center.x + x, y: center.y + y, z: frontZ + direction * depth });
        const anchor = point(0, 2, 6);
        const location = `X ${anchor.x}, Y ${anchor.y}, Z ${anchor.z}`;
        if (record?.phase === "installed") {
            if (previewNewField)
                return "";
            const outcome = installLockerStorage(dim, point, record, next => saveRecord(key, next), record.side);
            return "Esta cancha ya tiene un vestidor registrado." + outcome.message +
                (record.bench === "requested" ? " " + installLockerBench(dim, center, record.side, width) : "");
        }
        const farZ = point(0, 0, 7).z, approachZ = point(0, 0, -3).z;
        checkNeighborFields(dim, center, Math.min(approachZ, farZ), Math.max(approachZ, farZ));
        const changes = [];
        const palette = new Map();
        // Preflight the same volume for fresh builds and for recovery after an interrupted tick.
        for (let depth = -3; depth <= 7; depth++) {
            const halfWidth = depth < 0 ? 2 : 5;
            for (let x = -halfWidth; x <= halfWidth; x++) {
                const base = checkedBlock(dim, point(x, 0, depth));
                if (!safeGround(base))
                    return "Se necesita suelo firme, llano y continuo en todo el vestidor y la entrada.";
                for (let y = 1; y <= (depth < 0 ? 3 : 5); y++) {
                    const pos = point(x, y, depth), block = checkedBlock(dim, pos);
                    const piece = depth >= -1 ? material(x, y, depth, side) : undefined;
                    let expected;
                    if (piece) {
                        const paletteKey = JSON.stringify(piece);
                        expected = palette.get(paletteKey);
                        if (!expected) {
                            expected = bedrock.BlockPermutation.resolve(piece[0].includes(":") ? piece[0] : "minecraft:" + piece[0], piece[1]);
                            palette.set(paletteKey, expected);
                        }
                    }
                    if (block.isAir) {
                        if (expected)
                            changes.push({ block, expected, original: block.permutation });
                    }
                    else if (record && expected?.type.id === "warland:locker_panel" && legacyPanel(block)) {
                        changes.push({ block, expected, original: block.permutation });
                    }
                    else if (!record || !expected || !sameBlock(block, expected)) {
                        return `Hay un bloque en X ${pos.x}, Y ${pos.y}, Z ${pos.z}. Revisa el espacio del vestidor.`;
                    }
                }
            }
        }
        const sign = checkedBlock(dim, point(0, 4, 6));
        const existingText = sign.getComponent("minecraft:sign");
        if (existingText) {
            const frontText = existingText.getText(), backText = existingText.getText(bedrock.SignSide.Back);
            if (existingText.getRawText() || existingText.getRawText(bedrock.SignSide.Back) || backText ||
                (frontText && frontText !== label) || (existingText.isWaxed && frontText !== label))
                return "El rótulo del vestidor tiene otro texto. Revísalo antes de reintentar.";
        }
        if (changes.length && dim.getEntities({ location: point(-6, 1, side === "south" ? -3 : 7), volume: { x: 12, y: 5, z: 11 } }).length)
            return "Hay jugadores o entidades en el espacio del vestidor. Despéjalo e inténtalo de nuevo.";
        if (previewNewField)
            return "";
        if (!record)
            saveRecord(key, { side, width, phase: "pending", bench: "requested" });
        // Empty cells and recognized old panels enter changes; original permutations permit rollback.
        changes.sort((a, b) => Number(a.expected.type.id === "minecraft:wall_sign") - Number(b.expected.type.id === "minecraft:wall_sign"));
        let attempted = 0;
        try {
            for (const change of changes) {
                attempted++;
                change.block.setPermutation(change.expected);
            }
            const text = sign.getComponent("minecraft:sign");
            if (!text)
                throw Error("No se pudo colocar el rótulo.");
            if (text.getText() !== label)
                text.setText(label);
            if (!text.isWaxed)
                text.setWaxed(true);
            if (text.getText() !== label || !text.isWaxed)
                throw Error("No se pudo confirmar el rótulo.");
        }
        catch (error) {
            for (let i = attempted - 1; i >= 0; i--) {
                const { block, original, expected } = changes[i];
                try {
                    if (sameBlock(block, expected))
                        block.setPermutation(original);
                }
                catch { /* A later attempt checks each remaining cell against the pending blueprint. */ }
            }
            throw error;
        }
        // A lost acknowledgement must leave the complete room in place for adoption on retry.
        saveRecord(key, { ...readRecord(key), side, width, phase: "installed" });
        const outcome = installLockerStorage(dim, point, readRecord(key), next => saveRecord(key, next), side);
        return "Vestidor instalado." + outcome.message + " " + installLockerBench(dim, center, side, width);
    }
    catch (error) {
        return "No se pudo instalar el vestidor. " + (error instanceof Error ? error.message : String(error));
    }
}
bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id !== "warland:locker_room")
        return;
    const editor = event.sourceEntity;
    if (editor?.typeId !== "minecraft:player")
        return;
    const player = editor;
    if (!player.hasTag("warland_field_editor")) {
        player.sendMessage("Se requiere la etiqueta warland_field_editor.");
        return;
    }
    const side = event.message;
    if (side !== "north" && side !== "south") {
        player.sendMessage("Elige vestidor_norte o vestidor_sur.");
        return;
    }
    const here = player.location;
    const center = { x: Math.floor(here.x), y: Math.floor(here.y) - 1, z: Math.floor(here.z) };
    player.sendMessage(installLockerRoom(player.dimension, center, side));
});
/** Registered columns only, including a confirmed migration intent. No proximity guessing. */
function storageAt(dim, location) {
    for (const center of knownCenters(dim)) {
        if (Math.abs(location.x - center.x) !== 4 || (location.y !== center.y + 2 && location.y !== center.y + 3))
            continue;
        const key = roomKey(dim, center), record = readRecord(key);
        if (!record?.storage || record.phase !== "installed")
            continue;
        const direction = record.side === "north" ? -1 : 1;
        const point = (x, y, depth) => ({ x: center.x + x, y: center.y + y,
            z: center.z + direction * (record.width + 4 + depth) });
        for (const index of record.storageColumns) {
            const { x, depth } = lockerColumn(index), p = point(x, 2, depth);
            if (location.x === p.x && location.z === p.z && (location.y === p.y || location.y === p.y + 1))
                return { key, record, point, index, upper: location.y === p.y + 1 };
        }
    }
}
// Before + custom interaction may describe the same gesture. The explicit action is also idempotent.
const lockerGestures = new Map();
function queueLockerGesture(player, block) {
    const dim = block.dimension, location = { ...block.location };
    const found = storageAt(dim, location);
    if (!found)
        return;
    const tick = bedrock.system.currentTick;
    for (const [key, at] of lockerGestures)
        if (tick - at > 2)
            lockerGestures.delete(key);
    const gesture = [player.id, dim.id, found.key, found.index].join("|");
    if (lockerGestures.has(gesture))
        return;
    lockerGestures.set(gesture, tick);
    const pair = lockerPair(dim, found.point, found.index);
    const action = pair.open && found.upper ? "close" : "open";
    const snapshot = JSON.stringify(found.record);
    bedrock.system.run(() => {
        try {
            const current = storageAt(dim, location);
            if (!current || current.key !== found.key || current.index !== found.index || JSON.stringify(current.record) !== snapshot)
                throw Error("Cambió el registro del vestidor. Repite la acción.");
            player.sendMessage(operateLocker(dim, current.point, current.index, action));
        }
        catch (error) {
            try {
                player.sendMessage("§eTaquilla: " + (error instanceof Error ? error.message : String(error)));
            }
            catch { }
        }
    });
}
bedrock.world.beforeEvents.playerInteractWithBlock.subscribe(event => {
    if (event.block.typeId !== "warland:locker_panel" && event.block.typeId !== lockerInterior)
        return;
    try {
        if (!storageAt(event.block.dimension, event.block.location))
            return;
        event.cancel = true; // Includes block-in-hand: never consume/place it against a door.
        if (!event.isFirstEvent || event.player.isSneaking)
            return;
        queueLockerGesture(event.player, event.block);
    }
    catch {
        event.cancel = true;
    }
});
// Gives the inert decorative block a real interaction target, including the empty hand.
bedrock.world.beforeEvents.worldInitialize.subscribe(event => {
    event.blockComponentRegistry.registerCustomComponent("warland:locker_door", {
        onPlayerInteract(event) {
            if (!event.player || event.player.isSneaking)
                return;
            try {
                queueLockerGesture(event.player, event.block);
            }
            catch {
                try {
                    event.player.sendMessage("§eNo se pudo leer la taquilla. Acércate y repite.");
                }
                catch { }
            }
        }
    });
});
// Console-only migration. Player installation remains behind the editor tag above.
bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id !== "warland:locker_storage")
        return;
    if (event.sourceEntity || String(event.sourceType) !== "Server")
        return;
    try {
        const parts = event.message.trim().split(/\s+/);
        if (parts.length !== 4 || !["overworld", "nether", "the_end"].includes(parts[0]))
            throw Error("Uso: overworld X Y Z");
        const xyz = parts.slice(1).map(Number);
        if (!xyz.every(Number.isSafeInteger))
            throw Error("Las coordenadas deben ser enteras.");
        const dim = bedrock.world.getDimension(parts[0]), center = { x: xyz[0], y: xyz[1], z: xyz[2] };
        const record = lockerRoomRecord(dim, center);
        if (!record || record.phase !== "installed")
            throw Error("Se requiere un vestidor ya instalado y registrado.");
        console.warn("[Warland taquillas] " + installLockerRoom(dim, center, record.side));
    }
    catch (error) {
        console.warn("[Warland taquillas] " + String(error));
    }
});
// Deliberate console migration; never run automatically when a historical room loads.
bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id !== "warland:locker_bench")
        return;
    if (event.sourceEntity || String(event.sourceType) !== "Server")
        return;
    try {
        const parts = event.message.trim().split(/\s+/);
        if (parts.length !== 4 || !["overworld", "nether", "the_end"].includes(parts[0]))
            throw Error("Uso: overworld X Y Z");
        const xyz = parts.slice(1).map(Number);
        if (!xyz.every(Number.isSafeInteger))
            throw Error("Las coordenadas deben ser enteras.");
        const dim = bedrock.world.getDimension(parts[0]), center = { x: xyz[0], y: xyz[1], z: xyz[2] };
        const record = lockerRoomRecord(dim, center);
        if (!record || record.phase !== "installed")
            throw Error("Se requiere un vestidor instalado y registrado.");
        console.warn("[Warland banco] " + installLockerBench(dim, center, record.side, record.width));
    }
    catch (error) {
        console.warn("[Warland banco] " + String(error));
    }
});
