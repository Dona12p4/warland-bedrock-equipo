import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const script = readFileSync(new URL("../behavior_packs/scripts/bedrock/StadiumLayout.js", import.meta.url));
const { stadiumLayout, stadiumClearance } = await import("data:text/javascript;base64," + script.toString("base64"));

for (const lockerSide of ["north", "south"]) {
  const direction = lockerSide === "north" ? -1 : 1;
  const layout = stadiumLayout(lockerSide);
  const cells = new Map(layout.map(cell => [[cell.x, cell.y, cell.z].join(","), cell]));
  const columns = stadiumClearance(lockerSide);
  const clearance = new Map(columns.map(col => [[col.x, col.z].join(","), col.height]));
  const at = (x,y,z) => cells.get([x,y,z].join(","));
  const headroom = (x,z) => clearance.get([x,z].join(","));

  assert.equal(layout.length, cells.size, "Blueprint issues two writes to the same cell");
  assert.equal(columns.length, clearance.size);
  for (const { x,y,z } of layout) {
    assert.ok(Math.abs(x) <= 36 && Math.abs(z) <= 29);
    assert.ok(Math.abs(x) > 32 || Math.abs(z) > 18, "Playing area or goal touched");
    assert.ok(y >= 0 && headroom(x,z) >= y, "Cell outside the preflight volume");
  }
  for (const side of [-1, 1]) {
    for (const center of [-18, 18]) {
      const expected = [
        [22,1,"warped_stairs"], [23,2,"dark_prismarine_stairs"],
        [25,3,"warped_stairs"], [27,4,"dark_prismarine_stairs"]
      ];
      for (const [depth, level, material] of expected) {
        for (let x=center-10; x<=center+10; x++) {
          const seat = at(x,level,depth*side);
          const aisleOrEdge = x === center || Math.abs(x-center) === 10;
          assert.equal(seat.typeId, "minecraft:" + (aisleOrEdge ? "quartz_stairs" : material));
          assert.equal(seat.states.weirdo_direction, side === -1 ? 3 : 2);
          assert.equal(seat.states.upside_down_bit, false);
          assert.ok(!at(x,level+1,depth*side) && !at(x,level+2,depth*side));
          assert.ok(headroom(x,depth*side) >= level+2);
          for (let y=1; y<level; y++) assert.ok(at(x,y,depth*side), "Unbacked seat");
        }
      }
      for (const depth of [24,26,28]) {
        const y=(depth-20)/2;
        assert.equal(at(center,y,depth*side).typeId, "minecraft:smooth_quartz", "Missing stair landing");
      }
      for (const offset of [-10,10]) assert.equal(at(center+offset,4,28*side).typeId,"minecraft:smooth_quartz");
    }
    for (const x of [-35,35]) {
      for (let y=1; y<=6; y++) assert.equal(at(x,y,22*side).typeId,"minecraft:polished_andesite");
      for (const lampX of [x,x-Math.sign(x)]) for (let y=7; y<=8; y++)
        assert.equal(at(lampX,y,22*side).typeId,"minecraft:sea_lantern");
    }
    for (let z=-17; z<=17; z++) for (let y=1; y<=2; y++)
      assert.equal(at(36*side,y,z).typeId, "minecraft:iron_bars");
    for (const z of [-18,18]) assert.ok(!at(36*side,1,z), "Gap beside mesh blocked");
  }
  for (let d=22; d<=29; d++) {
    for (let x=-5; x<=5; x++) assert.equal(headroom(x,d*direction),undefined,"Preflight overlaps locker");
    for (const x of [-7,-6,6,7]) {
      assert.ok(headroom(x,d*direction) >= 2, "Side corridor wasn't preflighted");
      assert.ok(!at(x,1,d*direction) && !at(x,2,d*direction));
    }
  }
  for (let depth=24;depth<=29;depth++) for (let x=-3; x<=3; x++) {
    assert.equal(at(x,0,-direction*depth).typeId,"minecraft:smooth_stone","Pavement must be flush with pitch");
    assert.ok(!at(x,1,-direction*depth) && !at(x,2,-direction*depth));
  }
  for (const x of [-4,4]) for (let y=1;y<=3;y++) assert.equal(at(x,y,-direction*26).typeId,"minecraft:smooth_quartz");
  assert.equal(layout.filter(c=>c.y===0).length,7*6);
}
console.log("Stadium dimensions, seats and stair direction, wing aisles, locker access, mesh and lights verified");
