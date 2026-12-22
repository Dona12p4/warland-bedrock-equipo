import { createVenueArea, venueAreaReady } from './AreaRecovery.js';
import { aquaticPlant } from '../core/AquaticPlants.js';
import { PRESENTATION_V3 } from '../config/PresentationV3.js';
import { BlockPermutation, world } from "@minecraft/server";
import * as Bedrock from '@minecraft/server';
import { LIMITS, IDS } from "../config/Constants.js";
import { keyOf } from "../core/Types.js";
import { preserveTerrainData, detachableVine, classifyTerrainSafety, terrainPreservationReason } from '../config/TerrainSafety.js';
import { isProtectedTerrainBlock } from '../events/meteor/TerrainPlan.js';
import { normalizeSurfaceStates } from '../events/meteor/SurfaceMaterial.js';
import { clearReceipt, isClearTarget } from '../core/GroupedClear.js';
export function blockValue(block) {
    const raw = block.permutation.getAllStates(), states = block.typeId === IDS.rock || block.typeId === IDS.core ? normalizeSurfaceStates(block.typeId, raw) : raw, components = block.getComponents().map(c => c.typeId);
    return { type: block.typeId, states,
        ...(aquaticPlant(block.typeId) ? { waterlogged: block.isWaterlogged } : {}),
        ...(components.includes('minecraft:inventory') ? { protected: true } : {}),
        ...(detachableVine(block.typeId, states, components, block.isWaterlogged) ? { detachableVine: true } : {}),
        ...(preserveTerrainData(block.typeId, states, components, block.isWaterlogged) ? { preserve: true, terrainSafety: classifyTerrainSafety(block.typeId, states, components, block.isWaterlogged) } : {}) };
}
export class Budget {
    remaining = LIMITS.operationsPerTick;
    reset(limit = LIMITS.operationsPerTick) { this.remaining = limit; }
    take(n = 1) { if (this.remaining < n)
        throw Error("Presupuesto agotado"); this.remaining -= n; }
}
export class WorldPort {
    budget = new Budget();
    readCache;
    dimension(id) { return world.getDimension(id); }
    /** Solo lecturas de una preparación síncrona. No sobrevive al callback,
     * tampoco si retorna pronto o falla. Cada acierto sigue cobrando su operación. */
    withReadCache(work) {
        if (this.readCache)
            throw Error('Caché de preflight anidada');
        this.readCache = new Map();
        try {
            const result = work();
            if (result !== null && (typeof result === 'object' || typeof result === 'function') && typeof result.then === 'function')
                throw Error('La caché de preflight exige una llamada síncrona');
            return result;
        }
        finally {
            this.readCache = undefined;
        }
    }
    read(dimension, p) {
        this.budget.take();
        const key = this.readCache ? `${dimension}/${keyOf(p)}` : '', cached = this.readCache?.get(key);
        if (cached)
            return cached;
        const dim = this.dimension(dimension);
        if (!dim.isChunkLoaded(p))
            throw Error("Chunk no cargado");
        const b = dim.getBlock(p);
        if (!b)
            throw Error("Bloque no accesible");
        const value = blockValue(b);
        this.readCache?.set(key, value);
        return value;
    }
    topmost(dimension, p) {
        this.budget.take();
        const b = this.dimension(dimension).getTopmostBlock({ x: p.x, z: p.z });
        return b ? { p: b.location, value: blockValue(b) } : undefined;
    }
    write(dimension, p, value) {
        if (this.readCache)
            throw Error('No escribir bloques dentro del preflight en caché');
        this.budget.take();
        const b = this.dimension(dimension).getBlock(p);
        if (!b)
            throw Error("Bloque no accesible");
        b.setPermutation(BlockPermutation.resolve(value.type, value.states));
        if (value.waterlogged !== undefined)
            b.setWaterlogged(value.waterlogged);
    }
    /** Solo destinos ya revalidados este tick y con intención persistida por Venue.
     * No se usa el volumen envolvente ni ignoreChunkBoundErrors: un fallo parcial
     * conserva la ventana incierta y exige leer sus posiciones individualmente. */
    fillClear(e, entries, target) {
        if (this.readCache)
            throw Error('No escribir bloques dentro del preflight en caché');
        if (!entries.length || entries.length > LIMITS.groupedClearCells || !isClearTarget(target))
            throw Error('group-clear-fill');
        const positions = entries.map(entry => entry.p);
        clearReceipt(entries, positions); // Rechaza duplicados antes de llamar al motor.
        const permutations = new Map();
        for (const entry of entries) {
            const states = Object.fromEntries(Object.entries(entry.before.states).sort(([a], [b]) => a.localeCompare(b)));
            const key = JSON.stringify([entry.before.type, states]);
            if (!permutations.has(key))
                permutations.set(key, BlockPermutation.resolve(entry.before.type, states));
        }
        this.budget.take();
        const result = this.dimension(e.dimension).fillBlocks(new Bedrock.ListBlockVolume(positions), BlockPermutation.resolve(target.type, target.states), {
            blockFilter: { includePermutations: [...permutations.values()] }, ignoreChunkBoundErrors: false,
        });
        const changed = [...result.getBlockLocationIterator()];
        clearReceipt(entries, changed);
        return changed;
    }
    guardWrite(e, p, current) {
        if (!e.terrainPolicy)
            return;
        const allowVine = e.phase === 'cleaning' && e.hadImpact && (current.type === IDS.rock || current.type === IDS.core) && current.states[IDS.slot] === e.slot;
        const check = (value, q, neighbor = false) => {
            if (neighbor && allowVine && value.type === 'minecraft:vine' && value.detachableVine && !value.protected)
                return;
            if (isProtectedTerrainBlock(value) || terrainPreservationReason(value, e.fluidHandoff === true))
                throw Error(`Escritura protegida: ${value.type} en ${q.x},${q.y},${q.z}.`);
        };
        check(current, p);
        for (const d of [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }]) {
            const q = { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z };
            check(this.read(e.dimension, q), q, true);
        }
    }
    occupied(e) {
        // Consulta acotada al volumen reservado. Incluye entidades de objetos y mobs.
        return this.dimension(e.dimension).getEntities({ location: { x: e.center.x - 10, y: e.center.y - (e.adaptiveTerrain ? 14 : 9), z: e.center.z - 10 }, volume: { x: 20, y: e.adaptiveTerrain ? 29 : 20, z: 20 } })
            .some(entity => entity.typeId !== IDS.meteor && entity.typeId !== IDS.meteorV2);
    }
    async load(e) {
        const manager = world.tickingAreaManager, id = `warland_venue_${e.id}`;
        if (venueAreaReady(manager, id))
            return;
        const radius = e.obliqueEntry ? PRESENTATION_V3.obliqueEntry.sceneRadius : e.presentationV2 ? 32 : 10; // Corredor y cámara antes del spawn.
        const options = { dimension: this.dimension(e.dimension), from: { x: e.center.x - radius, y: e.center.y - 9, z: e.center.z - radius }, to: { x: e.center.x + radius, y: Math.min(this.dimension(e.dimension).heightRange.max - 1, e.center.y + (e.impactV3 ? (e.fallHeight ?? 120) + 10 : 60)), z: e.center.z + radius } };
        if (!manager.hasCapacity(options))
            throw Error("Cuota de chunks insuficiente");
        await createVenueArea(manager, id, options);
    }
    unload(e) {
        const m = world.tickingAreaManager, id = `warland_venue_${e.id}`;
        if (m.hasTickingArea(id))
            m.removeTickingArea(id);
    }
    removeVisual(e) {
        if (e.visualId) {
            const entity = world.getEntity(e.visualId);
            if (entity?.isValid)
                entity.remove();
        }
        // Cubre el corte entre spawn y guardado del ID; solo familia propia en esta parcela.
        const dim = this.dimension(e.dimension), radius = e.obliqueEntry ? PRESENTATION_V3.obliqueEntry.sceneRadius : 32;
        if (dim.isChunkLoaded(e.center))
            for (const type of [IDS.meteor, IDS.meteorV2])
                for (const entity of dim.getEntities({ type, location: { x: e.center.x - radius, y: e.center.y - 14, z: e.center.z - radius }, volume: { x: radius * 2, y: (e.fallHeight ?? 60) + 28, z: radius * 2 } }))
                    entity.remove();
    }
    safePush(player, e) {
        if (!player.isOnGround || this.budget.remaining < 12)
            return false;
        const p = player.location, dx = p.x - e.center.x, dz = p.z - e.center.z, len = Math.hypot(dx, dz);
        if (len < 11 || len > 20 || Math.abs(p.y - e.center.y) > .5)
            return false;
        const columns = new Map();
        for (const step of [0, .5, 1, 1.5, 2])
            for (const x of [-.35, .35])
                for (const z of [-.35, .35]) {
                    const q = { x: Math.floor(p.x + dx / len * step + x), y: Math.floor(p.y), z: Math.floor(p.z + dz / len * step + z) };
                    columns.set(`${q.x},${q.z}`, q);
                }
        if (columns.size * 3 > this.budget.remaining)
            return false;
        for (const q of columns.values()) {
            const floor = this.read(e.dimension, { ...q, y: q.y - 1 });
            if (!["minecraft:grass_block", "minecraft:dirt", "minecraft:stone"].includes(floor.type))
                return false;
            for (const y of [q.y, q.y + 1])
                if (this.read(e.dimension, { ...q, y }).type !== "minecraft:air")
                    return false;
        }
        player.applyKnockback({ x: dx / len * .3, z: dz / len * .3 }, 0);
        return true;
    }
}
