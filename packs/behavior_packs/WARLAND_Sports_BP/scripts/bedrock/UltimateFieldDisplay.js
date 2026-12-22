import { tickPlayers } from "./TickPlayers.js";
import { system, world } from "@minecraft/server";
import { ActionBar } from "../core/ActionBar.js";
import { selectedDiscState } from "../ultimate/DiscHolder.js";
import { inUltimateCourt, readUltimateFieldMatch, ultimateMember, ultimateMembers } from "../ultimate/UltimateFieldData.js";
import { ultimateByFieldEnabled } from "../ultimate/UltimateMode.js";
import { soccerClockEnabled, soccerScoreText } from "./SoccerClockRuntime.js";
import { soccerTeamsEnabled } from "./SoccerMatchData.js";
const soccerItems = new Set(["warland:soccer_ball", "warland:soccer_ball_neon", "warland:soccer_ball_retro", "warland:soccer_boot", "warland:goalkeeper_gloves"]);
export function showUltimateFieldScores() {
    if (!ultimateByFieldEnabled())
        return;
    for (const player of tickPlayers()) {
        try {
            const member = ultimateMember(player);
            if (!member || !inUltimateCourt(player.dimension, member.field, player.location, 2))
                continue;
            const selected = selectedDiscState(player);
            if (selected === undefined)
                continue;
            if (!selected) {
                const item = player.getComponent("minecraft:inventory")?.container?.getItem(player.selectedSlotIndex);
                if (soccerItems.has(item?.typeId ?? "") || (soccerClockEnabled() && soccerTeamsEnabled() && soccerScoreText(player)))
                    continue;
            }
            const match = readUltimateFieldMatch(member.field);
            if (match?.status !== "active" || match.serial !== member.serial)
                continue;
            const target = match.objective === null ? "Sin límite" : `A ${match.objective}`;
            ActionBar.showScore(player, `§cRojo ${match.red} §f- §9${match.blue} Azul §7· §f${target}`);
        }
        catch { /* Keep the existing text during a temporary API failure. */ }
    }
}
world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (initialSpawn && ultimateByFieldEnabled()) {
        try {
            ultimateMembers.refreshName(player.id, player.name);
        }
        catch { }
    }
});
system.runInterval(showUltimateFieldScores, 20);
