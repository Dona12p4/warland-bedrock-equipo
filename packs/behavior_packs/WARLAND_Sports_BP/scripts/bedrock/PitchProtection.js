import { tickPlayers } from "./TickPlayers.js";
import { isStadiumExplosionProtected } from "./StadiumManualProtection.js";
import { EquipmentSlot, system, world } from "@minecraft/server";
import { FIELD_TILES, isProtectedPitchBlock, pitchExitCandidates } from "../soccer/SoccerField.js";
const ALLOWED = new Set([
    "warland:administracion", "warland:menu", "warland:misiones", "warland:territorios", "warland:corazones",
    "warland:soccer_boot", "warland:goalkeeper_gloves", "warland:soccer_ball", "warland:soccer_ball_neon", "warland:soccer_ball_retro",
    "warland:frisbee", "warland:frisbee_red", "warland:frisbee_white", "warland:frisbee_gold",
    "warland:sports_menu", "warland:development_tools", "warland:team_jersey_red", "warland:team_jersey_blue"
]);
const EQUIPMENT = [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet, EquipmentSlot.Offhand];
const unsafeFloor = new Set(["minecraft:magma", "minecraft:magma_block", "minecraft:cactus", "minecraft:campfire", "minecraft:soul_campfire", "minecraft:powder_snow", "minecraft:fire", "minecraft:soul_fire"]);
const outside = new Map();
const notice = new Map();
/** Undefined means the inventory could not be read; never infer that it is empty. */
export function forbiddenItem(player) {
    try {
        const inventory = player.getComponent("minecraft:inventory")?.container;
        const equipment = player.getComponent("minecraft:equippable");
        if (!inventory || !equipment)
            return undefined;
        for (let i = 0; i < inventory.size; i++) {
            const item = inventory.getItem(i);
            if (item && !ALLOWED.has(item.typeId))
                return item.typeId;
        }
        for (const slot of EQUIPMENT) {
            const item = equipment.getEquipment(slot);
            if (item && !ALLOWED.has(item.typeId))
                return item.typeId;
        }
        return null;
    }
    catch {
        return undefined;
    }
}
function safeDestination(player, p) {
    try {
        if (isProtectedPitchBlock(player.dimension, p))
            return false;
        const x = Math.floor(p.x), z = Math.floor(p.z), feet = Math.floor(p.y);
        const floor = player.dimension.getBlock({ x, y: feet - 1, z });
        const body = player.dimension.getBlock({ x, y: feet, z });
        const head = player.dimension.getBlock({ x, y: feet + 1, z });
        return !!floor && !floor.isAir && !floor.isLiquid && !unsafeFloor.has(floor.typeId) && !!body?.isAir && !!head?.isAir;
    }
    catch {
        return false;
    }
}
function notify(player, message) {
    if (system.currentTick < (notice.get(player.id) ?? 0))
        return;
    notice.set(player.id, system.currentTick + 100);
    try {
        player.sendMessage(message);
    }
    catch { /* Player disconnected. */ }
}
export function tickPitchAccess() {
    const seen = new Set();
    for (const player of tickPlayers()) {
        try {
            seen.add(player.id);
            const p = player.location, dim = player.dimension;
            if (!isProtectedPitchBlock(dim, p)) {
                outside.set(player.id, { dimension: dim.id, location: { ...p } });
                continue;
            }
            // La resistencia y la entrada comparten la misma decisión de cancha. Un fallo del
            // efecto no debe saltarse la comprobación del inventario.
            try {
                const effect = player.getEffect("resistance");
                if (!effect || effect.amplifier < 4 || (effect.amplifier === 4 && effect.duration <= 12))
                    player.addEffect("resistance", 25, { amplifier: 4, showParticles: false });
            }
            catch { /* Se vuelve a comprobar en el siguiente tick. */ }
            const forbidden = forbiddenItem(player);
            if (!forbidden)
                continue;
            const last = outside.get(player.id);
            const candidates = pitchExitCandidates(dim, p);
            if (last?.dimension === dim.id && Math.hypot(last.location.x - p.x, last.location.y - p.y, last.location.z - p.z) <= 8)
                candidates.unshift(last.location);
            let ejected = false;
            for (const base of candidates) {
                for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
                    const target = { x: base.x, y: Math.floor(base.y) + dy, z: base.z };
                    if (!safeDestination(player, target))
                        continue;
                    if (player.tryTeleport(target, { checkForBlocks: true })) {
                        ejected = true;
                        break;
                    }
                }
                if (ejected)
                    break;
            }
            notify(player, ejected ? "§eCancha: guarda los objetos ajenos al deporte para entrar. Si hay vestidor junto a la banda, toca una taquilla y después su cofre de Ender personal." : "§cCancha: guarda los objetos ajenos al deporte. No se encontró una salida segura; inténtalo de nuevo.");
        }
        catch { /* Retry next tick, preserving all items on API or chunk failures. */ }
    }
    for (const id of outside.keys())
        if (!seen.has(id)) {
            outside.delete(id);
            notice.delete(id);
        }
}
world.beforeEvents.explosion.subscribe(event => {
    try {
        const blocks = event.getImpactedBlocks();
        // Preserve the entire impact, including exterior blocks, when it reaches a registered stadium.
        // Keep the native explosion (sound/particles/entity effects); only its block list changes.
        // Only native TNT guarantees that source.location is the detonation, not a remote initiator.
        if (blocks.some(block => isStadiumExplosionProtected(event.dimension, block.location)) ||
            (event.source?.typeId === "minecraft:tnt" && isStadiumExplosionProtected(event.dimension, event.source.location))) {
            event.setImpactedBlocks([]);
            // Fail closed if the API refuses the empty list; never reconstruct blocks after damage.
            if (event.getImpactedBlocks().length !== 0)
                event.cancel = true;
            return;
        }
        const allowed = blocks.filter(block => !FIELD_TILES.has(block.typeId) && !isProtectedPitchBlock(event.dimension, block.location));
        if (allowed.length !== blocks.length)
            event.setImpactedBlocks(allowed);
    }
    catch {
        event.cancel = true; /* Preserve the pitch if its protection cannot be checked. */
    }
});
system.runInterval(tickPitchAccess, 1);
