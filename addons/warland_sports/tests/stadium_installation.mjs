import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

if (!vm.SourceTextModule) {
  const run = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], { stdio: "inherit" });
  process.exit(run.status ?? 1);
}

const center = {x:4, y:20, z:-6};
const blocks = new Map(), properties = new Map();
let lockerFailure = false;
let handler, locker, neighbor, occupied, onProperty, onPlace, writes, painted, compact, obstructMark, obstructLocker;
const coordinate = p => [p.x,p.y,p.z].join(",");
function permutation(id, states = {}) {
  return { type: {id}, states, matches(typeId, required) {
    return typeId === id && Object.entries(required ?? {}).every(([key,value]) => states[key] === value);
  } };
}
function baseBlock(p) {
  if (neighbor && coordinate(p) === coordinate(neighbor)) return "warland:center_spot_block";
  return p.y === center.y ? "minecraft:grass_block" : "minecraft:air";
}
const dim = {
  id: "minecraft:overworld", getEntities() { return occupied ? [{location:occupied}] : []; },
  getBlock(p) {
    const key = coordinate(p);
    if (!blocks.has(key)) {
      let state = permutation(baseBlock(p));
      blocks.set(key, {
        get typeId() { return state.type.id; }, get isAir(){ return state.type.id === "minecraft:air"; },
        get permutation(){ return state; }, setPermutation(next) { onPlace?.(p,next); state=next; writes++; }
      });
    }
    return blocks.get(key);
  }
};
const at = (x,y,z) => dim.getBlock({x:center.x+x,y:center.y+y,z:center.z+z});
function reset() {
  blocks.clear(); properties.clear(); writes=painted=0; lockerFailure=false;
  locker=neighbor=occupied=onProperty=onPlace=undefined; compact=obstructMark=obstructLocker=false;
}
function setLocker(side) {
  locker={side,width:18,phase:"installed",storage:"ender",storageColumns:[0]};
  at(0,2,side==="north"?-28:28).setPermutation(permutation("minecraft:ender_chest"));
}
const bedrock = {
  BlockPermutation:{resolve: permutation},
  world:{getDynamicProperty:k=>properties.get(k), setDynamicProperty(k,v){onProperty?.(k,v); properties.set(k,v);}},
  system:{afterEvents:{scriptEventReceive:{subscribe(f){handler=f;}}}}
};
const registry={knownCenters(){return neighbor?[center,neighbor]:[center];}, soccerFieldAvailability(){return "available";}};
const lockerApi={
  safeGround:b=>["minecraft:stone","minecraft:grass_block","minecraft:smooth_stone"].includes(b.typeId),
  fieldHalfWidth:()=>compact?9:18,
  lockerRoomRecord(_dim, c){return coordinate(c)===coordinate(center)?locker:undefined;},
  installLockerRoom(_dim,_c,side){
    if (lockerFailure) return "No se pudo instalar el vestidor. Panel no disponible.";
    if (obstructLocker) return "Vestidor ocupado.";
    if (!locker) setLocker(side);
    return "Vestidor existente o instalado.";
  }
};
const markings={prepareFieldMarkings(){ if(obstructMark)throw Error("baldosa ajena"); return ()=>{painted++;}; }};
const context=vm.createContext({console});
function shim(obj){
  return new vm.SyntheticModule(Object.keys(obj),function(){for(const [k,v] of Object.entries(obj))this.setExport(k,v);},{context});
}
const moduleFile=name=>new vm.SourceTextModule(readFileSync(new URL("../behavior_packs/scripts/bedrock/"+name+".js",import.meta.url),"utf8"),{context});
const layout=moduleFile("StadiumLayout"), stadium=moduleFile("Stadium");
await stadium.link(id=>{
  switch(id) {
    case "@minecraft/server":return shim(bedrock);
    case "../soccer/FieldRegistry.js":return shim(registry);
    case "./LockerRoom.js":return shim(lockerApi);
    case "./StadiumLayout.js":return layout;
    case "./FieldMarkings.js":return shim(markings);
    default:throw Error(id);
  }
});
await stadium.evaluate();
const install=side=>stadium.namespace.installStadium(dim,center,side);
const record=()=>JSON.parse([...properties.values()][0]);
for(const side of ["north","south"]) {
  reset(); setLocker(side);
  const other=side==="south"?"north":"south";
  assert.match(install(other),new RegExp("instalado con vestidor al "+(side==="north"?"norte":"sur")));
  assert.equal(record().side,side); assert.equal(record().phase,"installed"); assert.equal(painted,1);
  for(const cell of layout.namespace.stadiumLayout(side)) {
    assert(at(cell.x,cell.y,cell.z).permutation.matches(cell.typeId,cell.states));
  }
  const count=writes; assert.match(install(other),/ya tiene un estadio/); assert.equal(writes,count);
}
reset(); assert.match(install("north"),/Estadio instalado/); assert.equal(locker.side,"north");
for(const [x,y,z] of [[10,4,23],[7,2,-28],[-36,2,0],[4,3,26],[0,0,24],[-23,0,24],[0,1,20]]) {
  reset(); at(x,y,z).setPermutation(permutation("minecraft:chest")); const count=writes;
  assert.match(install("north"),/No se pudo completar/);
  assert.equal(writes,count); assert.equal(locker,undefined); assert.equal(properties.size,0);
}
reset(); at(0,0,26).setPermutation(permutation("minecraft:smooth_stone"));
assert.match(install("north"),/Estadio instalado/); assert.equal(record().ground["0,26"],"minecraft:smooth_stone");
reset(); at(0,0,26).setPermutation(permutation("minecraft:bedrock"));
assert.match(install("north"),/requiere terreno natural/); assert.equal(writes,1); assert.equal(locker,undefined);
reset(); compact=true; assert.match(install("south"),/61 × 37/); assert.equal(writes,0);
reset(); obstructMark=true; assert.match(install("south"),/baldosa ajena/); assert.equal(writes,0);
reset(); obstructLocker=true; assert.match(install("south"),/Vestidor ocupado/); assert.equal(writes,0);
reset(); occupied={x:center.x+10.5,y:center.y+1,z:center.z+23.3}; assert.match(install("south"),/entidades/); assert.equal(writes,0);
reset(); occupied={x:center.x+.5,y:center.y+1,z:center.z+.5}; assert.match(install("south"),/Estadio instalado/);
reset(); neighbor={x:center.x,y:center.y,z:center.z+46}; assert.match(install("south"),/otra cancha/); assert.equal(writes,0);

