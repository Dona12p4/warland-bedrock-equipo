export { VERSION } from "./Version.js";
export const NS = "warland_venue";
export const IDS = {
    rock: "warland_meteor:rock", core: "warland_meteor:core",
    fragment: "warland_meteor:fragment", meteor: "warland_meteor:falling_meteor",
    slot: "warland_meteor:slot", open: "warland_meteor:open",
    meteorV2: "warland_meteor:falling_meteor_v2", frame: "warland_venue:visual_frame",
    handoff: "warland_venue:handoff",
    lightAnchor: "warland_venue:light_anchor_y",
    readable: "warland_meteor:readable",
};
export const PRESENTATION = { radius: 30, cameraMs: 8000, cameraOffset: { x: 24, y: 18, z: 24 },
    fallSound: "warland_meteor.fall", impactSound: "warland_meteor.impact",
    cameraReturnAttempts: 6, cameraReturnInterval: 2, handoffTicks: 10, handoffFlushTicks: 2,
    fractureDustLeadTicks: 4, fractureDustOffset: { x: 0, y: 4.5, z: 0 },
    trailInterval: 2, trailOffset: { x: 1.5, y: 8.5, z: -.625 },
};
export const LIMITS = {
    radius: 6.5, depth: 6, surveyRadius: 9, protectionRadius: 50,
    floor: -10, ceiling: 20, operationsPerTick: 32, maxEvents: 1,
    contactOperationsPerTick: 96, contactCellsPerTick: 8,
    confirmedCellsPerTick: 32,
    fluidOperationsPerTick: 160, fluidCellsPerTick: 16, fluidSliceMs: 3,
    planStepsPerTick: 256, planSliceMs: 8,
    groupedClearCells: 64, groupedOperationsPerTick: 640,
    coreCount: 24, sealMs: 180_000, durationMs: 1_800_000,
    shortSealMs: 10_000, shortDurationMs: 60_000, impactTick: 32,
    animationTicks: 80, maxPreparationMs: 120_000, maxCells: 2500,
};
export const TOOLS = new Set(["minecraft:diamond_pickaxe", "minecraft:netherite_pickaxe"]);
// La lista no demuestra origen natural. Solo se usa en una parcela autorizada.
// Gravedad, árboles, fluidos, construcciones y bloques desconocidos se rechazan en este lote.
export const NATURAL = new Set([
    "minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:rooted_dirt",
    "minecraft:stone", "minecraft:granite", "minecraft:diorite", "minecraft:andesite",
    "minecraft:deepslate", "minecraft:tuff", "minecraft:bedrock",
]);
export const AIR = new Set(["minecraft:air"]);
export const PLANTS = new Set(["minecraft:short_grass", "minecraft:tallgrass"]);
