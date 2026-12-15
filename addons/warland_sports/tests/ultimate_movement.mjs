import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const root = new URL("../behavior_packs/scripts/ultimate/", import.meta.url);
const source = name => readFileSync(new URL(name, root), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
const state = new Map(), messages = [], players = [];
const system = { currentTick: 0, runInterval() {} };
const world = { getAllPlayers: () => players, sendMessage: text => messages.push(text) };
const sportsWorldState = { number: key => state.get(key) ?? 0, set: (key, value) => state.set(key, value) };
function createContext() {
  const context = { tickPlayers: () => world.getAllPlayers(), tickFieldPivots() {}, ultimateByFieldEnabled: () => false, ACTIVE: "warland:ultimate_match_active", system, world, sportsWorldState, EquipmentSlot: { Mainhand: "mainhand" }, Set, Map, Math, JSON, Number };
  runInNewContext(source("DiscHolder.js"), context);
  runInNewContext(source("UltimateMatch.js"), context);
  runInNewContext(source("UltimateMovement.js") + "\nglobalThis.api = { ultimateMatchId, inUltimateMatch, startUltimateMatch, endUltimateMatch, setUltimateParticipation, establishUltimatePivot, clearUltimatePivot, ultimateTravelBlocked, tickUltimateMovement, pivots };", context);
  return context.api;
}
const sounds = [];
const properties = new Map(), notices = [], slots = [{ typeId: "warland:frisbee" }, undefined];
let unavailable = false;
const player = { id: "p", selectedSlotIndex: 0, location: { x: 0, y: 1, z: 0 }, dimension: { id: "overworld" },
  getDynamicProperty: key => properties.get(key), setDynamicProperty(key, value) { if (value === undefined) properties.delete(key); else properties.set(key, value); },
  getComponent(name) { if (name === "minecraft:inventory") return unavailable ? undefined : { container: { size: slots.length, getItem: index => slots[index] } }; return { getEquipment: () => slots[this.selectedSlotIndex] }; },
  playSound: id => sounds.push(id), sendMessage: text => notices.push(text) };
players.push(player);
let api = createContext();
api.tickUltimateMovement(); player.location.x = 10;
assert.equal(api.ultimateTravelBlocked(player), false, "practice is unrestricted without a match");
assert.equal(api.startUltimateMatch(), true);
api.tickUltimateMovement(); player.location.x = 15;
assert.equal(api.ultimateTravelBlocked(player), false, "opening a match does not restrict players who did not join");
assert.equal(api.setUltimateParticipation(player, true), true);
player.location.x = 0; api.tickUltimateMovement();
player.location.x = 3; assert.equal(api.ultimateTravelBlocked(player), false);
player.location.x = 3.1; assert.equal(api.ultimateTravelBlocked(player), true);
assert.match(notices.at(-1), /Desplazamiento/);
assert.equal(api.ultimateTravelBlocked(player), true);
assert.equal(notices.filter(n => n.includes("Desplazamiento")).length, 1, "violation does not spam");
slots[1] = slots[0]; slots[0] = { typeId: "minecraft:stick" };
api.tickUltimateMovement();
assert.equal(api.ultimateTravelBlocked(player), true, "changing selected slots does not reset the pivot");
unavailable = true; system.currentTick = 30; api.tickUltimateMovement();
assert.equal(api.ultimateTravelBlocked(player), true, "unavailable inventory does not erase a pivot");
unavailable = false;
api = createContext();
assert.equal(api.ultimateTravelBlocked(player), true, "reload restores the same active pivot and violation");
player.location.x = 2.7; assert.equal(api.ultimateTravelBlocked(player), true);
player.location.x = 2.5; assert.equal(api.ultimateTravelBlocked(player), false);
assert.match(notices.at(-1), /Pivote recuperado/);
assert.deepEqual(sounds, ["warland.preview.foul"], "the violation sounds once across checks and reload");
api.clearUltimatePivot(player);
player.location.x = 10; api.establishUltimatePivot(player); player.location.x = 14;
assert.equal(api.ultimateTravelBlocked(player), true, "a pickup establishes the pivot before the next scheduled tick");
player.dimension.id = "nether"; assert.equal(api.ultimateTravelBlocked(player), true);
player.dimension.id = "overworld"; player.location.x = 10; assert.equal(api.ultimateTravelBlocked(player), false);
state.set("warland:ultimate_red_score", 3); state.set("warland:ultimate_blue_score", 2);
api.endUltimateMatch(); player.location.x = 50;
assert.ok(messages.at(-1).includes("Rojo 3") && messages.at(-1).includes("Azul 2") && messages.at(-1).includes("global"), "closing reports the global score without claiming it belongs exclusively to the match");
assert.equal(state.get("warland:ultimate_red_score"), 3, "closing does not reset existing scores");
assert.equal(api.ultimateTravelBlocked(player), false, "closing the match releases its players");
api.startUltimateMatch();
assert.equal(api.inUltimateMatch(player), false, "a later match does not silently reuse old participation");
assert.equal(api.ultimateTravelBlocked(player), false);
// Sin partido mundial activo no se conservan pivotes en memoria.
api.startUltimateMatch(); api.setUltimateParticipation(player, true); player.location.x = 0; api.tickUltimateMovement(); api.establishUltimatePivot(player);
assert.equal(api.pivots.size > 0, true, "an active participant keeps a pivot");
api.endUltimateMatch(); api.tickUltimateMovement();
assert.equal(api.pivots.size, 0, "no match clears every pivot counter");
console.log("Ultimate match and movement checks passed");
