import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const root = new URL("../behavior_packs/scripts/", import.meta.url);
function load(path, names, ctx) {
  const registry = path === "soccer/SoccerField.js" ? readFileSync(new URL("soccer/FieldRegistry.js", root), "utf8") : "";
  const source = (registry + readFileSync(new URL(path, root), "utf8")).replace(/^(?:import .*;|export \{.*\} from .*;)\s*$/gm, "").replace(/^export /gm, "");
  return runInNewContext(`(()=>{${source}\nreturn {${names.join(",")}};})()`, ctx);
}
const data = new Map(), messages = [], listeners = {}, intervals = [];
const event = name => ({ subscribe(fn) { listeners[name] = fn; } });
const world = { getDynamicProperty: key => data.get(key), setDynamicProperty: (key, value) => data.set(key, value),
  getAllPlayers: () => [player, outsider, watcher], sendMessage: message => messages.push(["world", message]),
  afterEvents: { playerSpawn: event("spawn"), entityRemove: event("remove") } };
const system = { currentTick: 100, runInterval(fn) { intervals.push(fn); }, runTimeout() {}, afterEvents: { scriptEventReceive: event("script") } };
let centerUnavailable = false, overlapCenter = false;
const goalSounds = [];
const dimension = { id: "overworld", getBlock({ x, y, z }) {
  if (centerUnavailable && x === 0 && y === 0 && z === 0) return undefined;
  let typeId = "minecraft:air";
  if (y === 0 && z === 0 && (x === 0 || x === 100 || overlapCenter && x === 10)) typeId = "warland:center_spot_block";
  else if (y === 0 && z === 0 && (x === -15 || x === 15 || x === 115)) typeId = "warland:goal_line_block";
  return { typeId, location: { x, y, z }, isAir: typeId === "minecraft:air", isLiquid: false };
}, getPlayers: () => [], playSound(id) { goalSounds.push(id); } };
const player = { id: "member", name: "Miembro", typeId: "minecraft:player", location: { x: 0.5, y: 1, z: 0.5 }, dimension,
  hasTag: t => t === "warland_blue", getDynamicProperty: () => undefined, sendMessage: m => messages.push(["member", m]) };
const outsider = { ...player, id: "outsider", name: "Ajeno", sendMessage: m => messages.push(["outsider", m]) };
const watcher = { ...player, id: "watcher", name: "Diagnóstico", getDynamicProperty: () => true, sendMessage: m => messages.push(["watcher", m]) };
const ctx = { soccerClockEnabled: () => false, soccerClocks: { get: () => undefined }, world, system, Math, Number, Object, JSON, Set, Map, Error, encodeURIComponent, console, ActionBar: { show() {} },
  teamOf: p => p.hasTag?.("warland_red") ? "red" : p.hasTag?.("warland_blue") ? "blue" : null };
