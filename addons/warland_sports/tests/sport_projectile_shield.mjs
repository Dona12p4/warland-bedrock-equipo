import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
let code = readFileSync(new URL("../behavior_packs/scripts/bedrock/SportProjectileShield.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
code += "\nglobalThis.api={rememberSportVelocity,detachNearbyHooks};";
const handlers = {}, intervals = [], runs = [], system = { currentTick: 5, run: fn => runs.push(fn), runInterval(fn, period) { intervals.push({ fn, period }); } };
let players = [];
const world = { afterEvents: { projectileHitEntity: { subscribe(fn) { handlers.hit = fn; } }, entityRemove: { subscribe(fn) { handlers.remove = fn; } },
  entitySpawn: { subscribe(fn) { handlers.spawn = fn; } }, entityLoad: { subscribe(fn) { handlers.load = fn; } } } };
let hooks = [], v = { x: 1, y: 0.1, z: 0 };
const dimension = { getEntities() { return hooks; } };
const ball = { id: "b", typeId: "warland:soccer_ball_entity", dimension, location: {}, isValid: true, getVelocity: () => v,
  clearVelocity() { v = { x: 0, y: 0, z: 0 }; }, applyImpulse(value) { v = { ...value }; } };
const ctx = { world, system, tickPlayers: () => players, Set, Map }; runInNewContext(code, ctx); const a = ctx.api;
a.rememberSportVelocity(ball); v = { x: -5, y: 8, z: 0 };
handlers.hit({ projectile: { typeId: "minecraft:arrow" }, getEntityHit: () => ({ entity: ball }) });
assert.equal(v.x, 1); assert.equal(v.y, 0.1, "arrow impact restores the saved sport velocity");
let removed = false; hooks = [{ remove() { removed = true; } }]; v = { x: 4, y: 10, z: 0 };
a.detachNearbyHooks(ball); assert.equal(removed, true); assert.equal(v.x, 1); assert.equal(v.y, 0.1, "nearby hook is detached and velocity restored");
handlers.remove({ removedEntityId: "b" }); v = { x: 0, y: 3, z: 0 };
handlers.hit({ projectile: { typeId: "minecraft:arrow" }, getEntityHit: () => ({ entity: ball }) });
assert.equal(v.y, 3, "missing snapshot is not replaced with a guessed velocity");

// Seguimiento de discos en el suelo por ciclo de vida, con conciliación cada 100 ticks.
const flightTick = intervals.find(i => i.period === 1).fn, reconcile = intervals.find(i => i.period === 100).fn;
assert(runs.length === 1, "reconciliation also runs once at startup");
let detached = 0, queries = 0, found = [];
const hookDimension = { id: "overworld", getEntities(query) { if (query.type === "warland:frisbee_dropped") { queries++; return found; } return hooks; } };
const disc = { id: "d", typeId: "warland:frisbee_dropped", isValid: true, dimension: hookDimension, location: { x: 0, y: 1, z: 0 }, getVelocity: () => ({ x: 0, y: 0, z: 0 }) };
const nearPlayer = { isValid: true, dimension: hookDimension, location: { x: 47, y: 1, z: 0 } };
players = [nearPlayer];
flightTick(); assert.equal(queries, 0, "the per-tick loop does not query the world");
handlers.spawn({ entity: { ...disc, id: "other", typeId: "minecraft:pig" } });
handlers.spawn({ entity: disc });
v = { x: 2, y: 0.2, z: 0 }; hooks = [{ remove() { detached++; } }];
disc.getVelocity = () => v;
flightTick(); assert.equal(detached, 1, "a spawned disc within 48 blocks is protected"); assert.equal(queries, 0, "tracking by lifecycle needs no per-tick query");
nearPlayer.location.x = 49; detached = 0; flightTick(); assert.equal(detached, 0, "a disc beyond 48 blocks is ignored");
nearPlayer.location.x = 48; flightTick(); assert.equal(detached, 1, "radius 48 is inclusive");
nearPlayer.dimension = { id: "nether" }; detached = 0; flightTick(); assert.equal(detached, 0, "players in another dimension do not count");
nearPlayer.dimension = hookDimension;
handlers.remove({ removedEntityId: "d" }); flightTick(); assert.equal(detached, 0, "removal stops the tracking");
// Una recarga de scripts recupera los discos cargados sin aviso de aparición.
found = [disc]; reconcile(); flightTick(); assert.equal(detached, 1, "reconciliation recovers loaded discs");
disc.isValid = false; flightTick(); detached = 0; flightTick(); assert.equal(detached, 0, "an invalid disc is dropped");
found = []; handlers.load({ entity: { ...disc, isValid: true } }); flightTick(); assert.equal(detached, 1, "entityLoad also tracks discs");
console.log("Sports projectile shield checks passed");
