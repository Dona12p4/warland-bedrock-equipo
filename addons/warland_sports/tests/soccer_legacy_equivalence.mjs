import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";

const current = new URL("../behavior_packs/scripts/soccer/SoccerField.js", import.meta.url);
const expectedPath = new URL("./soccer_legacy_expected.json", import.meta.url);
const baselinePath = process.argv[2] === "--capture-from" ? resolve(process.argv[3]) : null;
const file = baselinePath ?? current;
const registry = baselinePath ? "" : readFileSync(new URL("FieldRegistry.js", current), "utf8");
let source = (registry + readFileSync(file, "utf8")).replace(/^(?:import .*;|export \{.*\} from .*;)\s*$/gm, "").replace(/^export /gm, "");
source += "\nglobalThis.api={findCenterSpotNearPlayer,tickGoalLine};";

function scenario(active) {
  const data = new Map(), messages = [], timers = [], sounds = [], calls = [];
  const system = { currentTick: 100, runTimeout(fn, ticks) { timers.push(ticks); }, afterEvents: { scriptEventReceive: { subscribe() {} } } };
  const world = { sendMessage: text => messages.push(text), afterEvents: {} };
  const scores = { string: (k, fallback = "") => data.get(k) ?? fallback, number: (k, fallback = 0) => data.get(k) ?? fallback, set: (k, v) => data.set(k, v) };
  const fieldMatches = { point(field, sport, team) { calls.push([field.dimension, sport, team]); return active ? { red: 2, blue: 1 } : null; } };
  const dim = { id: "overworld", getBlock({ x, y, z }) {
    let typeId = "minecraft:air";
    if (y === 0 && z === 0 && x === 0) typeId = "warland:center_spot_block";
    if (y === 0 && z === 0 && x === 15) typeId = "warland:goal_line_block";
    return { typeId, location: { x, y, z } };
  }, getPlayers: () => [], playSound: s => sounds.push(s) };
  const ball = { dimension: dim, location: { x: 16.5, y: 1.2, z: 0.5 }, clearVelocity() { this.stopped = true; } };
  const state = { entity: ball, previousPosition: { x: 15.4, y: 1.2, z: 0.5 }, goalArmed: true, goalPauseUntil: 0 };
  const ctx = { soccerClockEnabled: () => false, soccerClocks: { get: () => undefined }, system, world, scores, fieldMatches, ActionBar: { show() {} }, teamOf: () => "red", soccerTeamsEnabled: () => false, soccerScoringEnabled: () => false, recordSoccerTouch() {}, Math, Map, Set, Number, JSON, console };
  runInNewContext(source, ctx); ctx.api.findCenterSpotNearPlayer({ location: { x: 0.5, y: 1, z: 0.5 }, dimension: dim });
  ctx.api.tickGoalLine(state);
  return JSON.parse(JSON.stringify({ data: [...data], messages, timers, sounds, calls, stopped: ball.stopped, goalArmed: state.goalArmed, freeUntil: state.freeUntil, goalPauseUntil: state.goalPauseUntil }));
}
const result = { active: scenario(true), practice: scenario(false) };
if (baselinePath) { writeFileSync(expectedPath, `${JSON.stringify(result, null, 2)}\n`); console.log("Captured legacy active-match and practice fixtures"); }
else {
  const expected = JSON.parse(readFileSync(expectedPath, "utf8"));
  for (const scenario of [expected.active, expected.practice]) {
    // The original fixture records the vanilla goal cue. Only its sound ID changed.
    assert.deepEqual(scenario.sounds, ["random.levelup"]);
    scenario.sounds = ["warland.preview.point"];
  }
  assert.deepEqual(result, expected);
  console.log("Football disabled-mode legacy goal fixtures passed");
}
