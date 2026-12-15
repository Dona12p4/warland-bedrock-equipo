import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Campo oculto (9288,8200) del buscador de Ultimate, solo en warland:el_pasado.
let code = readFileSync(new URL("../behavior_packs/scripts/bedrock/UltimateFieldMenu.js", import.meta.url), "utf8")
  .replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
code += "\nglobalThis.api = { showUltimateFields };";
const shown = [];
let entries = [];
const ctx = {
  world: {}, ultimateByFieldEnabled: () => true, ultimateModeGeneration: () => 0,
  registeredSoccerFields: () => entries, readUltimateFieldMatch: () => null, ultimateCourtAvailable: () => true,
  coordinates: c => `X ${c.x}, Z ${c.z}`, back: ["back", "Volver", "back"],
  choose: async (_p, _title, _body, actions) => { shown.push(actions.map(a => a[1])); return "back"; },
  Math, Number, String
};
runInNewContext(code, ctx);
const field = (x, z, distance) => ({ center: { x, y: 64, z }, status: "available", distance });
const player = dimension => ({ isValid: true, dimension: { id: dimension }, location: { x: 0, y: 64, z: 0 }, sendMessage() {} });
entries = [field(9288, 8200, 11), field(1, 2, 22)];
await ctx.api.showUltimateFields(player("warland:el_pasado"));
assert(shown[0].some(label => label.includes("A 22 bloques")) && !shown[0].some(label => label.includes("A 11 bloques")), "(9288,8200) is hidden in warland:el_pasado");
await ctx.api.showUltimateFields(player("overworld"));
assert(shown[1].some(label => label.includes("A 11 bloques")), "the same coordinates stay visible in other dimensions");
entries = [field(9544, 8200, 33)];
await ctx.api.showUltimateFields(player("warland:el_pasado"));
assert(shown[2].some(label => label.includes("A 33 bloques")), "(9544,8200) is only hidden by the Sports menu");
console.log("Ultimate field menu hidden-field checks passed");
