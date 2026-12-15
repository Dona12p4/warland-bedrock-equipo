import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Caché de jugadores por tick: una sola consulta por tick y se invalida al entrar o salir alguien.
const code = readFileSync(new URL("../behavior_packs/scripts/bedrock/TickPlayers.js", import.meta.url), "utf8")
  .replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "") + "\nglobalThis.tickPlayers = tickPlayers;";
const handlers = {}, system = { currentTick: 10 };
let calls = 0, online = ["a"];
const world = { getAllPlayers: () => { calls++; return [...online]; },
  afterEvents: { playerSpawn: { subscribe(fn) { handlers.spawn = fn; } }, playerLeave: { subscribe(fn) { handlers.leave = fn; } } } };
const ctx = { world, system }; runInNewContext(code, ctx);
const first = ctx.tickPlayers();
assert.equal(ctx.tickPlayers(), first, "the same tick reuses the list"); assert.equal(calls, 1);
system.currentTick++; online = ["a", "b"];
assert.deepEqual(ctx.tickPlayers(), ["a", "b"], "a new tick reads again"); assert.equal(calls, 2);
online = ["a", "b", "c"]; handlers.spawn(); assert.equal(ctx.tickPlayers().length, 3, "a spawn invalidates the cache within the tick");
online = ["a"]; handlers.leave(); assert.deepEqual(ctx.tickPlayers(), ["a"], "a leave invalidates the cache within the tick");
console.log("Tick player cache checks passed");
