import { BlockTypes, LiquidType, world } from "@minecraft/server";
import { knownCenters } from "../soccer/FieldRegistry.js";
import { STADIUM_EDIT_BOUNDS as bounds, stadiumRecordKey } from "./StadiumLayout.js";
/** No nearest-centre selection or chunk reads. Pending installations are protected too. */
function isStadiumVolumeProtected(dim, position, margin) {
    const p = { x: Math.floor(position.x), y: Math.floor(position.y), z: Math.floor(position.z) };
    for (const center of knownCenters(dim)) {
        const dx = Math.max(0, Math.abs(p.x - center.x) - bounds.x);
        const dz = Math.max(0, Math.abs(p.z - center.z) - bounds.z);
        const dy = Math.max(0, center.y + bounds.minY - p.y, p.y - center.y - bounds.maxY);
        if (dx * dx + dy * dy + dz * dz > margin * margin)
            continue;
        try {
            const raw = world.getDynamicProperty(stadiumRecordKey(dim.id, center));
            if (raw === undefined)
                continue; // A standalone pitch retains its previous policy.
            const record = typeof raw === "string" ? JSON.parse(raw) : undefined;
            if (record?.phase === "installed" || record?.phase === "pending")
                return true;
            // Preserve an existing but damaged record until the operator can inspect it.
            return true;
        }
        catch {
            return true;
        }
    }
    return false;
}
/** Manual editing retains exactly the original inclusive volume. */
export function isStadiumEditProtected(dim, position) {
    return isStadiumVolumeProtected(dim, position, 0);
}
/** Blast-only allowance for a damaged/missing fence: one block from the registered box. */
export function isStadiumExplosionProtected(dim, position) {
    return isStadiumVolumeProtected(dim, position, 1);
}
const offsets = {
    Down: { x: 0, y: -1, z: 0 }, Up: { x: 0, y: 1, z: 0 },
    North: { x: 0, y: 0, z: -1 }, South: { x: 0, y: 0, z: 1 },
    West: { x: -1, y: 0, z: 0 }, East: { x: 1, y: 0, z: 0 }
};
const aliases = new Set([
    "bed", "wooden_door", "iron_door", "sign", "hanging_sign", "banner",
    "reeds", "redstone", "repeater", "comparator", "string", "brewing_stand", "cauldron",
    "wheat_seeds", "beetroot_seeds", "melon_seeds", "pumpkin_seeds", "torchflower_seeds", "pitcher_pod",
    "carrot", "potato", "sweet_berries", "glow_berries", "cocoa_beans", "nether_wart",
    "frame", "glow_frame", "flower_pot", "skull", "flint_and_steel", "fire_charge"
].map(id => "minecraft:" + id));
function placeable(id) {
    try {
        if (BlockTypes.get(id))
            return true;
    }
    catch { /* Item aliases need explicit handling. */ }
    return aliases.has(id) || /^minecraft:(?:.*_sign|.*_bed|.*_door|.*_banner|(?:water|lava|powder_snow|cod|salmon|pufferfish|tropical_fish|axolotl|tadpole)_bucket)$/.test(id);
}
/** Before-event only. Never removes blocks, edits inventory or filters repeated presses. */
export function blocksStadiumPlacement(event) {
    if (!event.itemStack)
        return false;
    // A normal click opens the personal chest even with a block in hand. Sneaking places against it.
    if (event.block.typeId === "minecraft:ender_chest" && !event.player.isSneaking)
        return false;
    const id = event.itemStack.typeId;
    if (!placeable(id))
        return false;
    const offset = offsets[event.blockFace];
    if (!offset)
        return false;
    const p = event.block.location;
    const adjacent = { x: p.x + offset.x, y: p.y + offset.y, z: p.z + offset.z };
    const blockId = event.block.typeId;
    // The API has no isReplaceable flag. Cover native replaceable vegetation/layers explicitly.
    // A solid boundary block is NOT itself a placement target: placing wholly outside remains legal.
    const replaceable = event.block.isAir || event.block.isLiquid ||
        /^minecraft:(?:air|water|flowing_water|lava|flowing_lava|tallgrass|short_grass|tall_grass|fern|large_fern|deadbush|dead_bush|snow_layer|vine|glow_lichen|seagrass|tall_seagrass|fire|soul_fire)$/.test(blockId);
    let mergeSlab = false, fillBlock = false;
    if (/slab/.test(id) && /slab/.test(blockId) && !/double/.test(blockId)) {
        try {
            // Resolve the actual item alias from the block, not merely two identifiers containing "slab".
            if (event.block.getItemStack(1, true)?.typeId === id) {
                const states = event.block.permutation.getAllStates();
                const half = states["minecraft:vertical_half"];
                const top = half === "top" || states["top_slot_bit"] === true;
                const bottom = half === "bottom" || states["top_slot_bit"] === false;
                const side = event.blockFace !== "Up" && event.blockFace !== "Down";
                mergeSlab = (!top && !bottom) || (top && (event.blockFace === "Down" || (side && event.faceLocation.y <= 0.5))) ||
                    (bottom && (event.blockFace === "Up" || (side && event.faceLocation.y > 0.5)));
            }
        }
        catch {
            mergeSlab = true;
        } // Unreadable possible merge must not modify a protected cell.
    }
    if (/^minecraft:(?:water|cod|salmon|pufferfish|tropical_fish|axolotl|tadpole)_bucket$/.test(id)) {
        try {
            fillBlock = !event.block.isWaterlogged && event.block.canContainLiquid(LiquidType.Water);
        }
        catch {
            fillBlock = true;
        }
    }
    // Native BDS control: a normal block replaces the clicked short grass, even when
    // its clicked face points into the stadium. Do not mistake that adjacent cell for the target.
    // Retain conservative candidates for other replaceables/item aliases until characterized.
    let replacesShortGrass = false;
    if (/^minecraft:(?:short_grass|tallgrass)$/.test(blockId)) {
        try {
            replacesShortGrass = BlockTypes.get(id) !== undefined;
        }
        catch { /* Keep conservative candidates. */ }
    }
    const cells = replacesShortGrass ? [p] : replaceable || mergeSlab || fillBlock ? [p, adjacent] : [adjacent];
    const candidates = [...cells];
    if (/(?:_door|:wooden_door|:iron_door)$/.test(id) || /:(?:sunflower|lilac|rose_bush|peony|double_plant|pitcher_pod)$/.test(id)) {
        candidates.push(...cells.map(cell => ({ ...cell, y: cell.y + 1 })));
    }
    if (/(?:_bed|:bed)$/.test(id)) {
        const view = event.player.getViewDirection();
        const step = Math.abs(view.x) > Math.abs(view.z) ? { x: Math.sign(view.x), z: 0 } : { x: 0, z: Math.sign(view.z) || 1 };
        candidates.push(...cells.map(cell => ({ ...cell, x: cell.x + step.x, z: cell.z + step.z })));
    }
    return candidates.some(cell => isStadiumEditProtected(event.block.dimension, cell));
}
