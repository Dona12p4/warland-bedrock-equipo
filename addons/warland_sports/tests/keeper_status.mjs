import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

let script = readFileSync(new URL("../behavior_packs/scripts/soccer/KeeperStatus.js", import.meta.url), "utf8");
script = script.replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
script += "\nglobalThis.update = updateKeeperStatus;";
let scheduled;
const context = { system: { runInterval(fn, ticks) { scheduled = { fn, ticks }; } }, world: { getAllPlayers: () => [] },
  ActionBar: { show: (player, message) => player.onScreenDisplay.setActionBar(message) },
  hasGloves: player => player.gloves, hasActiveGloves: player => player.inside, Map, Set };
runInNewContext(script, context);
assert.equal(scheduled.ticks, 20, "glove status is checked once per second");
const notices = [];
const player = { id: "keeper", gloves: true, inside: false, onScreenDisplay: { setActionBar(message) { notices.push(message); } } };
context.update([player]);
context.update([player]);
assert.equal(notices.length, 1, "outside reminder does not repeat every scan");
player.inside = true;
context.update([player]);
assert.equal(notices.length, 1, "entering the area does not interrupt the power bar");
player.inside = false;
context.update([player]);
assert.equal(notices.length, 2, "leaving the area warns again");
player.gloves = false;
context.update([player]);
player.gloves = true;
context.update([player]);
assert.equal(notices.length, 3, "equipping gloves outside gives a fresh reminder");
context.update([]);
context.update([player]);
assert.equal(notices.length, 4, "disconnected players do not leave stale state");
assert.ok(notices.every(message => message.includes("inactivos")));
console.log("Goalkeeper status checks passed");
