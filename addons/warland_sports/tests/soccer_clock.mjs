import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../behavior_packs/scripts/core/SoccerClock.js", import.meta.url), "utf8")
  .replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
const { SoccerClockStore } = runInNewContext(`(()=>{${source}\nreturn { SoccerClockStore };})()`, { JSON, Number, Error });
let data;
let fail = false;
const storage = { read: () => data, write(value) { if (fail) throw Error("failure"); data = value; } };
const store = new SoccerClockStore(storage);
const a = { dimension: "overworld", x: 0, y: 64, z: 0 };
const b = { dimension: "overworld", x: 100, y: 64, z: 0 };
store.set({ field: a, serial: 1, remainingMs: 60000 });
store.set({ field: b, serial: 2, remainingMs: 120000 });
store.advance(1000);
assert.equal(store.get(a, 1).remainingMs, 59000);
assert.equal(store.get(b, 2).remainingMs, 119000);
const reloaded = new SoccerClockStore(storage);
assert.equal(reloaded.get(a, 1).remainingMs, 59000);
fail = true;
assert.throws(() => reloaded.advance(1000));
assert.equal(store.get(a, 1).remainingMs, 59000);
fail = false;
store.remove(a, 1);
assert.equal(store.get(a, 1), undefined);
assert.equal(store.get(b, 2).remainingMs, 119000);
console.log("Soccer clock persistence and isolation checks passed");
