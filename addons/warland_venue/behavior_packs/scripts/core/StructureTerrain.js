import { isProtectedTerrainBlock, meteorSinglePlants, meteorSurfaceMaterials } from '../events/meteor/TerrainPlan.js';
// Ordinary full blocks can be backed up and restored. Keep inventories, technical blocks
// and unknown add-on blocks out of the placement filter, even in an otherwise viable site.
export const structureGround = new Set([...meteorSurfaceMaterials, ...[
        'smooth_stone', 'terracotta', 'snow_block', 'cobbled_deepslate', 'polished_deepslate', 'deepslate_tiles',
        'cracked_deepslate_tiles', 'deepslate_bricks', 'cracked_deepslate_bricks', 'chiseled_deepslate',
    ].map(id => 'minecraft:' + id)].filter(id => !isProtectedTerrainBlock(id)));
// A surface that gives way under a player cannot serve as an exit or a foundation.
export const firmStructureGround = (id) => structureGround.has(id) && id !== 'minecraft:powder_snow';
export const singleCover = new Set([...meteorSinglePlants, 'minecraft:air', 'minecraft:short_dry_grass', 'minecraft:tall_dry_grass']);
