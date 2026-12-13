/** Inclusive manual-edit volume, relative to the centre block. Admission is separate. */
export const STADIUM_EDIT_BOUNDS = Object.freeze({ x: 36, z: 29, minY: 0, maxY: 10 });
export function stadiumRecordKey(dimension, center) {
    return "warland:stadium_v1_" + [dimension.replace(/[^a-z0-9_]/gi, "_"), center.x, center.y, center.z].join("_");
}
export function stadiumLayout(lockerSide) {
    const cells = [];
    function put(x, y, z, material, states) {
        cells.push({ x, y, z, typeId: "minecraft:" + material, states });
    }
    // Depths 22/23/25/27 are the four seat fronts; 24/26 are the landings and 28 the rear coping.
    const profile = [
        { height: 1, top: "warped_stairs" },
        { height: 2, top: "dark_prismarine_stairs" },
        { height: 2, top: "dark_prismarine" },
        { height: 3, top: "warped_stairs" },
        { height: 3, top: "warped_planks" },
        { height: 4, top: "dark_prismarine_stairs" },
        { height: 4, top: "smooth_quartz" }
    ];
    for (const side of [-1, 1]) {
        // The full-height face points away from the pitch, so the steps climb outwards.
        const stairStates = { weirdo_direction: side < 0 ? 3 : 2, upside_down_bit: false };
        for (const midX of [-18, 18]) {
            for (let depth = 0; depth < profile.length; depth++) {
                const z = (22 + depth) * side;
                const { height, top } = profile[depth];
                for (let x = midX - 10; x <= midX + 10; x++) {
                    const trim = Math.abs(x - midX) === 10 || x === midX;
                    for (let y = 1; y < height; y++)
                        put(x, y, z, "smooth_quartz");
                    if (top.endsWith("_stairs"))
                        put(x, height, z, trim ? "quartz_stairs" : top, stairStates);
                    else
                        put(x, height, z, trim ? "smooth_quartz" : top);
                }
            }
        }
    }
    const publicSide = lockerSide === "north" ? 1 : -1;
    for (let x = -3; x <= 3; x++) {
        for (let depth = 24; depth <= 29; depth++)
            put(x, 0, depth * publicSide, "smooth_stone");
    }
    for (const x of [-4, 4]) {
        for (let y = 1; y <= 3; y++)
            put(x, y, 26 * publicSide, "smooth_quartz");
    }
    for (const side of [-1, 1]) {
        for (let z = -17; z <= 17; z++) {
            for (let y = 1; y <= 2; y++)
                put(36 * side, y, z, "iron_bars");
        }
        for (const z of [-22, 22]) {
            const x = 35 * side;
            for (let y = 1; y <= 6; y++)
                put(x, y, z, "polished_andesite");
            // A compact two-by-two light bank on the mast's upper end faces the field.
            for (const dx of [0, -side]) {
                for (let y = 7; y <= 8; y++)
                    put(x + dx, y, z, "sea_lantern");
            }
        }
    }
    return cells;
}
/** Exterior walking clearance and support required by the plan, excluding the existing locker. */
export function stadiumClearance(lockerSide) {
    const columns = [];
    const lockerDirection = lockerSide === "north" ? -1 : 1;
    for (let x = -36; x <= 36; x++) {
        for (let z = -29; z <= 29; z++) {
            const absX = Math.abs(x), depth = Math.abs(z);
            if (z * lockerDirection >= 22 && absX <= 5)
                continue;
            if (z * lockerDirection === 21 && absX <= 2)
                continue;
            let height = 0;
            if (absX <= 28 && depth >= 19)
                height = 2;
            if (absX >= 8 && absX <= 28 && depth >= 22 && depth <= 28) {
                // Two free blocks above the highest seating level for standing spectators.
                height = 6;
            }
            if (absX === 4 && z * lockerDirection === -26)
                height = 3;
            if (absX >= 33 && depth <= 19)
                height = 2;
            if (absX >= 34 && absX <= 35 && depth === 22)
                height = 8;
            if (height)
                columns.push({ x, z, height });
        }
    }
    return columns;
}
