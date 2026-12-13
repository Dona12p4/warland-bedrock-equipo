import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const root = new URL("../behavior_packs/scripts/soccer/", import.meta.url);
const powerContext = {};
runInNewContext(readFileSync(new URL("../core/PowerBar.js", root), "utf8").replace("export class", "class") + "\nglobalThis.PowerBar = PowerBar;", powerContext);
const { PowerBar } = powerContext;
const clockContext = {};
runInNewContext(readFileSync(new URL("../core/ChargeClock.js", root), "utf8").replace("export class", "class") + "\nglobalThis.ChargeClock = ChargeClock;", clockContext);
const { ChargeClock } = clockContext;
const sessionContext = { ChargeClock };
runInNewContext(readFileSync(new URL("../core/ChargeSession.js", root), "utf8").replace(/^import .*;\s*$/gm, "").replace("export class", "class") + "\nglobalThis.ChargeSession = ChargeSession;", sessionContext);
const { ChargeSession } = sessionContext;
const curveContext = {};
runInNewContext(readFileSync(new URL("../core/TurnCurve.js", root), "utf8").replace("export class", "class") + "\nglobalThis.TurnCurve = TurnCurve;", curveContext);
const { TurnCurve } = curveContext;
const teamContext = {};
runInNewContext(readFileSync(new URL("../core/Teams.js", root), "utf8").replace("export function", "function") + "\nglobalThis.teamOf = teamOf;", teamContext);
const { teamOf } = teamContext;
const stateContext = {};
runInNewContext(readFileSync(new URL("../core/WorldState.js", root), "utf8").replace("export class", "class") + "\nglobalThis.WorldState = WorldState;", stateContext);
const { WorldState } = stateContext;
const launchContext = {};
runInNewContext(readFileSync(new URL("../core/ItemLaunch.js", root), "utf8").replace("export function", "function") + "\nglobalThis.launchReservedItem = launchReservedItem;", launchContext);
const { launchReservedItem } = launchContext;
const actionBarContext = {};
runInNewContext(readFileSync(new URL("../core/ActionBar.js", root), "utf8").replace("export class", "class") + "\nglobalThis.ActionBar = ActionBar;", actionBarContext);
const { ActionBar } = actionBarContext;
const touchEvents = [];
function load(name, exports, bindings) {
  const registry = name === "SoccerField.js" ? readFileSync(new URL("FieldRegistry.js", root), "utf8") : "";
  const source = (registry + readFileSync(new URL(name, root), "utf8"))
    .replace(/^(?:import .*?;|export \{.*?\} from .*?;)\n/gm, "")
    .replace(/\bexport (?=(?:const|function)\b)/g, "");
  const context = { soccerClockEnabled: () => false, soccerClocks: { get: () => undefined }, ActionBar, PowerBar, ChargeSession, TurnCurve, launchReservedItem, teamOf, soccerTeamOf: p => teamOf(p), soccerTeamsEnabled: () => false, soccerScoringEnabled: () => false, recordSoccerTouch: (state, actor, kind) => touchEvents.push({ state, actor, kind }), invalidateUncertainContact() {}, restoreNutmegTouch() {}, rememberSportVelocity() {}, detachNearbyHooks() {}, fieldMatches: { point: () => null }, hasGloves: () => false, isPenaltyTile: () => true, isKeeperBall: () => false, keeperBallInOriginalArea: () => true, markKeeperBall: item => item, registeredKeeperArea: () => null, sameRegisteredKeeperArea: () => null, registeredPenaltyArea: () => null, scores: new WorldState(bindings.world ?? {}), ...bindings, console };
  runInNewContext(`${source}\nglobalThis.result = { ${exports.join(", ")} };`, context);
  return context.result;
}

const scheduled = [];
const { ballTouchesPenaltyArea: checkAreaOverlap } = load("SoccerAreas.js", ["ballTouchesPenaltyArea"], {});
for (const x of [-1.9, -1, -0.1, 0, 0.5, 0.9]) for (const z of [-0.9, 0, 0.5, 0.9]) {
  const p = { x, y: 2.25, z };
  const positions = [];
  for (let depth = 0; depth <= 3; depth++) for (const dx of [-0.3, 0, 0.3]) for (const dz of [-0.3, 0, 0.3]) {
    positions.push(`${Math.floor(x + dx)},${Math.floor(p.y - depth - 0.42)},${Math.floor(z + dz)}`);
  }
  for (const target of [...new Set(positions), "absent"]) {
    let calls = 0;
    const dimension = { getBlock(pos) { calls++; return { typeId: `${pos.x},${pos.y},${pos.z}` === target ? "warland:penalty_area_block" : "minecraft:air" }; } };
    assert.equal(checkAreaOverlap(dimension, p), positions.includes(target), "area overlap must preserve every sampled block");
    if (target === "absent") assert.equal(calls, new Set(positions).size, "each block is queried once");
  }
}
let centerCalls = 0;
checkAreaOverlap({ getBlock() { centerCalls++; return undefined; } }, { x: 0.5, y: 2.25, z: 0.5 });
assert.equal(centerCalls, 4, "a centered ball needs four block queries instead of 36");
const system = { currentTick: 100, runTimeout: (fn, ticks) => scheduled.push({ fn, ticks }) };
const { tickPhysics, tickBallCurve } = load("SoccerPhysics.js", ["tickPhysics", "tickBallCurve"], { system });
function physicsBall(velocity) {
  const ball = {
    location: { x: 0.5, y: 1.3, z: 0.5 }, velocity,
    dimension: { getBlock: ({ y }) => y === 0 ? { isAir: false, isLiquid: false } : { isAir: true, isLiquid: false } },
    getVelocity() { return this.velocity; },
    clearVelocity() { this.velocity = { x: 0, y: 0, z: 0 }; },
    applyImpulse(v) { this.velocity = { x: this.velocity.x + v.x, y: this.velocity.y + v.y, z: this.velocity.z + v.z }; }
  };
  return ball;
}
const liftBall = physicsBall({ x: 1, y: 0.45, z: 0 });
tickPhysics({ entity: liftBall, rollFastUntil: 0 });
assert.equal(liftBall.getVelocity().y, 0.45, "aerial kick must keep its lift on the first tick");
const rollBall = physicsBall({ x: 1, y: 0, z: 0 });
tickPhysics({ entity: rollBall, rollFastUntil: 0 });
assert.ok(Math.abs(rollBall.getVelocity().x - 0.935) < 1e-9, "ordinary rolling friction");
const curvedBall = physicsBall({ x: 1, y: 0.2, z: 0 });
curvedBall.clearVelocity = () => { throw Error("curve must not reset vertical physics"); };
const curvedState = { entity: curvedBall, goalPauseUntil: 0, curve: { strength: 1, ticks: 18 } };
tickBallCurve(curvedState);
assert.ok(curvedBall.velocity.z > 0 && curvedBall.velocity.y === 0.2, "curve steers sideways without changing lift");
assert.ok(Math.abs(Math.hypot(curvedBall.velocity.x, curvedBall.velocity.z) - 1) < 1e-9, "curve does not add horizontal energy");
curvedState.goalPauseUntil = system.currentTick + 1;
tickBallCurve(curvedState);
assert.equal(curvedState.curve, undefined, "goal pause clears the old curve");

