import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const scripts = new URL("../behavior_packs/scripts/", import.meta.url);
function load(path, names, context) {
  const source = readFileSync(new URL(path, scripts), "utf8")
    .replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
  return runInNewContext(`(() => {${source}\nreturn {${names.join(",")}};})()`, context);
}

const field = { dimension: "minecraft:overworld", x: 100, y: 70, z: -90 };
function fixture() {
  const items = new Map();
  const ball = { possessorId: null };
  const state = { width: 18, length: 30, worldSession: undefined, worldPending: false,
    byField: false, soccerMatch: null, ultimateMatch: null, soccerMember: null, ultimateMember: null,
    soccerCharge: false, discCharge: false, gloves: false, activeGloves: true, forbiddenItem: null };
  const dimension = { id: field.dimension, getBlock(location) {
    const offset = Math.abs(location.x - field.x);
    let typeId = "minecraft:air";
    if (location.y === field.y && location.z === field.z) {
      if (offset === 0) typeId = "warland:center_spot_block";
      if (offset === state.length) typeId = "warland:goal_line_block";
      if (offset === state.length - 2) typeId = "warland:goal_area_block";
    }
    return { typeId };
  } };
  const inventory = { size: 36, getItem: i => items.get(i) };
  const player = { id: "p1", dimension, location: { x: 100.5, y: 72, z: -89.5 },
    getComponent: name => name === "minecraft:inventory" ? { container: inventory } : undefined };
  const context = {
    scores: { string: () => JSON.stringify([field]) },
    world: { getDynamicProperty: () => state.worldSession },
    sportsWorldState: { hasPending: () => state.worldPending },
    GLOBAL_ULTIMATE_ACTIVE: "warland:ultimate_match_active",
    readSoccerMatch: () => state.soccerMatch, readUltimateFieldMatch: () => state.ultimateMatch,
    membership: () => state.soccerMember, ultimateMember: () => state.ultimateMember,
    ultimateByFieldEnabled: () => state.byField, requireUltimateByField: () => {},
    forbiddenItem: () => state.forbiddenItem, hasGloves: () => state.gloves, hasActiveGloves: () => state.activeGloves,
    soccerChargeActive: () => state.soccerCharge, discChargeActive: () => state.discCharge,
    balls: new Map([["ball1", ball]]), BALL_ITEMS: new Map([["warland:soccer_ball", "classic"]]),
    isKeeperBall: item => item.retained === true,
    system: { runInterval() {} }, confirmedMatchStorage: {}, FieldMatchStore: class {}, FieldMembership: class {}
  };
  Object.assign(context, load("soccer/FieldRegistry.js", ["soccerFieldContext", "soccerFieldAvailability"], context));
  Object.assign(context, load("ultimate/DiscHolder.js", ["hasAnyDisc"], context));
  Object.assign(context, load("ultimate/UltimateFieldData.js", ["ultimateDimensions"], context));
  const { practiceDashField } = load("bedrock/DashEligibility.js", ["practiceDashField"], context);
  return { player, state, inventory, items, ball, context, check: () => practiceDashField(player) };
}

const f = fixture();
const expected = { x: 100.5, z: -89.5, halfX: 30.5, halfZ: 18.5 };
assert.deepEqual({ ...f.check() }, expected);
f.state.length = 15;
assert.deepEqual({ ...f.check() }, { ...expected, halfX: 15.5, halfZ: 9.5 });
f.player.location.x = 117;
assert.equal(f.check(), undefined, "registry buffer outside compact pitch");
f.player.location.x = 100.5;
f.state.length = 30;
for (const setup of [
  { soccerMatch: { status: "active" }, soccerMember: { field, team: "red" } },
  { byField: true, ultimateMatch: { status: "active" }, ultimateMember: { field, team: "blue" } },
  { worldSession: 1 }
]) {
  const game = fixture();
  Object.assign(game.state, setup);
  assert.deepEqual({ ...game.check() }, expected, "available during active matches");
  game.items.set(8, { typeId: "warland:frisbee" });
  assert.equal(game.check(), undefined, "match possession still blocks the dash");
}

for (const [label, modify] of [
  ["dribbling", f => { f.ball.possessorId = f.player.id; }],
  ["soccer charge", f => { f.state.soccerCharge = true; }],
  ["disc charge", f => { f.state.discCharge = true; }],
  ["held keeper ball in another slot", f => { f.items.set(30, { typeId: "warland:soccer_ball", retained: true }); }],
  ["disc in another slot", f => { f.items.set(30, { typeId: "warland:frisbee_red" }); }],
  ["inactive keeper", f => { f.state.gloves = true; f.state.activeGloves = false; }],
  ["forbidden inventory", f => { f.state.forbiddenItem = "minecraft:stone"; }],
  ["unreadable inventory", f => { f.inventory.getItem = () => { throw Error(); }; }],
  ["missing marker", f => { f.player.dimension.getBlock = () => undefined; }]
]) {
  const sample = fixture();
  modify(sample);
  assert.equal(sample.check(), undefined, label);
}
const keeper = fixture();
keeper.state.gloves = true;
keeper.items.set(5, { typeId: "warland:soccer_ball" });
assert.deepEqual({ ...keeper.check() }, expected, "spare unmarked soccer ball is allowed");
console.log("Practice dash field, game state, inventory and possession checks passed");
