import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

let code = readFileSync(new URL("../behavior_packs/scripts/bedrock/TestDummyTools.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
code += "\nglobalThis.api={closestDummy,configureNearbyDummy,toggleDummyReceiver,tickDummyMovement,dummyReceiverEnabled};";
let enabled = false, blocked = false, floor = true;
const props = new Map(), entityProperties = new Map(), entities = [], player = { id: "p", location: { x: 0, y: 2, z: 0 } };
const dimension = { id: "overworld", getEntities: ({ type }) => entities.filter(e => e.typeId === type), getBlock: () => ({ isAir: !floor, isLiquid: false }) };
player.dimension = dimension;
const dummy = { id: "d", typeId: "warland:test_dummy_red", location: { x: 1, y: 2, z: 0 }, dimension,
  isValid: true,
  getDynamicProperty: key => props.get(key), setDynamicProperty: (key, value) => props.set(key, value),
  getProperty: key => entityProperties.get(key) ?? false, setProperty: (key, value) => entityProperties.set(key, value),
  tryTeleport(to, options) { assert.equal(options.checkForBlocks, true); if (blocked) return false; this.location = to; return true; } };
entities.push(dummy);
const ctx = { tickPlayers: () => [player], world: { getAllPlayers: () => [player], afterEvents: { entityLoad: { subscribe() {} } } }, system: { runInterval() {} }, sportsWorldState: { number: () => enabled ? 1 : 0 }, Math, Object, Set, Map };
runInNewContext(code, ctx);
const a = ctx.api;
assert.equal(a.closestDummy(player), dummy);
assert.equal(a.configureNearbyDummy(player, "follow", dummy), true);
player.location.x = -4;
a.tickDummyMovement(); assert.equal(dummy.location.x, 1, "disabled switch prevents movement");
enabled = true; a.tickDummyMovement(); assert.ok(Math.abs(dummy.location.x - 0.65) < 1e-9, "follow advances 0.35 blocks per two-tick interval");
assert.equal(dummy.getProperty("warland:dummy_walking"), true, "walking visual starts after a successful step");
enabled = false; a.tickDummyMovement(); assert.equal(dummy.getProperty("warland:dummy_walking"), false, "disabling the switch stops the animation"); enabled = true;
const saved = dummy.location.x; floor = false; a.tickDummyMovement(); assert.equal(dummy.location.x, saved, "dummy does not step into a gap");
assert.equal(dummy.getProperty("warland:dummy_walking"), false, "walking visual stops when blocked");
floor = true; blocked = true; a.tickDummyMovement(); assert.equal(dummy.location.x, saved, "blocked teleport cannot move through a wall");
blocked = false; player.location.x = 0;
assert.equal(a.configureNearbyDummy(player, "patrol", dummy), true);
const origin = dummy.location.x; a.tickDummyMovement(); assert.ok(Math.abs(dummy.location.x - origin - 0.1) < 1e-9, "patrol retains its original speed");
for (let i = 0; i < 40; i++) a.tickDummyMovement(); assert.ok(dummy.location.x < origin + 3, "patrol reverses at its endpoint");
assert.equal(a.toggleDummyReceiver(player, dummy), true); assert.equal(a.dummyReceiverEnabled(dummy), true);
assert.equal(a.toggleDummyReceiver(player, dummy), false); assert.equal(a.dummyReceiverEnabled(dummy), false);
assert.equal(a.configureNearbyDummy(player, "still", dummy), true); const stopped = dummy.location.x; a.tickDummyMovement(); assert.equal(dummy.location.x, stopped);
player.location.x = 100; assert.equal(a.toggleDummyReceiver(player, dummy), null, "a dummy that moved out of reach is not configured");
console.log("Dummy phase 4 checks passed");
