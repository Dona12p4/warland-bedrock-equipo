import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

if (!vm.SourceTextModule) {
  const child = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], {stdio:"inherit"});
  process.exit(child.status ?? 1);
}

const root = new URL("../behavior_packs/",import.meta.url);
const center = {x:4, y:42, z:7};
const local = p => [p.x-center.x,p.y-center.y,p.z-center.z].join(",");
const expected = new Map();
// Interpret the shipping field function independently and compare every coordinate and permutation.
for (const line of readFileSync(new URL("functions/warland_sports/build_field.mcfunction",root),"utf8").split("\n")) {
  const [op,...args] = line.split(" ");
  if (!["fill","setblock"].includes(op)) continue;
  const relative = token => Number(token.slice(1));
  const low = args.splice(0,3).map(relative);
  const high = op==="fill" ? args.splice(0,3).map(relative) : low;
  const [id,states] = args;
  if (id==="minecraft:air") continue;
  const state = states ? JSON.parse("{"+states.slice(1,-1).replaceAll("=",":")+"}") : {};
  for(let x=low[0];x<=high[0];x++) for(let y=low[1];y<=high[1];y++) for(let z=low[2];z<=high[2];z++)
    expected.set([x,y+1,z].join(","), {id,state});
}

const blocks = new Map(), props = new Map(), handlers = [], modules = new Map();
let writes=0, stopAt=Infinity, failRegistry=false, dimId=0;
const perm=(id,states={})=>({
  type:{id}, getAllStates(){return states;}, matches(other,check={}){return other===id&&Object.entries(check).every(([k,v])=>states[k]===v);}
});
const world={beforeEvents:{playerInteractWithBlock:{subscribe(){}}},
  getDynamicPropertyIds:()=>[...props.keys()], getDynamicProperty:k=>props.get(k),
  setDynamicProperty(k,v){
    if(failRegistry && k.startsWith("warland:soccer_centers"))throw Error("registro ocupado");
    if(v===undefined)props.delete(k); else props.set(k,v);
  }
};
const editor={typeId:"minecraft:player",location:{x:center.x+.5,y:center.y+1,z:center.z+.5},hasTag:()=>false};
const dim={
  get id(){return "test:field"+dimId;},
  getBlock(p){
    const key=local(p);
    if(!blocks.has(key)){
      let state=perm(p.y===center.y ? "minecraft:grass_block" : "minecraft:air"), text, waxed=false;
      blocks.set(key,{
        get typeId(){return state.type.id;}, get permutation(){return state;}, get isAir(){return state.type.id==="minecraft:air";},
        setPermutation(next){if(writes===stopAt)throw Error("zona descargada");writes++;state=next;},
        getComponent(id){
          if(id==="minecraft:sign"&&state.type.id==="minecraft:wall_sign")
            return {getText:s=>s==="back"?"":text,getRawText:()=>undefined,setText:t=>text=t,get isWaxed(){return waxed;},setWaxed:v=>waxed=v};
        }
      });
    }
    return blocks.get(key);
  },
  getEntities({location:p,volume:v}){
    const q=editor.location;
    return q.x>=p.x&&q.x<p.x+v.x&&q.y>=p.y&&q.y<p.y+v.y&&q.z>=p.z&&q.z<p.z+v.z ? [editor] : [];
  }
};
const server={world,BlockPermutation:{resolve:perm},SignSide:{Back:"back"},
  system:{runInterval(){},beforeEvents:{startup:{subscribe(){}}},afterEvents:{scriptEventReceive:{subscribe:f=>handlers.push(f)}}}};