const { tickPossession, tickHeaders } = load("SoccerPossession.js", ["tickPossession", "tickHeaders"], {
  system, EquipmentSlot: { Mainhand: "Mainhand" }, balls: new Map(),
  hasActiveGloves: player => !!player.activeGloves, checkOffside: () => false
});
function possessionPlayer(id, x, team = null, vx = 0) {
  const messages = [];
  return {
    id, isValid: () => true, location: { x, y: 1, z: 0 }, velocity: { x: vx, y: 0, z: 0 },
    messages, onScreenDisplay: { setActionBar: message => messages.push(message) },
    getVelocity() { return this.velocity; },
    getViewDirection() { return { x: -1, y: 0, z: 0 }; },
    getComponent() { return { getEquipment: () => ({ typeId: "warland:soccer_boot" }) }; },
    hasTag: tag => tag === `warland_${team}`
  };
}
function possessionCase() {
  const ball = physicsBall({ x: 0, y: 0, z: 0 });
  ball.id = "ball-control";
  ball.location = { x: 0.7, y: 1.3, z: 0 };
  return { entity: ball, possessorId: null, freeUntil: 0, rollFastUntil: 0 };
}
system.currentTick = 100;
const control = possessionCase(), runner = possessionPlayer("runner", 0, "red", 0.12);
tickPossession(control, [runner], true, 0);
assert.ok(touchEvents.some(e => e.state === control && e.actor === runner && e.kind === "dribble"), "dribble records its actor");
const headerState = possessionCase(), headerPlayer = possessionPlayer("header", 0, "red");
headerState.entity.location.y = 2.5; headerPlayer.velocity.y = 0.2;
headerPlayer.getViewDirection = () => ({ x: 1, y: 0.4, z: 0 });
touchEvents.length = 0; tickHeaders(headerState, [headerPlayer]);
assert.equal(touchEvents.at(-1).kind, "header", "a header records the player");
assert.equal(control.possessorId, runner.id);
assert.equal(runner.messages.at(-1), "§aBalón bajo control", "control is visible even while looking forward");
assert.ok(control.entity.velocity.x > 0 && control.entity.velocity.x <= 0.065, "a bounded touch follows movement even if the player looks backwards");
const firstTouch = control.entity.velocity.x;
system.currentTick++;
tickPossession(control, [runner], true, firstTouch);
assert.equal(control.entity.velocity.x, firstTouch, "touches are spaced rather than applied every tick");
assert.equal(runner.messages.length, 1, "the control hint is not repeated every tick");
runner.velocity.x = 0;
system.currentTick += 4;
tickPossession(control, [runner], true, firstTouch);
assert.equal(control.entity.velocity.x, firstTouch, "standing still does not drag or stop the ball");
runner.velocity.x = -0.12;
tickPossession(control, [runner], true, firstTouch);
assert.equal(control.entity.velocity.x, firstTouch, "a ball behind the running player is not pulled back");
system.currentTick += 40;
control.chargingPlayerId = runner.id;
tickPossession(control, [runner], true, firstTouch);
assert.equal(runner.messages.length, 1, "control feedback never overwrites an active power bar");
control.chargingPlayerId = null;
tickPossession(control, [runner], true, firstTouch);
assert.equal(runner.messages.length, 2, "the control hint can return after charging");
const controlledBalls = new Map([[control.entity.id, control]]);
ActionBar.clearLostControls(controlledBalls, id => id === runner.id ? runner : undefined);
assert.equal(runner.messages.length, 2, "the hint remains while the player controls the ball");
system.currentTick++;
tickPossession(control, [], true, 0);
ActionBar.clearLostControls(controlledBalls, id => id === runner.id ? runner : undefined);
assert.equal(runner.messages.at(-1), " ", "the control hint clears with a non-empty blank in the same tick possession is lost");
const priorMessages = runner.messages.length;
ActionBar.clearLostControls(controlledBalls, () => runner);
assert.equal(runner.messages.length, priorMessages, "a cleared hint does not clear the action bar again");
ActionBar.showControl(runner, control.entity.id, "§aBalón bajo control");
ActionBar.show(runner, "§a¡Patada!");
ActionBar.clearLostControls(controlledBalls, () => runner);
assert.equal(runner.messages.at(-1), "§a¡Patada!", "losing possession cannot erase a newer kick message");
ActionBar.showControl(runner, control.entity.id, "§aBalón bajo control");
ActionBar.show(runner, "§aPotencia 50%");
ActionBar.clearLostControls(controlledBalls, () => runner);
assert.equal(runner.messages.at(-1), "§aPotencia 50%", "losing possession cannot erase a newer power bar");
ActionBar.showControl(runner, control.entity.id, "§aBalón bajo control");
ActionBar.clearLostControls(new Map(), () => runner);
assert.equal(runner.messages.at(-1), " ", "removing or unloading the ball clears its hint");
ActionBar.showControl(runner, control.entity.id, "§aBalón bajo control");
let failedLookup = true;
ActionBar.clearLostControls(controlledBalls, () => { if (failedLookup) { failedLookup = false; throw Error("transient"); } return runner; });
assert.equal(runner.messages.at(-1), "§aBalón bajo control");
ActionBar.clearLostControls(controlledBalls, () => runner);
assert.equal(runner.messages.at(-1), " ", "failed player lookup is retried on the next tick");

const contested = possessionCase(), owner = possessionPlayer("owner", -0.25, "red"), rival = possessionPlayer("rival", 0.2, "blue");
contested.possessorId = owner.id;
contested.chargingPlayerId = owner.id;
system.currentTick = 200;
for (let i = 0; i < 4; i++) { tickPossession(contested, [rival, owner], true, 0); assert.equal(contested.possessorId, owner.id); system.currentTick++; }
tickPossession(contested, [owner, rival], true, 0);
assert.equal(contested.possessorId, rival.id, "a better-positioned rival wins after sustained pressure without button presses");
assert.equal(contested.lastTouchTeam, "blue");
contested.chargingPlayerId = null;
const teammate = possessionPlayer("teammate", 0.2, "red");
contested.possessorId = owner.id; contested.challenge = undefined;
for (let i = 0; i < 8; i++) { system.currentTick++; tickPossession(contested, [teammate, owner], true, 0); }
assert.equal(contested.possessorId, owner.id, "a nearby teammate does not steal control");
system.currentTick++;
tickPossession(contested, [rival, owner], true, 0);
system.currentTick++;
tickPossession(contested, [owner], true, 0);
system.currentTick++;
tickPossession(contested, [rival, owner], true, 0);
assert.equal(contested.challenge.since, system.currentTick, "interrupted challenges restart");
system.currentTick++;
tickPossession(contested, [rival], true, 0);
assert.equal(contested.possessorId, rival.id, "a disconnected or distant owner does not retain control");
system.currentTick++;
contested.freeUntil = system.currentTick + 2;
tickPossession(contested, [rival], true, 0);
assert.equal(contested.possessorId, null, "shot and restart cooldowns release control");
contested.freeUntil = 0;
tickPossession(contested, [rival], false, 0);
assert.equal(contested.possessorId, null, "airborne balls are not automatically controlled");
contested.entity.location.y = 4;
tickPossession(contested, [rival], true, 0);
assert.equal(contested.possessorId, null, "a player below another floor cannot control the ball");
const equalDistance = possessionCase(), one = possessionPlayer("a", -0.5), two = possessionPlayer("b", 0.5);
equalDistance.entity.location.x = 0;
tickPossession(equalDistance, [two, one], true, 0);
assert.equal(equalDistance.possessorId, "a", "equidistant free-ball claims do not depend on player enumeration order");

// Approximate flat-ground movement with the actual friction function. Engine
// collisions and player acceleration remain subject to in-game validation.
const dribble = possessionCase(), walker = possessionPlayer("walker", 0, null, 0.12);
system.currentTick = 300;
let farthest = 0, touchCount = 0, duringPossession = false;
const applyDribble = dribble.entity.applyImpulse;
dribble.entity.applyImpulse = function (v) { if (duringPossession) touchCount++; applyDribble.call(this, v); };
for (let i = 0; i < 30; i++) {
  const { grounded, speed } = tickPhysics(dribble);
  duringPossession = true;
  tickPossession(dribble, [walker], grounded, speed);
  duringPossession = false;
  dribble.entity.location.x += dribble.entity.velocity.x;
  walker.location.x += walker.velocity.x;
  farthest = Math.max(farthest, Math.abs(dribble.entity.location.x - walker.location.x));
  system.currentTick++;
}
assert.ok(dribble.entity.location.x > 2.5 && farthest < 1.5, "successive touches can carry the ball across open ground");
assert.ok(touchCount < 20, "the ball is not actively steered on every tick");

