import { IDS, LIMITS, NATURAL } from "../../config/Constants.js";
import { keyOf, sameBlock } from "../../core/Types.js";
import { liquidKind } from "../../core/Fluids.js";
import { isVanillaLeaf as treeFoliage } from '../../core/Vegetation.js';
import { terrainPreservationReason } from '../../config/TerrainSafety.js';
import { craterDepth, meteorPlan } from "./Shape.js";
/** Un cubo local, no una búsqueda sin límite por tick ni una prueba de origen natural. */
export const TERRAIN_SCAN = { minXZ: -9, maxXZ: 8, minY: -12, maxY: 12, maxRelativeY: 12 };
// El halo protege inventarios adyacentes a la última celda de una rampa.
export const TERRAIN_CONTAINER_SCAN = { ...TERRAIN_SCAN, minXZ: -10, maxXZ: 9, minY: -13, maxY: 13 };
const GROUND = new Set([...NATURAL].filter(type => type !== "minecraft:bedrock"));
for (const type of ["sand", "red_sand", "gravel", "clay", "mud", "packed_mud", "podzol", "mycelium",
    "moss_block", "snow", "snow_block", "calcite", "dripstone_block", "hardened_clay", "stained_hardened_clay",
    "coal_ore", "iron_ore", "copper_ore", "gold_ore", "redstone_ore", "lit_redstone_ore", "lapis_ore", "diamond_ore", "emerald_ore",
    "deepslate_coal_ore", "deepslate_iron_ore", "deepslate_copper_ore", "deepslate_gold_ore", "deepslate_redstone_ore",
    "lit_deepslate_redstone_ore", "deepslate_lapis_ore", "deepslate_diamond_ore", "deepslate_emerald_ore"])
    GROUND.add(`minecraft:${type}`);
// Solo la política superficial distingue suelo material de obstáculos reemplazables.
// Piedra/terracota colocadas por un jugador son indistinguibles de las del mundo.
const SURFACE_GROUND = new Set([...GROUND, ...["bedrock", "dirt_with_roots", "grass_path", "sandstone", "red_sandstone",
        "ice", "packed_ice", "blue_ice", "powder_snow", "pale_moss_block", "smooth_basalt", "obsidian", "infested_stone",
        "infested_deepslate", "amethyst_block", "budding_amethyst", "sculk"].map(type => `minecraft:${type}`)]);
for (const color of ["white", "orange", "magenta", "light_blue", "yellow", "lime", "pink", "gray", "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black"])
    SURFACE_GROUND.add(`minecraft:${color}_terracotta`);
// Solo vegetación de una celda: quitar media planta doble puede borrar la otra fuera del journal.
const PLANTS = new Set(["short_grass", "tallgrass", "fern", "deadbush", "dead_bush", "yellow_flower", "red_flower",
    "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip",
    "pink_tulip", "oxeye_daisy", "cornflower", "lily_of_the_valley", "wither_rose", "brown_mushroom",
    "red_mushroom", "snow_layer", "pink_petals", "wildflowers", "leaf_litter"].map(type => `minecraft:${type}`));
export const meteorSurfaceMaterials = SURFACE_GROUND;
export const meteorSinglePlants = PLANTS;
const GRAVITY = new Set(["minecraft:sand", "minecraft:red_sand", "minecraft:gravel"]);
const AIR = { type: "minecraft:air", states: {} };
const CONTAINERS = new Set(["chest", "trapped_chest", "ender_chest", "barrel", "hopper", "dispenser", "dropper",
    "furnace", "lit_furnace", "blast_furnace", "lit_blast_furnace", "smoker", "lit_smoker", "brewing_stand",
    "crafter", "chiseled_bookshelf", "decorated_pot", "lectern", "jukebox", "beehive", "bee_nest", "campfire", "soul_campfire"].map(type => `minecraft:${type}`));
