import * as bedrock from "@minecraft/server";
import { knownCenters, soccerFieldAvailability } from "../soccer/FieldRegistry.js";
import { fieldHalfWidth, installLockerRoom, lockerRoomRecord, safeGround } from "./LockerRoom.js";
import { stadiumClearance, stadiumLayout, stadiumRecordKey } from "./StadiumLayout.js";
import { prepareFieldMarkings } from "./FieldMarkings.js";
function stadiumKey(dim, center) {
    return stadiumRecordKey(dim.id, center);
}
function readRecord(key) {
    const raw = bedrock.world.getDynamicProperty(key);
    if (raw === undefined)
        return;
    if (typeof raw === "string") {
        const data = JSON.parse(raw);
        if (data && (data.side === "north" || data.side === "south") &&
            (data.phase === "pending" || data.phase === "installed") && data.ground && typeof data.ground === "object" &&
            !Array.isArray(data.ground) && Object.values(data.ground).every(id => typeof id === "string"))
            return data;
    }
    throw Error("Revisa el registro de construcción de este estadio.");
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
        throw Error("No se pudo guardar el estado del estadio.");
}
function rejectOverlappingFields(dim, center, height) {
    for (const other of knownCenters(dim)) {
        if (center.x === other.x && center.y === other.y && center.z === other.z)
            continue;
        const dx = Math.abs(other.x - center.x), dz = Math.abs(other.z - center.z);
        if (dx > 72 || dz > 58 || other.y > center.y + height || other.y + height < center.y)
            continue;
        const marker = dim.getBlock(other);
        if (!marker)
            throw Error("Acércate a la otra cancha para verificar sus límites.");
        if (marker.typeId !== "warland:center_spot_block")
            continue;
        const neighbor = readRecord(stadiumKey(dim, other));
        if (neighbor)
            throw Error("Este estadio se cruzaría con otro estadio registrado.");
        const width = fieldHalfWidth(dim, other), length = width === 18 ? 30 : 15;
        if (other.y + 4 >= center.y && dx <= 36 + length + 3 && dz <= 29 + width + 1)
            throw Error("El estadio se cruzaría con la zona protegida de otra cancha.");
        const room = lockerRoomRecord(dim, other);
        if (room && other.y + 5 >= center.y && dx <= 41) {
            const sign = room.side === "north" ? -1 : 1;
            const front = other.z + sign * (room.width + 1), back = other.z + sign * (room.width + 11);
            if (Math.min(front, back) <= center.z + 29 && Math.max(front, back) >= center.z - 29)
                throw Error("El estadio se cruzaría con el vestidor de otra cancha.");
        }
    }
}
// Only ordinary terrain is eligible for paving. A container, player-built floor or special field tile stays intact.
export const pavingGround = new Set(["grass_block", "grass", "dirt", "coarse_dirt", "podzol", "stone", "sand", "gravel"]
    .map(name => "minecraft:" + name));