Object.assign(ctx, load("core/FieldMatch.js", ["FieldMatchStore", "fieldMatchKey"], ctx));
Object.assign(ctx, load("core/MatchContracts.js", ["sameMatchField"], ctx));
ctx.SoccerMembership = load("core/FieldMembership.js", ["FieldMembership"], ctx).FieldMembership;
ctx.sameSoccerField = ctx.sameMatchField;
Object.assign(ctx, load("bedrock/ConfirmedWorldState.js", ["confirmedMatchStorage"], ctx));
const { WorldState } = load("core/WorldState.js", ["WorldState"], ctx);
ctx.sportsWorldState = new WorldState(world); ctx.scores = ctx.sportsWorldState;
ctx.fieldMatches = new ctx.FieldMatchStore(ctx.sportsWorldState);
Object.assign(ctx, load("bedrock/SoccerMatchData.js", ["soccerTeamsEnabled", "soccerScoringEnabled", "soccerRulesEpoch", "setSoccerSwitch", "readSoccerMatch", "membership", "soccerMembers", "membersOf", "joinSoccer", "strictSoccerMatches", "soccerDiagnosticEnabled"], ctx));
Object.assign(ctx, load("soccer/SoccerField.js", ["soccerFieldContext", "soccerFieldAvailability", "soccerTeamOf", "findCenterSpotNearPlayer", "tickGoalLine"], ctx));
Object.assign(ctx, load("soccer/SoccerTouch.js", ["recordSoccerTouch", "evaluateSoccerGoal", "announceRejectedGoal", "soccerGoalOperation"], ctx));
const A = { dimension: "overworld", x: 0, y: 0, z: 0 }, B = { dimension: "overworld", x: 100, y: 0, z: 0 };
ctx.findCenterSpotNearPlayer(player); ctx.findCenterSpotNearPlayer({ ...player, location: { x: 100.5, y: 1, z: 0.5 } });
const matchA = ctx.strictSoccerMatches.start(A, "soccer"), matchB = ctx.strictSoccerMatches.start(B, "soccer");
ctx.joinSoccer(player, A, matchA.serial, "red");
assert.equal(ctx.soccerTeamOf(player, dimension, player.location), "red", "match team overrides global blue only in football");
player.getComponent = () => ({ getEquipment: () => ({ typeId: "warland:goalkeeper_gloves" }) });
ctx.EquipmentSlot = { Offhand: "offhand" }; ctx.registeredKeeperArea = (_d, _p, team) => team === "red"; ctx.inPenaltyArea = () => true;
const goalkeeper = load("soccer/GoalkeeperSystem.js", ["hasActiveGloves"], ctx);
assert.equal(goalkeeper.hasActiveGloves(player), true, "keeper area uses the football match team");
const makeBall = (id, offset = 0) => {
  const props = new Map();
  const entity = { id, typeId: "warland:soccer_ball_entity", dimension, location: { x: 14.5 + offset, y: 1.2, z: 0.5 },
    getDynamicProperty: key => props.get(key), setDynamicProperty: (key, value) => props.set(key, value), clearVelocity() {},
    teleport(p) { this.location = p; }, isValid: () => true };
  return { entity, previousPosition: { x: 15.4 + offset, y: 1.2, z: 0.5 }, goalArmed: true, goalPauseUntil: 0 };
};
function cross(state) { state.entity.location = { x: state.previousPosition.x + 1.1, y: 1.2, z: 0.5 }; ctx.tickGoalLine(state); system.currentTick++; }
let ball = makeBall("member-goal"); ctx.recordSoccerTouch(ball, player, "kick"); cross(ball);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, 1, "a verified member goal scores");
assert.deepEqual(goalSounds, ["warland.preview.point"]);
ctx.tickGoalLine(ball);
assert.equal(goalSounds.length, 1, "remaining over the line does not replay the goal cue");
const move = (s, x, z = 0.5) => {
  system.currentTick++;
  s.entity.location = { x, y: 1.2, z };
  return ctx.tickGoalLine(s);
};
for (const scenario of ["slow-finish", "rearm-while-entering", "chain", "keeper-touch"]) {
  const s = makeBall(scenario);
  s.previousPosition = { x: 14.5, y: 1.2, z: 0.5 };
  const score = ctx.strictSoccerMatches.read(A, "soccer").red;
  if (scenario === "rearm-while-entering") {
    move(s, 16.35); // Unknown actor, rejection.
    const count = messages.length;
    move(s, 15.5);
    assert.equal(messages.length, count, "removing the ball toward the pitch emits no new decision");
  }
  if (scenario === "keeper-touch") {
    ctx.recordSoccerTouch(s, outsider, "keeper_throw");
    s.directHandThrow = { playerId: outsider.id, team: "red" };
  }
  ctx.recordSoccerTouch(s, player, "kick");
  if (scenario === "chain") {
    system.currentTick++;
    ctx.recordSoccerTouch(s, player, "dribble");
    ctx.recordSoccerTouch(s, player, "foot");
  }
  move(s, 15.97);
  assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, score, "part of the ball is still over the line");
  move(s, 16.01);
  const count = messages.length;
  move(s, 16.01);
  assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, score + 1, scenario);
  assert.equal(messages.length, count, "a stationary ball does not decide again");
}
const shotWide = makeBall("shot-wide");
ctx.recordSoccerTouch(shotWide, player, "kick");
shotWide.previousPosition.z = 12.5;
const beforeMiss = goalSounds.length;
move(shotWide, 16.35, 12.5);
assert.equal(goalSounds.length, beforeMiss, "a shot outside the posts has no goal cue");

