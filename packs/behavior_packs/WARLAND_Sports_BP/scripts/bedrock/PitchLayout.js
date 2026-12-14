import { markingRuns } from "./FieldMarkings.js";
/** Final blocks of build_field, relative to the centre tile. Air never appears in this plan. */
export function pitchLayout() {
    const cells = new Map();
    const put = (x, y, z, typeId, states) => cells.set([x, y, z].join(","), { x, y, z, typeId, states });
    for (let x = -30; x <= 30; x++)
        for (let z = -18; z <= 18; z++) {
            const a = Math.abs(x), b = Math.abs(z);
            let tile = "pitch";
            if (a === 30)
                tile = b <= 7 ? "goal_line" : "end_line";
            else if (b === 18)
                tile = "touchline";
            else if (x === 0)
                tile = z === 0 ? "center_spot" : "halfway_line";
            else if (a === 20 && b <= 12)
                tile = "penalty_line";
            else if (a > 20 && b === 12)
                tile = "penalty_side_line";
            else if (a === 22 && z === 0)
                tile = "penalty_spot";
            else if (a >= 26 && b <= 8)
                tile = "goal_area";
            else if (a > 20 && b < 12)
                tile = "penalty_area";
            put(x, 0, z, "warland:" + tile + "_block");
        }
    for (const run of markingRuns()) {
        const states = {};
        if (run.mark)
            states["warland:mark"] = run.mark;
        if (run.tile === "center_circle") {
            states["warland:ring_x"] = run.x;
            states["warland:ring_z"] = run.z;
        }
        for (let x = Math.min(run.x, run.endX); x <= Math.max(run.x, run.endX); x++)
            for (let z = Math.min(run.z, run.endZ); z <= Math.max(run.z, run.endZ); z++)
                put(x, 0, z, "warland:" + run.tile + "_block", states);
    }
    for (const side of [-1, 1])
        for (let z = -8; z <= 8; z++) {
            for (let y = 1; y <= 4; y++) {
                if (Math.abs(z) === 8 || y === 4)
                    put(31 * side, y, z, "minecraft:white_concrete");
                if (y < 4)
                    put(32 * side, y, z, "minecraft:white_stained_glass");
            }
        }
    return cells;
}