const MORE_PLANTS = new Set(["double_plant", "tall_grass", "large_fern", "rose_bush", "sunflower", "lilac", "peony",
    "pitcher_plant", "bamboo", "bamboo_sapling", "cactus", "vine", "weeping_vines", "twisting_vines", "kelp",
    "kelp_plant", "seagrass", "sea_pickle", "waterlily", "lily_pad"].map(type => `minecraft:${type}`));
const treeWood = (type) => /^minecraft:(?:log2?|wood2?|.*_(?:log|wood|stem|hyphae|roots)|.*_mushroom_block)$/.test(type);
export function isProtectedTerrainBlock(value) {
    const type = typeof value === "string" ? value : value.type;
    return typeof value !== "string" && value.protected === true || CONTAINERS.has(type) || /^minecraft:(?:.*_)?shulker_box$/.test(type);
}
export function inspectTerrainBlock(value, policy = "legacy") {
    const type = typeof value === "string" ? value : value.type;
    if (policy !== "legacy" && isProtectedTerrainBlock(value))
        return "unsafe";
    if (type === "minecraft:air")
        return "air";
    const liquid = liquidKind(type);
    if (liquid)
        return liquid;
    if (PLANTS.has(type))
        return "plant";
    if (policy === "body_on_surface") {
        if (typeof value !== "string" && value.support === false)
            return "plant";
        return SURFACE_GROUND.has(type) ? "ground" : "plant";
    }
    if (policy !== "legacy") {
        // Clasificación material, nunca una afirmación de que el tronco lo generó el mundo.
        if (MORE_PLANTS.has(type) || treeFoliage(type) || treeWood(type) || typeof value !== "string" && value.support === false)
            return "plant";
        return "ground";
    }
    return GROUND.has(type) ? "ground" : "unsafe";
}
export function isTerrainSupport(value, policy = "legacy") {
    const type = typeof value === "string" ? value : value.type;
    if (policy === "legacy")
        return GROUND.has(type);
    if (isProtectedTerrainBlock(value) || type === "minecraft:air" || liquidKind(type) || PLANTS.has(type) || MORE_PLANTS.has(type) || treeFoliage(type))
        return false;
    return typeof value !== "string" && value.support !== undefined ? value.support : true;
}
export class TerrainPlanError extends Error {
    code;
    p;
    blockType;
    constructor(code, message, p, blockType) {
        super(`${message}${p ? ` (${p.x},${p.y},${p.z}${blockType ? `; ${blockType}` : ""})` : ""}`);
        this.code = code;
        this.p = p;
        this.blockType = blockType;
        this.name = "TerrainPlanError";
    }
}
/** Copia solo al cambiar una protección: el journal conserva las muestras originales. */
export function terrainSamplesForPolicy(samples, fluidHandoff = false) {
    if (!fluidHandoff)
        return samples;
    let working;
    for (const [key, value] of samples) {
        const reason = terrainPreservationReason(value, true);
        if (reason ? value.preserve && value.terrainSafety === reason : !value.preserve)
            continue;
        working ??= new Map(samples);
        const { preserve: ignored, ...copy } = value;
        working.set(key, reason ? { ...copy, preserve: true, terrainSafety: reason } : copy);
    }
    return working ?? samples;
}
/** Comunicar el causante real y su límite técnico; no culpar al aire del halo. */
export function terrainPreservationError(value, p, context = 'El impacto') {
    const reason = value.terrainSafety;
    const details = { technical: 'un bloque técnico protegido', block_data: 'datos que no están guardados en la permutación',
        foreign_data: 'datos de otro addon sin recuperación definida', waterlogged: 'agua interna todavía no registrada para restauración' };
    const code = reason && reason !== 'ordinary' ? reason : 'preserved';
    const detail = reason && reason !== 'ordinary' ? details[reason] : 'datos conservados';
    return new TerrainPlanError(code, `${context} tocaría ${detail}`, p, value.type);
}
export function* terrainSurveyCells(policy = "legacy") {
    const bounds = policy !== "legacy" ? TERRAIN_CONTAINER_SCAN : TERRAIN_SCAN;
    for (let x = bounds.minXZ; x <= bounds.maxXZ; x++)
        for (let z = bounds.minXZ; z <= bounds.maxXZ; z++)
            for (let y = bounds.maxY; y >= bounds.minY; y--)
                yield { x, y, z };
}
/**
 * Las muestras son relativas al sitio inicial; cells son relativas al centro corregido.
 * El adaptador toma before en (cell.p.x, cell.p.y + centerOffsetY, cell.p.z).
 * Mantener este orden Y descendente: evita soltar arena aún no sustituida por el evento.
 */
