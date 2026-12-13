import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../behavior_packs/scripts/core/WorldState.js", import.meta.url), "utf8");
const context = {};
runInNewContext(source.replace("export class", "class") + "\nglobalThis.WorldState = WorldState;", context);
let stored = 3, writesFail = true, readsFail = false;
const store = {
  getDynamicProperty() { if (readsFail) throw Error("read failed"); return stored; },
  setDynamicProperty(_key, value) { if (writesFail) throw Error("write failed"); stored = value; }
};
const state = new context.WorldState(store);
state.set("score", 4);
assert.equal(state.number("score"), 4, "failed write must not expose stale world value");
assert.equal(stored, 3);
writesFail = false;
state.retryPending();
assert.equal(stored, 4, "pending write is retried even without a subsequent read");
assert.equal(state.number("score"), 4);
readsFail = true;
assert.equal(state.number("score"), 4, "transient read failure uses last known score");
state.set("pull", "");
assert.equal(state.string("pull", "fallback"), "", "empty strings remain valid values");
console.log("WorldState regression checks passed");
