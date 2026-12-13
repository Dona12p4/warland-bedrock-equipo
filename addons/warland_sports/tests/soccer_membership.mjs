import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const root = new URL("../behavior_packs/scripts/", import.meta.url);
function load(path, names, ctx = {}) {
  const source = readFileSync(new URL(path, root), "utf8").replace(/^(?:import .*;|export \{.*\} from .*;)\s*$/gm, "").replace(/^export /gm, "");
  return runInNewContext(`(()=>{${source}\nreturn {${names.join(",")}};})()`, ctx);
}
const { FieldMatchStore } = load("core/FieldMatch.js", ["FieldMatchStore"], { Number, Error });
const { sameMatchField: sameSoccerField } = load("core/MatchContracts.js", ["sameMatchField"]);
const { FieldMembership: SoccerMembership } = load("core/FieldMembership.js", ["FieldMembership"], { sameMatchField: sameSoccerField });
const fields = new Map(), rawWorld = new Map();
const state = { string: (key, fallback = "") => rawWorld.get(key) ?? fallback, set: (key, value) => rawWorld.set(key, value) };
const matches = new FieldMatchStore(state);
const A = { dimension: "minecraft:overworld", x: 0, y: 64, z: 0 }, B = { dimension: "minecraft:overworld", x: 100, y: 64, z: 0 };
const a = matches.start(A, "soccer"), b = matches.start(B, "soccer");
let saved, failWrite = false;
const storage = { read: () => saved, write(value) { if (failWrite) throw Error("blocked"); saved = value; } };
const roster = new SoccerMembership(storage, field => matches.read(field, "soccer"));
assert.equal(roster.get("p"), null);
const first = roster.join("p", "Jugador", A, a.serial, "red");
assert.equal(first.team, "red"); assert.equal(roster.list(A, a.serial).length, 1);
const transferred = roster.join("p", "Jugador", B, b.serial, "blue");
assert.equal(transferred.team, "blue"); assert.equal(roster.list(A, a.serial).length, 0); assert.equal(roster.list(B, b.serial).length, 1);
assert.ok(sameSoccerField(roster.get("p").field, B));
const snapshot = saved; failWrite = true; assert.throws(() => roster.join("p", "Jugador", A, a.serial, "red")); assert.equal(saved, snapshot, "failed transfer preserves previous membership"); failWrite = false;
const reload = new SoccerMembership(storage, field => matches.read(field, "soccer"));
assert.equal(reload.get("p").team, "blue", "membership persists across store recreation");
reload.refreshName("p", "Nuevo nombre"); assert.equal(reload.get("p").name, "Nuevo nombre");
assert.equal(matches.finish(B, "soccer").status, "finished"); assert.equal(reload.get("p"), null, "ending releases disconnected members logically");
reload.releaseFinished(B, b.serial); assert.equal(Object.keys(JSON.parse(saved).members).length, 0);
const b2 = matches.start(B, "soccer"); assert.notEqual(b2.serial, b.serial); assert.equal(reload.get("p"), null, "new serial does not revive members");
assert.throws(() => reload.join("p", "P", B, b.serial, "red"));
reload.join("p", "P", B, b2.serial, "red"); assert.equal(reload.leave("p"), true); assert.equal(reload.get("p"), null);
const corrupted = saved; saved = "{invalid"; assert.throws(() => reload.join("p", "P", A, a.serial, "red")); assert.equal(saved, "{invalid", "corruption is not overwritten"); saved = corrupted;
assert.equal(matches.pointOnce(A, "red", "goal-1").red, 1); assert.equal(matches.pointOnce(A, "red", "goal-1").red, 1, "a retried goal does not score twice");
assert.equal(matches.pointOnce(A, "red", "goal-2").red, 2);

const handlers = {}, world = { getDynamicProperty: key => fields.get(key), setDynamicProperty: (key, value) => fields.set(key, value), getAllPlayers: () => [], afterEvents: { playerSpawn: { subscribe(fn) { handlers.spawn = fn; } } } };
const env = { world, FieldMatchStore, SoccerMembership, sportsWorldState: { hasPending: () => false }, JSON, Number, Error };
Object.assign(env, load("bedrock/ConfirmedWorldState.js", ["confirmedMatchStorage"], env));
const legacy = { version: 1, teams: false, scoring: false, epoch: 7 };
const configKey = "warland:soccer_lot_a_v1";
fields.set(configKey, JSON.stringify(legacy));
for (let reload = 0; reload < 2; reload++) {
  const engine = load("bedrock/SoccerMatchData.js", ["soccerTeamsEnabled", "soccerScoringEnabled", "soccerRulesEpoch"], env);
  assert.equal(engine.soccerTeamsEnabled(), true);
  assert.equal(engine.soccerScoringEnabled(), true, "saved disabled settings are overridden");
  assert.equal(engine.soccerRulesEpoch(), legacy.epoch);
  assert.equal(fields.get(configKey), JSON.stringify(legacy), "the old configuration is read without overwriting it");
}
console.log("Soccer membership, upgrade compatibility and idempotence passed");