const { tickFootContact } = load("SoccerFootContact.js", ["tickFootContact"], { system, world: { getAllPlayers: () => [] }, dummyReceiverEnabled: p => !!p.receiver, checkOffside: () => false });
const sweptBall = physicsBall({ x: -1, y: 0, z: 0 });
sweptBall.location = { x: -1, y: 1.3, z: 0 };
sweptBall.teleport = function (p) { this.location = p; };
const sweptState = { entity: sweptBall, directHandThrow: { playerId: "keeper", team: "red" } };
const defender = { id: "defender", location: { x: 0, y: 1, z: 0 } };
assert.equal(tickFootContact(sweptState, [defender], { x: 1, y: 1.3, z: 0 }), true, "a fast ball crossing the feet is blocked");
assert.ok(sweptBall.getVelocity().x > 0, "foot contact redirects the ball away");
assert.equal(sweptState.directHandThrow, undefined, "another player's foot contact ends the direct-hand-throw restriction");
const stoppedBall = physicsBall({ x: 0, y: 0, z: 0 });
stoppedBall.location = { x: 0.4, y: 1.3, z: 0 };
const stoppedState = { entity: stoppedBall, previousVelocity: { x: -1, y: 0, z: 0 } };
assert.equal(tickFootContact(stoppedState, [defender], { x: 1, y: 1.3, z: 0 }), true, "engine collision stopping a shot still triggers foot contact");
assert.ok(stoppedBall.getVelocity().x > 0, "a stopped shot rebounds from the player");
function nutmegCase(roll, teammate = false, blocked = false, dummy = false) {
  const ball = physicsBall({ x: 1, y: 0, z: 0 });
  ball.location = { x: -0.3, y: 1.3, z: 0 };
  ball.teleport = function (p) { this.location = p; };
  if (blocked) ball.dimension.getBlock = () => ({ isAir: false, isLiquid: false });
  const state = { entity: ball, nutmeg: { shooterId: "shooter", team: "red", origin: { x: -1.5, y: 1, z: 0 }, direction: { x: 1, z: 0 }, chance: 0.5, roll, until: system.currentTick + 10 } };
  const opponent = { id: "opponent", location: { x: 0, y: 1, z: 0 }, hasTag: tag => tag === (teammate ? "warland_red" : "warland_blue"), onScreenDisplay: { setActionBar() {} } };
  const blockedByFoot = tickFootContact(state, dummy ? [] : [opponent], { x: -0.6, y: 1.3, z: 0 }, dummy ? [opponent] : []);
  return { ball, blockedByFoot };
}
touchEvents.length = 0;
assert.ok(nutmegCase(0.1).ball.location.x > 0.8, "successful nutmeg moves the ball through the opposing player");
assert.equal(touchEvents.length, 0, "a successful nutmeg without contact does not record the rival");
touchEvents.length = 0;
assert.equal(nutmegCase(0.9).blockedByFoot, true, "failed roll keeps normal foot interception");
assert.equal(touchEvents.at(-1).kind, "foot", "a foot rebound records the contacted player");
assert.equal(nutmegCase(0.1, true).blockedByFoot, true, "a teammate cannot be nutmegged");
assert.equal(nutmegCase(0.1, false, true).blockedByFoot, true, "a solid obstacle prevents teleporting through it");
assert.ok(nutmegCase(0.1, false, false, true).ball.location.x > 0.8, "an opposing dummy can be nutmegged");
assert.equal(nutmegCase(0.9, false, false, true).blockedByFoot, true, "a dummy can block a failed nutmeg");
const dummyBall = physicsBall({ x: -1, y: 0, z: 0 });
dummyBall.location = { x: -1, y: 1.3, z: 0 }; dummyBall.teleport = function (p) { this.location = p; };
const dummyState = { entity: dummyBall, lastTouchTeam: "red", offside: { shooterId: "striker" }, directHandThrow: { playerId: "keeper", team: "red" } };
assert.equal(tickFootContact(dummyState, [], { x: 1, y: 1.3, z: 0 }, [{ id: "dummy", location: { x: 0, y: 1, z: 0 } }]), true);
assert.equal(dummyState.lastTouchTeam, "red", "dummy must not be credited with a team touch");
assert.ok(dummyState.offside, "dummy must not modify offside bookkeeping");
assert.ok(dummyState.directHandThrow, "dummy must not remove the goalkeeper throw restriction");
const receiveBall = physicsBall({ x: -1, y: 0, z: 0 });
receiveBall.location = { x: -1, y: 1.3, z: 0 }; receiveBall.teleport = function (p) { this.location = p; };
const receiveState = { entity: receiveBall, lastTouchTeam: "red", possessorId: "shooter" };
const receiver = { id: "receiver", receiver: true, location: { x: 0, y: 1, z: 0 }, hasTag: t => t === "warland_red" };
assert.equal(tickFootContact(receiveState, [], { x: 1, y: 1.3, z: 0 }, [receiver]), true);
assert.equal(receiveState.possessorId, null, "dummy never becomes ball owner");
assert.equal(receiveBall.getVelocity().x, 0, "a teammate receiver stops the existing ball");

const kickState = { entity: physicsBall({ x: 0, y: 0, z: 0 }), possessorId: "striker", goalPauseUntil: 0 };
kickState.entity.isValid = () => true;
const kickBalls = new Map([["ball", kickState]]);
const { kick } = load("SoccerKickEngine.js", ["kick"], {
  world: {}, system, BALL: "warland:soccer_ball_entity", BALL_ITEMS: new Map(), balls: kickBalls,
  trackBall: () => {}, hasBoot: () => true, hasActiveGloves: () => false, markOffside: () => {}, kickableBall: () => {}, withinKickRange: () => true
});
const striker = {
  id: "striker", location: { x: 0, y: 1, z: 0 }, isSneaking: false, getRotation: () => ({ y: 0 }), getViewDirection: () => ({ x: 1, y: 0, z: 0 }),
  startItemCooldown: () => {}, playSound: () => {}
};
touchEvents.length = 0; kick({ player: striker, ballId: "ball" }, 18);
assert.equal(touchEvents.at(-1).kind, "kick", "a normal kick records the shooter");
assert.ok(Math.abs(kickState.entity.getVelocity().x - 1.12) < 1e-9, "full charge uses the reduced field-scale speed");
assert.ok(kickState.nextControlHintTick > kickState.freeUntil, "the kick confirmation has priority over the next control hint");
kickState.possessorId = "striker";
kick({ player: striker, ballId: "ball" }, 9);
assert.ok(kickState.entity.getVelocity().x < 0.9, "medium charges stay controllable");
kickState.possessorId = "opponent";
const previousSpeed = kickState.entity.getVelocity().x;
kick({ player: striker, ballId: "ball" }, 18);
assert.equal(kickState.entity.getVelocity().x, previousSpeed, "a stolen ball cannot be kicked by the old owner");
kickState.possessorId = "striker";
const shotTurn = new TurnCurve(0);
shotTurn.observe(12);
touchEvents.length = 0; kick({ player: striker, ballId: "ball", curve: shotTurn }, 18);
assert.equal(touchEvents.at(-1).kind, "kick", "a curved shot records the shooter");
assert.equal(kickState.curve.strength, 1, "football uses the shared turn tracker for curve");
assert.ok(kickState.entity.velocity.x > 1.05 && kickState.entity.velocity.y >= 0.1, "a curved shot retains speed and clears the ground-contact threshold");
assert.ok(Math.abs(kickState.nutmeg.chance - 0.65) < 1e-9, "a maximum shot has a 65% eligible nutmeg chance");
kickState.possessorId = "striker";
kick({ player: striker, ballId: "ball", curve: new TurnCurve(0) }, 2);
assert.ok(kickState.nutmeg.chance < 0.25, "a short tap has a lower nutmeg chance");
kickState.possessorId = "striker";
const strongTurn = new TurnCurve(0);
strongTurn.observe(18);
const liftingStriker = { ...striker, isSneaking: true, getViewDirection: () => ({ x: Math.sqrt(1 - 0.35 ** 2), y: 0.35, z: 0 }) };
touchEvents.length = 0; kick({ player: liftingStriker, ballId: "ball", curve: strongTurn }, 18);
assert.equal(touchEvents.at(-1).kind, "kick", "a lob records the shooter");
assert.ok(kickState.entity.velocity.y <= 0.43, "a strong curved lob has controlled lift");
assert.ok(kickState.entity.velocity.x > 1.2 && kickState.entity.velocity.x < 1.33, "a strong curved lob retains most of its charged speed");
// Approximate gravity and ground friction to compare range with the 61-block field;
// Bedrock's actual drag and collisions still require an in-game measurement.
const simulated = kickState.entity;
simulated.location = { x: 0, y: 0.32, z: 0 };
let landingX, maximumHeight = 0;
for (let tick = 0; tick < 80; tick++) {
  tickBallCurve(kickState);
  simulated.location.x += simulated.velocity.x;
  simulated.location.y += simulated.velocity.y;
  simulated.location.z += simulated.velocity.z;
  maximumHeight = Math.max(maximumHeight, simulated.location.y);
  simulated.velocity.y -= 0.08;
  if (simulated.location.y <= 0.32) {
    landingX ??= simulated.location.x;
    simulated.location.y = 0.32;
    simulated.velocity.y = 0;
    simulated.velocity.x *= 0.935;
    simulated.velocity.z *= 0.935;
  }
}
assert.ok(landingX > 0 && landingX < 25, "the approximate curved lob lands within the field");
assert.ok(simulated.location.x < 61 && Math.abs(simulated.location.z) > 0.5 && maximumHeight < 3, "the approximate shot bends without crossing the entire field or rising excessively");

