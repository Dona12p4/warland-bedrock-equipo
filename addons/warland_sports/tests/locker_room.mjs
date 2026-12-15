import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

if (!vm.SourceTextModule) {
  const child = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], { stdio: "inherit" });
  process.exit(child.status ?? 1);
}

const base = new URL("../behavior_packs/scripts/", import.meta.url);
const center = { x: 0, y: 0, z: 0 };
let interact, component, tasks=[], handlers=[];
const handler=e=>handlers.forEach(f=>f(e));
let frame, compact = false, occupied = false, neighbor = false, failSign = false;
let properties = new Map(), blocks = new Map(), writes = 0;
let onSetRecord, onSetBlock;
const perm = (id, states = {}) => ({
  type: { id }, states, getAllStates: () => states,
  matches(otherId, otherStates) { return id === otherId && JSON.stringify(states) === JSON.stringify(otherStates); }
});
const world = { beforeEvents:{playerInteractWithBlock:{subscribe(f){interact=f;}},},
  getDynamicProperty(k) { return properties.get(k); },
  setDynamicProperty(k, v) { onSetRecord?.(k, v); properties.set(k, v); }
};
const dimension = {
  id: "overworld",
  getEntities() { return occupied ? [{}] : []; },
  getBlock(p) {
    const key = [p.x, p.y, p.z].join(",");
    if (!blocks.has(key)) {
      const marker = p.y === 0 && p.z === 0 && Math.abs(p.x) === (compact ? 15 : 30);
      let current = perm(marker ? "warland:goal_line_block" : p.y === 0 ? "minecraft:grass_block" : "minecraft:air");
      let text, waxed = false;
      blocks.set(key, {
        get typeId() { return current.type.id; }, get isAir() { return current.type.id === "minecraft:air"; },
        get permutation() { return current; },
        getComponent(id) {
          if (id !== "minecraft:sign" || current.type.id !== "minecraft:wall_sign") return;
          return { setText(t) { if (failSign) throw Error("sign failed"); text = t; }, getText(side) { return side === "back" ? "" : text; }, getRawText() {}, get isWaxed() { return waxed; }, setWaxed(v) { waxed = v; } };
        },
        setPermutation(next) { onSetBlock?.(key,next); writes++; current = next; }, dimension, location: { ...p }
      });
    }
    return blocks.get(key);
  }
};
function reset() { properties.clear(); blocks.clear(); writes = 0; onSetRecord = onSetBlock = undefined; occupied = compact = neighbor = failSign = false; }
function block(x,y,z) { return dimension.getBlock({x,y,z}); }
const server = { world, SignSide: { Back: "back" }, BlockPermutation: { resolve: perm }, system: { currentTick: 0, run(fn){tasks.push(fn);}, beforeEvents: { startup: { subscribe(f) { f({ blockComponentRegistry: { registerCustomComponent(id, c) { component = c; } } }); } } }, afterEvents: { scriptEventReceive: { subscribe(fn) { handlers.push(fn); } } } } };
const registry = { knownCenters() { return neighbor ? [center, { x: 0, y: 0, z: 44 }] : [center]; }, soccerFieldAvailability() { return "available"; } };
const context = vm.createContext({ console });
function shim(obj) { return new vm.SyntheticModule(Object.keys(obj), function () { for (const [k,v] of Object.entries(obj)) this.setExport(k,v); }, { context }); }
const module = new vm.SourceTextModule(readFileSync(new URL("bedrock/LockerRoom.js", base), "utf8"), { context });
const storage = new vm.SourceTextModule(readFileSync(new URL("bedrock/LockerStorage.js", base), "utf8"), {context});
const bench = new vm.SourceTextModule(readFileSync(new URL("bedrock/LockerBench.js", base), "utf8"), {context});
await module.link(id => id === "./LockerBench.js" ? bench : id === "./LockerStorage.js" ? storage : shim(id === "@minecraft/server" ? server : registry)); await module.evaluate();
const install = side => module.namespace.installLockerRoom(dimension, center, side);
for (const side of ["south","north"]) {
  for (const size of [9,18]) {
    reset(); compact = size === 9;
    const dir = side === "north" ? -1 : 1, front = size + 4, z = d => (front + d) * dir;
    assert.match(install(side), /Vestidor instalado/);
    assert.equal(block(0,2,z(6)).isAir, true);
    assert.equal(JSON.parse([...properties.values()][0]).storage,"ender");
    assert.equal(block(0,3,z(6)).isAir, true, "lid clearance");
    assert.match(block(0,4,z(6)).getComponent("minecraft:sign").getText(), /ENDER/);
    assert.equal(block(0,2,z(3)).typeId, "warland:locker_bench");
    for (const sign of [-1,1]) {
      assert.equal(block(sign*4,2,z(3)).typeId, "warland:locker_panel");
      assert.equal(block(sign*2,5,z(3)).typeId, "minecraft:sea_lantern");
      for (let d = 0; d <= 6; d++) for (let h = 2; h <= 3; h++) assert(block(sign*2,h,z(d)).isAir);
    }
    for (const h of [2,3]) assert(block(0,h,z(0)).isAir);
    const first = writes;
    assert.match(install(side), /ya tiene/);
    assert.match(install(side === "north" ? "south" : "north"), /ya tiene/);
    assert.equal(writes, first);
    block(0,2,z(6)).setPermutation(perm("minecraft:diamond_block"));
    assert.match(install(side), /ya tiene/);assert.equal(block(0,2,z(6)).typeId,"minecraft:diamond_block");
    assert.equal(writes, first + 1);
  }
}
for (const [x,y,z] of [[0,4,29],[0,2,19],[0,2,20],[-5,5,22],[5,5,29]]) {
  reset(); block(x,y,z).setPermutation(perm("minecraft:chest")); const old = writes;
  assert.match(install("south"), /Hay un bloque/);
  assert.equal(writes,old); assert.equal(block(x,y,z).typeId,"minecraft:chest");
}
reset(); occupied = true;
assert.match(install("south"), /entidades/); assert.equal(writes,0);
reset(); neighbor = true; block(0,0,44).setPermutation(perm("warland:center_spot_block")); block(30,0,44).setPermutation(perm("warland:goal_line_block")); block(-30,0,44).setPermutation(perm("warland:goal_line_block"));
assert.match(install("south"), /otra cancha/); assert.equal(writes,3);
reset(); failSign = true;
assert.match(install("south"), /sign failed/);
assert.equal(block(0,2,28).isAir,true); assert.equal(JSON.parse([...properties.values()][0]).phase,"pending");
failSign=false; assert.match(install("south"), /Vestidor instalado/);
// Simulate a stop after the first write and preserve that cell when rollback is unavailable.
reset();
let stop = false;
onSetBlock = (key, next) => {
  if (writes >= 1) { stop = true; throw Error("chunk disappeared"); }
  assert.equal(JSON.parse([...properties.values()][0]).phase, "pending", "intent precedes first block write");
};
assert.match(install("north"), /chunk disappeared/);
assert(stop); assert.equal(writes, 1);
assert.match(install("south"), /pendiente/); assert.equal(writes, 1);
onSetBlock = undefined;
block(0,3,-25).setPermutation(perm("minecraft:chest"));
const beforeRetry = writes;
assert.match(install("north"), /Hay un bloque/); assert.equal(writes, beforeRetry);
block(0,3,-25).setPermutation(perm("minecraft:air"));
assert.match(install("north"), /Vestidor instalado/);
assert.equal(JSON.parse([...properties.values()][0]).phase, "installed");

