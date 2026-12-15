import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const root = new URL("../behavior_packs/scripts/", import.meta.url);
const powerContext = {};
runInNewContext(readFileSync(new URL("core/PowerBar.js", root), "utf8").replace("export class", "class") + "\nglobalThis.PowerBar = PowerBar;", powerContext);
const { PowerBar } = powerContext;
const actionBarContext = {};
runInNewContext(readFileSync(new URL("core/ActionBar.js", root), "utf8").replace("export class", "class") + "\nglobalThis.ActionBar = ActionBar;", actionBarContext);
const { ActionBar } = actionBarContext;
const clockContext = {};
runInNewContext(readFileSync(new URL("core/ChargeClock.js", root), "utf8").replace("export class", "class") + "\nglobalThis.ChargeClock = ChargeClock;", clockContext);
const { ChargeClock } = clockContext;
const sessionContext = { ChargeClock };
runInNewContext(readFileSync(new URL("core/ChargeSession.js", root), "utf8").replace(/^import .*;\s*$/gm, "").replace("export class", "class") + "\nglobalThis.ChargeSession = ChargeSession;", sessionContext);
const { ChargeSession } = sessionContext;
const curveContext = {};
runInNewContext(readFileSync(new URL("core/TurnCurve.js", root), "utf8").replace("export class", "class") + "\nglobalThis.TurnCurve = TurnCurve;", curveContext);
const { TurnCurve } = curveContext;
const wrapCurve = new TurnCurve(179);
wrapCurve.observe(-179);
assert.ok(wrapCurve.strength(-179) > 0, "yaw wrap produces a small positive curve");
assert.equal(new ChargeClock(10, 20).isFull(29), false);
assert.equal(new ChargeClock(10, 20).isFull(30), true);
const session = new ChargeSession(10, 20);
assert.equal(session.release(15), 5);
assert.equal(session.release(17), 5, "duplicate end events preserve the original release power");
assert.equal(session.actionTicks(30), 5, "retry keeps the original release power");
assert.equal(PowerBar.steps(19, 20), 9, "bar must not show maximum before the launch tick");
assert.equal(PowerBar.steps(20, 20), 10, "bar reaches maximum at the launch tick");
assert.equal(PowerBar.steps(1, 0), 0, "invalid charge duration does not corrupt the bar");
const teamContext = {};
runInNewContext(readFileSync(new URL("core/Teams.js", root), "utf8").replace("export function", "function") + "\nglobalThis.teamOf = teamOf;", teamContext);
const { teamOf } = teamContext;
const contactContext = { teamOf, dummyReceiverEnabled: entity => entity.receiver === true, Math };
runInNewContext(readFileSync(new URL("ultimate/DiscPlayerContact.js", root), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "") + "\nglobalThis.findDiscPlayerContact = findDiscPlayerContact;", contactContext);
const { findDiscPlayerContact } = contactContext;
const stateContext = {};
runInNewContext(readFileSync(new URL("core/WorldState.js", root), "utf8").replace("export class", "class") + "\nglobalThis.WorldState = WorldState;", stateContext);
const { WorldState } = stateContext;
const launchContext = {};
runInNewContext(readFileSync(new URL("core/ItemLaunch.js", root), "utf8").replace("export function", "function") + "\nglobalThis.launchReservedItem = launchReservedItem;", launchContext);
const { launchReservedItem } = launchContext;
const makeItem = amount => ({ amount, clone() { return makeItem(this.amount); } });
let reservedItem = makeItem(2), cleanupCalled = false, removed = false;
const reservationInventory = { setItem(_slot, item) { reservedItem = item; } };
const reservationPlayer = { location: {}, dimension: { spawnItem() { throw Error("unexpected drop"); } } };
const unfinishedEntity = { isValid: true, remove() { removed = true; } };
assert.throws(() => launchReservedItem(reservationPlayer, reservationInventory, 0, reservedItem, remember => {
  remember(unfinishedEntity);
  throw Error("entity setup failed");
}, () => { cleanupCalled = true; }), /entity setup failed/);
assert.equal(reservedItem.amount, 2, "failed entity setup restores the entire original stack");
assert.ok(cleanupCalled && removed, "failed entity setup rolls back sport state and removes the entity");
const terrainContext = {};
runInNewContext(readFileSync(new URL("ultimate/DiscTerrain.js", root), "utf8").replace(/^export /gm, "") + "\nglobalThis.terrain = { isDiscGround, isDiscWall, landingSurface };", terrainContext);
const terrain = terrainContext.terrain;
const handlers = {};
const event = name => ({ subscribe(callback) { handlers[name] = callback; } });
function discItem() { return { typeId: "warland:frisbee", amount: 1, clone() { return discItem(); } }; }
const inventory = {
  size: 9,
  item: discItem(),
  missingTicks: [2, 4, 20],
  failWrites: [],
  getItem(index) { return index === 0 && !this.missingTicks.includes(system.currentTick) ? this.item : undefined; },
  setItem(index, item) { if (this.failWrites.includes(system.currentTick)) throw Error("slot is locked while using"); if (index === 0) this.item = item; },
  addItem(item) { this.item = item; return undefined; }
};
let launches = 0, cooldowns = 0, tick;
let travelBlocked = false, participant = false, clearedPivots = 0;
let immediatePoint = false;
let throwTeam = null, nearbyPlayers = [], nearbyDummies = [], catches = 0, lastCaughtFlight;
const actualLandings = [];
let groundEnabled = false, snowEnabled = false, launchHeight = 3, spawnX = 0, lastProjectile, droppedCount = 0, lastDropPosition, blockFailures = 0, spawnFailures = 0;
const projectiles = [];
const launchImpulses = [];
const throwSounds = [];
const dimension = {
  playSound(id, location) { throwSounds.push({ id, location }); },
  spawnEntity(type, position) {
    if (type === "warland:frisbee_dropped") { droppedCount++; lastDropPosition = position; return { triggerEvent() {} }; }
    if (spawnFailures > 0) { spawnFailures--; throw Error("temporary spawn failure"); }
    launches++;
    lastProjectile = { getDynamicProperty() {}, id: `disc-${launches}`, location: { x: position.x, y: launchHeight, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, dimension, triggerEvent() {}, teleport(position) { this.location = { ...position }; }, clearVelocity() { this.velocity = { x: 0, y: 0, z: 0 }; }, applyImpulse(v) { this.velocity = v; if (!this.launched) { launchImpulses.push(v); this.launched = true; } }, get isValid() { return !this.removed; }, remove() { this.removed = true; }, getVelocity() { return this.velocity; } };
    projectiles.push(lastProjectile);
    return lastProjectile;
  },
  getBlock({ y }) {
    if (blockFailures > 0) { blockFailures--; throw new Error("temporary block failure"); }
    if (snowEnabled && y === 1) return { typeId: "minecraft:snow_layer", isAir: false, isLiquid: false };
    return groundEnabled && y === 0 ? { typeId: "minecraft:stone", isAir: false, isLiquid: false } : { typeId: "minecraft:air", isAir: true };
  },
  getPlayers({ location, maxDistance }) { return nearbyPlayers.filter(p => Math.hypot(p.location.x-location.x, p.location.y-location.y, p.location.z-location.z) <= maxDistance); }
};
const player = {
  id: "thrower", name: "Lanzador", selectedSlotIndex: 0, isSneaking: false, dimension, location: { x: 0, y: 1, z: 0 },
  onScreenDisplay: { setActionBar() {} }, sendMessage() {},
  getComponent(name) {
    if (name === "minecraft:equippable") return { getEquipment: () => inventory.missingTicks.includes(system.currentTick) && system.currentTick !== 20 ? undefined : inventory.item };
    if (name === "minecraft:inventory") return { container: inventory };
    throw new Error(`Unexpected component ${name}`);
  },
  getRotation() { return { y: 0 }; }, getViewDirection() { return { x: 1, y: 0, z: 0 }; },
  getHeadLocation() { return { x: spawnX - 0.8, y: launchHeight, z: 0 }; },
  get isValid() { return true; }, playSound() {}, startItemCooldown() { cooldowns++; }
};
const system = { currentTick: 0, runInterval(callback) { tick = callback; }, runTimeout() {} };
const world = { getAllPlayers: () => [player], afterEvents: { itemStartUse: event("start"), itemReleaseUse: event("release"), itemStopUse: event("stop"), itemCompleteUse: event("complete"), playerInteractWithEntity: event("interact") }, beforeEvents: { itemUse: event("use") } };
let main = readFileSync(new URL("ultimate/UltimateModule.js", root), "utf8");
main = main.replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
runInNewContext(main, { ultimateByFieldEnabled: () => false, ultimateModeGeneration: () => 0, world, system, ItemStack: class { constructor(typeId, amount) { this.typeId = typeId; this.amount = amount; } }, EquipmentSlot: { Mainhand: "mainhand" }, ActionBar, PowerBar, ChargeSession, TurnCurve, launchReservedItem, ...terrain, teamOf: () => throwTeam, findDiscPlayerContact, nearbyTestDummies: () => nearbyDummies, rememberSportVelocity() {}, detachNearbyHooks() {}, ultimateTravelBlocked: () => travelBlocked, inUltimateMatch: () => participant, clearUltimatePivot: () => { clearedPivots++; }, establishUltimatePivot() {}, onFlyingCatch(flight) { catches++; lastCaughtFlight = flight; return immediatePoint; }, onDiscPickedUp() {}, onDiscLanded(flight, _dimension, position) { actualLandings.push({ flight, position }); }, tickPendingScores() {}, console: { warn() {} }, Map, Set, Math });
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
system.currentTick = 10;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
for (let i = 1; i <= 21; i++) { system.currentTick = i; tick(); }
assert.equal(launches, 1, "a repeated mobile start must not restart the charge; equipped item backs up a transient inventory read");
assert.equal(inventory.item, undefined, "successful max charge consumes one disc");
assert.equal(cooldowns, 1, "max charge starts one cooldown");
handlers.release({ source: player, itemStack: { typeId: "warland:frisbee" } });
assert.equal(launches, 1, "release after auto throw must not duplicate a disc");
handlers.complete({ source: player, itemStack: { typeId: "warland:frisbee" } });
assert.equal(launches, 1, "complete after auto throw must not duplicate a disc");
inventory.item = discItem();
inventory.missingTicks = [55, 56];
system.currentTick = 50;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
system.currentTick = 55;
handlers.release({ source: player, itemStack: { typeId: "warland:frisbee" } });
assert.equal(launches, 1, "release waits if the inventory read is temporarily empty");
system.currentTick = 56;
handlers.stop({ source: player, itemStack: { typeId: "warland:frisbee" } });
assert.equal(launches, 1, "duplicate stop waits while inventory is still unavailable");
assert.equal(throwSounds.length, 1, "failed and duplicate release events must stay silent");
assert.equal(throwSounds[0].id, "warland.sport.disc_throw");
assert.equal(throwSounds[0].location.y, launchHeight);
system.currentTick = 57;
tick();
assert.equal(throwSounds.length, 2, "one sound for the successful retry");
assert.equal(launches, 2, "released throw retries promptly at the original power");
assert.ok(Math.abs(launchImpulses[1].x - 1.45 * 0.25) < 1e-9, "duplicate stop does not increase the saved release power");

groundEnabled = true;
for (const projectile of projectiles) projectile.removed = true;
launchHeight = 1.62;
inventory.item = discItem();
system.currentTick = 80;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
system.currentTick = 81;
handlers.release({ source: player, itemStack: { typeId: "warland:frisbee" } });
blockFailures = 1;
for (let i = 82; i <= 90; i++) { system.currentTick = i; tick(); }
assert.equal(droppedCount, 0, "a disc at head height above a solid floor must remain airborne");
lastProjectile.location.y = 1.1;
system.currentTick = 91;
tick();
const firstSlideSpeed = lastProjectile.velocity.x;
system.currentTick = 92;
tick();
assert.ok(lastProjectile.velocity.x > 0 && lastProjectile.velocity.x < firstSlideSpeed, "landing slows gradually rather than stopping immediately");
for (let i = 93; i <= 99; i++) { system.currentTick = i; tick(); }
assert.equal(droppedCount, 1, "a disc recovers after a transient block error and settles near the surface");
snowEnabled = true;
launchHeight = 1.13;
inventory.item = discItem();
system.currentTick = 110;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
system.currentTick = 111;
handlers.release({ source: player, itemStack: { typeId: "warland:frisbee" } });
for (let i = 112; i <= 125; i++) { system.currentTick = i; tick(); }
assert.equal(droppedCount, 2, "a disc can settle on a snow layer");
assert.ok(Math.abs(lastDropPosition.y - 1.145) < 1e-9, "dropped disc appears above the snow surface");
assert.equal(actualLandings.length, 2, "each successive ground conversion triggers one landing announcement");

groundEnabled = false;
snowEnabled = false;
launchHeight = 3;
inventory.item = discItem();
inventory.failWrites = Array.from({ length: 41 }, (_, i) => 160 + i);
system.currentTick = 140;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
const launchesBeforeLockedSlot = launches;
for (let i = 141; i <= 200; i++) { system.currentTick = i; tick(); }
assert.equal(launches, launchesBeforeLockedSlot, "a locked slot cannot spawn duplicate discs");
system.currentTick = 201;
tick();
assert.equal(launches, launchesBeforeLockedSlot + 1, "maximum charge retries after the slot unlocks");
assert.equal(inventory.item, undefined, "the retry consumes the original disc once");
inventory.item = discItem();
system.currentTick = 220;
handlers.start({ source: player, itemStack: { typeId: "warland:frisbee" } });
spawnFailures = 1;
system.currentTick = 225;
handlers.release({ source: player, itemStack: { typeId: "warland:frisbee" } });
assert.ok(inventory.item, "failed projectile creation restores the reserved disc");
const beforeSpawnRetry = launches;
system.currentTick = 226;
tick();
assert.equal(launches, beforeSpawnRetry + 1, "a failed projectile spawn retries exactly once");
assert.equal(inventory.item, undefined);
participant = true;
inventory.failWrites = [];
inventory.item = discItem();
travelBlocked = true;
system.currentTick = 300;
const beforeTravel = launches;
handlers.start({ source: player, itemStack: inventory.item });
handlers.release({ source: player, itemStack: inventory.item });
assert.equal(launches, beforeTravel, "a player with a travel violation cannot start a throw");
assert.ok(inventory.item, "a blocked throw preserves the disc");
travelBlocked = false;
system.currentTick = 320;
handlers.start({ source: player, itemStack: inventory.item });
travelBlocked = true;
system.currentTick = 325;
handlers.release({ source: player, itemStack: inventory.item });
tick();
assert.equal(launches, beforeTravel, "a travel violation during charge cancels without retrying or spawning");
assert.ok(inventory.item);
travelBlocked = false;
system.currentTick = 340;
handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 345;
handlers.release({ source: player, itemStack: inventory.item });
assert.equal(launches, beforeTravel + 1, "throwing works after correcting the pivot");
assert.equal(clearedPivots, 1, "a successful match throw ends the holder's pivot");
inventory.item = discItem();
system.currentTick = 380;
handlers.start({ source: player, itemStack: inventory.item });
travelBlocked = true;
system.currentTick = 400;
tick();
assert.equal(launches, beforeTravel + 1, "automatic maximum power also checks the travel rule");
assert.ok(inventory.item);
travelBlocked = false;
system.currentTick = 401;
tick();
assert.equal(launches, beforeTravel + 1, "a cancelled charge does not throw unexpectedly after correction");
participant = false;

// Exercise the real flight loop and contact module, not only geometry helpers.
function receiver(id, team, x) {
  return { id, name: id, location: { x, y: 1, z: 0 }, dimension, received: [],
    hasTag: tag => tag === `warland_${team}`, sounds: [], playSound(id) { this.sounds.push(id); }, startItemCooldown() {},
    onScreenDisplay: { setActionBar(message) { this.last = message; } },
    getComponent: name => name === "minecraft:inventory" ? { container: { addItem(item) { this.last = item; receiverItems.push(item); return undefined; } } } : undefined };
}
const receiverItems = [];
for (const projectile of projectiles) projectile.removed = true;
throwTeam = "red";
launchHeight = 1.6;
const marker = receiver("marker", "blue", 1.4);
nearbyPlayers = [marker];
inventory.item = discItem();
system.currentTick = 440;
handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 445;
handlers.release({ source: player, itemStack: inventory.item });
const blockedDisc = lastProjectile;
blockedDisc.location.x = 2.2;
system.currentTick = 446;
tick();
assert.ok(blockedDisc.velocity.x < 0 && blockedDisc.location.x < marker.location.x, "a nearby rival deflects a fast throw at the point of contact");
assert.equal(receiverItems.length, 0, "a block is a rebound, not an instant catch");
assert.match(marker.onScreenDisplay.last, /Bloqueo/);
system.currentTick = 447;
tick();
assert.equal(receiverItems.length, 0, "the defender cannot instantly recapture the rebound");
assert.deepEqual(marker.sounds, ["warland.preview.deflection"]);
const teammateAfterBlock = receiver("rebound teammate", "red", -1.5);
nearbyPlayers = [marker, teammateAfterBlock];
blockedDisc.location.x = -0.8;
system.currentTick = 448;
tick();
assert.equal(receiverItems.length, 1, "a teammate can still catch the deflected disc before it lands");
assert.equal(lastCaughtFlight.bounced, false, "a player's block is not treated as a wall bounce for scoring");
assert.equal(lastCaughtFlight.deflected, true);
assert.deepEqual(teammateAfterBlock.sounds, ["warland.preview.catch"]);

for (const projectile of projectiles) projectile.removed = true;
spawnX = 0.8;
const overlappingMarker = receiver("overlap", "blue", 0.5);
nearbyPlayers = [overlappingMarker];
inventory.item = discItem();
system.currentTick = 450;
handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 455;
handlers.release({ source: player, itemStack: inventory.item });
lastProjectile.location.x = 1.5;
system.currentTick = 456;
tick();
assert.ok(lastProjectile.velocity.x < 0, "a disc spawned inside a defender still rebounds against the incoming direction");

for (const projectile of projectiles) projectile.removed = true;
spawnX = 0;
immediatePoint = true;
const teammate = receiver("teammate", "red", 1.4);
nearbyPlayers = [teammate];
inventory.item = discItem();
system.currentTick = 470;
handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 475;
handlers.release({ source: player, itemStack: inventory.item });
lastProjectile.location.x = 2.5;
system.currentTick = 476;
tick();
assert.equal(receiverItems.length, 2, "nearby teammates can catch during the first ten ticks");
assert.equal(catches, 2);
assert.deepEqual(teammate.sounds, [], "a grounded scoring reception reserves audio for the point");
immediatePoint = false;

for (const projectile of projectiles) projectile.removed = true;
nearbyPlayers = [];
inventory.item = discItem();
system.currentTick = 500;
handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 505;
handlers.release({ source: player, itemStack: inventory.item });
for (let i = 506; i <= 514; i++) { system.currentTick = i; tick(); }
const interceptor = receiver("interceptor", "blue", 5);
nearbyPlayers = [interceptor];
lastProjectile.location.x = 10;
system.currentTick = 515;
tick();
assert.equal(receiverItems.length, 3, "a later opponent intercepts a fast pass between tick positions");
assert.equal(catches, 3);
assert.deepEqual(interceptor.sounds, ["warland.preview.catch"]);

for (const projectile of projectiles) projectile.removed = true;
nearbyPlayers = []; nearbyDummies = [{ id: "dummy", receiver: true, location: { x: 1.4, y: 1, z: 0 }, hasTag: tag => tag === "warland_red" }];
inventory.item = discItem(); system.currentTick = 530; handlers.start({ source: player, itemStack: inventory.item });
system.currentTick = 535; handlers.release({ source: player, itemStack: inventory.item });
const dummyDisc = lastProjectile, dropsBeforeDummy = droppedCount, catchesBeforeDummy = catches;
dummyDisc.location.x = 2.5; system.currentTick = 536; tick();
assert.equal(dummyDisc.removed, undefined, "dummy reception preserves the original projectile");
assert.equal(dummyDisc.velocity.x, 0); assert.equal(catches, catchesBeforeDummy, "dummy reception never invokes real-player scoring");
assert.equal(inventory.item, undefined); assert.equal(droppedCount, dropsBeforeDummy, "dummy reception does not duplicate the disc");
nearbyDummies = []; groundEnabled = true; dummyDisc.location.y = 1.1;
for (let i = 537; i <= 550; i++) { system.currentTick = i; tick(); }
assert.equal(droppedCount, dropsBeforeDummy + 1, "received disc settles once via the ordinary recovery path");
assert.equal(dummyDisc.removed, true);
groundEnabled = false;

const scores = new Map();
const messages = [];
const worldPointSounds = [];
const scoringSystem = { currentTick: 100 };
const scoringWorld = {
  getDynamicProperty(key) { return scores.get(key); }, setDynamicProperty(key, value) { scores.set(key, value); },
  sendMessage(message) { messages.push(message); }
};
const field = {
  id: "overworld",
  getBlock({ x, z }) {
    if (x === 0 && z === 0) return { typeId: "warland:center_spot_block" };
    if (Math.abs(x) === 10 && Math.abs(z) <= 6) return { typeId: "warland:penalty_line_block" };
    if (Math.abs(x) >= 11 && Math.abs(x) <= 14 && Math.abs(z) <= 5) return { typeId: "warland:penalty_area_block" };
    return { typeId: "warland:pitch_block" };
  },
  getPlayers() { return [catcher]; }, playSound(id) { worldPointSounds.push(id); }
};
let catchMessage = "";
const catcher = {
  id: "receiver", name: "Receptor", dimension: field, location: { x: 11.5, y: 1, z: 0.5 }, isOnGround: true,
  onScreenDisplay: { setActionBar(message) { catchMessage = message; } },
  get isValid() { return true; }, hasTag(tag) { return tag === "warland_red"; },
  getComponent(name) {
    assert.equal(name, "minecraft:inventory");
    return { container: { size: 1, getItem() { return { typeId: "warland:frisbee" }; } } };
  }
};
let scoring = readFileSync(new URL("ultimate/Scoring.js", root), "utf8");
scoring = scoring.replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
scoring += "\nglobalThis.api = { onFlyingCatch, onDiscPickedUp, onDiscLanded, ultimateStatus, tickPendingScores };";
const context = { ultimateByFieldEnabled: () => false, ultimateModeGeneration: () => 0, world: scoringWorld, system: scoringSystem, ActionBar, teamOf, state: new WorldState(scoringWorld), Map, Set, Math };
runInNewContext(scoring, context);
const flight = { owner: "thrower", team: "red", color: "blue" };
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 1, "teammate catch in attacking end zone scores");
assert.equal(context.api.ultimateStatus().redPositive, false, "after scoring the attacking ends reverse");
assert.ok(messages.at(-1).includes("oeste (-X)") && messages.at(-1).includes("este (+X)"), "point announcement identifies both new ends");
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 1, "teams change attacking direction after a goal");
catcher.location.x = -11.5;
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 1, "a new point waits for the scoring team's pull");
const blueReceiver = { id: "blue", name: "Azul", hasTag: tag => tag === "warland_blue" };
context.api.onFlyingCatch({ ...flight, team: "red" }, blueReceiver);
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 2, "next point scores in the opposite end zone");
context.api.onDiscPickedUp(blueReceiver);
catcher.location.x = 10.2;
context.api.onFlyingCatch({ ...flight, team: "blue" }, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 2, "interception or boundary line does not score");
assert.ok(catchMessage.includes("Intercepción") && catchMessage.includes("Rojo"), "interception identifies the new team");
assert.ok(catchMessage.includes("este (+X)"), "interception shows the current attacking end");
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 2, "penalty boundary line is outside the end zone");
catcher.location.x = 11.5;
catcher.isOnGround = false;
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 2, "airborne catch waits for landing");
catcher.isOnGround = true;
context.api.tickPendingScores();
assert.equal(scores.get("warland:ultimate_red_score"), 3, "airborne catch scores after landing inside");
catcher.location.x = -11.5;
context.api.onFlyingCatch({ ...flight, bounced: true }, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 3, "wall rebounds cannot score");
context.api.onDiscPickedUp(blueReceiver);
const largeUltimate = {
  ...field, id: "large_ultimate",
  getBlock({ x, z }) {
    if (x === 0 && z === 0) return { typeId: "warland:center_spot_block" };
    if (Math.abs(x) >= 22 && Math.abs(x) <= 28 && Math.abs(z) <= 10) return { typeId: "warland:penalty_area_block" };
    return { typeId: "warland:pitch_block" };
  }
};
catcher.dimension = largeUltimate;
catcher.location.x = -25.5;
context.api.onFlyingCatch(flight, catcher);
assert.equal(scores.get("warland:ultimate_red_score"), 4, "the enlarged pitch finds its center and scores in the far end zone");
assert.equal(messages.filter(message => message.includes("¡PUNTO ULTIMATE!")).length, 4);
assert.deepEqual(worldPointSounds, Array(4).fill("warland.preview.point"), "one point cue for each confirmed world score");
const nearbyMessages = [];
const dropDimension = { getPlayers(query) { assert.equal(query.maxDistance, 24); return [{ sendMessage(message) { nearbyMessages.push(message); } }]; } };
context.api.onDiscLanded(flight, dropDimension, { x: -1.2, y: 1, z: 4.8 });
assert.ok(nearbyMessages[0].includes("X -2, Z 4") && nearbyMessages[0].includes("Recógelo"), "drop reports its actual location without assigning a team");
context.api.onDiscLanded({ ...flight, team: null }, dropDimension, { x: 0, y: 1, z: 0 });
context.api.onDiscLanded({ ...flight, team: null }, dropDimension, { x: 1, y: 1, z: 0 });
context.api.onDiscLanded(flight, dropDimension, { x: 2, y: 1, z: 0 });
assert.equal(nearbyMessages.length, 4, "each actual landing announces in practice and team play, including consecutive drops");
console.log("Frisbee regressions passed");