const chargeHandlers = {};
const chargeEvent = name => ({ subscribe(fn) { chargeHandlers[name] = fn; } });
const chargeState = { entity: physicsBall({ x: 0, y: 0, z: 0 }), freeUntil: 0, goalPauseUntil: 0 };
const kickSounds = [];
chargeState.entity.dimension.playSound = (id, location) => kickSounds.push({ id, location });
chargeState.entity.id = "charge-ball";
chargeState.entity.isValid = () => true;
let kickCount = 0, impulseFailures = 0;
const applyChargeImpulse = chargeState.entity.applyImpulse;
chargeState.entity.applyImpulse = function (impulse) { if (impulseFailures > 0) { impulseFailures--; throw Error("temporary impulse failure"); } kickCount++; applyChargeImpulse.call(this, impulse); };
const chargeBallMap = new Map([[chargeState.entity.id, chargeState]]);
let bootAvailable = true;
const chargeEngine = load("SoccerKickEngine.js", ["registerKickEvents", "tickCharges"], {
  world: { afterEvents: { itemUse: chargeEvent("use"), itemStartUse: chargeEvent("start"), itemReleaseUse: chargeEvent("release"), itemStopUse: chargeEvent("stop"), itemCompleteUse: chargeEvent("complete") } },
  system, BALL: "warland:soccer_ball_entity", BALL_ITEMS: new Map(), balls: chargeBallMap,
  trackBall() {}, hasBoot: () => bootAvailable, hasActiveGloves: () => false, markOffside() {},
  kickableBall: () => chargeState, withinKickRange: () => true
});
const chargingPlayer = { ...striker, isValid: () => true, onScreenDisplay: { setActionBar() {} } };
chargeEngine.registerKickEvents();
system.currentTick = 200;
chargeHandlers.start({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
system.currentTick = 210;
chargeHandlers.start({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
system.currentTick = 218;
bootAvailable = false;
chargeEngine.tickCharges();
assert.equal(kickCount, 0, "a transient missing boot does not create a kick");
system.currentTick = 219;
bootAvailable = true;
impulseFailures = 1;
chargeEngine.tickCharges();
assert.equal(kickCount, 0, "a temporary impulse failure keeps the charge pending");
assert.equal(kickSounds.length, 0, "missing boot and failed impulse make no contact sound");
system.currentTick = 220;
chargeEngine.tickCharges();
assert.ok(Math.abs(chargeState.entity.getVelocity().x - 1.12) < 1e-9, "repeated start does not delay the maximum kick");
chargeHandlers.release({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
assert.equal(kickCount, 1, "release after maximum does not kick twice");
system.currentTick = 230;
chargeState.freeUntil = 0;
chargeHandlers.start({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
system.currentTick = 235;
chargeHandlers.stop({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
chargeHandlers.release({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
assert.equal(kickCount, 2, "stop then release executes exactly one short kick");
assert.equal(chargeState.entity.getVelocity().x, 0.52, "stop preserves the held duration");
system.currentTick = 240;
chargeState.freeUntil = 0;
chargeHandlers.start({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
system.currentTick = 245;
chargeHandlers.stop({ source: chargingPlayer, itemStack: undefined });
assert.equal(kickCount, 2, "an itemless stop such as a dimension change must not kick");
system.currentTick = 246;
chargeHandlers.release({ source: chargingPlayer, itemStack: { typeId: "warland:soccer_boot" } });
assert.equal(kickCount, 3, "the normal release still ends the active charge");
assert.equal(kickSounds.length, 3, "each completed kick emits just one sound");
assert.ok(kickSounds.every(call => call.id === "warland.sport.ball_kick" && call.location === chargeState.entity.location));
system.currentTick = 100;

const keeperStates = new Map();
const { placeBall } = load("SoccerKickEngine.js", ["placeBall"], {
  world: {}, system, BALL: "warland:soccer_ball_entity", BALL_ITEMS: new Map(), balls: keeperStates,
  trackBall: ball => keeperStates.set(ball.id, { entity: ball }), hasBoot: () => true,
  hasActiveGloves: () => true, markOffside: () => {},
  findCenterSpotNearPlayer: () => { throw new Error("keeper throw must not snap to center"); },
  kickableBall: () => {}, withinKickRange: () => true
});
const keeperItem = () => ({ typeId: "warland:soccer_ball", amount: 1, clone: keeperItem });
const keeperInventory = { item: keeperItem(),
  getItem() { return this.item; }, setItem(_slot, item) { this.item = item; } };
let thrownBall;
const throwingKeeper = {
  id: "keeper", selectedSlotIndex: 0, location: { x: 4, y: 1, z: 0 },
  dimension: { spawnEntity(_type, location) {
    thrownBall = { id: "keeper-ball", location, clearVelocity() {}, applyImpulse(impulse) { this.impulse = impulse; }, triggerEvent() {} };
    return thrownBall;
  } },
  getComponent: () => ({ container: keeperInventory }), getViewDirection: () => ({ x: 1, y: 0.2, z: 0 }),
  hasTag: tag => tag === "warland_blue", playSound() {}
};
touchEvents.length = 0; placeBall(throwingKeeper, "classic");
assert.equal(touchEvents.at(-1).kind, "keeper_throw", "a goalkeeper distribution records its actor");
assert.ok(thrownBall.location.y > throwingKeeper.location.y + 1, "keeper distributes from hand height");
assert.ok(thrownBall.impulse.x > 0.8, "keeper throws the caught ball forward");
assert.equal(keeperInventory.item, undefined, "keeper throw consumes the held ball item");
assert.equal(keeperStates.get(thrownBall.id).lastTouchTeam, "blue", "keeper records last touch for restarts");
assert.equal(keeperStates.get(thrownBall.id).directHandThrow.playerId, throwingKeeper.id, "hand distribution records its thrower until a player touches it");
assert.equal(keeperStates.get(thrownBall.id).deflectUntil, system.currentTick + 18, "a keeper cannot immediately recapture their own distribution");
assert.equal(keeperStates.get(thrownBall.id).lastKickerId, throwingKeeper.id, "the thrower is protected from immediate foot contact");

const keeperEvents = {};
const keeperEvent = name => ({ subscribe(fn) { keeperEvents[name] = fn; } });
const keeperChargeBalls = new Map();
let keeperInArea = true, keeperOriginalArea = true, keeperMarked = true, boundaryEnabled = false, slotLocked = false, keeperLaunches = 0, lookY = 0.2, keeperBar = "";
const chargeInventory = {
  item: keeperItem(), getItem() { return this.item; },
  setItem(_slot, value) { if (slotLocked) throw Error("slot locked"); this.item = value; }
};
const chargeKeeper = {
  ...throwingKeeper, id: "charge-keeper", isValid: () => true,
  getViewDirection: () => ({ x: Math.sqrt(1 - lookY ** 2), y: lookY, z: 0 }),
  onScreenDisplay: { setActionBar(text) { keeperBar = text; } },
  getComponent: () => ({ container: chargeInventory }),
  dimension: { spawnEntity(_type, location) {
    keeperLaunches++;
    return { id: `keeper-shot-${keeperLaunches}`, location, triggerEvent() {}, clearVelocity() {},
      applyImpulse(v) { this.velocity = v; }, isValid: () => true, remove() {} };
  } }
};
const keeperEngine = load("SoccerKickEngine.js", ["registerKickEvents", "tickCharges"], {
  world: { afterEvents: { itemUse: keeperEvent("use"), itemStartUse: keeperEvent("start"), itemReleaseUse: keeperEvent("release"), itemStopUse: keeperEvent("stop"), itemCompleteUse: keeperEvent("complete") } },
  system, BALL: "warland:soccer_ball_entity", BALL_ITEMS: new Map([["warland:soccer_ball", "classic"]]), balls: keeperChargeBalls,
  trackBall: ball => keeperChargeBalls.set(ball.id, { entity: ball }), hasGloves: () => true,
  hasActiveGloves: () => keeperInArea, isKeeperBall: () => keeperMarked, keeperBallInOriginalArea: () => keeperOriginalArea,
  registeredKeeperArea: (_dimension, point) => boundaryEnabled ? point.x < 5 : true, markOffside() {},
  findCenterSpotNearPlayer: () => null, hasBoot: () => false, kickableBall() {}, withinKickRange: () => true
});
keeperEngine.registerKickEvents();
system.currentTick = 300;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
system.currentTick = 304;
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 0, "itemUse does not launch or restart a held charge");
keeperEvents.release({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 1, "early release throws without a second tap");
const soft = keeperChargeBalls.get("keeper-shot-1").entity.velocity.x;
keeperEvents.stop({ source: chargeKeeper, itemStack: keeperItem() });
assert.equal(keeperLaunches, 1, "duplicate stop cannot launch twice");
chargeInventory.item = keeperItem();
system.currentTick = 350;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
system.currentTick = 360;
keeperEvents.stop({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 2, "stop-use finishes a medium charge");
assert.ok(keeperChargeBalls.get("keeper-shot-2").entity.velocity.x > soft, "medium charge is stronger");
chargeInventory.item = keeperItem();
system.currentTick = 400;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
system.currentTick = 410;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
system.currentTick = 420;
slotLocked = true;
keeperEngine.tickCharges();
assert.equal(keeperLaunches, 2, "locked item does not spawn a duplicate");
slotLocked = false;
system.currentTick = 421;
keeperEngine.tickCharges();
assert.equal(keeperLaunches, 3, "full charge auto-throws and retries after a temporary failure");
assert.ok(keeperChargeBalls.get("keeper-shot-3").entity.velocity.x > keeperChargeBalls.get("keeper-shot-2").entity.velocity.x);
chargeInventory.item = keeperItem();
lookY = -0.7;
system.currentTick = 460;
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEngine.tickCharges();
assert.equal(keeperLaunches, 4, "looking down places the ball");
assert.equal(keeperChargeBalls.get("keeper-shot-4").entity.velocity, undefined);
assert.equal(keeperBar, "§aBalón colocado");
assert.ok(keeperChargeBalls.get("keeper-shot-4").entity.location.x > chargeKeeper.location.x, "placement remains in front when inside the area");
chargeInventory.item = keeperItem();
lookY = 0.2;
system.currentTick = 500;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperInArea = false;
system.currentTick = 505;
keeperEvents.release({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 4, "leaving the area cancels the throw and preserves the item");
assert.ok(chargeInventory.item);
keeperInArea = true;
keeperOriginalArea = false;
system.currentTick = 550;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEvents.release({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 4, "a retained ball cannot be released from a different penalty area");
assert.ok(chargeInventory.item && keeperBar.includes("área"), "the blocked ball is preserved and explained");
keeperOriginalArea = true;
system.currentTick = 600;
keeperEvents.start({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperOriginalArea = false;
system.currentTick = 603;
keeperEngine.tickCharges();
keeperEvents.release({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 4, "leaving the original area cancels an already-started charge");
assert.ok(chargeInventory.item);
keeperOriginalArea = true;
keeperMarked = false;
keeperInArea = false;
chargeInventory.item = keeperItem();
system.currentTick = 650;
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
assert.equal(keeperLaunches, 4, "even an ordinary ball cannot be placed with gloves outside the keeper area");
assert.ok(chargeInventory.item && keeperBar.includes("área"));
keeperInArea = true;
keeperMarked = true;
boundaryEnabled = true;
lookY = -0.7;
system.currentTick = 680;
keeperEvents.use({ source: chargeKeeper, itemStack: chargeInventory.item });
keeperEngine.tickCharges();
assert.equal(keeperLaunches, 5);
assert.equal(keeperChargeBalls.get("keeper-shot-5").entity.location.x, chargeKeeper.location.x, "a ball aimed beyond the area is placed at the keeper's feet");
boundaryEnabled = false;
system.currentTick = 100;


const messages = [];
const { inPenaltyArea, ballTouchesPenaltyArea } = load("SoccerAreas.js", ["inPenaltyArea", "ballTouchesPenaltyArea"], {});
const { tickGoalLine, tickOutOfBounds, isBallInsideField, isProtectedPitchBlock, pitchExitCandidates, registeredPenaltyArea, registeredKeeperArea, registeredSoccerFields, sameRegisteredKeeperArea, findCenterSpotNearPlayer, tickCenterSpot, markOffside, checkOffside, callContactFoul } = load("SoccerField.js", ["tickGoalLine", "tickOutOfBounds", "isBallInsideField", "isProtectedPitchBlock", "pitchExitCandidates", "registeredPenaltyArea", "registeredKeeperArea", "registeredSoccerFields", "sameRegisteredKeeperArea", "findCenterSpotNearPlayer", "tickCenterSpot", "markOffside", "checkOffside", "callContactFoul"], {
  system,
  world: { sendMessage: message => messages.push(message) }
});
const dimension = {
  getBlock: ({ x, y, z }) => ({ typeId: y === 0 && z === 0 && x === 0 ? "warland:goal_line_block" : "minecraft:air" }),
  getPlayers: () => [], playSound: () => {}
};
assert.equal(inPenaltyArea({ location: { x: 0.5, y: 1, z: 0.5 }, dimension }), true,
  "the marked goal line remains part of the goalkeeper area");
assert.equal(ballTouchesPenaltyArea(dimension, { x: 1.2, y: 1.32, z: 0.5 }), true,
  "a ball still overlapping the goal line remains collectible");
function goalState(height, z = 1.5) {
  const ball = {
    location: { x: 0.5, y: height, z }, dimension,
    clearVelocity() { this.stopped = true; }
  };
  return { entity: ball, previousPosition: { x: 0.5, y: height, z: -0.5 }, goalArmed: true, freeUntil: 0 };
}
const aerial = goalState(2.0);
tickGoalLine(aerial);
assert.equal(aerial.entity.stopped, true, "a goal below the crossbar must count above the floor marker");
assert.equal(aerial.goalPauseUntil, 180, "a goal must pause dribbling for 80 ticks");
const onPaint = goalState(2.0, 0.5);
tickGoalLine(onPaint);
assert.equal(onPaint.entity.stopped, undefined, "a ball still over the painted line is not a goal");
const tooHigh = goalState(4.2);
tickGoalLine(tooHigh);
assert.equal(tooHigh.entity.stopped, undefined, "a ball above the goal must not score");
assert.equal(messages.length, 1, "only one goal message");

const fieldDimension = {
  id: "field_test",
  getBlock: ({ x, y, z }) => {
    const typeId = y === 0 && z === 0 && x === 0 ? "warland:center_spot_block"
      : y === 0 && z === 0 && x === 15 ? "warland:goal_line_block"
      : y === 0 && z === 2 && x === 13 ? "warland:penalty_spot_block" : "minecraft:air";
    return { typeId, location: { x, y, z } };
  },
  getPlayers: () => [], playSound: () => {}
};
assert.equal(inPenaltyArea({ location: { x: 13.5, y: 1, z: 2.5 }, dimension: fieldDimension }), true,
  "penalty mark belongs to the penalty area");
const centerPosition = findCenterSpotNearPlayer({ location: { x: 1.5, y: 1, z: 0.5 }, dimension: fieldDimension });
assert.equal(centerPosition.x, 0.5, "placing a ball near center snaps it to the kickoff spot");
const snapshot = registeredSoccerFields(fieldDimension, { x: 1.5, y: 1, z: 0.5 });
assert.equal(snapshot[0].status, "available");
snapshot[0].center.x = 999;
assert.equal(registeredSoccerFields(fieldDimension, { x: 1.5, y: 1, z: 0.5 })[0].center.x, 0, "read-only snapshot does not mutate the registry");
assert.equal(registeredSoccerFields({ id: fieldDimension.id, getBlock: () => { throw Error("unloaded"); } }, { x: 0, y: 1, z: 0 })[0].status, "unknown");
assert.equal(registeredSoccerFields({ id: fieldDimension.id, getBlock: () => ({ typeId: "minecraft:air" }) }, { x: 0, y: 1, z: 0 })[0].status, "missing");
let areaBlockQueries = 0;
const largeField = { id: "large_field_test", getBlock({ x, y, z }) {
  areaBlockQueries++;
  const typeId = y === 0 && z === 0 && x === 0 ? "warland:center_spot_block" : y === 0 && z === 0 && x === 30 ? "warland:goal_line_block" : "warland:pitch_block";
  return { typeId, location: { x, y, z } };
} };
findCenterSpotNearPlayer({ location: { x: 0.5, y: 1, z: 0.5 }, dimension: largeField });
for (const x of [-32, 32]) for (let y = 1; y <= 3; y++) for (let z = -8; z <= 8; z++) {
  assert.equal(isProtectedPitchBlock(largeField, { x, y, z }), true, `rear goal glass must be protected at ${x},${y},${z}`);
}
for (const x of [-31, 31]) for (const z of [-8, 8]) for (let y = 1; y <= 4; y++) {
  assert.equal(isProtectedPitchBlock(largeField, { x, y, z }), true, `goal frame must be protected at ${x},${y},${z}`);
}
for (const x of [-17, 17]) for (let y = 1; y <= 3; y++) for (let z = -4; z <= 4; z++) {
  assert.equal(isProtectedPitchBlock(fieldDimension, { x, y, z }), true, "compact pitch rear glass must also be protected");
}
assert.equal(isProtectedPitchBlock(largeField, { x: -34, y: 1, z: 0 }), false, "the corrected boundary does not protect unlimited terrain");
for (const field of [fieldDimension, largeField]) {
  const exits = pitchExitCandidates(field, { x: 0.5, y: 1, z: 0.5 });
  assert.equal(exits.length, 4);
  assert.ok(exits.every(p => !isProtectedPitchBlock(field, p)), "each registered pitch exit is beyond its protected boundary");
}
const redEnd = { x: -25.5, y: 1, z: 0.5 }, blueEnd = { x: 26.5, y: 1, z: 0.5 };
assert.equal(registeredKeeperArea(largeField, redEnd, "red"), true);
assert.equal(registeredKeeperArea(largeField, redEnd, "blue"), false);
assert.equal(registeredKeeperArea(largeField, blueEnd, "blue"), true);
assert.equal(registeredKeeperArea(largeField, blueEnd, "red"), false);
assert.equal(registeredKeeperArea(largeField, blueEnd, null), true, "practice keeps both ends available");
const keeperItemApi = load("KeeperBall.js", ["markKeeperBall", "isKeeperBall", "keeperBallInOriginalArea"], { sameRegisteredKeeperArea });
const heldBall = { lore: [], setLore(lines) { this.lore = lines; }, getLore() { return this.lore; } };
const originKeeper = { location: redEnd, dimension: largeField };
keeperItemApi.markKeeperBall(heldBall, originKeeper);
assert.equal(keeperItemApi.isKeeperBall(heldBall), true);
assert.equal(keeperItemApi.keeperBallInOriginalArea(heldBall, originKeeper), true);
assert.equal(keeperItemApi.keeperBallInOriginalArea(heldBall, { ...originKeeper, location: blueEnd }), false, "the other end is not the original area");
assert.equal(keeperItemApi.keeperBallInOriginalArea(heldBall, originKeeper, { x: 0.5, y: 1.32, z: 0.5 }), false, "the intended placement must remain in the original area");
assert.equal(keeperItemApi.keeperBallInOriginalArea(heldBall, { ...originKeeper, dimension: { ...largeField, id: "another_dimension" } }), false);
const legacyHeld = { getLore: () => ["§8Balón retenido por el portero"] };
assert.equal(keeperItemApi.keeperBallInOriginalArea(legacyHeld, originKeeper), true, "previous marked items remain usable in an allowed area");
const mappedAreas = load("SoccerAreas.js", ["inPenaltyArea", "ballTouchesPenaltyArea"], { registeredPenaltyArea });
for (const x of [-29, -20, 20, 29]) assert.equal(mappedAreas.inPenaltyArea({ dimension: largeField, location: { x: x + 0.5, y: 1, z: 0.5 } }), true, "both penalty areas include the gap near the goal");
assert.equal(mappedAreas.inPenaltyArea({ dimension: largeField, location: { x: 19.4, y: 1, z: 0.5 } }), false, "midfield is not a keeper area");
assert.equal(mappedAreas.inPenaltyArea({ dimension: largeField, location: { x: 29.5, y: 1, z: 13.1 } }), false, "outside the penalty area width is excluded");
assert.equal(mappedAreas.inPenaltyArea({ dimension: largeField, location: { x: 29.5, y: 2, z: 0.5 } }), true, "a jumping keeper remains in the area");
assert.equal(mappedAreas.ballTouchesPenaltyArea(largeField, { x: 31.2, y: 1.32, z: 0.5 }), true, "a ball overlapping the goal line belongs to the area");
areaBlockQueries = 0;
assert.equal(mappedAreas.ballTouchesPenaltyArea(largeField, { x: 29.5, y: 1.32, z: 0.5 }), true);
assert.equal(areaBlockQueries, 2, "registered area overlap reads the center and size marker once");
for (const x of [-30.8, -30.2, -19.4, -18.8, 19.8, 20.4, 30.8, 31.4]) for (const z of [-12.4, -11.8, 0.5, 12.8, 13.4]) {
  const p = { x, y: 1.32, z };
  let expected = false;
  for (const dx of [-0.3, 0, 0.3]) for (const dz of [-0.3, 0, 0.3]) {
    expected ||= registeredPenaltyArea(largeField, { x: x + dx, y: p.y, z: z + dz }) === true;
  }
  assert.equal(mappedAreas.ballTouchesPenaltyArea(largeField, p), expected, "overlap agrees with the original sampling at the edges");
}
const kickoff = { entity: { location: centerPosition, dimension: fieldDimension }, goalPauseUntil: 0 };
tickCenterSpot(kickoff, true, 0.02);
const messagesAfterKickoff = messages.length;
tickCenterSpot(kickoff, true, 0.02);
assert.equal(messages.length, messagesAfterKickoff, "kickoff message appears once");
const resetBall = {
  location: { x: 16.5, y: 1.32, z: 0.5 }, dimension: fieldDimension,
  isValid: () => true, clearVelocity() {}, teleport(p) { this.location = p; }
};
const fieldGoal = { entity: resetBall, previousPosition: { x: 14.5, y: 1.32, z: 0.5 }, goalArmed: true };
tickGoalLine(fieldGoal);
assert.equal(scheduled.at(-1).ticks, 80, "registered center schedules restart after goal");
assert.ok(messages.at(-1).includes("Rojo 1"), "positive X goal updates the red team score");
system.currentTick = 180;
scheduled.at(-1).fn();
assert.equal(resetBall.location.x, 0.5, "goal repositions the same ball at center");
assert.equal(fieldGoal.freeUntil, 200, "kickoff pauses possession briefly");
system.currentTick = 100;
const matchContext = {};
runInNewContext(readFileSync(new URL("../core/FieldMatch.js", root), "utf8").replace(/^export /gm, "") + "\nglobalThis.FieldMatchStore = FieldMatchStore;", matchContext);
const matchData = new Map();
const matches = new matchContext.FieldMatchStore({ string: key => matchData.get(key) ?? "", set: (key, value) => matchData.set(key, value) });
const matchField = { dimension: fieldDimension.id, x: 0, y: 0, z: 0 };
matches.start(matchField, "soccer");
const scopedMessages = [];
const scoped = load("SoccerField.js", ["tickGoalLine", "findCenterSpotNearPlayer"], { system, fieldMatches: matches, world: { sendMessage: msg => scopedMessages.push(msg) } });
const scopedDimension = { ...fieldDimension, getPlayers: () => [{ sendMessage: msg => scopedMessages.push(msg) }] };
scoped.findCenterSpotNearPlayer({ location: { x: 0.5, y: 1, z: 0.5 }, dimension: scopedDimension });
const matchBall = { ...resetBall, dimension: scopedDimension, location: { x: 16.5, y: 1.32, z: 0.5 } };
scoped.tickGoalLine({ entity: matchBall, previousPosition: { x: 14.5, y: 1.32, z: 0.5 }, goalArmed: true });
assert.equal(matches.read(matchField, "soccer").red, 1, "a real goal updates the registered field's active match");
assert.ok(scopedMessages.at(-1).includes("cancha X 0"));
const directBall = { location: { x: 16.5, y: 1.32, z: 0.5 }, dimension: fieldDimension,
  clearVelocity() {}, teleport(p) { this.location = p; } };
const directState = { entity: directBall, previousPosition: { x: 14.5, y: 1.32, z: 0.5 }, goalArmed: true,
  directHandThrow: { playerId: "keeper", team: "red" } };
const timersBeforeDirect = scheduled.length;
tickGoalLine(directState);
assert.ok(messages.at(-1).includes("no es gol"), "a direct hand throw cannot score in the opposing goal");
assert.equal(scheduled.length, timersBeforeDirect, "no goal or kickoff is scheduled for a direct hand throw");
assert.ok(directBall.location.x < 15 && directBall.location.x > 0, "restart is placed at the defending end");
assert.equal(directState.directHandThrow, undefined);

const outBall = {
  location: { x: 0.5, y: 1.32, z: 11.2 }, dimension: fieldDimension,
  clearVelocity() { this.stopped = true; }, teleport(p) { this.location = p; }
};
const outState = { entity: outBall, goalPauseUntil: 0, lastTouchTeam: "red" };
tickOutOfBounds(outState);
assert.equal(outBall.stopped, true, "whole ball beyond the touchline stops");
assert.ok(outBall.location.z < 10, "out ball returns inside the pitch");
assert.ok(messages.at(-1).includes("Saque de banda §9Azul"), "last touch awards throw-in to opponents");
assert.ok(messages.at(-1).includes(`X ${Math.floor(outBall.location.x)}, Z ${Math.floor(outBall.location.z)}`), "restart announces the actual ball position");

const largeDimension = {
  id: "large_field",
  getBlock: ({ x, y, z }) => ({ typeId: y === 0 && z === 0 && x === 0 ? "warland:center_spot_block" : y === 0 && z === 0 && x === 30 ? "warland:goal_line_block" : "minecraft:air", location: { x, y, z } }),
  getPlayers: () => [], playSound() {}
};
findCenterSpotNearPlayer({ location: { x: 0.5, y: 1, z: 0.5 }, dimension: largeDimension });
assert.equal(isBallInsideField(largeDimension, { x: 20.5, y: 1.32, z: 0.5 }), true, "enlarged pitch keeps midfield in play");
assert.equal(isBallInsideField(largeDimension, { x: 33, y: 1.32, z: 0.5 }), false, "ball beyond enlarged pitch can be recovered");
const largeBall = { location: { x: 33, y: 1.32, z: 0.5 }, dimension: largeDimension, clearVelocity() {}, teleport(p) { this.location = p; } };
tickOutOfBounds({ entity: largeBall, goalPauseUntil: 0, lastTouchTeam: "red" });
assert.ok(largeBall.location.x > 20, "restart remains near the enlarged goal line");
const savedFieldProperties = new Map();
const persistentFieldWorld = {
  getDynamicProperty: key => savedFieldProperties.get(key),
  setDynamicProperty: (key, value) => savedFieldProperties.set(key, value)
};
const firstFieldRun = load("SoccerField.js", ["findCenterSpotNearPlayer"], { system, world: persistentFieldWorld });
firstFieldRun.findCenterSpotNearPlayer({ location: { x: 0.5, y: 1, z: 0.5 }, dimension: largeDimension });
const reloadedField = load("SoccerField.js", ["isProtectedPitchBlock"], { system, world: persistentFieldWorld });
assert.equal(reloadedField.isProtectedPitchBlock(largeDimension, { x: 31, y: 1, z: 8 }), true,
  "goal posts remain protected after the field registry is reloaded");

const offsidePlayers = [
  { id: "passer", name: "Pase", location: { x: 4.5, y: 1, z: 0.5 }, hasTag: tag => tag === "warland_red" },
  { id: "runner", name: "Delantero", location: { x: 12.5, y: 1, z: 0.5 }, hasTag: tag => tag === "warland_red" },
  { id: "defender1", name: "Defensa1", location: { x: 8.5, y: 1, z: 0.5 }, hasTag: tag => tag === "warland_blue" },
  { id: "defender2", name: "Defensa2", location: { x: 6.5, y: 1, z: 0.5 }, hasTag: tag => tag === "warland_blue" }
];
const whistle = [];
fieldDimension.playSound = (id, position) => whistle.push({ id, position });
fieldDimension.getPlayers = () => offsidePlayers;
for (const player of offsidePlayers) player.dimension = fieldDimension;
const offsideBall = { id: "offside-ball", location: { x: 4.5, y: 1.32, z: 0.5 }, dimension: fieldDimension,
  clearVelocity() { this.stopped = true; }, teleport(p) { this.location = p; }, isValid: () => true };
const offsideState = { entity: offsideBall, goalPauseUntil: 0 };
markOffside(offsideState, offsidePlayers[0]);
assert.equal(checkOffside(offsideState, offsidePlayers[0]), false, "passer does not trigger offside");
assert.equal(whistle.length, 0, "a flagged position alone is silent");
assert.equal(checkOffside(offsideState, offsidePlayers[1]), true, "flagged teammate triggers offside when touching ball");
assert.equal(offsideBall.stopped, true, "offside stops play");
assert.equal(checkOffside(offsideState, offsidePlayers[1]), false, "the same offside is already settled");
assert.deepEqual(whistle, [{ id: "warland.preview.foul", position: offsideBall.location }]);
system.currentTick = 130;
offsideState.goalPauseUntil = 0;
offsideBall.location = { x: 1.5, y: 1.32, z: 0.5 };
const foulBalls = new Map([[offsideBall.id, offsideState]]);
assert.equal(callContactFoul(offsidePlayers[0], offsidePlayers[1], foulBalls), false, "teammates cannot trigger a foul");
assert.equal(callContactFoul(offsidePlayers[0], offsidePlayers[3], foulBalls), true,
  "contact with an opposing player near the ball awards a foul");
assert.ok(messages.at(-1).includes("Tiro libre para Azul"), "foul goes to victim team");
assert.equal(callContactFoul(offsidePlayers[0], offsidePlayers[3], foulBalls), false, "no repeat during restart pause");
assert.equal(whistle.length, 2);
assert.deepEqual(whistle[1], { id: "warland.preview.foul", position: offsidePlayers[3].location });
system.currentTick = 100;

let ballInKeeperArea = true, catchesMarked = 0;
const { tickGoalkeeper } = load("GoalkeeperSystem.js", ["tickGoalkeeper"], {
  system, EquipmentSlot: { Offhand: "offhand" },
  ItemStack: class { constructor(typeId) { this.typeId = typeId; } },
  inPenaltyArea: player => player.insideArea, ballTouchesPenaltyArea: () => ballInKeeperArea,
  markKeeperBall: item => { catchesMarked++; return item; }
});
let saveMessage = "";
const saveSounds = [];
const keeperDimension = { ...dimension, playSound: id => saveSounds.push(id) };
const keeper = {
  dimension: keeperDimension,
  location: { x: 0, y: 1, z: 0 }, insideArea: true, isSneaking: false,
  getViewDirection: () => ({ x: 0, y: 0, z: 1 }),
  getVelocity: () => ({ x: 0, y: 0, z: 0 }),
  getComponent: name => name === "minecraft:equippable"
    ? { getEquipment: () => ({ typeId: "warland:goalkeeper_gloves" }) }
    : { container: { addItem: () => undefined } },
  playSound: () => {}, onScreenDisplay: { setActionBar: message => { saveMessage = message; } }
};
function keeperBall(height) {
  const entity = {
    location: { x: 0.5, y: 1 + height, z: 0.5 }, dimension: keeperDimension,
    getVelocity: () => ({ x: -0.6, y: 0, z: -0.4 }),
    getComponent: () => ({ value: 0 }),
    clearVelocity() {}, applyImpulse(v) { this.rebound = v; }, remove() { this.removed = true; }, teleport(p) { this.location = p; }
  };
  return { entity, deflectUntil: 0, shotUntil: 150 };
}
const foot = keeperBall(0.3);
tickGoalkeeper(foot, [keeper], 0.7);
assert.equal(foot.entity.removed, undefined, "foot contact cannot be caught by hand");
assert.ok(foot.entity.rebound.y < 0.2, "foot contact rebounds low");
assert.equal(tickGoalkeeper(foot, [keeper], 0.7), null, "parry cooldown excludes duplicate contact");
assert.deepEqual(saveSounds, ["warland.preview.deflection"]);
const chest = keeperBall(1.2);
assert.equal(tickGoalkeeper(chest, [keeper], 0.7), "caught");
assert.equal(chest.entity.removed, true, "chest-height shot is caught");
assert.equal(catchesMarked, 1, "a goalkeeper save marks the retained item");
assert.deepEqual(saveSounds, ["warland.preview.deflection", "warland.preview.catch"]);
const fullKeeper = { ...keeper, getComponent(name) {
  return name === "minecraft:inventory" ? { container: { addItem: item => item } } : keeper.getComponent(name);
} };
const drops = [];
keeperDimension.spawnItem = item => drops.push(item);
assert.equal(tickGoalkeeper(keeperBall(1.2), [fullKeeper], 0.7), "caught");
assert.equal(drops.length, 1, "full inventory still drops the retained ball");
assert.equal(tickGoalkeeper(keeperBall(1.2), [keeper], 0.7, undefined, () => true), "goal");
assert.equal(saveSounds.length, 2, "no catch cue for a dropped item or after the goal line won");
keeper.insideArea = false;
const outside = keeperBall(1.2);
assert.equal(tickGoalkeeper(outside, [keeper], 0.7), null);
assert.equal(outside.entity.removed, undefined, "gloves cannot catch outside marked area");
keeper.insideArea = true;
ballInKeeperArea = false;
const ballOutsideArea = keeperBall(1.2);
assert.equal(tickGoalkeeper(ballOutsideArea, [keeper], 0.7), null, "keeper cannot catch a ball outside the area");
ballInKeeperArea = true;
const behind = keeperBall(1.2);
behind.entity.location.z = -0.5;
assert.equal(tickGoalkeeper(behind, [keeper], 0.7), null, "keeper cannot save through the back of the body");
const flank = keeperBall(0.9);
flank.entity.location.x = 1.25;
assert.equal(tickGoalkeeper(flank, [keeper], 0.7), null, "standing keeper cannot cover a distant side shot");
keeper.isSneaking = true;
assert.equal(tickGoalkeeper(flank, [keeper], 0.7), "parried", "crouching extends lateral save reach");
assert.ok(saveMessage.includes("Desvío"), "parry feedback distinguishes it from a catch");
keeper.isSneaking = false;
const high = keeperBall(2.1);
high.entity.location.x = 0.9;
assert.equal(tickGoalkeeper(high, [keeper], 0.7), null, "high side shot needs a jump");
keeper.getVelocity = () => ({ x: 0, y: 0.2, z: 0 });
assert.equal(tickGoalkeeper(high, [keeper], 0.7), "parried", "jump reaches high side shot");
keeper.getVelocity = () => ({ x: 0, y: 0, z: 0 });
const fast = keeperBall(1.2);
fast.entity.location.z = -1.5;
fast.entity.getVelocity = () => ({ x: 0, y: 0, z: -2.5 });
assert.equal(tickGoalkeeper(fast, [keeper], 2.5, { x: 0.5, y: 2.2, z: 1.5 }), "parried",
  "swept contact intercepts a fast shot between ticks");
assert.ok(fast.entity.location.z > -1, "fast ball is returned to the contact point");
assert.deepEqual(saveSounds.slice(2), Array(3).fill("warland.preview.deflection"), "only the three later parries were audible");
keeperDimension.playSound = () => { throw Error("sound unavailable"); };
assert.equal(tickGoalkeeper(keeperBall(1.2), [keeper], 0.7), "caught", "sound failure cannot undo a save");

const indexHandlers = {};
const subscribe = name => ({ subscribe(fn) { indexHandlers[name] = fn; } });
let recoveredItem, recoveryMessage = "";
const recoveringPlayer = {
  typeId: "minecraft:player", isSneaking: false, location: { x: 0, y: 1, z: 0 },
  dimension: { spawnItem() {} }, onScreenDisplay: { setActionBar(message) { recoveryMessage = message; } }, playSound() {},
  getComponent(name) {
    if (name === "minecraft:equippable") return { getEquipment: () => undefined };
    return { container: { addItem(item) { recoveredItem = item; } } };
  }
};
const stray = { id: "stray", typeId: "warland:soccer_ball_entity", dimension: {}, location: { x: 0.5, y: 1.3, z: 0 }, isValid: () => true,
  getComponent: () => ({ value: 2 }), remove() { this.removed = true; } };
const indexBalls = new Map([[stray.id, { entity: stray }]]);
let ballInsideField = true;
let keeperGloves = false, penaltyBall = false, manualKeeperMarks = 0;
let protectedPitch = true;
const protectionIntervals = [], protectionEffects = [];
const fieldPlayer = { dimension: {}, location: { x: 0, y: 1, z: 0 }, getEffect: () => undefined, addEffect(...args) { protectionEffects.push(args); } };
load("index.js", [], {
  world: { getAllPlayers: () => [fieldPlayer], beforeEvents: { playerBreakBlock: subscribe("break"), playerInteractWithBlock: subscribe("place") }, afterEvents: { entitySpawn: subscribe("spawn"), entityHitEntity: subscribe("hit"), playerInteractWithEntity: subscribe("interact") } },
  system: { runTimeout() {}, runInterval(fn, ticks) { protectionIntervals.push({ fn, ticks }); } }, EquipmentSlot: { Mainhand: "mainhand" },
  ItemStack: class { constructor(typeId, amount) { this.typeId = typeId; this.amount = amount; } },
  isStadiumEditProtected: () => false, blocksStadiumPlacement: () => false,
  BlockTypes: { get: id => id === "minecraft:stone" ? {} : undefined },
  BALL: "warland:soccer_ball_entity", balls: indexBalls, trackBall() {}, tickPhysics() {}, tickGoalkeeper() {},
  tickHeaders() {}, tickPossession() {}, registerKickEvents() {}, tickCharges() {}, tickCenterSpot() {},
  tickGoalLine() {}, tickOutOfBounds() {}, callContactFoul() {}, tickFootContact() {}, nearbyTestDummies: () => [], isBallInsideField: () => ballInsideField, isProtectedPitchBlock: () => protectedPitch,
  hasActiveGloves: () => keeperGloves, ballTouchesPenaltyArea: () => penaltyBall,
  markKeeperBall: item => { manualKeeperMarks++; return item; }
});
const breakEvent = { player: { hasTag: () => false }, dimension: {}, block: { location: {} }, cancel: false };
indexHandlers.break(breakEvent);
assert.equal(breakEvent.cancel, true, "field blocks cannot be broken without editor tag");
breakEvent.player.hasTag = () => true;
breakEvent.cancel = false;
indexHandlers.break(breakEvent);
assert.equal(breakEvent.cancel, false, "field editor can repair the pitch");
const placeEvent = { player: { hasTag: () => false }, itemStack: { typeId: "minecraft:stone" }, blockFace: "Up", block: { location: { x: 0, y: 0, z: 0 }, dimension: {} }, cancel: false };
indexHandlers.place(placeEvent);
assert.equal(placeEvent.cancel, true, "placing a block on the protected pitch is cancelled");
placeEvent.player.hasTag = () => true;
placeEvent.cancel = false;
indexHandlers.place(placeEvent);
assert.equal(placeEvent.cancel, false, "field editor can place blocks");
placeEvent.player.hasTag = () => false;
placeEvent.itemStack.typeId = "warland:soccer_ball";
indexHandlers.place(placeEvent);
assert.equal(placeEvent.cancel, false, "sports items can still interact with the pitch");
placeEvent.itemStack.typeId = "minecraft:oak_sign";
indexHandlers.place(placeEvent);
assert.equal(placeEvent.cancel, true, "placeable sign items with alternate identifiers are blocked");
placeEvent.itemStack.typeId = "minecraft:stone";
placeEvent.cancel = false;
protectedPitch = false;
indexHandlers.place(placeEvent);
assert.equal(placeEvent.cancel, false, "placing blocks outside the pitch is allowed");
protectedPitch = true;
protectionIntervals.find(interval => interval.ticks === 1).fn();
assert.equal(protectionEffects[0][0], "resistance", "players on the field receive damage protection");
assert.equal(protectionEffects[0][2].amplifier, 4);
protectedPitch = false;
protectionIntervals.find(interval => interval.ticks === 1).fn();
assert.equal(protectionEffects.length, 1, "damage protection is not renewed outside the field");
indexHandlers.interact({ player: recoveringPlayer, target: stray });
assert.equal(stray.removed, undefined, "the goalkeeper cannot recover a ball that is in play");
assert.ok(recoveryMessage.includes("mano secundaria"), "explain that gloves belong in offhand");
ballInsideField = false;
indexHandlers.interact({ player: recoveringPlayer, target: stray });
assert.equal(stray.removed, true, "sneak and empty-hand hit removes a stray ball");
assert.equal(manualKeeperMarks, 0, "collecting a practice ball outside the field stays unrestricted");
assert.equal(recoveredItem.typeId, "warland:soccer_ball_retro", "recovery keeps the ball style");
assert.equal(indexBalls.size, 0, "recovered ball leaves active physics map");
const penaltyBallEntity = { ...stray, id: "penalty-ball", removed: false };
indexBalls.set(penaltyBallEntity.id, { entity: penaltyBallEntity });
ballInsideField = true;
keeperGloves = true;
indexHandlers.interact({ player: recoveringPlayer, target: penaltyBallEntity });
assert.equal(penaltyBallEntity.removed, false, "keeper cannot collect a ball outside the penalty area");
penaltyBall = true;
recoveringPlayer.location.x = 5;
indexHandlers.interact({ player: recoveringPlayer, target: penaltyBallEntity });
assert.equal(penaltyBallEntity.removed, false, "keeper cannot collect a distant ball");
assert.ok(recoveryMessage.includes("Acércate"), "explain that the ball is too far away");
recoveringPlayer.location.x = 0;
indexHandlers.interact({ player: recoveringPlayer, target: penaltyBallEntity });
assert.equal(penaltyBallEntity.removed, true, "keeper can collect a nearby ball when both are in the area");
assert.equal(manualKeeperMarks, 1, "a ball manually collected in play is marked as retained by the goalkeeper");

// Execute the registered tick, with a mock client that ignores empty action-bar
// strings as reported on mobile, rather than calling the cleanup helper alone.
const hudPlayer = possessionPlayer("hud-player", 0);
let visibleHud = "";
hudPlayer.onScreenDisplay.setActionBar = value => { if (value !== "") visibleHud = value; };
const hudState = possessionCase();
hudState.entity.id = "hud-ball";
hudState.entity.isValid = () => true;
hudState.entity.dimension.getPlayers = () => [hudPlayer];
hudState.previousPosition = { ...hudState.entity.location };
hudState.goalPauseUntil = 0;
const hudBalls = new Map([[hudState.entity.id, hudState]]), hudIntervals = [];
const hudWorld = { getAllPlayers: () => [hudPlayer], beforeEvents: { playerBreakBlock: { subscribe() {} }, playerInteractWithBlock: { subscribe() {} } },
  afterEvents: { entitySpawn: { subscribe() {} }, entityHitEntity: { subscribe() {} }, playerInteractWithEntity: { subscribe() {} } } };
system.currentTick = 1000;
system.runInterval = (fn, ticks) => hudIntervals.push({ fn, ticks });
load("index.js", [], { system, world: hudWorld, BALL: "warland:soccer_ball_entity", balls: hudBalls,
  EquipmentSlot: { Mainhand: "Mainhand" }, trackBall() {}, registerKickEvents() {}, tickCharges() {}, tickBallCurve() {},
  tickPhysics: () => ({ grounded: true, speed: 0 }), tickGoalkeeper: () => null, tickFootContact: () => false, nearbyTestDummies: () => [],
  tickGoalLine() {}, tickOutOfBounds() {}, tickCenterSpot() {}, tickHeaders() {}, tickPossession,
  isProtectedPitchBlock: () => false });
const hudTick = hudIntervals.at(-1).fn;
hudTick();
assert.equal(visibleHud, "§aBalón bajo control");
hudPlayer.location.x = 10;
system.currentTick++;
hudTick();
assert.equal(visibleHud, " ", "a real game tick replaces the stale hint even if the client ignores an empty string");

console.log("Soccer regression checks passed");
