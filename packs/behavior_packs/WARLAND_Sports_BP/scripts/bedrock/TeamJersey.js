import { tickPlayers } from './TickPlayers.js';
import { EquipmentSlot, ItemLockMode, ItemStack, system, world } from "@minecraft/server";
import { sameMatchField } from "../core/MatchContracts.js";
import { teamOf } from "../core/Teams.js";
import { knownCenters, soccerFieldContext } from "../soccer/FieldRegistry.js";
import { hasSelectedDisc } from "../ultimate/DiscHolder.js";
import { ultimateMember } from "../ultimate/UltimateFieldData.js";
import { inUltimateMatch } from "../ultimate/UltimateMatch.js";
import { ultimateByFieldEnabled } from "../ultimate/UltimateMode.js";
import { membership } from "./SoccerMatchData.js";
import { STADIUM_EDIT_BOUNDS, stadiumRecordKey } from "./StadiumLayout.js";
const shirts = { red: "warland:team_jersey_red", blue: "warland:team_jersey_blue" };
const issued = "warland:issued_jersey";
// Include the changing room and stands when a stadium surrounds the field.
function nearbyField(player) {
    const dim = player.dimension, p = player.location;
    const context = soccerFieldContext(dim, p);
    if (context.kind === "field")
        return context.field;
    if (context.kind !== "none")
        return undefined;
    const bounds = STADIUM_EDIT_BOUNDS;
    for (const center of knownCenters(dim)) {
        const height = Math.floor(p.y) - center.y;
        if (Math.abs(Math.floor(p.x) - center.x) > bounds.x || Math.abs(Math.floor(p.z) - center.z) > bounds.z ||
            height < bounds.minY || height > bounds.maxY)
            continue;
        if (world.getDynamicProperty(stadiumRecordKey(dim.id, center)) !== undefined)
            return { ...center, dimension: dim.id };
    }
    return null;
}
function jerseyTeam(player) {
    const field = nearbyField(player);
    if (field === undefined)
        return undefined;
    const fieldMode = ultimateByFieldEnabled();
    const worldMember = !fieldMode && inUltimateMatch(player);
    const practice = teamOf(player);
    if (!field)
        return worldMember ? practice : null;
    const soccer = membership(player);
    const ultimate = fieldMode ? ultimateMember(player) : null;
    const footballColor = soccer && sameMatchField(soccer.field, field) ? soccer.team : null;
    const discColor = ultimate && sameMatchField(ultimate.field, field) ? ultimate.team : worldMember ? practice : null;
    if (footballColor && discColor)
        return hasSelectedDisc(player) ? discColor : footballColor;
    return footballColor ?? discColor ?? practice;
}
export function updateTeamJersey(player) {
    const gear = player.getComponent("minecraft:equippable");
    if (!gear)
        return;
    const worn = gear.getEquipment(EquipmentSlot.Chest);
    if (worn && ((worn.typeId !== shirts.red && worn.typeId !== shirts.blue) || worn.getDynamicProperty(issued) !== true))
        return;
    const team = jerseyTeam(player);
    if (team === undefined)
        return;
    const desired = team ? shirts[team] : undefined;
    if (worn?.typeId === desired)
        return;
    let shirt;
    if (desired) {
        shirt = new ItemStack(desired);
        shirt.setDynamicProperty(issued, true);
        shirt.keepOnDeath = true;
        shirt.lockMode = ItemLockMode.slot;
    }
    gear.setEquipment(EquipmentSlot.Chest, shirt);
}
system.runInterval(() => {
    for (const player of tickPlayers()) {
        try {
            updateTeamJersey(player);
        }
        catch { /* Retry after disconnects or unreadable team data. */ }
    }
}, 20);
