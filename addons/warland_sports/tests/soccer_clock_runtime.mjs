import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
function load(path, names, context) {
  const js = readFileSync(new URL(`../behavior_packs/scripts/${path}.js`, import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
  return runInNewContext(`(()=>{${js}\nreturn {${names.join(",")}};})()`, context);
}
let now = 0, interval, failRelease = false, failAnnouncement = false;
const warnings = [];
const properties = new Map(), matches = new Map(), messages = [], releases = [], scores = [], online = [];
const world = { getAllPlayers: () => online, getDynamicProperty: key => properties.get(key), setDynamicProperty: (key, value) => properties.set(key, value), sendMessage(msg) {
  if (failAnnouncement) throw Error("announcement unavailable");
  messages.push(msg);
} };
const system = { currentTick: 0, runInterval(fn, period) { assert.equal(period, 20); interval = fn; } };
function step(ms, ticks) { now += ms; system.currentTick += ticks; interval(); }
const key = f => `${f.dimension}:${f.x}:${f.y}:${f.z}`;
const strictSoccerMatches = { read: f => matches.get(key(f)), finish(f) { const m = matches.get(key(f)); if (!m || m.status !== "active") return null; m.status = "finished"; return { ...m }; } };
const context = { tickPlayers: () => world.getAllPlayers(), world, system, soccerTeamsEnabled: () => true, ActionBar: { showScore: (_p, value) => scores.push(value) }, hasSelectedDisc: p => !!p.disc, membership: p => p.member ?? null, strictSoccerMatches, soccerMembers: { releaseFinished(f, serial) {
  releases.push([key(f), serial]);
  if (failRelease) throw Error("release unavailable");
} }, soccerDiagnostic() {}, Date: { now: () => now }, JSON, Number, Error, Math, console: { warn: m => warnings.push(m) } };
Object.assign(context, load("core/SoccerClock", ["SoccerClockStore"], context));
const openRuntime = () => load("bedrock/SoccerClockRuntime", ["prepareSoccerClock", "soccerClocks", "tickSoccerClocks", "soccerClockEnabled", "showSoccerScores"], context);
let api = openRuntime();
const legacySwitch = "warland:soccer_clock_enabled_v1";
properties.set(legacySwitch, false);
assert.equal(api.soccerClockEnabled(), true, "the old disabled flag is read and overridden");
const a = { dimension: "overworld", x: 0, y: 64, z: 0 }, b = { ...a, x: 100 };
matches.set(key(a), { serial: 1, status: "active", red: 1, blue: 1 });
matches.set(key(b), { serial: 1, status: "active", red: 2, blue: 0 });
api.prepareSoccerClock(a, 1, 1); api.prepareSoccerClock(b, 1, 5);
step(30000, 600);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 30000);
const clocksKey = "warland:soccer_clocks_v1";
const savedWhileClosed = properties.get(clocksKey);
now += 3600000;
system.currentTick = 0;
api = openRuntime();
assert.equal(properties.get(clocksKey), savedWhileClosed, "opening the world leaves the last checkpoint intact");
step(1000, 20);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 29000, "the hour while closed does not count");
now += 10000;
api = openRuntime();
step(1000, 20);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 28000, "a script reload starts from the existing checkpoint");
step(3601000, 20);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 27000, "a forward wall-clock jump cannot end the match");
step(-3599000, 20);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 26000, "a backward wall-clock jump neither adds nor loses time");
step(750, 20);
assert.equal(api.soccerClocks.get(a, 1).remainingMs, 25250, "normal intervals use Date.now rather than a fixed tick increment");
step(25250, 505);
assert.equal(matches.get(key(a)).status, "finished");
assert.equal(matches.get(key(b)).status, "active");
assert.equal(releases.length, 1); assert.equal(messages.length, 1);
assert(messages[0].includes("Rojo 1") && messages[0].includes("Azul 1"));
step(1000, 20); assert.equal(messages.length, 1, "expiry is announced once");
assert.equal(api.soccerClocks.get(b, 1).remainingMs, 239000);
assert.equal(properties.get(legacySwitch), false, "the stored legacy setting is preserved");
const dimension = { id: "overworld", getBlock: pos => ({ typeId: pos.x === 100 ? "warland:center_spot_block" : "minecraft:air" }) };
const player = { dimension, location: { x: 100.5, y: 65, z: 0.5 }, member: { field: b, serial: 1 } };
online.push(player); api.showSoccerScores();
assert(scores.at(-1).includes("03:59") && scores.at(-1).includes("Rojo 2"));
const count = scores.length; player.location.x = 200; api.showSoccerScores(); assert.equal(scores.length, count, "score is hidden outside field");
player.location.x = 100; player.disc = true; api.showSoccerScores(); assert.equal(scores.length, count, "selected Ultimate disc suppresses football score");
console.log("Soccer clock runtime pause, expiry and isolation checks passed");


const c = { ...a, x: 200 }, d = { ...a, x: 300 };
function startNearExpiry(field) {
  matches.set(key(field), { serial: 1, status: "active", red: 0, blue: 0 });
  api.soccerClocks.set({ field, serial: 1, remainingMs: 1000 });
}

startNearExpiry(c);
failRelease = true;
step(1000, 20);
assert.equal(matches.get(key(c)).status, "finished", "cleanup failure does not roll back the close");
assert.equal(api.soccerClocks.get(c, 1), undefined, "the present runtime removes the clock anyway");
assert.equal(messages.length, 2, "the result is still announced");
assert(warnings.some(m => m.includes("Limpieza de miembros pendiente")));
step(1000, 20);
assert.equal(releases.filter(([field]) => field === key(c)).length, 1, "cleanup currently has no retry");
failRelease = false;

startNearExpiry(d);
failAnnouncement = true;
step(1000, 20);
assert.equal(matches.get(key(d)).status, "finished");
assert.equal(api.soccerClocks.get(d, 1).remainingMs, 0, "a failed announcement leaves a zero checkpoint");
assert.equal(messages.length, 2);
failAnnouncement = false;
step(1000, 20);
assert.equal(messages.length, 3, "the next update retries the announcement");
assert.equal(releases.filter(([field]) => field === key(d)).length, 2, "the retry also calls member cleanup again");
assert.equal(api.soccerClocks.get(d, 1), undefined);