// Interrupt construction, then ensure the same blueprints adopt only matching pieces and the recorded ground.
reset(); setLocker("south");
onPlace=()=>{ if(writes===10) throw Error("chunk descargado"); };
assert.match(install("south"),/chunk descargado/);
assert.equal(record().phase,"pending"); assert.equal(record().side,"south"); assert.equal(writes,10);
onPlace=undefined; at(0,0,-26).setPermutation(permutation("minecraft:chest"));
const interrupted=writes; assert.match(install("north"),/No se pudo completar/); assert.equal(writes,interrupted);
at(0,0,-26).setPermutation(permutation("minecraft:grass_block"));
assert.match(install("north"),/Estadio instalado con vestidor al sur/); assert.equal(record().phase,"installed");

// A lost write acknowledgement after the final block is retryable without rewriting exterior blocks.
reset(); onProperty=(_key,v)=>{if(JSON.parse(v).phase==="installed")throw Error("guardado final");};
assert.match(install("north"),/guardado final/); assert.equal(record().phase,"pending");
onProperty=undefined; const completed=writes; assert.match(install("north"),/Estadio instalado/); assert.equal(writes,completed);
at(5,0,25).setPermutation(permutation("minecraft:chest")); assert.match(install("north"),/Revisa el suelo/);

reset(); let message;
const player={typeId:"minecraft:player", location:{x:4.5,y:21,z:-5.5}, dimension:dim, hasTag:()=>false,sendMessage(m){message=m;}};
handler({id:"warland:stadium",message:"north",sourceEntity:player}); assert.match(message,/etiqueta/); assert.equal(writes,0);
player.hasTag=()=>true; handler({id:"warland:stadium",message:"bad",sourceEntity:player}); assert.match(message,/Elige/); assert.equal(writes,0);
console.log("Stadium editor installation, overlap, protected terrain, locker adoption, mirrored layout and recovery passed");

reset(); assert.match(install("north"), /Estadio instalado/);
lockerFailure=true;const writesBeforeFailure=writes, paintBeforeFailure=painted;
assert.match(install("north"), /No se pudo instalar el vestidor. Panel no disponible/);
assert.equal(writes,writesBeforeFailure);assert.equal(painted,paintBeforeFailure);
console.log("Stadium retry reports panel-update failure instead of hiding it behind the installed record");
