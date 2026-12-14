import { registeredPenaltyArea } from "./SoccerField.js";
const PENALTY_ZONES = new Set([
    "warland:penalty_area_block", "warland:goal_line_block", "warland:goal_area_block",
    "warland:penalty_line_block", "warland:penalty_side_line_block", "warland:penalty_spot_block"
]);
/** Goalkeeper handling is permitted while standing on a marked area tile. */
export function inPenaltyArea(player) {
    const registered = registeredPenaltyArea(player.dimension, player.location);
    if (registered !== null)
        return registered;
    return isPenaltyTile(player.dimension, player.location);
}
export function isPenaltyTile(dimension, p) {
    const floor = dimension.getBlock({ x: Math.floor(p.x), y: Math.floor(p.y - 0.42), z: Math.floor(p.z) });
    return floor !== undefined && PENALTY_ZONES.has(floor.typeId);
}
/** The ball may overlap the goal line before its center crosses it. */
export function ballTouchesPenaltyArea(dimension, p) {
    const registered = registeredPenaltyArea(dimension, p, 0.3);
    if (registered !== null)
        return registered;
    const visited = new Set();
    for (let depth = 0; depth <= 3; depth++) {
        for (const dx of [-0.3, 0, 0.3])
            for (const dz of [-0.3, 0, 0.3]) {
                const x = Math.floor(p.x + dx), y = Math.floor(p.y - depth - 0.42), z = Math.floor(p.z + dz);
                const key = `${x},${y},${z}`;
                if (visited.has(key))
                    continue;
                visited.add(key);
                const block = dimension.getBlock({ x, y, z });
                if (block !== undefined && PENALTY_ZONES.has(block.typeId))
                    return true;
            }
    }
    return false;
}