// A failure to confirm the intent must not touch the world.
reset();
onSetRecord = () => { throw Error("pending write refused"); };
assert.match(install("north"), /pending write refused/); assert.equal(writes,0);
reset();
// Adopt a complete pending build without placing any block again.
onSetRecord = (_key, value) => { if (JSON.parse(value).phase === "installed") throw Error("final write refused"); };
assert.match(install("north"), /final write refused/);
assert.equal(JSON.parse([...properties.values()][0]).phase,"pending");
onSetRecord = undefined;
const chest = block(0,2,-28), original = chest.permutation;
chest.setPermutation(perm("minecraft:ender_chest", { "minecraft:cardinal_direction":"west" }));
let count = writes;
assert.match(install("north"), /Hay un bloque/); assert.equal(writes,count);
chest.setPermutation(original);
const plaque = block(0,4,-28).getComponent("minecraft:sign"), initialLabel = plaque.getText();
plaque.setText("Texto del jugador");
assert.match(install("north"), /otro texto/); assert.equal(plaque.getText(), "Texto del jugador");
plaque.setText(initialLabel);
count = writes;
assert.match(install("north"), /Vestidor instalado/); assert.equal(writes,count+22); // Central chest, twelve plinths and nine bench cells.
reset();
block(-30,0,0).setPermutation(perm("minecraft:air"));
assert.match(install("north"), /líneas/); assert.equal(writes,1);
reset();
const player = { typeId:"minecraft:player", location:{x:0.5,y:1,z:0.5}, dimension, hasTag:()=>false, sendMessage(text){frame=text;} };
handler({id:"warland:locker_room",sourceEntity:player,message:"north"}); assert.match(frame,/etiqueta/); assert.equal(writes,0);
player.hasTag = t => t === "warland_field_editor"; handler({id:"warland:locker_room",sourceEntity:player,message:"north"}); assert.match(frame,/Vestidor instalado/);
console.log("Locker room placement, clearance, fields, access, physical layout, sign rollback and retry passed");


