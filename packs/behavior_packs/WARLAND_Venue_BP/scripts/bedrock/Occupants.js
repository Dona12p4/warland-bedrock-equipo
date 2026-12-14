import { Player, system, world } from '@minecraft/server';
import { IDS, NATURAL } from '../config/Constants.js';
import { keyOf } from '../core/Types.js';
import { intersectsVoxel, standsOnVoxel } from '../core/Collision.js';
import { IMPACT, evacuationPads, impactStrength } from '../events/meteor/ImpactPlan.js';
import { impactTick } from '../events/meteor/PresentationPlan.js';
import { isTerrainSupport, inspectTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { pushPlayer, protectRemovalFall } from './Impact.js';
import { liquidKind } from '../core/Fluids.js';
import { terrainPreservationReason } from '../config/TerrainSafety.js';
const nextPads = new WeakMap();
const playerPulses = new WeakMap();
const pulseBatches = new WeakMap();
const priorCells = new WeakMap();
function occupants(e, port, count = 3) {
    if (e.terrainPolicy === 'body_on_surface') {
        // Aire/líquido no asfixian: su retirada de apoyo se comprueba justo antes de excavar.
        const points = e.cells.slice(e.cursor, e.cursor + count)
            .filter(c => !e.adaptiveCrater || (c.after.type !== 'minecraft:air' && !liquidKind(c.after.type))).map(c => c.p);
        if (!points.length)
            return { entities: [], saturated: false };
        return atCells(e, port, points);
    }
    const raw = port.dimension(e.dimension).getEntities({ location: { x: e.center.x - 10, y: e.center.y - (e.adaptiveTerrain ? 14 : 9), z: e.center.z - 10 }, volume: { x: 20, y: e.adaptiveTerrain ? 29 : 20, z: 20 }, closest: IMPACT.queryLimit, excludeTypes: [IDS.meteor, IDS.meteorV2] });
    return { saturated: raw.length >= IMPACT.queryLimit, entities: raw.filter(entity => entity.typeId !== IDS.meteor && entity.typeId !== IDS.meteorV2 && !(entity.getComponent('minecraft:health')?.currentValue === 0)) };
}
/** Solo la tanda que realmente se va a escribir, no todo el entorno del meteorito. */
function atCells(e, port, points) {
    const min = { x: Math.min(...points.map(p => p.x)) - 4, y: Math.min(...points.map(p => p.y)) - 4, z: Math.min(...points.map(p => p.z)) - 4 };
    const max = { x: Math.max(...points.map(p => p.x)) + 5, y: Math.max(...points.map(p => p.y)) + 5, z: Math.max(...points.map(p => p.z)) + 5 };
    port.budget.take();
    const raw = port.dimension(e.dimension).getEntities({ location: min, volume: { x: max.x - min.x, y: max.y - min.y, z: max.z - min.z }, closest: IMPACT.queryLimit, excludeTypes: [IDS.meteor, IDS.meteorV2] });
    return { saturated: raw.length >= IMPACT.queryLimit, entities: raw.filter(entity => {
            if (entity.typeId === IDS.meteor || entity.typeId === IDS.meteorV2 || entity.getComponent('minecraft:health')?.currentValue === 0)
                return false;
            const box = entity.getAABB();
            return points.some(p => intersectsVoxel(box, p));
        }) };
}
/** Retirar no espera por cercanía. Restaurar un sólido solo espera su colisión exacta. */
export function cleanupCellClear(e, port, p, target) {
    if (target.type === 'minecraft:air' || liquidKind(target.type))
        return true;
    const found = atCells(e, port, [p]);
    return !found.saturated && !found.entities.length;
}
export function protectCleanupSupport(e, p) {
    for (const player of world.getAllPlayers())
        try {
            if (player.dimension.id === e.dimension && standsOnVoxel(player.getAABB(), p))
                protectRemovalFall(player);
        }
        catch { /* Desconectado: no se mueve ni se manipula su inventario. */ }
}
/** Solo conserva un apoyo ocupado cuando retirarlo expondría a lava/vacío; no es un radio de exclusión. */
export function cleanupSupportSafe(e, port, p, target) {
    return supportSafe(e, port, p, target, false);
}
/** Excavar consulta también a quien está encima; un cuerpo futuro no cuenta como suelo presente. */
export function excavationSupportSafe(e, port, p, target, pushBlockedPlayers = false) {
    return supportSafe(e, port, p, target, true, pushBlockedPlayers);
}
function supportSafe(e, port, p, target, excavation, pushBlockedPlayers = false) {
    if (target.type !== 'minecraft:air' && !liquidKind(target.type))
        return true;
    if (excavation && port.budget.remaining <= 8)
        return undefined;
    port.budget.take();
    const found = port.dimension(e.dimension).getEntities({ location: { x: p.x - 2, y: p.y + .8, z: p.z - 2 }, volume: { x: 5, y: 4, z: 5 }, closest: IMPACT.queryLimit, excludeTypes: [IDS.meteor, IDS.meteorV2] });
    if (excavation && found.length >= IMPACT.queryLimit)
        return false;
    const supported = found.filter(entity => entity.typeId !== IDS.meteor && entity.typeId !== IDS.meteorV2 &&
        entity.isValid !== false && entity.getComponent?.('minecraft:health')?.currentValue !== 0 && standsOnVoxel(entity.getAABB(), p));
    if (!supported.length)
        return found.length < IMPACT.queryLimit;
    const blocked = () => {
        // Solo los jugadores sobre ESTE apoyo inseguro; ni golpe anticipado ni TP.
        // El bloque permanece hasta que una nueva consulta confirme que ya salieron.
        if (excavation && pushBlockedPlayers)
            movePlayersPhysically(e, supported.filter((entity) => entity instanceof Player), true);
        return false;
    };
    if (liquidKind(target.type))
        return liquidKind(target.type) === 'water' || blocked();
    let planned = priorCells.get(e);
    if (!planned) {
        planned = new Map(e.cells.map(cell => [keyOf(cell.p), cell]));
        priorCells.set(e, planned);
    }
    for (let depth = 1; depth <= 14; depth++) {
        if (port.budget.remaining <= 8)
            return undefined; // Reservar guardia y confirmación de la escritura.
        const q = { ...p, y: p.y - depth };
        if (q.y < port.dimension(e.dimension).heightRange.min)
            return blocked();
        let value = port.read(e.dimension, q);
        if (excavation) {
            // No ocultar lava existente con una previsión de agua o aire todavía sin escribir.
            if (liquidKind(value.type) === 'lava')
                return blocked();
            const cell = planned.get(keyOf(q));
            const target = e.fluidHandoff && e.phase === 'falling' && cell?.intermediate ? cell.intermediate : cell?.after;
            if (target && (target.type === 'minecraft:air' || liquidKind(target.type)))
                value = target;
        }
        else if (value.type === IDS.rock || value.type === IDS.core) {
            const cell = planned.get(keyOf(q));
            if (cell)
                value = e.phase === 'rollback' || cell.restoreOnCleanup ? cell.before : cell.cleanupTarget ?? { type: 'minecraft:air', states: {} };
        }
        const liquid = liquidKind(value.type);
        if (liquid)
            return liquid === 'water' || blocked();
        const kind = inspectTerrainBlock(value, e.terrainPolicy);
        if (isTerrainSupport(value, e.terrainPolicy))
            return terrainPreservationReason(value, e.fluidHandoff === true) === undefined;
        if (kind === 'unsafe')
            return false;
    }
    return blocked();
}
function floorSafe(e, port, p) {
    let valid = true;
    for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) {
            const value = port.read(e.dimension, { x: Math.floor(p.x) + x, y: p.y - 1, z: Math.floor(p.z) + z });
            if (!NATURAL.has(value.type))
                valid = false;
        }
    return valid;
}
function adaptivePad(e, port, p) {
    // El destino de objetos necesita suelo real y espacio seco. No se usa para jugadores.
    let top = port.topmost(e.dimension, p);
    if (!top)
        return;
    for (let i = 0; i < 2 && !isTerrainSupport(top.value, e.terrainPolicy) && inspectTerrainBlock(top.value, e.terrainPolicy) === 'plant'; i++) {
        const q = { ...top.p, y: top.p.y - 1 };
        top = { p: q, value: port.read(e.dimension, q) };
    }
    if (!isTerrainSupport(top.value, e.terrainPolicy) || Math.abs(top.p.y + 1 - e.center.y) > 24 || port.budget.remaining < 27)
        return;
    const target = { ...p, y: top.p.y + 1 };
    let safe = true;
    for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++)
            for (let y = -1; y <= 1; y++) {
                const value = port.read(e.dimension, { x: Math.floor(p.x) + x, y: target.y + y, z: Math.floor(p.z) + z });
                if (y < 0 ? !isTerrainSupport(value, e.terrainPolicy) : value.type !== 'minecraft:air')
                    safe = false;
            }
    return safe ? target : undefined;
}
function liquidPad(e, port, p) {
    const environment = e.terrainEnvironment;
    if (environment !== 'water' && environment !== 'lava' || e.fluidSurfaceY === undefined || e.fluidSurfaceY <= e.center.y || port.budget.remaining < 27)
        return;
    const target = { ...p, y: Math.min(e.center.y + 2, e.fluidSurfaceY - 1) };
    let safe = true;
    for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++)
            for (let y = 0; y <= 2; y++) {
                const value = port.read(e.dimension, { x: Math.floor(p.x) + x, y: target.y + y, z: Math.floor(p.z) + z });
                if (liquidKind(value.type) !== environment && (y === 0 || value.type !== 'minecraft:air'))
                    safe = false;
            }
    return safe ? target : undefined;
}
function movePlayersPhysically(e, players, immediate = false) {
    let pulses = playerPulses.get(e);
    if (!pulses) {
        pulses = new Map();
        playerPulses.set(e, pulses);
    }
    let batch = pulseBatches.get(e);
    if (!batch || batch.tick !== system.currentTick) {
        batch = { tick: system.currentTick, count: 0 };
        pulseBatches.set(e, batch);
    }
    for (const player of players) {
        if (batch.count >= IMPACT.evacuatePerTick)
            break;
        const pulse = pulses.get(player.id) ?? { next: immediate ? system.currentTick : e.contactDestruction ? (e.contactImpactTick ?? system.currentTick) + 10 : (e.visualTick ?? system.currentTick) + impactTick(e) + 10 };
        pulses.set(player.id, pulse);
        if (system.currentTick < pulse.next)
            continue;
        pulse.next = system.currentTick + 10;
        batch.count++;
        try {
            pushPlayer(player, e, Math.max(.65, impactStrength(Math.hypot(player.location.x - e.center.x, player.location.z - e.center.z))));
        }
        catch { /* Empuje rechazado: esperar, nunca sustituir por TP ni escribir sobre él. */ }
    }
}
/** La caída no se cancela por ocupación. No escribir hasta retirar los cuerpos de ese volumen. */
export function clearConstruction(e, port, knockback = true, count = 3) {
    const snapshot = occupants(e, port, count), found = snapshot.entities;
    if (!found.length)
        return !snapshot.saturated;
    const players = found.filter((entity) => entity instanceof Player);
    if (e.impactV3 || knockback)
        movePlayersPhysically(e, players);
    const movable = found.filter(entity => !(entity instanceof Player));
    if (!movable.length)
        return false; // El siguiente tick confirma que el impulso los sacó.
    const pads = evacuationPads(e.center);
    let target;
    let index = nextPads.get(e) ?? 0;
    for (let checked = 0; checked < pads.length && port.budget.remaining >= (e.adaptiveTerrain ? 30 : 9); checked++) {
        const p = pads[index % pads.length];
        index++;
        if (e.adaptiveTerrain) {
            target = e.terrainEnvironment === 'water' || e.terrainEnvironment === 'lava' ? liquidPad(e, port, p) : adaptivePad(e, port, p);
            if (target)
                break;
        }
        else if (floorSafe(e, port, p)) {
            target = p;
            break;
        }
    }
    nextPads.set(e, index % pads.length);
    if (!target)
        return false;
    let moved = 0;
    for (const entity of movable) {
        if (moved >= IMPACT.evacuatePerTick)
            break;
        try {
            // No trasladar pasajeros indirectamente ni desmontar/recrear sus vehículos.
            if (entity.getComponent('minecraft:riding'))
                continue;
            if (entity.getComponent('minecraft:rideable')?.getRiders().length)
                continue;
            const box = entity.getAABB();
            if (box.extent.x > 1.4 || box.extent.z > 1.4)
                continue;
            if (e.terrainEnvironment === 'water' || e.terrainEnvironment === 'lava') {
                if (port.budget.remaining < (e.terrainPolicy === 'body_on_surface' ? 2 : 1))
                    break;
                const p = entity.location, value = port.read(e.dimension, { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) });
                if (liquidKind(value.type) !== e.terrainEnvironment)
                    continue; // Nunca arrojar un cuerpo terrestre al líquido.
            }
            if (!entity.tryTeleport(target, { checkForBlocks: true, keepVelocity: false }))
                continue;
            moved++;
        }
        catch { /* Teleport rechazado: se conserva la entidad y se espera; no escribir sobre ella. */ }
    }
    if (e.terrainPolicy === 'body_on_surface' && port.budget.remaining < 1)
        return false;
    const after = occupants(e, port, count);
    return !after.saturated && !after.entities.length;
}