const reentry = makeBall("one-tick-reentry");
move(reentry, 16.35);
const beforeExtraction = messages.length;
move(reentry, 15.5);
assert.equal(messages.length, beforeExtraction, "movement out of goal does not create a rejection or a goal");
ctx.recordSoccerTouch(reentry, player, "kick");
assert.equal(move(reentry, 16.35), true, "return to the stripe rearms without losing the first reentry segment");

const diagonal = makeBall("diagonal");
diagonal.previousPosition.x = 15.95;
ctx.recordSoccerTouch(diagonal, player, "kick");
assert.equal(move(diagonal, 17.25, 1.1), true, "verify width at the exact crossing, not the end of the segment");

const left = makeBall("negative-goal");
left.entity.location.x = left.previousPosition.x = -14.5;
ctx.recordSoccerTouch(left, player, "kick");
assert.equal(move(left, -15.31), true);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").blue, 1, "a complete own goal scores at the opposite end");

const { tickFootContact } = load("soccer/SoccerFootContact.js", ["tickFootContact"], ctx);
const afterLine = makeBall("foot-after-crossing");
ctx.recordSoccerTouch(afterLine, player, "kick");
afterLine.entity.location.x = 16.7;
afterLine.entity.getVelocity = () => ({ x: 1, y: 0, z: 0 });
const afterGoalPlayer = { ...outsider, location: { x: 16.55, y: 1, z: 0.5 } };
assert.equal(tickFootContact(afterLine, [afterGoalPlayer], afterLine.previousPosition, [], point => ctx.tickGoalLine(afterLine, point)), true);
assert.equal(afterLine.goalPauseUntil, system.currentTick + 80, "a completed goal precedes contact beyond the line");

// Execute the boot-possession path: no kick event or manually recorded touch.
const { tickPossession } = load("soccer/SoccerPossession.js", ["tickPossession"], ctx);
ctx.EquipmentSlot.Mainhand = "mainhand";
ctx.hasActiveGloves = () => false;
ctx.checkOffside = () => false;
ctx.ActionBar.showControl = () => {};
for (const { direction, diagonal, withdraw } of [
  { direction: 1, diagonal: false }, { direction: -1, diagonal: false },
  { direction: 1, diagonal: true }, { direction: -1, diagonal: true },
  { direction: 1, diagonal: false, withdraw: true }, { direction: -1, diagonal: false, withdraw: true }
]) {
  const team = direction > 0 ? "red" : "blue";
  const score = ctx.strictSoccerMatches.read(A, "soccer")[team];
  const edge = direction > 0 ? 15.6875 : -14.6875;
  const ball = makeBall(`boots:${direction}:${diagonal}:${withdraw}`);
  ball.entity.location = { x: edge, y: 1.2, z: 0.48 };
  ball.previousPosition = { ...ball.entity.location };
  let velocity = { x: 0, y: 0, z: 0 };
  ball.entity.getVelocity = () => velocity;
  ball.entity.clearVelocity = () => { velocity = { x: 0, y: 0, z: 0 }; };
  ball.entity.applyImpulse = impulse => { velocity = { x: velocity.x + impulse.x, y: 0, z: velocity.z + impulse.z }; };
  const forward = withdraw ? -direction : direction;
  const driver = { ...player, location: { x: edge - forward * 0.76, y: 1, z: 0.45 },
    getComponent: () => ({ getEquipment: () => ({ typeId: "warland:soccer_boot" }) }),
    getVelocity: () => ({ x: forward * 0.08, y: 0, z: diagonal ? 0.018 : 0 }) };
  assert.equal(ctx.tickGoalLine(ball), false);
  for (let step = 0; step < 20; step++) {
    system.currentTick++;
    const p = ball.entity.location;
    ball.entity.location = { x: p.x + velocity.x, y: p.y, z: p.z + velocity.z };
    driver.location.x = ball.entity.location.x - forward * 0.76;
    const complete = (ball.entity.location.x - edge) * direction >= 0.3;
    ctx.tickGoalLine(ball);
    if (!complete) assert.equal(ctx.strictSoccerMatches.read(A, "soccer")[team], score, "partial or outward movement");
    if (complete) break;
    tickPossession(ball, [driver], true, Math.hypot(velocity.x, velocity.z));
    assert.equal(ball.possessorId, driver.id);
  }
  assert.equal(ctx.strictSoccerMatches.read(A, "soccer")[team], score + (withdraw ? 0 : 1), "boot dribble resolves at the painted edge");
  ctx.tickGoalLine(ball);
  assert.equal(ctx.strictSoccerMatches.read(A, "soccer")[team], score + (withdraw ? 0 : 1), "remaining inside cannot count twice");
}

