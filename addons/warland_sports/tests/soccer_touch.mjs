import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const path = new URL("../behavior_packs/scripts/soccer/SoccerTouch.js", import.meta.url);
let source = readFileSync(path, "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
source += "\nreturn {recordSoccerTouch,evaluateSoccerGoal,announceRejectedGoal,invalidateUncertainContact,restoreNutmegTouch};";
const A = { dimension: "overworld", x: 0, y: 0, z: 0 }, B = { ...A, x: 100 };
const equal = (a, b) => a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z;
const properties = new Map(), messages = [], state = {};
let active = true, teamEnabled = true, epoch = 0, contextField = A, failWrite = false, members = new Map();
const match = { serial: 1, status: "active" }, system = { currentTick: 100 };
const actor = { id: "player", typeId: "minecraft:player", sendMessage: text => messages.push(["player", text]) };
const diagnostic = { id: "diag", sendMessage: text => messages.push(["diag", text]) };
const dummy = { id: "dummy", typeId: "warland:test_dummy_red" };
const ball = { id: "ball", dimension: { id: "overworld" }, location: { x: 0, y: 1, z: 0 },
  getDynamicProperty: key => properties.get(key), setDynamicProperty(key, value) { if (failWrite) throw Error("failure"); properties.set(key, value); } };
state.entity = ball;
members.set(actor.id, { id: actor.id, field: A, serial: 1, revision: 1, team: "red" });
const ctx = { system, world: { getAllPlayers: () => [actor, diagnostic], sendMessage: m => messages.push(["world", m]), afterEvents: { entityRemove: { subscribe() {} } } },
  sameSoccerField: equal, membership: p => members.get(p.id) ?? null, soccerMembers: { get: id => members.get(id) ?? null }, membersOf: () => [...members.values()],
  soccerDiagnosticEnabled: p => p.id === "diag", readSoccerMatch: () => match,
  soccerScoringEnabled: () => active && teamEnabled, soccerRulesEpoch: () => epoch,
  soccerFieldContext: () => ({ kind: "field", field: contextField }), Set, Math, JSON, console };
const api = runInNewContext(`(()=>{${source}})()`, ctx);
for (const [label, kind] of [["patada", "kick"], ["vaselina", "kick"], ["cabezazo", "header"], ["efecto", "kick"], ["caño", "foot"], ["rebote", "foot"], ["saque de portero", "keeper_throw"]]) {
  system.currentTick++; api.recordSoccerTouch(state, actor, kind); assert.equal(api.evaluateSoccerGoal(state).allowed, true, `${label}: member's recorded touch may score`);
}
api.recordSoccerTouch(state, dummy, "dummy"); let result = api.evaluateSoccerGoal(state); assert.equal(result.allowed, false); assert.equal(result.reason, "contacto de dummy");
api.recordSoccerTouch(state, undefined, "unknown"); result = api.evaluateSoccerGoal(state); assert.equal(result.allowed, false); api.announceRejectedGoal(result);
assert(messages.some(([id]) => id === "player") && messages.some(([id]) => id === "diag"), "unknown scorer informs connected members and diagnostic subscribers");
const nonmember = { id: "outsider", typeId: "minecraft:player" }; api.recordSoccerTouch(state, nonmember, "kick"); result = api.evaluateSoccerGoal(state); assert.equal(result.allowed, false); assert.equal(result.actor, "outsider");
api.recordSoccerTouch(state, actor, "kick"); members.get(actor.id).revision++; assert.equal(api.evaluateSoccerGoal(state).allowed, false, "team or membership change invalidates the old shot");
api.recordSoccerTouch(state, actor, "kick"); contextField = B; assert.equal(api.evaluateSoccerGoal(state).allowed, false, "a shot belonging to another field cannot score"); contextField = A;
api.recordSoccerTouch(state, actor, "kick"); failWrite = true; api.recordSoccerTouch(state, nonmember, "foot"); assert.equal(api.evaluateSoccerGoal(state).allowed, false, "a failed write cannot preserve a previous valid actor"); failWrite = false;
api.recordSoccerTouch(state, actor, "kick"); epoch++; assert.equal(api.evaluateSoccerGoal(state).allowed, false, "switch changes invalidate previous shots");
const before = properties.get("warland:soccer_touch_v1"); active = false; api.recordSoccerTouch(state, nonmember, "kick"); assert.equal(properties.get("warland:soccer_touch_v1"), before, "scoring switch off writes no touches");
active = true; teamEnabled = false; api.recordSoccerTouch(state, nonmember, "kick"); assert.equal(properties.get("warland:soccer_touch_v1"), before, "team switch off writes no touches");
teamEnabled = true; api.recordSoccerTouch(state, actor, "kick");
system.currentTick++;
state.previousPosition = { x: -1, y: 1, z: 0 };
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0 } }]);
assert.equal(api.evaluateSoccerGoal(state).allowed, false, "a possible unobserved contact invalidates the previous actor even without a velocity change");
api.recordSoccerTouch(state, nonmember, "foot");
assert.equal(api.evaluateSoccerGoal(state).allowed, false, "a recognized nonmember cannot score");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
api.invalidateUncertainContact(state, [{ ...dummy, location: { x: -0.5, y: 0, z: 0 } }]);
assert.equal(api.evaluateSoccerGoal(state).allowed, false, "a possible body-height dummy contact never preserves a member's goal");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0 } }, { ...dummy, location: { x: -0.4, y: 0, z: 0 } }]);
api.recordSoccerTouch(state, actor, "header");
assert.equal(api.evaluateSoccerGoal(state).allowed, false, "simultaneous possible contacts cannot be resolved arbitrarily");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
state.directHandThrow = { playerId: actor.id, team: "red" };
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0 } }]);
api.restoreNutmegTouch(state, nonmember);
assert.equal(api.evaluateSoccerGoal(state).allowed, true, "verified nutmeg restores the shooter without inventing contact");
assert.equal(state.directHandThrow.playerId, actor.id, "a nutmeg without contact does not end a direct hand throw");
system.currentTick++; api.recordSoccerTouch(state, nonmember, "foot");
assert.equal(state.directHandThrow, undefined, "a verified touch by another player ends the direct hand throw");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0.8 } }]);
assert.equal(api.evaluateSoccerGoal(state).allowed, true, "passing near an actor outside the contact box retains attribution");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0.63 } }]);
assert.equal(api.evaluateSoccerGoal(state).allowed, true, "the 0.63-block near miss clears the fixed margin");
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
api.invalidateUncertainContact(state, [{ ...nonmember, location: { x: -0.5, y: 0, z: 0.1 } }]);
messages.length = 0; api.announceRejectedGoal(api.evaluateSoccerGoal(state));
assert(messages.some(([id, message]) => id === "diag" && message.includes("0.60") && message.includes("outsider") && message.includes("distancia")));
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
const corner = 0.63 / Math.sqrt(2);
const diagActor = { ...nonmember, location: { x: -corner, y: 0, z: corner } };
const travel = { x: 1, y: 0, z: 1 };
state.previousPosition = { x: -1, y: 1, z: -1 };
ball.location = { x: 1, y: 1, z: 1 };
state.previousVelocity = travel;
api.invalidateUncertainContact(state, [diagActor], ball.location, travel);
assert.equal(api.evaluateSoccerGoal(state).allowed, true, "the diagonal .63 graze only clips a square corner");
for (const deflector of [diagActor, { ...diagActor, id: dummy.id, typeId: dummy.typeId }]) {
  system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
  api.invalidateUncertainContact(state, [deflector], ball.location, { x: -0.4, y: 0, z: 0.7 });
  const decision = api.evaluateSoccerGoal(state);
  assert.equal(decision.allowed, false, "an altered trajectory from the same approach stays uncertain");
  assert.match(decision.detail, /distancia horizontal 0.63.*caja ±0.60.*cambio de velocidad/);
  messages.length = 0; api.announceRejectedGoal(decision);
  assert(messages.some(([id, message]) => id === "player" && message.includes("Jugada sin punto")));
}
system.currentTick++; api.recordSoccerTouch(state, actor, "kick");
const loadedAgain = { entity: { ...ball, getDynamicProperty: key => properties.get(key), setDynamicProperty: (key, value) => properties.set(key, value) } };
assert.equal(api.evaluateSoccerGoal(loadedAgain).allowed, true, "a verified touch survives unloading and reloading the entity while scripts stay active");
let physics = readFileSync(new URL("../behavior_packs/scripts/soccer/SoccerPhysics.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
const { tickPhysics } = runInNewContext(`(()=>{${physics}\nreturn {tickPhysics};})()`, { system, Map, Math });
let wallVelocity = { x: 1, y: 0, z: 0 }; const wallProps = new Map();
const wallBall = { id: "wall", location: { x: 0.5, y: 1.3, z: 0 }, dimension: { id: "overworld", getBlock: ({ x, y }) => ({ isAir: !(y === 0 || y === 1 && x === 1), isLiquid: false }) },
  getDynamicProperty: k => wallProps.get(k), setDynamicProperty: (k, v) => wallProps.set(k, v), getVelocity: () => wallVelocity,
  clearVelocity() { wallVelocity = { x: 0, y: 0, z: 0 }; }, applyImpulse(v) { wallVelocity = { ...v }; } };
const wallState = { entity: wallBall, rollFastUntil: 0 }; api.recordSoccerTouch(wallState, actor, "kick");
tickPhysics(wallState); assert.ok(wallVelocity.x < 0, "ball bounces from a wall");
assert.equal(api.evaluateSoccerGoal(wallState).allowed, true, "a wall rebound preserves the verified member touch");
const reloaded = runInNewContext(`(()=>{${source}})()`, ctx); assert.equal(reloaded.evaluateSoccerGoal(state).allowed, false, "script restart fails closed until a new touch");
console.log("Soccer goal attribution checks passed");


// Characterization of today's delivery failure. A later fix must update this contract deliberately.
const warnings = [];
ctx.console = { warn: m => warnings.push(m) };
let individualAttempts = 0, broadcastAttempts = 0;
const unavailable = () => { individualAttempts++; throw Error("recipient unavailable"); };
ctx.world.getAllPlayers = () => [{ ...actor, sendMessage: unavailable }, { ...diagnostic, sendMessage: unavailable }];
ctx.world.sendMessage = m => { broadcastAttempts++; messages.push(["world", m]); };
messages.length = 0;
const rejection = { allowed: false, reason: "autoría desconocida", field: A, serial: 1 };
api.announceRejectedGoal(rejection);
assert.equal(individualAttempts, 2);
assert.equal(broadcastAttempts, 1);
assert(messages[0][1].includes("autoría desconocida"));
ctx.world.sendMessage = () => { broadcastAttempts++; throw Error("broadcast unavailable"); };
messages.length = 0;
api.announceRejectedGoal(rejection);
assert.equal(individualAttempts, 4);
assert.equal(broadcastAttempts, 2);
assert.equal(messages.length, 0);
assert.equal(warnings.length, 2, "the current implementation logs both fallback cases and does not retry");
