import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import vm from "node:vm";

// Contrato previo a P5/P6. Los imports reales se enlazan con dobles explícitos;
// no se cambian algoritmos, no se ejecuta Bedrock y nunca se escriben fixtures.
const scripts = new URL("../behavior_packs/scripts/", import.meta.url);
const fixtureURL = new URL("./fixtures/contact_characterization_1.10.45.json", import.meta.url);
const EXPECTED_FIXTURE_SHA256 = "b00678fafbd13fde517398f42d1b274f6dd7b912f99db362afc892f6c926badd";
const vector = ([x = 0, y = 0, z = 0] = []) => ({ x, y, z });
const clone = value => structuredClone(value);

function normalize(value) {
  if (value === undefined) return { $undefined: true };
  if (typeof value === "number" && (Object.is(value, -0) || !Number.isFinite(value))) {
    return { $number: Object.is(value, -0) ? "-0" : String(value) };
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v)]));
  return value;
}

async function load(relative, mocks, additions = {}) {
  const deterministicMath = Object.create(Math);
  deterministicMath.random = () => 0.25;
  const context = vm.createContext({ console, Math: deterministicMath, ...additions });
  const module = new vm.SourceTextModule(readFileSync(new URL(relative, scripts), "utf8"), { context, identifier: relative });
  const dependencies = new Map();
  await module.link(specifier => {
    assert(Object.hasOwn(mocks, specifier), `Dependencia no caracterizada: ${relative} → ${specifier}`);
    if (!dependencies.has(specifier)) {
      const values = mocks[specifier];
      dependencies.set(specifier, new vm.SyntheticModule(Object.keys(values), function () {
        for (const [name, value] of Object.entries(values)) this.setExport(name, value);
      }, { context, identifier: specifier }));
    }
    return dependencies.get(specifier);
  });
  await module.evaluate();
  return module.namespace;
}

function actor(input) {
  const entity = { id: input.id, team: input.team ?? null, receiver: input.receiver ?? false,
    typeId: input.dummy ? "warland:test_dummy_red" : "minecraft:player" };
  Object.defineProperty(entity, "location", { get() {
    if (input.locationError) throw Error("location unavailable");
    return vector(input.position);
  } });
  return entity;
}

async function disc(input) {
  const effects = [];
  const actors = input.actors.map(actor);
  const api = await load("ultimate/DiscPlayerContact.js", {
    "../core/Teams.js": { teamOf: p => {
      effects.push(["teamOf", p.id]);
      if (input.teamError) throw Error("team unavailable");
      return p.team;
    } },
    "../bedrock/TestDummyTools.js": { dummyReceiverEnabled: p => { effects.push(["dummyReceiverEnabled", p.id]); return p.receiver; } }
  });
  const flight = { owner: "owner", team: "red", ticks: 21, origin: vector(), deflected: false, ...input.flight };
  if (input.flight?.origin) flight.origin = vector(input.flight.origin);
  if (input.pullAllowed) flight.pullReceiver = p => {
    effects.push(["pullReceiver", p.id]);
    if (input.pullError) throw Error("pull unavailable");
    return input.pullAllowed.includes(p.id);
  };
  if (input.resolveTeams) flight.resolveTeam = p => { effects.push(["resolveTeam", p.id]); return input.resolveTeams[p.id] ?? null; };
  let result, error;
  try {
    result = api.findDiscPlayerContact(vector(input.from), vector(input.to), actors.filter((_, i) => !input.actors[i].dummy),
      flight, actors.filter((_, i) => input.actors[i].dummy));
  } catch (caught) { error = caught.message; }
  return normalize({ result: result ? { actor: result.player.id, kind: result.kind, dummy: result.dummy, t: result.t, point: result.point } : result,
    error, effects });
}