const drain=()=>{while(tasks.length)tasks.shift()();server.system.currentTick+=3;};
function historical(side="north") {
  reset(); install(side);const dir=side==="north"?-1:1;
  const key=[...properties.keys()][0], r=JSON.parse(properties.get(key));delete r.storage;delete r.storageColumns;
  properties.set(key,JSON.stringify(r));
  block(0,2,dir*28).setPermutation(perm("minecraft:ender_chest",{"minecraft:cardinal_direction":side==="north"?"south":"north"}));
  block(0,4,dir*28).getComponent("minecraft:sign").setText("VESTIDOR\nCofre de Ender\nObjetos personales");
  return key;
}
for(const side of ["north","south"]){
 const key=historical(side),dir=side==="north"?-1:1;
 block(-4,3,dir*24).setPermutation(perm("minecraft:diamond_block"));
 block(4,3,dir*25).setPermutation(perm("minecraft:air"));
 assert.match(install(side),/Taquillas personales: 10; columnas conservadas: 2/);
 assert.equal(block(0,2,dir*28).isAir,true);assert.equal(block(-4,3,dir*24).typeId,"minecraft:diamond_block");
 const r=JSON.parse(properties.get(key));assert.equal(r.storage,"ender");assert.equal(r.storageColumns.length,10);
 const first=writes;assert.match(install(side),/Taquillas personales: 10/);assert.equal(writes,first);
 const point=(x,y,d)=>({x,y,z:dir*(22+d)});
 for(const index of r.storageColumns){
  assert.match(storage.namespace.operateLocker(dimension,point,index,"open"),/cofre/);
  const x=index<6?-4:4,z=dir*(23+index%6);
  assert.equal(block(x,2,z).typeId,"minecraft:ender_chest");
  assert.equal(block(x,2,z).permutation.states["minecraft:cardinal_direction"],x<0?"east":"west");
  const count=writes;storage.namespace.operateLocker(dimension,point,index,"open");assert.equal(writes,count);
  storage.namespace.operateLocker(dimension,point,index,"close");assert.equal(block(x,2,z).typeId,"warland:locker_panel");
 }
}
// An adjacent saved .46 door and a newly opened door may be open simultaneously.
for (const side of ["north", "south"]) {
  historical(side);
  install(side);
  const direction = side === "north" ? -1 : 1;
  const point = (x, y, depth) => ({ x, y, z: direction * (22 + depth) });
  for (const [index, x, face] of [[0, -4, "east"], [6, 4, "west"]]) {
    const operate = (id, action) => storage.namespace.operateLocker(dimension, point, id, action);
    const firstUpper = dimension.getBlock(point(x, 3, 1));
    const secondUpper = dimension.getBlock(point(x, 3, 2));
    operate(index, "open");
    firstUpper.setPermutation(perm("warland:locker_panel", { "warland:door": "open_" + face }));
    const saved = firstUpper.permutation;
    operate(index + 1, "open");
    assert.equal(firstUpper.permutation, saved);
    assert.equal(secondUpper.typeId, "warland:locker_interior");
    const second = secondUpper.permutation;
    operate(index, "close");
    assert.equal(firstUpper.permutation.states["warland:door"], "upper_" + face);
    assert.equal(secondUpper.permutation, second);
    assert.equal(dimension.getBlock(point(x, 2, 2)).typeId, "minecraft:ender_chest");
    operate(index + 1, "close");
  }
}
// Upgrade an installed room. An open door stays open and a modified floor stays intact.
historical(); install("north");
const northPoint=(x,y,d)=>({x,y,z:-22-d});
storage.namespace.operateLocker(dimension,northPoint,0,"open");
for (let d=1; d<=6; d++) block(-4,1,-22-d).setPermutation(perm("minecraft:smooth_quartz"));
block(-4,1,-24).setPermutation(perm("minecraft:diamond_block"));
onSetBlock = key => { if (key === "-4,1,-25") throw Error("base unavailable"); };
assert.match(install("north"), /base unavailable/);
onSetBlock = undefined;
assert.match(install("north"), /Bases de taquilla: 11\/12/);
assert.equal(block(-4,1,-24).typeId, "minecraft:diamond_block");
assert.equal(block(-4,2,-23).typeId, "minecraft:ender_chest");
for (const [x,face] of [[-4,"east"],[4,"west"]]) {
  const base=block(x,1,-23);
  assert.equal(base.typeId,"warland:locker_plinth");
  assert.equal(base.permutation.states["warland:facing"],face);
}
count=writes; install("north"); assert.equal(writes,count);
// Confirmed migration intent comes before removing the old native Ender access.
let key=historical();count=writes;
onSetRecord=()=>{throw Error("intent refused");};assert.match(install("north"),/intent refused/);assert.equal(writes,count);
onSetRecord=undefined;
// Removal succeeds but commit fails: retry permits the intentionally empty centre.
onSetRecord=(_k,value)=>{if(JSON.parse(value).storage==="ender")throw Error("commit failed");};
assert.match(install("north"),/commit failed/);assert.equal(block(0,2,-28).isAir,true);assert.equal(JSON.parse(properties.get(key)).storage,"pending");
onSetRecord=undefined;assert.match(install("north"),/Taquillas personales: 12/);assert.equal(JSON.parse(properties.get(key)).storage,"ender");
// Foreign centre before intent blocks migration, rather than deleting a player construction.
key=historical();block(0,2,-28).setPermutation(perm("minecraft:chest"));count=writes;
assert.match(install("north"),/cofre central fue modificado/);assert.equal(writes,count);
// Two first clicks captured on a closed door are idempotent after scheduling.
historical();install("north");const messages=[];
const clicker={id:"playerA",isSneaking:false,sendMessage:t=>messages.push(t)};
const ev=()=>({block:block(-4,2,-23),player:clicker,isFirstEvent:true,cancel:false});
const e1=ev(),e2=ev();interact(e1);interact(e2);assert(e1.cancel&&e2.cancel);drain();
assert.equal(block(-4,2,-23).typeId,"minecraft:ender_chest");
// Native Ender click is not intercepted; the existing protection exempts normal native use.
const native=ev();interact(native);assert.equal(native.cancel,false);assert.equal(tasks.length,0);
const close={...ev(),block:block(-4,3,-23)};interact(close);drain();assert.equal(block(-4,2,-23).typeId,"warland:locker_panel");
// Partial opening after a refused lower write converges to open after module reload.
onSetBlock=(k)=>{if(k==="-4,2,-23")throw Error("write failed");};interact(ev());drain();
assert.equal(block(-4,3,-23).permutation.states["warland:door"],"open_east");
onSetBlock=undefined;interact(ev());drain();assert.equal(block(-4,2,-23).typeId,"minecraft:ender_chest");
// Partial closing also converges safely to open, never overwriting an unknown cell.
onSetBlock=k=>{if(k==="-4,3,-23")throw Error("upper unavailable");};interact({...ev(),block:block(-4,3,-23)});drain();
assert.equal(block(-4,2,-23).typeId,"warland:locker_panel");onSetBlock=undefined;interact(ev());drain();assert.equal(block(-4,2,-23).typeId,"minecraft:ender_chest");
block(-4,2,-23).setPermutation(perm("minecraft:diamond_block"));count=writes;interact({...ev(),block:block(-4,3,-23)});drain();assert.equal(writes,count);
// A door replaced after the click is preserved when its deferred action runs.
historical();install("north");interact(ev());block(-4,2,-23).setPermutation(perm("minecraft:chest"));count=writes;drain();assert.equal(writes,count);
console.log("Personal Ender lockers: historical migration, intent/commit retry, foreign cells, native path and concurrent/partial toggles passed");

