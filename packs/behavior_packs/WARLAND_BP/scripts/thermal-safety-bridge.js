import {registerSelectedCreeperEffects} from './selected-creeper-effects.js';
import {inSanctuary} from './sanctuary.js';
import { world, system } from "@minecraft/server";
function registerThermalSafety(teams, ready, radius = 6) {
  registerSelectedCreeperEffects(teams,ready);
  world.afterEvents.worldLoad.subscribe(() => {
    let objective = world.scoreboard.getObjective("wl_mob_permit") ?? world.scoreboard.addObjective("wl_mob_permit", "WARLAND mob safety");
    const previous = /* @__PURE__ */ new Set();
    system.runInterval(() => {
      const current = /* @__PURE__ */ new Set();
      for (const id of ["overworld", "nether", "the_end"]) for (const entity of world.getDimension(id).getEntities({ type: "warland:thermal_creeper_prototype" })) {
        current.add(entity.id);
        // The thermal blast is scripted. The damage guard still shields pets and displays.
        const blocked = !ready() || inSanctuary(entity.dimension.id,entity.location,radius);
        objective.setScore(entity.id, blocked ? -1 : system.currentTick);
      }
      for (const id of previous) if (!current.has(id)) objective.removeParticipant(id);
      previous.clear();
      for (const id of current) previous.add(id);
    }, 1);
  });
}
export {
  registerThermalSafety
};