async function foot(input) {
  const effects = [];
  let velocity = vector(input.velocity ?? [1, 0, 0]);
  let position = vector(input.to ?? [1, 0.3, 0]);
  const actors = (input.actors ?? [{ id: "rival", team: "blue", position: [0, 0, 0] }]).map(actor);
  const ids = input.actors ?? [{ id: "rival" }];
  const ball = {
    id: "ball", get location() { return position; },
    dimension: { id: "overworld", getBlock(p) {
      effects.push(["getBlock", p]);
      if (input.block === "throw") throw Error("block unavailable");
      if (input.block === "missing") return undefined;
      return { isAir: input.block !== "solid" && input.block !== "liquid", isLiquid: input.block === "liquid" };
    } },
    getVelocity() { effects.push(["getVelocity"]); if (input.failAt === "velocity") throw Error("velocity unavailable"); return velocity; },
    teleport(p) { effects.push(["teleport", p]); if (input.failAt === "teleport") throw Error("teleport unavailable"); position = { ...p }; },
    clearVelocity() { effects.push(["clearVelocity"]); velocity = vector(); },
    applyImpulse(p) { effects.push(["applyImpulse", p]); if (input.failAt === "impulse") throw Error("impulse unavailable"); velocity = { ...p }; }
  };
  const state = { entity: ball, possessorId: "owner", lastKickerId: "owner", lastTouchTeam: "red", curve: { direction: 1 },
    directHandThrow: { playerId: "owner", team: "red" }, ...clone(input.state ?? {}) };
  if (input.previousVelocity) state.previousVelocity = vector(input.previousVelocity);
  if (input.nutmeg) state.nutmeg = { until: 110, shooterId: "owner", team: "red", chance: 0.5, roll: 0.2,
    origin: vector([-1, 0.3, 0]), direction: vector([1, 0, 0]), ...input.nutmeg };
  for (const p of actors) p.sendMessage = text => effects.push(["sendMessage", p.id, text]);
  const api = await load("soccer/SoccerFootContact.js", {
    "@minecraft/server": { system: { currentTick: 100 }, world: { getAllPlayers: () => [{ id: "owner", sendMessage: text => effects.push(["sendMessage", "owner", text]) }] } },
    "../bedrock/SoccerMatchData.js": { soccerScoringEnabled: () => { effects.push(["scoringEnabled"]); return input.strict !== false; } },
    "../core/ActionBar.js": { ActionBar: { show(p, text) { effects.push(["ActionBar", p.id, text]); if (input.failAt === "message") throw Error("message unavailable"); } } },
    "./SoccerField.js": {
      checkOffside: (_, p) => { effects.push(["checkOffside", p.id]); if (input.failAt === "offside") throw Error("offside unavailable"); return input.offside === true; },
      soccerTeamOf: p => { effects.push(["soccerTeamOf", p.id]); return p.team; }
    },
    "./SoccerTouch.js": {
      recordSoccerTouch: (_, p, kind) => effects.push(["recordSoccerTouch", p?.id, kind]),
      restoreNutmegTouch: (_, p) => effects.push(["restoreNutmegTouch", p.id])
    },
    "../bedrock/TestDummyTools.js": { dummyReceiverEnabled: p => { effects.push(["dummyReceiverEnabled", p.id]); return p.receiver; } }
  });
  const beforeContact = input.before ? p => { effects.push(["beforeContact", p]); if (input.before === "throw") throw Error("beforeContact unavailable"); return input.before === "stop"; } : undefined;
  let result, error;
  try { result = api.tickFootContact(state, actors.filter((_, i) => !ids[i].dummy), vector(input.from ?? [-1, 0.3, 0]), actors.filter((_, i) => ids[i].dummy), beforeContact); }
  catch (caught) { error = caught.message; }
  const { entity, ...rest } = state;
  return normalize({ result, error, effects, state: rest, position, velocity });
}