/** Explicit editor action. No construction takes place when the world loads. */
export function installStadium(dim, center, requestedSide, previewNewField = false) {
    try {
        if (!previewNewField && (soccerFieldAvailability(dim, { ...center, dimension: dim.id }) !== "available" || fieldHalfWidth(dim, center) !== 18))
            return "Sitúate en el bloque central de una cancha registrada de 61 × 37 con sus dos porterías.";
        const key = stadiumKey(dim, center), saved = readRecord(key), room = lockerRoomRecord(dim, center);
        if (saved && room && saved.side !== room.side)
            throw Error("El registro del estadio y el del vestidor indican lados distintos.");
        const side = saved?.side ?? room?.side ?? requestedSide;
        const sideName = side === "north" ? "norte" : "sur";
        const columns = stadiumClearance(side);
        const height = columns.reduce((max, column) => Math.max(max, column.height), 1);
        rejectOverlappingFields(dim, center, height);
        const repaint = previewNewField ? undefined : prepareFieldMarkings(dim, center);
        const blocks = stadiumLayout(side);
        const pieces = new Map(blocks.map(cell => [[cell.x, cell.y, cell.z].join(","), cell]));
        const palette = new Map();
        const ground = saved?.ground ?? {};
        const changes = [];
        const footprints = new Map();
        for (const { x, z, height: columnHeight } of columns) {
            footprints.set(x + "," + z, columnHeight);
            for (let y = 0; y <= columnHeight; y++) {
                const position = { x: center.x + x, y: center.y + y, z: center.z + z };
                const block = dim.getBlock(position);
                const coords = "X " + position.x + ", Y " + position.y + ", Z " + position.z;
                if (!block)
                    throw Error("Falta cargar la zona de " + coords + ".");
                const cell = pieces.get([x, y, z].join(","));
                if (!cell) {
                    if (!(y === 0 ? safeGround(block) : block.isAir))
                        throw Error("Revisa el suelo o despeja el paso en " + coords + ".");
                    continue;
                }
                const id = cell.typeId;
                const paletteKey = id + JSON.stringify(cell.states ?? {});
                let expected = palette.get(paletteKey);
                if (!expected) {
                    expected = bedrock.BlockPermutation.resolve(id, cell.states);
                    palette.set(paletteKey, expected);
                }
                const same = block.permutation.matches(id, cell.states);
                if (same && (saved || y === 0)) {
                    if (!saved)
                        ground[x + "," + z] = block.typeId;
                    continue;
                }
                if (saved?.phase === "installed")
                    throw Error("El estadio registrado tiene un bloque modificado en " + coords + ".");
                if (y === 0) {
                    const slot = x + "," + z;
                    if (saved ? ground[slot] !== block.typeId : !pavingGround.has(block.typeId))
                        throw Error("La entrada requiere terreno natural sin construcciones en " + coords + ".");
                    ground[slot] = block.typeId;
                }
                else if (!block.isAir)
                    throw Error("Hay un bloque en " + coords + ". Se conserva en su lugar.");
                changes.push({ block, expected });
            }
        }
        // The query includes the centre of the field. Test the footprint so an editor standing there can build.
        if (changes.length) {
            const entities = dim.getEntities({ location: { x: center.x - 37, y: center.y, z: center.z - 30 },
                volume: { x: 75, y: height + 1, z: 61 } });
            for (const entity of entities) {
                const p = entity.location;
                const x = Math.floor(p.x) - center.x, z = Math.floor(p.z) - center.z;
                for (let dx = -1; dx <= 1; dx++)
                    for (let dz = -1; dz <= 1; dz++) {
                        const h = footprints.get((x + dx) + "," + (z + dz));
                        if (h !== undefined && p.y < center.y + h + 1 && p.y + 2 > center.y)
                            throw Error("Hay jugadores o entidades en el espacio exterior. Despéjalo y vuelve a intentar.");
                    }
            }
        }
        // The locker runs its own preflight and persistent installation before the exterior can change.
        const roomMessage = installLockerRoom(dim, center, side, previewNewField);
        if (previewNewField || roomMessage.startsWith("No se pudo instalar el vestidor."))
            return roomMessage;
        const installedRoom = lockerRoomRecord(dim, center);
        if (installedRoom?.phase !== "installed" || installedRoom.storage !== "ender")
            return roomMessage;
        if (saved?.phase === "installed") {
            repaint?.();
            return "Esta cancha ya tiene un estadio con vestidor al " + sideName + "." + (roomMessage.includes(" Taquillas personales:") ? roomMessage.slice(roomMessage.indexOf(" Taquillas personales:")) : "");
        }
        if (!saved)
            saveRecord(key, { phase: "pending", side, ground });
        // A partial build is resumable. Only cells from the pending blueprint or unchanged original ground are accepted.
        for (const change of changes)
            change.block.setPermutation(change.expected);
        repaint?.();
        saveRecord(key, { phase: "installed", side, ground });
        return "Estadio instalado con vestidor al " + sideName + ".";
    }
    catch (error) {
        return "No se pudo completar el estadio. " + (error instanceof Error ? error.message : String(error));
    }
}
bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id !== "warland:stadium" || event.sourceEntity?.typeId !== "minecraft:player")
        return;
    const player = event.sourceEntity;
    if (!player.hasTag("warland_field_editor")) {
        player.sendMessage("Se requiere la etiqueta warland_field_editor.");
        return;
    }
    if (event.message !== "north" && event.message !== "south") {
        player.sendMessage("Elige estadio_norte o estadio_sur.");
        return;
    }
    const p = player.location;
    player.sendMessage(installStadium(player.dimension, { x: Math.floor(p.x), y: Math.floor(p.y) - 1, z: Math.floor(p.z) }, event.message));
});