function legacyTerrainPlan(slot, samples, environmentHint) {
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError("incomplete", "Falta una muestra del terreno", p);
        return value;
    };
    // Un contenedor o bloque desconocido en la reserva sigue siendo un rechazo conservador.
    const liquids = new Set();
    for (const p of terrainSurveyCells()) {
        const value = raw(p), kind = inspectTerrainBlock(value.type);
        if (kind === "unsafe")
            throw new TerrainPlanError("unsafe_block", "Bloque no autorizado en el terreno", p, value.type);
        if (kind === "water" || kind === "lava")
            liquids.add(kind);
    }
    if (liquids.size > 1)
        throw new TerrainPlanError("mixed_fluids", "Agua y lava juntas necesitan una ubicación sin contacto entre líquidos");
    const surface = new Map();
    for (let x = TERRAIN_SCAN.minXZ; x <= TERRAIN_SCAN.maxXZ; x++)
        for (let z = TERRAIN_SCAN.minXZ; z <= TERRAIN_SCAN.maxXZ; z++) {
            for (let y = TERRAIN_SCAN.maxY; y >= TERRAIN_SCAN.minY; y--) {
                if (!isTerrainSupport(raw({ x, y, z }).type))
                    continue;
                if (y === TERRAIN_SCAN.maxY)
                    throw new TerrainPlanError("high_ground", "El relieve supera la franja estudiada", { x, y, z });
                surface.set(`${x},${z}`, y + 1);
                break;
            }
        }
    const centerOffsetY = surface.get("0,0");
    if (centerOffsetY === undefined)
        throw new TerrainPlanError("no_ground", "No se encontró suelo firme bajo el centro", { x: 0, y: TERRAIN_SCAN.minY, z: 0 });
    const read = (p) => raw({ ...p, y: p.y + centerOffsetY });
    const surfaceAt = (x, z) => {
        const y = surface.get(`${x},${z}`);
        if (y === undefined)
            throw new TerrainPlanError("no_ground", "No se encontró apoyo dentro del terreno estudiado", { x, y: TERRAIN_SCAN.minY, z });
        return y - centerOffsetY;
    };
    const above = inspectTerrainBlock(raw({ x: 0, y: centerOffsetY, z: 0 }).type);
    const environment = environmentHint ?? (above === "water" || above === "lava" ? above : "dry");
    if (environment === "dry" && liquids.size)
        throw new TerrainPlanError("shore", "El borde seco y el líquido requieren fijar el centro sobre uno de ellos");
    if (environment !== "dry" && [...liquids].some(liquid => liquid !== environment))
        throw new TerrainPlanError("mixed_fluids", "El líquido encontrado no coincide con el del descenso");
    const base = meteorPlan(slot), body = base.filter(cell => cell.kind === "meteor");
    const plan = new Map();
    const rock = { type: IDS.rock, states: { [IDS.slot]: slot } };
    const put = (p, after, kind) => {
        if (Math.abs(p.y) > TERRAIN_SCAN.maxRelativeY)
            throw new TerrainPlanError("relief", "La adaptación supera la altura local permitida", p);
        read(p); // Ninguna celda nueva sin instantánea anterior completa.
        plan.set(keyOf(p), { p: { ...p }, after: { type: after.type, states: { ...after.states } }, kind });
    };
    const final = (p) => plan.get(keyOf(p))?.after ?? read(p);
    const solid = (value) => isTerrainSupport(value.type) || value.type === IDS.rock || value.type === IDS.core;
    if (environment !== "dry") {
        // El lecho recibe el cuerpo rígido; jamás se escribe aire ni se drena el líquido.
        for (const cell of body)
            put(cell.p, cell.after, cell.kind);
        const lowest = Math.min(...body.map(cell => cell.p.y));
        const contacts = body.filter(cell => cell.p.y === lowest && isTerrainSupport(read({ ...cell.p, y: cell.p.y - 1 }).type));
        if (contacts.length < 4)
            throw new TerrainPlanError("unsupported_body", "El lecho no sostiene la base del meteorito");
    }
    else {
        const floors = new Map();
        for (let x = -7; x <= 6; x++)
            for (let z = -7; z <= 6; z++) {
                const depth = craterDepth(x, z);
                if (!depth)
                    continue;
                const s = surfaceAt(x, z);
                // No ahondar más que la base R3: las depresiones no crean un meteorito flotante.
                floors.set(`${x},${z}`, Math.min(s, Math.max(-LIMITS.depth, s - depth)));
            }
        const bodyTop = new Map();
        for (const cell of body) {
            const key = `${cell.p.x},${cell.p.z}`;
            bodyTop.set(key, Math.max(bodyTop.get(key) ?? -Infinity, cell.p.y));
        }
        // Dos corredores originales, cada uno de dos celdas de ancho. Buscar peldaños reales,
        // conservando TODOS los voxels del cuerpo y terminando a la altura del suelo exterior.
        const rampCells = [];
        for (const sign of [-1, 1])
            for (const z of [-1, 0]) {
                let states = new Map();
                for (let n = 1; n <= 8; n++) {
                    const x = sign === 1 ? n : -n - 1, s = surfaceAt(x, z), next = new Map();
                    const lower = Math.max(-6, (bodyTop.get(`${x},${z}`) ?? -7) + 1);
                    for (let y = lower; y <= 6; y++) {
                        if (n === 1 && y !== -5 || n === 8 && y !== s)
                            continue;
                        const cost = Math.abs(y - s) + Math.abs(y + craterDepth(x, z)) * .1;
                        if (n === 1)
                            next.set(y, { cost, heights: [y] });
                        else
                            for (const [previous, path] of states) {
                                if (Math.abs(previous - y) > 1)
                                    continue;
                                const old = next.get(y);
                                if (!old || path.cost + cost < old.cost)
                                    next.set(y, { cost: path.cost + cost, heights: [...path.heights, y] });
                            }
                    }
                    states = next;
                }
                const best = [...states.values()].sort((a, b) => a.cost - b.cost)[0];
                if (!best)
                    throw new TerrainPlanError("no_exit", "No cabe una salida con peldaños de un bloque", { x: sign === 1 ? 8 : -9, y: surfaceAt(sign === 1 ? 8 : -9, z), z });
                for (let n = 1; n <= 8; n++) {
                    const x = sign === 1 ? n : -n - 1, walk = best.heights[n - 1];
                    floors.set(`${x},${z}`, walk);
                    rampCells.push({ x, z, walk });
                }
            }
        for (const [column, walk] of floors) {
            const [x, z] = column.split(",").map(Number), s = surfaceAt(x, z);
            // Incluir la vegetación y el espacio para la cabeza antes de retirar su soporte.
            const top = Math.max(s + 1, walk + 1);
            for (let y = walk; y <= top; y++)
                put({ x, y, z }, AIR, "excavate");
        }
        for (const cell of body)
            put(cell.p, cell.after, cell.kind);
        const support = (x, z, y) => {
            // Apoyos inertes registrados, nunca núcleos adicionales ni rellenos fuera del muestreo.
            for (let depth = 0; depth < TERRAIN_SCAN.maxRelativeY; depth++, y--) {
                const p = { x, y, z }, value = final(p);
                if (solid(value))
                    return;
                if (inspectTerrainBlock(value.type) !== "air" && inspectTerrainBlock(value.type) !== "plant")
                    throw new TerrainPlanError("unsupported", "No hay apoyo seguro para el relieve", p, value.type);
                put(p, rock, "decoration");
            }
            throw new TerrainPlanError("unsupported", "El apoyo requeriría una columna demasiado profunda", { x, y, z });
        };
        // La base central no puede quedar suspendida sobre una cueva.
        const lowest = Math.min(...body.map(cell => cell.p.y));
        for (const cell of body)
            if (cell.p.y === lowest)
                support(cell.p.x, cell.p.z, lowest - 1);
        for (const { x, z, walk } of rampCells) {
            support(x, z, walk - 1);
            for (const y of [walk, walk + 1]) {
                const cell = plan.get(keyOf({ x, y, z }));
                if (cell?.kind === "meteor")
                    throw new TerrainPlanError("body_exit", "La salida invadiría el cuerpo aprobado", { x, y, z });
                put({ x, y, z }, AIR, "excavate");
            }
        }
        for (const cell of base.filter(cell => cell.kind === "decoration")) {
            const p = { ...cell.p, y: surfaceAt(cell.p.x, cell.p.z) };
            if (!plan.has(keyOf(p)))
                put(p, cell.after, "decoration");
        }
    }
    if (plan.size > LIMITS.maxCells)
        throw new TerrainPlanError("limit", "La adaptación supera el límite de celdas del evento");
    // Comprobar el resultado, además de ordenar las escrituras: no dejar arena suspendida.
    for (const p of terrainSurveyCells()) {
        const relative = { ...p, y: p.y - centerOffsetY };
        if (p.y === TERRAIN_SCAN.minY)
            continue;
        if (GRAVITY.has(final(relative).type) && !solid(final({ ...relative, y: relative.y - 1 })))
            throw new TerrainPlanError("gravity", "Quedaría arena o grava sin soporte", relative);
    }
    return { centerOffsetY, environment, cells: [...plan.values()].sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z) };
}
const NEIGHBORS = [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];
/** Política 0.1.6: admitir materiales sin inferir su procedencia y proteger el inventario real. */
export function terrainPlan(slot, samples, environmentHint, policy = "legacy") {
    if (policy === "legacy")
        return legacyTerrainPlan(slot, samples, environmentHint);
    const raw = (p) => {
        const value = samples.get(keyOf(p));
        if (!value)
            throw new TerrainPlanError("incomplete", "Falta una muestra del terreno o de su halo", p);
        return value;
    };
    const normalized = new Map(), preserved = new Set();
    for (const p of terrainSurveyCells("containers")) {
        const value = raw(p), kind = inspectTerrainBlock(value, policy);
        // La máscara usa coordenadas de las muestras; no la posición corregida del centro.
        if (value.preserve && !isProtectedTerrainBlock(value))
            for (const d of NEIGHBORS)
                preserved.add(keyOf({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }));
        if (kind === "water" || kind === "lava" || GRAVITY.has(value.type))
            normalized.set(keyOf(p), value);
        else
            normalized.set(keyOf(p), kind === "ground" ? { type: "minecraft:stone", states: {} } : AIR);
    }
    let result;
    try {
        result = legacyTerrainPlan(slot, normalized, environmentHint);
    }
    catch (error) {
        if (!(error instanceof TerrainPlanError) || error.code === "incomplete")
            throw error;
        // La política anterior describe cuándo cabe un cráter; no prohíbe la caída sin cráter.
    }
    const samplePoint = (p, offset) => ({ ...p, y: p.y + offset });
    const masked = (cell, offset) => preserved.has(keyOf(samplePoint(cell.p, offset)));
    if (result && result.cells.some(cell => cell.kind !== "meteor" && masked(cell, result.centerOffsetY) &&
        !sameBlock(raw(samplePoint(cell.p, result.centerOffsetY)), cell.after)))
        result = undefined;
    if (!result) {
        let offset;
        for (let y = TERRAIN_SCAN.maxY; y >= TERRAIN_SCAN.minY; y--) {
            const value = raw({ x: 0, y, z: 0 });
            if (inspectTerrainBlock(value, policy) === "ground") {
                offset = y + 1;
                break;
            }
        }
        if (offset === undefined)
            throw new TerrainPlanError("no_ground", "No se encontró apoyo dentro de la columna estudiada");
        const centerOffsetY = offset, body = meteorPlan(slot).filter(cell => cell.kind === "meteor"), map = new Map(body.map(cell => [keyOf(cell.p), cell]));
        const read = (p) => raw(samplePoint(p, centerOffsetY));
        const putSupport = (p) => {
            if (Math.abs(p.y) > TERRAIN_SCAN.maxRelativeY)
                throw new TerrainPlanError("unsupported_body", "El apoyo supera la profundidad local estudiada", p);
            read(p);
            map.set(keyOf(p), { p: { ...p }, kind: "decoration", after: { type: IDS.rock, states: { [IDS.slot]: slot } } });
        };
        const lowest = Math.min(...body.map(cell => cell.p.y));
        for (const cell of body.filter(cell => cell.p.y === lowest)) {
            let grounded = false;
            for (let y = lowest - 1; y >= -TERRAIN_SCAN.maxRelativeY; y--) {
                const p = { ...cell.p, y }, value = read(p);
                if (isTerrainSupport(value, policy)) {
                    grounded = true;
                    break;
                }
                putSupport(p);
            }
            if (!grounded)
                throw new TerrainPlanError("unsupported_body", "No hay apoyo dentro del límite de la base", cell.p);
        }
        const above = inspectTerrainBlock(read({ x: 0, y: 0, z: 0 }), policy);
        result = { centerOffsetY, cells: [...map.values()], environment: environmentHint ?? (above === "water" || above === "lava" ? above : "dry"), fallback: "body_only" };
    }
    const offset = result.centerOffsetY;
    result.cells = result.cells.filter(cell => !masked(cell, offset));
    // Un bloque con datos puede abrir un hueco en el modelo; redistribuir, nunca añadir mineral.
    const body = result.cells.filter(cell => cell.kind === "meteor").sort((a, b) => {
        const score = (p) => (p.x + .5) ** 2 + (p.z + .5) ** 2 + (p.y + 2) ** 2;
        return score(a.p) - score(b.p) || a.p.y - b.p.y || a.p.x - b.p.x || a.p.z - b.p.z;
    });
    if (body.length < LIMITS.coreCount)
        throw new TerrainPlanError("core_space", "Los bloques conservados no dejan espacio para los 24 núcleos");
    const core = new Set(body.slice(0, LIMITS.coreCount).map(cell => keyOf(cell.p)));
    for (const cell of body) {
        const type = core.has(keyOf(cell.p)) ? IDS.core : IDS.rock;
        cell.after = { type, states: { [IDS.slot]: slot, ...(type === IDS.core ? { [IDS.open]: false } : {}) } };
    }
    for (const cell of result.cells) {
        const p = samplePoint(cell.p, offset), before = raw(p);
        if (Math.abs(cell.p.y) > TERRAIN_SCAN.maxRelativeY)
            throw new TerrainPlanError("relief", "La adaptación supera la altura local permitida", cell.p);
        if (sameBlock(before, cell.after))
            continue;
        // Revisar cambios efectivos, no rechazar por un cofre que está en otra parte de la reserva.
        for (const d of NEIGHBORS) {
            const near = { x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, value = raw(near);
            if (isProtectedTerrainBlock(value))
                throw new TerrainPlanError("container", "El impacto tocaría un contenedor o su soporte inmediato", near, value.type);
        }
    }
    if (result.cells.length > LIMITS.maxCells)
        throw new TerrainPlanError("limit", "La adaptación supera el límite de celdas del evento");
    result.cells.sort((a, b) => b.p.y - a.p.y || a.p.x - b.p.x || a.p.z - b.p.z);
    return result;
}