async function touch(input, noticeOnly = false) {
  const effects = [], properties = new Map();
  const field = { dimension: "overworld", x: 0, y: 0, z: 0 };
  const member = { id: "owner", field, serial: 1, revision: 1, team: "red" };
  const owner = { id: "owner", typeId: "minecraft:player" };
  const system = { currentTick: 99 };
  let testing = false;
  const ball = { id: "ball", dimension: { id: "overworld" }, location: vector(input.to ?? [1, 1, 0]),
    getDynamicProperty(key) { effects.push(["getProperty", key]); if (testing && input.failAt === "read") throw Error("read unavailable"); return properties.get(key); },
    setDynamicProperty(key, value) {
      effects.push(["setProperty", key, value]);
      if (testing && input.failAt === "write") throw Error("write unavailable");
      properties.set(key, value);
      if (testing && input.failAt === "writeAfterApply") throw Error("write applied then failed");
    }
  };
  const state = { entity: ball, previousPosition: vector(input.from ?? [-1, 1, 0]),
    previousVelocity: input.previousVelocity ? vector(input.previousVelocity) : undefined,
    directHandThrow: { playerId: "owner", team: "red" } };
  const connected = (input.recipients ?? ["owner", "diag", "outsider"]).map(id => ({ id, sendMessage(text) {
    effects.push(["sendMessage", id, text]);
    if (input.failRecipients?.includes(id)) throw Error("recipient unavailable");
  } }));
  const api = await load("soccer/SoccerTouch.js", {
    "@minecraft/server": { system, world: { getAllPlayers: () => connected, sendMessage(text) {
      effects.push(["worldMessage", text]); if (input.broadcastError) throw Error("broadcast unavailable");
    } } },
    "../core/SoccerMembership.js": { sameSoccerField: (a, b) => Object.keys(field).every(key => a[key] === b[key]) },
    "../bedrock/SoccerMatchData.js": {
      membersOf: () => [member], membership: p => p.id === "owner" ? member : null,
      readSoccerMatch: () => ({ status: testing ? (input.matchStatus ?? "active") : "active", serial: 1 }),
      soccerDiagnosticEnabled: p => p.id === "diag",
      soccerMembers: { get: id => id === "owner" ? { ...member, revision: testing ? (input.memberRevision ?? 1) : 1 } : null },
      soccerRulesEpoch: () => testing ? (input.epoch ?? 0) : 0,
      soccerScoringEnabled: () => !testing || input.strict !== false
    },
    "./FieldRegistry.js": { soccerFieldContext: () => {
      if (testing && input.failAt === "field") throw Error("field unavailable");
      return { kind: testing ? (input.fieldKind ?? "field") : "field", field };
    } }
  }, { console: { warn: text => effects.push(["warn", text]) } });
  api.recordSoccerTouch(state, owner, "kick");
  system.currentTick = 100;
  effects.length = 0;
  testing = true;
  let result, error;
  try {
    if (noticeOnly) {
      api.announceRejectedGoal({ allowed: false, field, serial: 1, reason: "autoría desconocida", ...input.rejection });
    } else {
      const actors = (input.actors ?? [{ id: "rival", position: [0, 0, 0] }]).map(actor);
      if (input.possessor) state.possessorId = input.possessor;
      if (input.initialRaw !== undefined) properties.set("warland:soccer_touch_v1", input.initialRaw);
      if (input.invalidate !== false) api.invalidateUncertainContact(state, actors, ball.location, input.incoming ? vector(input.incoming) : undefined);
      if (input.restore) api.restoreNutmegTouch(state, actors[0]);
      if (input.record) api.recordSoccerTouch(state, input.record === "owner" ? owner : actors.find(p => p.id === input.record), input.kind ?? "foot");
      result = api.evaluateSoccerGoal(state);
      if (input.announce && !result.allowed) api.announceRejectedGoal(result);
    }
  } catch (caught) { error = caught.message; }
  const { entity, ...rest } = state;
  return normalize({ result, error, effects, state: rest, properties: [...properties.entries()] });
}

export async function evaluateCase(test) {
  if (test.kind === "disc") return disc(test.input);
  if (test.kind === "foot") return foot(test.input);
  if (test.kind === "touch") return touch(test.input);
  if (test.kind === "notice") return touch(test.input, true);
  throw Error(`Tipo de caso desconocido: ${test.kind}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!vm.SourceTextModule) {
    const child = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], { stdio: "inherit" });
    process.exit(child.status ?? 1);
  }
  const raw = readFileSync(fixtureURL);
  assert.equal(createHash("sha256").update(raw).digest("hex"), EXPECTED_FIXTURE_SHA256, "El fixture congelado cambió; no regenerarlo para hacer pasar una prueba");
  const fixture = JSON.parse(raw);
  assert.equal(fixture.base.version, "1.10.45");
  const names = new Set();
  for (const test of fixture.cases) {
    assert(!names.has(test.name), `Nombre de caso duplicado: ${test.name}`);
    names.add(test.name);
    assert.deepEqual(await evaluateCase(test), test.expected, test.name);
  }
  console.log(`${fixture.cases.length} caracterizaciones de contacto/avisos coinciden con la base 1.10.45; sin ejecución Bedrock.`);
}