const context=vm.createContext({console});
const bedrock=new vm.SyntheticModule(Object.keys(server),function(){for(const [k,v] of Object.entries(server))this.setExport(k,v);},{context});
function moduleAt(url){
  if(!modules.has(url.href))modules.set(url.href,new vm.SourceTextModule(readFileSync(url,"utf8"),{identifier:url.href,context}));
  return modules.get(url.href);
}
const entry=moduleAt(new URL("scripts/bedrock/CreateStadium.js",root));
await entry.link((id,parent)=>id==="@minecraft/server" ? bedrock : moduleAt(new URL(id,parent.identifier)));
await entry.evaluate();
const create=()=>entry.namespace.createCompleteStadium(dim,center);
const at=(x,y,z)=>dim.getBlock({x:center.x+x,y:center.y+y,z:center.z+z});
const set=(x,y,z,id)=>at(x,y,z).setPermutation(perm(id));
const reset=()=>{dimId++;blocks.clear();props.clear();writes=0;stopAt=Infinity;failRegistry=false;};
const registryKey=()=>"warland:soccer_centers_test_field"+dimId;
const pending=()=>[...props.keys()].some(k=>k.startsWith("warland:pitch_build"));
function verifyPitch(){
  for(const [xyz,{id,state}] of expected){
    const b=at(...xyz.split(",").map(Number));
    assert.equal(b.typeId,id,xyz);assert.deepEqual(JSON.stringify(b.permutation.getAllStates()),JSON.stringify(state),xyz);
  }
  assert.equal([...blocks.entries()].filter(([,b])=>b.typeId.startsWith("warland:")&&!["warland:locker_panel","warland:locker_plinth","warland:locker_bench"].includes(b.typeId)).length,2257);
}

for(const pos of [[3,9,13],[16,0,9],[31,4,0],[5,3,-24],[13,4,27]]) {
  reset();set(...pos,"minecraft:chest");const before=writes;
  assert.doesNotMatch(create(),/Cancha de 61 × 37 lista/);assert.equal(writes,before);assert.equal(props.size,0);
}
reset();const other={x:420,y:42,z:-500};props.set(registryKey(),JSON.stringify([other]));
props.set("warland:soccer_red_score",9);
assert.match(create(),/Cancha de 61 × 37 lista/);verifyPitch();
assert.deepEqual(JSON.parse(props.get(registryKey())),[other,center]);assert.equal(props.get("warland:soccer_red_score"),9);
assert(!pending());assert.equal(at(0,2,-28).typeId,"minecraft:air");
let done=writes;assert.match(create(),/ya tiene un estadio/);assert.equal(writes,done);

set(31,4,0,"minecraft:air");done=writes;assert.match(create(),/portería incompleta/);assert.equal(writes,done);

// A half-built pitch may contain only the recorded terrain and expected plan blocks.
reset();stopAt=55;assert.match(create(),/zona descargada/);assert(pending());
stopAt=Infinity;set(10,0,12,"minecraft:chest");done=writes;assert.match(create(),/bloque ajeno/);assert.equal(writes,done);
assert.match(entry.namespace.createCompleteStadium(dim,{...center,z:center.z+39}),/pendiente/);
set(10,0,12,"minecraft:grass_block");assert.match(create(),/lista/);verifyPitch();assert(!pending());
reset();failRegistry=true;assert.match(create(),/registro ocupado/);assert(pending());failRegistry=false;assert.match(create(),/lista/);verifyPitch();
reset();props.set(registryKey(),"broken");assert.match(create(),/No se pudo crear/);assert.equal(writes,0);
reset();let message="";
const player={...editor,dimension:dim,sendMessage:s=>message=s};
const event={id:"warland:create_stadium",sourceEntity:player,message:""};
for(const f of handlers)f(event);
assert.equal(writes,0);assert.match(message,/operador/);
assert.match(readFileSync(new URL("functions/warland_sports/crear_estadio.mcfunction",root),"utf8"),/^scriptevent warland:create_stadium operator_function\s*$/);
for(const f of handlers)f({...event,message:"operator_function"});
assert.match(message,/lista/);verifyPitch();
console.log("Complete stadium matches the field function cell-for-cell, preflights the whole build, protects data and resumes.");
