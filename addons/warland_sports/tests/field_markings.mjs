import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

if (!vm.SourceTextModule) {
  const child = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], { stdio: "inherit" });
  process.exit(child.status ?? 1);
}

const bp = new URL("../behavior_packs/", import.meta.url);
const center = { x: 7, y: 82, z: -11 };
const positionKey = (x, z) => x + "," + z;
const grass = "warland:pitch_block";
const states = new Map(), field = new Map(), errors = [];
let writes = 0, interruptAt = 0, fieldStatus = "available", callback;
const resolve = (type, extra = {}) => {
  const name = type.split(":")[1];
  if (!states.has(type)) {
    const json = JSON.parse(readFileSync(new URL("blocks/" + name + ".json", bp)));
    states.set(type, json["minecraft:block"].description.states ?? {});
  }
  const schema = states.get(type);
  const values = Object.fromEntries(Object.entries(schema).map(([k, options]) => [k, options[0]]));
  for (const [k,v] of Object.entries(extra)) {
    assert(schema[k]?.includes(v), "unsupported state " + JSON.stringify(extra));
    values[k] = typeof v === "number" ? Math.trunc(v) + 0 : v;
  }
  return { type: { id: type }, getAllStates: () => values,
    matches: (id, s) => id === type && Object.entries(s).every(([k,v]) => values[k] === v) };
};
const dim = { id: "overworld", getBlock(pos) {
  assert.equal(pos.y, center.y);
  const key = positionKey(pos.x - center.x, pos.z - center.z);
  if (!field.has(key)) return undefined;
  return { get typeId() { return field.get(key).type.id; }, get permutation() { return field.get(key); },
    setPermutation(p) { if (++writes === interruptAt) throw Error("interrupted"); field.set(key, p); } };
}};
const context = vm.createContext({});
function shim(values) {
  return new vm.SyntheticModule(Object.keys(values), function () {
    for (const [k, v] of Object.entries(values)) this.setExport(k, v);
  }, { context });
}
const source = name => new vm.SourceTextModule(readFileSync(new URL("scripts/bedrock/" + name + ".js", bp), "utf8"), { context });
const api = shim({ world:{beforeEvents:{playerInteractWithBlock:{subscribe(){}}}}, BlockPermutation: { resolve }, system: { beforeEvents: { startup: { subscribe() {} } }, afterEvents: { scriptEventReceive: { subscribe(fn) { callback = fn; } } } } });
const registry = shim({ knownCenters: () => [], soccerFieldAvailability: () => fieldStatus });
const mod = source("FieldMarkings"), locker = source("LockerRoom"), storage=source("LockerStorage");
await mod.link(id => {
  if (id === "@minecraft/server") return api;
  if (id === "../soccer/FieldRegistry.js") return registry;
  if (id === "./LockerRoom.js") return locker;
  if (id === "./LockerStorage.js") return storage;
  if (id === "./LockerBench.js") return source("LockerBench");
  throw Error("Unexpected import " + id);
});
await mod.evaluate();
const prepare = () => mod.namespace.prepareFieldMarkings(dim, center);

// Construct an actual new pitch by interpreting the surface commands in the shipped function.
for (const line of readFileSync(new URL("functions/warland_sports/build_field.mcfunction", bp), "utf8").split("\n")) {
  const args = line.split(" ");
  if (!["fill", "setblock"].includes(args[0]) || args[2] !== "~-1") continue;
  const last = args[0] === "fill" ? 7 : 4;
  const type = args[last];
  assert(type.startsWith("warland:"));
  const states = args[last + 1] ? JSON.parse("{" + args[last + 1].slice(1, -1).replaceAll("=", ":") + "}") : {};
  const p = resolve(type, states);
  const offsets = args.slice(1, last).map(v => Number(v.slice(1)));
  const [x,,z,X=x,,Z=z] = offsets;
  for (let i=x; i<=X; i++) for(let j=z; j<=Z; j++) field.set(positionKey(i,j),p);
}
assert.equal(field.size, 61*37);
prepare()();
assert.equal(writes,0,"new pitch and repair must agree");
const snapshot = () => [...field.entries()].map(([key,p]) => [key,p.type.id,p.getAllStates()]);
const fresh = snapshot();

for (const [key,type] of fresh) field.set(key,resolve(type));
for (const z of [-18,18]) for (const x of [-29,29]) field.set(positionKey(x,z),resolve(grass));
for (const z of [-17,17]) field.set(positionKey(0,z),resolve(grass));
const oldCorner = field.get("30,18");
field.set("30,18",{ type: { id: "minecraft:barrel" } });
assert.throws(prepare,/Revisa la baldosa/);
assert.equal(writes,0);
field.set("30,18",oldCorner);
fieldStatus = "missing";
assert.throws(prepare,/registrada/);
fieldStatus = "available";
const player = { typeId:"minecraft:player", dimension:dim, location:{x:7.5,y:83,z:-10.5}, hasTag:()=>false, sendMessage:m=>errors.push(m) };
callback({id:"warland:repaint_field",sourceEntity:player});
assert.match(errors[0],/etiqueta/);
assert.equal(writes,0);
interruptAt=3;
assert.throws(prepare(),/interrupted/);
interruptAt=0;
player.hasTag=()=>true;
callback({id:"warland:repaint_field",sourceEntity:player});
assert.match(errors.at(-1),/alineadas/);
assert.deepEqual(snapshot(),fresh);
const total=writes;
prepare()();
assert.equal(writes,total);

// The historic 31×19 function placed four default corner_mark blocks (all face southeast).
Object.assign(center, { x: 120, y: 80, z: -40 });
field.clear();
const corners = [["-15,-9","se"], ["15,-9","sw"], ["-15,9","ne"], ["15,9","nw"]];
const corner = "warland:corner_mark_block", goal = "warland:goal_line_block";
const foreign = { type: { id: "minecraft:barrel" }, getAllStates: () => ({}), matches: id => id === "minecraft:barrel" };
for (const [key] of corners) field.set(key,resolve(corner));
for (const x of [-15,15]) field.set(positionKey(x,0),resolve(goal));
for (const x of [-30,30]) field.set(positionKey(x,0),resolve(grass));
field.set("0,0",resolve("warland:center_spot_block"));
assert.equal(field.get("15,9").getAllStates()["warland:mark"], "se");
const marker = field.get("15,0");
field.set("15,0",resolve(grass));
assert.throws(prepare,/líneas/);
field.set("15,0",marker);
field.set("-30,0",marker);
assert.throws(prepare,/líneas/);
field.delete("-30,0");
assert.throws(prepare,/cargar/);
field.set("-30,0",resolve(grass));

field.set("15,9",foreign);
assert.throws(prepare,/X 135, Y 80, Z -31/);
field.set("15,9",resolve(corner));
const delayed = prepare();
field.set("15,-9",foreign);
assert.throws(delayed,/cambió/);
assert.equal(field.get("15,-9"),foreign);
assert.equal(writes,total,"a foreign corner must be preserved");
field.set("15,-9",resolve(corner));
field.set("1,1",foreign);
const unmarked = [...field].filter(([key]) => !corners.some(([cornerKey]) => cornerKey === key));
prepare()();
for (const [key,mark] of corners) assert.equal(field.get(key).getAllStates()["warland:mark"],mark);
for (const [key,p] of unmarked) assert.equal(field.get(key),p);
assert.equal(writes,total+3);
prepare()();
assert.equal(writes,total+3,"repainting compact corners twice should not write twice");
console.log("Field repair aligns the standard 61×37 pitch and the four historic 31×19 corners. It preserves obstructions and converges after interruption.");