const beforeRejections = goalSounds.length;
const scoreAfterSweep = ctx.strictSoccerMatches.read(A, "soccer").red;
ball = makeBall("outsider-goal"); ctx.recordSoccerTouch(ball, outsider, "kick"); cross(ball);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "a nonmember cannot score");
assert(messages.some(([id, text]) => id === "outsider" && text.includes("no estás unido")), "nonmember receives the reason");
ball = makeBall("dummy-goal"); ctx.recordSoccerTouch(ball, player, "kick"); ctx.recordSoccerTouch(ball, { id: "dummy", typeId: "warland:test_dummy_blue" }, "dummy"); cross(ball);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "dummy contact invalidates a goal");
ball = makeBall("unknown-goal"); messages.length = 0; cross(ball);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep);
assert(messages.some(([id]) => id === "member") && messages.some(([id]) => id === "watcher"), "unknown actor rejection reaches members and diagnostics");
ball = makeBall("repeat-unknown");
messages.length = 0;
ball.previousPosition = { x: 15.4, y: 1.2, z: 0.5 };
ball.entity.location = { x: 16.35, y: 1.2, z: 0.5 };
ctx.tickGoalLine(ball);
const firstCount = messages.length;
ball.entity.location = { x: 15.5, y: 1.2, z: 0.5 };
ctx.tickGoalLine(ball);
ball.entity.location = { x: 16.35, y: 1.2, z: 0.5 };
ctx.tickGoalLine(ball);
assert(messages.length > firstCount, "a second crossing after stopping on the line must announce its rejection");
// Exercise each rejection exit at a complete crossing, with connected recipients.
const originalEvaluate = ctx.evaluateSoccerGoal;
messages.length = 0;
ctx.evaluateSoccerGoal = () => ({ allowed: true, field: B, serial: matchB.serial });
ball = makeBall("wrong-goal-context"); cross(ball);
assert(messages.some(([, text]) => text.includes("portería de cancha no verificable")), "unverifiable goal informs recipients");
ctx.evaluateSoccerGoal = originalEvaluate;
const originalPoint = ctx.strictSoccerMatches.pointOnce;
ctx.strictSoccerMatches.pointOnce = () => { throw Error("write unavailable"); };
messages.length = 0; ball = makeBall("unconfirmed-score"); ctx.recordSoccerTouch(ball, player, "kick"); cross(ball);
assert(messages.some(([, text]) => text.includes("No se pudo confirmar el marcador")), "uncertain score is announced");
ctx.strictSoccerMatches.pointOnce = originalPoint;
ctx.soccerClockEnabled = () => true;
ctx.soccerClocks.get = () => ({ remainingMs: 0 });
messages.length = 0; ball = makeBall("expired-clock"); ctx.recordSoccerTouch(ball, player, "kick"); cross(ball);
assert(messages.some(([, text]) => text.includes("el tiempo del partido terminó")));
ctx.soccerClocks.get = () => { throw Error("clock unavailable"); };
messages.length = 0; ball = makeBall("unconfirmed-clock"); ctx.recordSoccerTouch(ball, player, "kick"); cross(ball);
assert(messages.some(([, text]) => text.includes("no se pudo verificar el tiempo del partido")));
ctx.soccerClockEnabled = () => false;
messages.length = 0; ball = makeBall("direct-keeper"); ball.directHandThrow = { playerId: player.id, team: "red" }; cross(ball);
assert(messages.some(([, text]) => text.includes("lanzamiento directo del portero")), "direct keeper throw rejection is announced");
ball = makeBall("wrong-field", 100); ctx.recordSoccerTouch(ball, player, "kick"); cross(ball);
assert.equal(ctx.strictSoccerMatches.read(B, "soccer").red, 0, "membership of A cannot score in B");
assert.equal(goalSounds.length, beforeRejections, "rejected and unconfirmed goals have no goal cue");
ctx.joinSoccer(outsider, B, matchB.serial, "blue");
const originalPlaySound = dimension.playSound;
let rejectedPlaybackAttempts = 0;
dimension.playSound = () => {
  rejectedPlaybackAttempts++;
  throw Error("sound unavailable");
};
ball = makeBall("member-b-goal", 100); ctx.recordSoccerTouch(ball, outsider, "kick"); cross(ball);
dimension.playSound = originalPlaySound;
assert.equal(rejectedPlaybackAttempts, 1);
assert.equal(ctx.strictSoccerMatches.read(B, "soccer").red, 1, "a member's own goal is recorded even if its sound fails");
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "simultaneous B goal does not change A");
ctx.joinSoccer(player, B, matchB.serial, "blue"); assert.equal(ctx.soccerMembers.list(A, matchA.serial).length, 0);
assert.equal(ctx.soccerMembers.list(B, matchB.serial).length, 2, "switching B removes membership from A");
ctx.setSoccerSwitch("scoring", false);
ctx.setSoccerSwitch("teams", false);
ball = makeBall("old-settings-off"); ctx.recordSoccerTouch(ball, outsider, "kick"); cross(ball);
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "a world saved with both switches off still requires verified membership");
assert.ok(ball.entity.getDynamicProperty("warland:soccer_touch_v1"), "the strict path still records touches");
centerUnavailable = true;
assert.equal(ctx.soccerFieldAvailability(dimension, A), "unknown", "an unloaded center cannot authorize joining");
assert.equal(ctx.soccerFieldContext(dimension, { x: 14.5, y: 1.2, z: 0.5 }).kind, "unavailable");
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "unavailable center does not erase the match");
assert.equal(ctx.membership(player).field.x, 100, "unavailable center does not erase another membership");
centerUnavailable = false; overlapCenter = true;
ctx.findCenterSpotNearPlayer({ ...player, location: { x: 10.5, y: 1, z: 0.5 } });
assert.equal(ctx.soccerFieldAvailability(dimension, A), "overlap", "overlapping fields cannot authorize joining");
assert.equal(ctx.soccerFieldContext(dimension, { x: 14.5, y: 1.2, z: 0.5 }).kind, "ambiguous", "overlapping fields cannot authorize a goal");
assert.equal(ctx.strictSoccerMatches.read(A, "soccer").red, scoreAfterSweep, "overlap does not change the score");
ctx.strictSoccerMatches.finish(B, "soccer"); assert.equal(ctx.membership(player), null, "closing releases membership");
console.log("Lot A goal, isolation and switch integration passed");
