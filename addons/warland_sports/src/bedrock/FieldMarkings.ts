import * as bedrock from "@minecraft/server";
import type { Block, BlockPermutation, Dimension, Player, Vector3 } from "@minecraft/server";
import { soccerFieldAvailability } from "../soccer/FieldRegistry.js";
import { fieldHalfWidth } from "./LockerRoom.js";

interface PaintRun {
  x: number; z: number; endX: number; endZ: number;
  tile: string; mark?: string; oldTile?: string;
}

function cornerRun(x: number, z: number): PaintRun {
  const mark = (z < 0 ? "s" : "n") + (x < 0 ? "e" : "w");
  return { x, z, endX: x, endZ: z, tile: "corner_mark", mark };
}

/** The runs touch only the junctions, six missing line segments, centre circle and existing goal-area outlines. */
export function markingRuns(): PaintRun[] {
  const runs: PaintRun[] = [];
  const run = (x: number, z: number, endX: number, endZ: number, tile: string, mark?: string, oldTile?: string) =>
    runs.push({ x, z, endX, endZ, tile, mark, oldTile });
  for (const sz of [-1, 1]) {
    const inwardZ = sz < 0 ? "s" : "n";
    run(0, 18*sz, 0, 18*sz, "touchline", inwardZ);
    run(0, 17*sz, 0, 17*sz, "halfway_line", undefined, "pitch");
    for (const sx of [-1, 1]) {
      const towardGoal = sx < 0 ? "w" : "e", inwardX = sx < 0 ? "e" : "w";
      run(29*sx, 18*sz, 29*sx, 18*sz, "touchline", undefined, "pitch");
      runs.push(cornerRun(30*sx, 18*sz));
      run(20*sx, 12*sz, 20*sx, 12*sz, "penalty_line", inwardZ + towardGoal);
      run(30*sx, 12*sz, 30*sx, 12*sz, "end_line", inwardX);
      run(30*sx, 8*sz, 30*sx, 8*sz, "end_line", inwardX);
      run(26*sx, 8*sz, 26*sx, 8*sz, "goal_area", inwardZ + towardGoal);
      run(27*sx, 8*sz, 29*sx, 8*sz, "goal_area", "ew");
    }
  }
  for (const x of [-26, 26]) run(x, -7, x, 7, "goal_area", "ns");
  // One quadrant of the existing 48-tile ring, then three quarter turns.
  const quadrant = [[1,6],[2,5],[2,6],[3,5],[4,4],[4,5],[5,2],[5,3],[5,4],[6,0],[6,1],[6,2]];
  for (let [x,z] of quadrant) {
    for (let turn = 0; turn < 4; turn++) {
      run(x, z, x, z, "center_circle");
      [x,z] = [-z,x];
    }
  }
  return runs;
}

const RUNS = markingRuns();
const COMPACT_CORNERS = [cornerRun(-15, -9), cornerRun(15, -9), cornerRun(-15, 9), cornerRun(15, 9)];
const blockId = (name: string) => "warland:" + name + "_block";

/** Validate every touched cell before a single write. Idempotent after a partially applied repaint. */
export function prepareFieldMarkings(dim: Dimension, center: Vector3): () => void {
  const status = soccerFieldAvailability(dim, { ...center, dimension: dim.id });
  if (status !== "available") throw Error("Pisa el centro de una cancha registrada, cargada y separada de las demás.");
  const runs = fieldHalfWidth(dim, center) === 9 ? COMPACT_CORNERS : RUNS;
  const changes: { block: Block; original: BlockPermutation; target: BlockPermutation }[] = [];
  for (const r of runs) {
    const typeId = blockId(r.tile);
    const state: Record<string, string | number> = {};
    if (r.mark) state["warland:mark"] = r.mark;
    if (r.tile === "center_circle") {
      state["warland:ring_x"] = r.x;
      state["warland:ring_z"] = r.z;
    }
    const target = bedrock.BlockPermutation.resolve(typeId, state);
    for (let x = Math.min(r.x, r.endX); x <= Math.max(r.x, r.endX); x++) {
      for (let z = Math.min(r.z, r.endZ); z <= Math.max(r.z, r.endZ); z++) {
        const pos = { x: center.x + x, y: center.y, z: center.z + z };
        const block = dim.getBlock(pos);
        if (!block || (block.typeId !== typeId && !(r.oldTile && block.typeId === blockId(r.oldTile))))
          throw Error(`Revisa la baldosa en X ${pos.x}, Y ${pos.y}, Z ${pos.z} antes de repintar.`);
        if (!block.permutation.matches(typeId, target.getAllStates())) {
          changes.push({ block, original: block.permutation, target });
        }
      }
    }
  }
  return () => {
    for (const { block, original, target } of changes) {
      if (block.permutation.matches(target.type.id, target.getAllStates())) continue;
      if (!block.permutation.matches(original.type.id, original.getAllStates()))
        throw Error("Una baldosa cambió. Repite el repintado para comprobar la cancha.");
      block.setPermutation(target);
    }
  };
}

bedrock.system.afterEvents.scriptEventReceive.subscribe(event => {
  if (event.id !== "warland:repaint_field" || event.sourceEntity?.typeId !== "minecraft:player") return;
  const player = event.sourceEntity as Player;
  if (!player.hasTag("warland_field_editor")) { player.sendMessage("Se requiere la etiqueta warland_field_editor."); return; }
  const { x,y,z } = player.location;
  try {
    prepareFieldMarkings(player.dimension, { x: Math.floor(x), y: Math.floor(y) - 1, z: Math.floor(z) })();
    player.sendMessage("Marcas de la cancha alineadas.");
  } catch (error) {
    player.sendMessage(error instanceof Error ? error.message : "No se pudo completar el repintado. Repite la función.");
  }
});
