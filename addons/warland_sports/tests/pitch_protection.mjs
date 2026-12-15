import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
let code = readFileSync(new URL("../behavior_packs/scripts/bedrock/PitchProtection.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
code += "\nglobalThis.api={forbiddenItem,tickPitchAccess};";
const handlers = {}, system = { currentTick: 1, runInterval(fn) { handlers.tick = fn; } };
const EQUIPMENT = { Head: "head", Chest: "chest", Legs: "legs", Feet: "feet", Offhand: "offhand" };
let slots = [], gear = {}, available = true, floor = true, canTeleport = true, messages = [];
const dimension = { id: "overworld", getBlock({ y }) { return y === 0 ? { typeId: "minecraft:stone", isAir: !floor, isLiquid: false } : { isAir: true, isLiquid: false }; } };
const player = { id: "p", dimension, location: { x: 0, y: 1, z: 0 }, getComponent(name) {
  if (!available) return undefined;
  return name === "minecraft:inventory" ? { container: { size: slots.length, getItem: i => slots[i] } } : { getEquipment: slot => gear[slot] };
}, effects: [], getEffect() { return this.effect; }, addEffect(...args) { if (this.failEffect) throw Error("effect unavailable"); this.effects.push(args); },
tryTeleport(p) { if (!canTeleport) return false; this.location = { ...p }; return true; }, sendMessage(m) { messages.push(m); } };
const world = { getAllPlayers: () => [player], beforeEvents: { explosion: { subscribe(fn) { handlers.explosion = fn; } } } };
const inside = (_d, p) => Math.abs(p.x) <= 5;
const ctx = { tickPlayers: () => world.getAllPlayers(), isStadiumExplosionProtected: () => false, world, system, EquipmentSlot: EQUIPMENT, FIELD_TILES: new Set(["warland:pitch_block"]), isProtectedPitchBlock: inside,
  pitchExitCandidates: () => [{ x: 7, y: 1, z: 0 }], Set, Map, Math };
runInNewContext(code, ctx); const a = ctx.api;
slots = [{ typeId: "warland:frisbee" }, { typeId: "warland:sports_menu" }, { typeId: "warland:development_tools" }];
gear = { offhand: { typeId: "warland:goalkeeper_gloves" } };
assert.equal(a.forbiddenItem(player), null); handlers.tick(); assert.equal(player.location.x, 0, "sports kit enters");
slots.push({ typeId: "minecraft:diamond" }); handlers.tick(); assert.equal(player.location.x, 7, "forbidden item ejects a player who starts inside");
assert.equal(slots[3].typeId, "minecraft:diamond", "inventory is untouched");
player.location = { x: 0, y: 1, z: 0 }; slots.pop(); gear.head = { typeId: "minecraft:diamond_helmet" };
handlers.tick(); assert.equal(player.location.x, 7, "equipped armor is checked"); assert.ok(gear.head);
player.location = { x: 0, y: 1, z: 0 }; available = false; handlers.tick(); assert.equal(player.location.x, 0, "unavailable inventory is not interpreted as empty or forbidden");
available = true; floor = false; handlers.tick(); assert.equal(player.location.x, 0, "no teleport into void when an exit is unsafe");
floor = true; gear = {}; slots = []; handlers.tick(); assert.equal(player.location.x, 0);
slots.push({ typeId: "minecraft:fishing_rod" }); handlers.tick(); assert.equal(player.location.x, 7, "an item acquired inside triggers ejection");
// Resistencia: mismos valores que antes, ahora decidida junto con el acceso a la cancha.
player.location = { x: 0, y: 1, z: 0 }; slots = []; gear = {}; player.effects.length = 0;
handlers.tick();
assert.equal(player.effects.length, 1, "players on the pitch receive damage protection");
assert.deepEqual(JSON.parse(JSON.stringify(player.effects[0])), ["resistance", 25, { amplifier: 4, showParticles: false }]);
player.effect = { amplifier: 4, duration: 30 }; handlers.tick(); assert.equal(player.effects.length, 1, "a healthy effect is not renewed");
player.effect = { amplifier: 4, duration: 12 }; handlers.tick(); assert.equal(player.effects.length, 2, "an effect about to expire is renewed");
player.effect = { amplifier: 3, duration: 100 }; handlers.tick(); assert.equal(player.effects.length, 3, "a weaker effect is replaced");
player.effect = undefined; player.location = { x: 20, y: 1, z: 0 }; handlers.tick(); assert.equal(player.effects.length, 3, "no protection is applied outside the pitch");
player.location = { x: 0, y: 1, z: 0 }; player.failEffect = true; slots = [{ typeId: "minecraft:diamond" }];
handlers.tick(); assert.equal(player.location.x, 7, "an effect failure does not skip the inventory gate");
player.failEffect = false; slots = []; player.location = { x: 0, y: 1, z: 0 };
// Objetos de los demás addons permitidos dentro de la cancha.
for (const id of ["warland:administracion", "warland:menu", "warland:misiones", "warland:territorios", "warland:corazones"]) {
  slots = [{ typeId: id }]; assert.equal(a.forbiddenItem(player), null, `${id} is allowed on the pitch`);
}
slots = [];
const protectedBlock = { typeId: "minecraft:white_concrete", location: { x: 1, y: 1, z: 0 } };
const pitchTile = { typeId: "warland:pitch_block", location: { x: 20, y: 0, z: 0 } };
const outsideBlock = { typeId: "minecraft:stone", location: { x: 12, y: 0, z: 0 } };
let result; handlers.explosion({ dimension, getImpactedBlocks: () => [protectedBlock, pitchTile, outsideBlock], setImpactedBlocks: blocks => { result = blocks; } });
assert.deepEqual(result, [outsideBlock], "explosion preserves registered goal blocks and unregistered sports tiles");
const failedEvent = { dimension, getImpactedBlocks() { throw Error("unavailable"); }, cancel: false };
handlers.explosion(failedEvent); assert.equal(failedEvent.cancel, true, "an uncheckable explosion is cancelled");
console.log("Pitch protection checks passed");
