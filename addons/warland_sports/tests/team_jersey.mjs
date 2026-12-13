import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const data = path => JSON.parse(read(path));
const field = { dimension: "minecraft:overworld", x: 0, y: 80, z: 0 };
const away = { ...field, z: 100 };
let context = { kind: "field", field }, soccer, ultimate, worldMember, fieldMode = true;
let hasDisc = false, registered = true, practice = "red", equipped, writes = 0;
class Item {
  constructor(id) { this.typeId = id; this.properties = new Map(); }
  getDynamicProperty(k) { return this.properties.get(k); }
  setDynamicProperty(k, v) { this.properties.set(k, v); }
}
const slots = {
  getEquipment() { return equipped; },
  setEquipment(slot, item) { assert.equal(slot, "Chest"); equipped = item; writes++; }
};
const player = { dimension: { id: field.dimension }, location: { x: 0, y: 81, z: 0 }, getComponent: () => slots };
const sandbox = {
  system: { runInterval() {} }, world: { getDynamicProperty: () => registered ? "{}" : undefined },
  soccerFieldContext: () => context, knownCenters: () => [field], stadiumRecordKey: () => "registered",
  STADIUM_EDIT_BOUNDS: { x: 36, z: 29, minY: 0, maxY: 10 }, membership: () => soccer, ultimateMember: () => ultimate,
  sameMatchField: (a,b) => a.z === b.z && a.dimension === b.dimension, ultimateByFieldEnabled: () => fieldMode,
  inUltimateMatch: () => worldMember, teamOf: () => practice, hasSelectedDisc: () => hasDisc,
  ItemStack: Item, EquipmentSlot: { Chest: "Chest" }, ItemLockMode: { slot: "slot" }
};
const js = read("behavior_packs/scripts/bedrock/TeamJersey.js").replace(/^import .*;$/gm, "").replace(/^export /gm, "");
runInNewContext(js, sandbox);
function check(color) {
  sandbox.updateTeamJersey(player);
  assert.equal(equipped?.typeId, color && "warland:team_jersey_" + color);
}
check("red");
assert.equal(equipped.lockMode, "slot");
assert.equal(equipped.keepOnDeath, true);
check("red"); assert.equal(writes, 1);
soccer = { field, team: "blue" }; check("blue");
ultimate = { field, team: "red" }; hasDisc = true; check("red"); hasDisc = false; check("blue");
ultimate = { field: away, team: "red" }; hasDisc = true; check("blue");
context = { kind: "none" }; player.location.z = 27; check("blue");
player.location.z = 99; check(undefined);
player.location.z = 28; registered = false; check(undefined);
fieldMode = false; worldMember = true; check("red");
worldMember = false; check(undefined);
context = { kind: "field", field }; soccer = null; practice = "blue"; check("blue");
context = { kind: "unavailable" }; practice = null; check("blue");
context = { kind: "field", field }; check(undefined);
for (const id of ["minecraft:elytra","warland:team_jersey_blue"]) {
  const own = new Item(id); equipped = own; practice = "red"; sandbox.updateTeamJersey(player);
  assert.equal(equipped, own);
}
const model = data("resource_packs/models/entity/team_jersey.geo.json")["minecraft:geometry"][0];
for (const color of ["red","blue"]) {
  const name = "team_jersey_" + color;
  const item = data("behavior_packs/items/"+name+".json")["minecraft:item"];
  const visual = data("resource_packs/attachables/"+name+".json")["minecraft:attachable"].description;
  assert.equal(visual.identifier, item.description.identifier);
  assert.equal(item.components["minecraft:wearable"].slot, "slot.armor.chest");
  assert.equal(item.components["minecraft:wearable"].protection, 0);
  assert.equal(visual.geometry.default, model.description.identifier);
  const png = readFileSync(new URL("../resource_packs/"+visual.textures.default+".png", import.meta.url));
  assert.equal(png.readUInt32BE(16), model.description.texture_width);
  assert.equal(png.readUInt32BE(20), model.description.texture_height);
}
console.log("Camisetas de equipo, pertenencia, zona, protección de equipamiento y recursos verificados.");