// Empty hand uses the native custom component; before+custom for the same gesture executes once.
historical();install("north");server.system.currentTick+=3;
const emptyPlayer={id:"empty",isSneaking:false,sendMessage:t=>messages.push(t)};
component.onPlayerInteract({player:emptyPlayer,block:block(-4,2,-23)});drain();
assert.equal(block(-4,2,-23).typeId,"minecraft:ender_chest");
const upper=block(-4,3,-23);const dual={player:emptyPlayer,block:upper,isFirstEvent:true,cancel:false};
interact(dual);component.onPlayerInteract({player:emptyPlayer,block:upper});
assert.equal(tasks.length,1);drain();assert.equal(block(-4,2,-23).typeId,"warland:locker_panel");
console.log("Empty-hand native custom component and duplicate before/custom gesture covered");

// Malformed enrollment cannot grant interaction; foreign non-enrolled columns stay decorative.
historical();install("north");let recordKey=[...properties.keys()][0];let record=JSON.parse(properties.get(recordKey));
record.storageColumns=[0,0];properties.set(recordKey,JSON.stringify(record));count=writes;
assert.match(install("north"),/Registro de taquillas no reconocido/);assert.equal(writes,count);
// No eligible original pair: no removal and no storage enrollment.
historical();for(const x of [-4,4])for(let d=1;d<=6;d++)block(x,3,-22-d).setPermutation(perm("minecraft:diamond_block"));
count=writes;assert.match(install("north"),/No hay columnas antiguas/);assert.equal(writes,count);assert.equal(block(0,2,-28).typeId,"minecraft:ender_chest");
console.log("Corrupt enrollment and entirely edited rooms fail safely with the original Ender access retained");

// New-room intent survives failure before the bench journal's first write.
for (const failure of ["storage", "bench"]) {
 reset();onSetRecord=(k,v)=>{if((failure==="bench"&&k.startsWith("warland:bench_v1"))||(failure==="storage"&&JSON.parse(v).storage==="pending"))throw Error("new room interrupted");};
 assert.match(install("north"),/new room interrupted/);
 onSetRecord=undefined;assert.match(install("north"),/ya tiene/);
 assert.equal(block(0,2,-25).typeId,"warland:locker_bench");
 assert.equal(block(1,2,-25).isAir,true);
}
console.log("Normal install retries new-room bench intent even when its own journal was never written");
