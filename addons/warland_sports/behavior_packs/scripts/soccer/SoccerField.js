import { ActionBar } from "../core/ActionBar.js";
import { world, system } from "@minecraft/server";
import { teamOf } from "../core/Teams.js";
import { sportsWorldState as scores } from "../bedrock/WorldStateAdapter.js";
import { fieldMatches } from "../bedrock/FieldMatches.js";
import { membership, readSoccerMatch, soccerScoringEnabled, soccerTeamsEnabled, strictSoccerMatches } from "../bedrock/SoccerMatchData.js";
import { announceRejectedGoal, evaluateSoccerGoal, recordSoccerTouch, soccerGoalOperation } from "./SoccerTouch.js";
import { sameSoccerField } from "../core/SoccerMembership.js";
import { soccerClockEnabled, soccerClocks } from "../bedrock/SoccerClockRuntime.js";
import { knownCenters, rememberCenter, soccerFieldContext } from "./FieldRegistry.js";
export { registeredSoccerFields, soccerFieldAvailability, soccerFieldContext } from "./FieldRegistry.js";
const GOAL = "warland:goal_line_block";
const CENTER = "warland:center_spot_block";
const RADIUS = 0.3;
// The top texture paints columns 5–10 of its 16px tile.
const GOAL_PAINT_INSET = 5 / 16;
export const FIELD_TILES = new Set([
    "warland:pitch_block", "warland:touchline_block", "warland:end_line_block", "warland:halfway_line_block",
    "warland:center_circle_block", "warland:center_spot_block", "warland:penalty_area_block",
    "warland:penalty_line_block", "warland:penalty_side_line_block", "warland:penalty_spot_block",
    "warland:goal_area_block", "warland:goal_line_block", "warland:corner_mark_block"
]);
function scoreValue(key) { return scores.number(key); }
function setScore(key, value) { scores.set(key, value); }
function floorBlock(dimension, x, y, z) {
    return dimension.getBlock({ x: Math.floor(x), y: Math.floor(y - 0.42), z: Math.floor(z) });
}
export function findCenterSpotNearPlayer(player) {
    const p = player.location, y = Math.floor(p.y - 0.42);
    for (let radius = 0; radius <= 2; radius++) {
        for (let dx = -radius; dx <= radius; dx++)
            for (let dz = -radius; dz <= radius; dz++) {
                if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius)
                    continue;
                const block = player.dimension.getBlock({ x: Math.floor(p.x) + dx, y, z: Math.floor(p.z) + dz });
                if (block?.typeId !== CENTER)
                    continue;
                rememberCenter(player.dimension, block.location);
                return { x: block.location.x + 0.5, y: block.location.y + 1.32, z: block.location.z + 0.5 };
            }
    }
    return null;
}
world.afterEvents?.playerPlaceBlock?.subscribe(({ block, dimension }) => {
    if (block.typeId === CENTER)
        rememberCenter(dimension, block.location);
});
export function tickCenterSpot(state, grounded, speed) {
    const ball = state.entity, p = ball.location;
    const block = floorBlock(ball.dimension, p.x, p.y, p.z);
    if (block?.typeId !== CENTER || !grounded || speed > 0.12) {
        state.kickoffReady = false;
        return;
    }
    rememberCenter(ball.dimension, block.location);
    if (state.kickoffReady)
        return;
    state.kickoffReady = true;
    if (system.currentTick < state.goalPauseUntil)
        return;
    try {
        world.sendMessage("§aBalón en el centro: §f¡saque inicial listo!");
    }
    catch { }
}
function nearestCenter(dimension, position) {
    let best = null, distance = 48 * 48;
    for (const spot of knownCenters(dimension)) {
        const d = (spot.x + 0.5 - position.x) ** 2 + (spot.z + 0.5 - position.z) ** 2;
        if (d >= distance)
            continue;
        if (dimension.getBlock(spot)?.typeId !== CENTER)
            continue;
        best = spot;
        distance = d;
    }
    return best;
}
function fieldSize(dimension, center) {
    const marker = dimension.getBlock({ x: center.x + 30, y: center.y, z: center.z });
    return marker?.typeId === GOAL ? { length: 30, width: 18 } : { length: 15, width: 9 };
}
/** Match team for football; legacy labels remain the practice and dummy colors. */
export function soccerTeamOf(actor, dimension = actor.dimension, position = actor.location) {
    if (!soccerTeamsEnabled() || actor.typeId !== "minecraft:player")
        return teamOf(actor);
    try {
        const context = soccerFieldContext(dimension, position);
        if (context.kind === "ambiguous" || context.kind === "unavailable")
            return null;
        if (context.kind === "field") {
            const match = readSoccerMatch(context.field), member = membership(actor);
            if (match?.status === "active" && member && member.serial === match.serial && sameSoccerField(member.field, context.field))
                return member.team;
        }
        return teamOf(actor); // Practice color, never an official membership.
    }
    catch {
        return null;
    }
}
export function memberOfField(actor, field) {
    try {
        const match = readSoccerMatch(field), member = membership(actor);
        return !!match && match.status === "active" && !!member && member.serial === match.serial && sameSoccerField(member.field, field);
    }
    catch {
        return false;
    }
}
/** Coordinates of the penalty areas of the registered 61 × 37 pitch. */
export function registeredPenaltyArea(dimension, position, margin = 0) {
    const center = nearestCenter(dimension, position);
    if (!center || fieldSize(dimension, center).length !== 30)
        return null;
    const x = Math.abs(position.x - (center.x + 0.5));
    const z = Math.abs(position.z - (center.z + 0.5));
    const height = position.y - center.y;
    return x >= 19.5 - margin && x <= 30.5 + margin && z <= 12.5 + margin && height >= 0.5 && height <= 4.5;
}
/** Red defends negative X, blue positive X, as used by scoring and offside. */
export function registeredKeeperArea(dimension, position, team) {
    const inside = registeredPenaltyArea(dimension, position);
    if (inside !== true || !team)
        return inside;
    const center = nearestCenter(dimension, position);
    if (!center)
        return null;
    return team === "red" ? position.x < center.x + 0.5 : position.x > center.x + 0.5;
}
/** True only for the same end of the same registered field. */
export function sameRegisteredKeeperArea(dimension, a, b) {
    const first = nearestCenter(dimension, a), second = nearestCenter(dimension, b);
    if (!first || !second || fieldSize(dimension, first).length !== 30 || fieldSize(dimension, second).length !== 30)
        return null;
    return first.x === second.x && first.y === second.y && first.z === second.z &&
        Math.sign(a.x - first.x - 0.5) === Math.sign(b.x - second.x - 0.5) &&
        registeredPenaltyArea(dimension, b) === true;
}
/** When no center is registered, marked floor tiles still protect an in-play ball. */
export function isBallInsideField(dimension, position) {
    const center = nearestCenter(dimension, position);
    if (!center) {
        const floor = floorBlock(dimension, position.x, position.y, position.z);
        return floor ? FIELD_TILES.has(floor.typeId) : null;
    }
    const size = fieldSize(dimension, center);
    return Math.abs(position.x - center.x - 0.5) <= size.length + 0.8 &&
        Math.abs(position.z - center.z - 0.5) <= size.width + 0.8;
}
export function isProtectedPitchBlock(dimension, position) {
    const center = nearestCenter(dimension, position);
    if (center) {
        const size = fieldSize(dimension, center);
        return position.y >= center.y && position.y <= center.y + 4 &&
            // The rear glass is two blocks beyond the goal line. Block locations
            // denote a corner, while the center is measured at its midpoint.
            Math.abs(position.x - center.x - 0.5) <= size.length + 3 &&
            Math.abs(position.z - center.z - 0.5) <= size.width + 1;
    }
    const block = dimension.getBlock({ x: Math.floor(position.x), y: Math.floor(position.y), z: Math.floor(position.z) });
    if (block && FIELD_TILES.has(block.typeId))
        return true;
    const floor = floorBlock(dimension, position.x, position.y, position.z);
    return !!floor && FIELD_TILES.has(floor.typeId);
}
/** Candidate positions outside the nearest registered pitch, nearest edge first. */
export function pitchExitCandidates(dimension, position) {
    const center = nearestCenter(dimension, position);
    if (!center)
        return [2, 4, 8, 16, 32, 48].flatMap(r => [
            { x: position.x + r, y: position.y, z: position.z }, { x: position.x - r, y: position.y, z: position.z },
            { x: position.x, y: position.y, z: position.z + r }, { x: position.x, y: position.y, z: position.z - r }
        ]);
    const size = fieldSize(dimension, center), x = center.x + 0.5, z = center.z + 0.5;
    const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
    const cx = clamp(position.x, x - size.length, x + size.length), cz = clamp(position.z, z - size.width, z + size.width);
    const result = [
        { x: x - size.length - 3.5, y: center.y + 1, z: cz }, { x: x + size.length + 3.5, y: center.y + 1, z: cz },
        { x: cx, y: center.y + 1, z: z - size.width - 2.5 }, { x: cx, y: center.y + 1, z: z + size.width + 2.5 }
    ];
    return result.sort((a, b) => Math.hypot(a.x - position.x, a.z - position.z) - Math.hypot(b.x - position.x, b.z - position.z));
}
export function markOffside(state, passer) {
    state.offside = null;
    const ball = state.entity, team = soccerTeamOf(passer, ball.dimension, ball.location);
    const center = team ? nearestCenter(ball.dimension, ball.location) : null;
    if (!center)
        return;
    const context = soccerTeamsEnabled() ? soccerFieldContext(ball.dimension, ball.location) : null;
    const activeField = context?.kind === "field" && readSoccerMatch(context.field)?.status === "active" ? context.field : null;
    if (context && context.kind !== "field" && context.kind !== "none")
        return;
    if (activeField && !memberOfField(passer, activeField))
        return;
    const direction = team === "red" ? 1 : -1;
    const players = ball.dimension.getPlayers({ location: ball.location, maxDistance: 72 });
    const eligible = (player) => !activeField || memberOfField(player, activeField);
    const defenders = players.filter(player => eligible(player) && soccerTeamOf(player, ball.dimension, ball.location) && soccerTeamOf(player, ball.dimension, ball.location) !== team)
        .map(player => player.location.x * direction).sort((a, b) => b - a);
    // Small practice games with fewer than two defenders do not use offside.
    if (defenders.length < 2)
        return;
    const secondLast = defenders[1], ballX = ball.location.x * direction;
    const midfield = (center.x + 0.5) * direction;
    const candidates = players.filter(player => eligible(player) && player.id !== passer.id && soccerTeamOf(player, ball.dimension, ball.location) === team &&
        player.location.x * direction > Math.max(midfield, ballX, secondLast) + 0.2);
    if (candidates.length)
        state.offside = { players: new Set(candidates.map(player => player.id)), until: system.currentTick + 80 };
}
export function checkOffside(state, player) {
    const mark = state.offside;
    if (!mark || system.currentTick > mark.until) {
        state.offside = null;
        return false;
    }
    if (!mark.players.has(player.id))
        return false;
    const ball = state.entity;
    ball.clearVelocity();
    recordSoccerTouch(state, undefined, "unknown");
    state.offside = null;
    state.directHandThrow = undefined;
    state.possessorId = null;
    state.freeUntil = system.currentTick + 25;
    state.goalPauseUntil = system.currentTick + 20;
    try {
        ball.dimension.playSound("warland.preview.foul", ball.location, { volume: 0.8 });
    }
    catch { }
    try {
        world.sendMessage(`§eFuera de juego de ${player.name}. §fTiro libre para el rival.`);
    }
    catch { }
    return true;
}
export function callContactFoul(attacker, victim, ballStates) {
    for (const state of ballStates.values()) {
        const ball = state.entity;
        if (!ball.isValid() || ball.dimension.id !== victim.dimension.id || system.currentTick < (state.goalPauseUntil ?? 0))
            continue;
        const p = ball.location, q = victim.location;
        if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > 5 * 5)
            continue;
        const attackerTeam = soccerTeamOf(attacker, ball.dimension, p), victimTeam = soccerTeamOf(victim, ball.dimension, p);
        if (!attackerTeam || !victimTeam || attackerTeam === victimTeam)
            continue;
        if (soccerTeamsEnabled()) {
            const context = soccerFieldContext(ball.dimension, p);
            if (context.kind === "ambiguous" || context.kind === "unavailable")
                continue;
            if (context.kind === "field" && readSoccerMatch(context.field)?.status === "active" && (!memberOfField(attacker, context.field) || !memberOfField(victim, context.field)))
                continue;
        }
        const center = nearestCenter(ball.dimension, p);
        if (!center)
            continue;
        const size = fieldSize(ball.dimension, center);
        if (Math.abs(q.x - center.x - 0.5) > size.length + 1 || Math.abs(q.z - center.z - 0.5) > size.width + 1)
            continue;
        ball.teleport({ x: q.x, y: q.y + 0.32, z: q.z });
        ball.clearVelocity();
        recordSoccerTouch(state, undefined, "unknown");
        state.previousPosition = ball.location;
        state.possessorId = null;
        state.offside = null;
        state.directHandThrow = undefined;
        state.lastTouchTeam = victimTeam;
        state.freeUntil = system.currentTick + 25;
        state.goalPauseUntil = system.currentTick + 20;
        try {
            ball.dimension.playSound("warland.preview.foul", q, { volume: 0.8 });
        }
        catch { }
        try {
            world.sendMessage(`§eFalta de ${attacker.name}. §fTiro libre para ${victimTeam === "red" ? "Rojo" : "Azul"}.`);
        }
        catch { }
        return true;
    }
    return false;
}
function fullyOverGoalLine(dimension, p) {
    // The marker is in the floor; the ball may cross its vertical plane in the air.
    let markerY;
    for (let depth = 0; depth <= 3; depth++) {
        const y = Math.floor(p.y - 0.42) - depth;
        if (dimension.getBlock({ x: Math.floor(p.x), y, z: Math.floor(p.z) })?.typeId === GOAL) {
            markerY = y;
            break;
        }
    }
    if (markerY === undefined || p.y - (markerY + 1) > 2.7)
        return null;
    for (const dx of [-RADIUS, RADIUS]) {
        for (const dz of [-RADIUS, RADIUS]) {
            if (dimension.getBlock({ x: Math.floor(p.x + dx), y: markerY, z: Math.floor(p.z + dz) })?.typeId !== GOAL)
                return null;
        }
    }
    return markerY;
}
function crossingAt(dimension, point, delta) {
    const y = fullyOverGoalLine(dimension, point);
    if (y === null)
        return null;
    const x = Math.floor(point.x), z = Math.floor(point.z);
    const marked = (bx, bz) => dimension.getBlock({ x: bx, y, z: bz })?.typeId === GOAL;
    const alongX = marked(x - 1, z) || marked(x + 1, z);
    const alongZ = marked(x, z - 1) || marked(x, z + 1);
    const axis = alongX !== alongZ ? (alongX ? "z" : "x") : (Math.abs(delta.x) > Math.abs(delta.z) ? "x" : "z");
    const direction = Math.sign(delta[axis]);
    if (!direction)
        return null;
    return { axis, direction, edge: Math.floor(point[axis]) + (direction > 0 ? 1 : 0), y };
}
function findSweptGoal(state, previous, p) {
    const dim = state.entity.dimension;
    const decided = state.lastDecidedGoal;
    if (decided && (previous[decided.axis] - decided.edge) * decided.direction <= (state.rejectedGoal ? -0.05 : -RADIUS)) {
        state.lastDecidedGoal = undefined;
    }
    let first;
    for (const axis of ["x", "z"]) {
        const direction = Math.sign(p[axis] - previous[axis]);
        if (!direction)
            continue;
        const start = previous[axis] - direction * RADIUS;
        const end = p[axis] - direction * RADIUS;
        // Sweep the instant the trailing edge reaches each block boundary.
        const shifted = start + direction * GOAL_PAINT_INSET;
        let boundary = direction > 0 ? Math.ceil(shifted) : Math.floor(shifted);
        for (let checked = 0; checked < 40; checked++, boundary += direction) {
            const edge = boundary - direction * GOAL_PAINT_INSET;
            if ((end - edge) * direction < 0)
                break;
            const t = Math.max(0, (edge + direction * RADIUS - previous[axis]) / (p[axis] - previous[axis]));
            if (first && first.t <= t)
                break;
            const point = { x: previous.x + (p.x - previous.x) * t, y: previous.y + (p.y - previous.y) * t, z: previous.z + (p.z - previous.z) * t };
            const onLine = { ...point, [axis]: boundary - direction * 0.5 };
            const markerY = fullyOverGoalLine(dim, onLine);
            if (markerY === null)
                continue;
            const last = state.lastDecidedGoal;
            if (last?.edge === edge && last.y === markerY && last.axis === axis && last.direction === direction)
                continue;
            let center = null;
            try {
                center = nearestCenter(dim, onLine);
            }
            catch { /* The detected crossing can still be rejected. */ }
            // A registered field has its goals at the X ends. Leaving the net is not a goal.
            if (center && (axis !== "x" || Math.sign(onLine.x - (center.x + 0.5)) !== direction))
                continue;
            if (!center && crossingAt(dim, onLine, { x: p.x - previous.x, z: p.z - previous.z })?.axis !== axis)
                continue;
            first = { point, crossing: { axis, direction, edge, y: markerY }, t };
            break;
        }
    }
    return first;
}
/** Only evidence from this side of the completed crossing affects its author. */
export function soccerGoalSegmentEnd(state) {
    const position = state.entity.location;
    if (system.currentTick < state.goalPauseUntil)
        return position;
    return findSweptGoal(state, state.previousPosition, position)?.point ?? position;
}
function findLegacyGoal(state, previous, p) {
    const ball = state.entity;
    const distance = Math.hypot(p.x - previous.x, p.y - previous.y, p.z - previous.z);
    if (!state.goalArmed) {
        if (state.rejectedGoal || fullyOverGoalLine(ball.dimension, p) === null) {
            state.goalArmed = true;
            state.rejectedGoal = false;
        }
        return;
    }
    if (distance < 0.06)
        return;
    // Sample fast shots so a ball cannot skip over a one-block-wide goal line.
    const samples = Math.min(40, Math.max(1, Math.ceil(distance / 0.15)));
    const delta = { x: p.x - previous.x, z: p.z - previous.z };
    for (let i = 1; i <= samples; i++) {
        const t = i / samples;
        const point = { x: previous.x + (p.x - previous.x) * t, y: previous.y + (p.y - previous.y) * t, z: previous.z + (p.z - previous.z) * t };
        if (!state.goalCrossing)
            state.goalCrossing = crossingAt(ball.dimension, point, delta);
        if (state.goalCrossing && delta[state.goalCrossing.axis] * state.goalCrossing.direction < -0.06) {
            state.goalCrossing = crossingAt(ball.dimension, point, delta);
        }
        const crossing = state.goalCrossing;
        if (!crossing)
            continue;
        const beyond = (point[crossing.axis] - crossing.edge) * crossing.direction;
        if (beyond < -1.3) {
            state.goalCrossing = null;
            continue;
        }
        if (beyond < RADIUS)
            continue;
        const onLine = { ...point, [crossing.axis]: crossing.edge - crossing.direction * 0.5 };
        if (fullyOverGoalLine(ball.dimension, onLine) === null) {
            state.goalCrossing = null;
            continue;
        }
        return { point, crossing };
    }
}
/** stopAt is the contact point before a catch, deflection or teleport. */
export function tickGoalLine(state, stopAt) {
    const ball = state.entity, p = stopAt ?? ball.location;
    const previous = state.previousPosition ?? p;
    if (!stopAt)
        state.previousPosition = { ...p };
    if (system.currentTick < (state.goalPauseUntil ?? 0))
        return false;
    const strict = soccerScoringEnabled();
    const entry = strict ? findSweptGoal(state, previous, p) : stopAt ? undefined : findLegacyGoal(state, previous, p);
    if (!entry)
        return false;
    const { point, crossing } = entry;
    if (strict) {
        state.lastDecidedGoal = crossing;
        state.previousPosition = { ...ball.location };
    }
    decideGoalLine(state, point, crossing, p, strict);
    return true;
}
function decideGoalLine(state, point, crossing, p, strict) {
    const ball = state.entity;
    let center;
    try {
        center = nearestCenter(ball.dimension, strict ? point : p);
    }
    catch (error) {
        if (!strict)
            throw error;
        announceRejectedGoal({ allowed: false, reason: "portería de cancha no verificable" });
        return;
    }
    const scoringTeam = center && crossing.axis === "x"
        ? (point.x > center.x + 0.5 ? "red" : "blue") : null;
    if (center) {
        const field = { dimension: ball.dimension.id, x: center.x, y: center.y, z: center.z };
        try {
            const match = soccerClockEnabled() ? strictSoccerMatches.read(field, "soccer") : null;
            const clock = match?.status === "active" ? soccerClocks.get(field, match.serial) : undefined;
            if (clock && clock.remainingMs <= 0) {
                state.goalArmed = false;
                state.rejectedGoal = true;
                state.goalCrossing = null;
                announceRejectedGoal({ allowed: false, reason: "el tiempo del partido terminó", field, serial: match?.serial });
                return;
            }
        }
        catch {
            state.goalArmed = false;
            state.rejectedGoal = true;
            state.goalCrossing = null;
            announceRejectedGoal({ allowed: false, reason: "no se pudo verificar el tiempo del partido", field });
            return;
        }
    }
    const handThrow = state.directHandThrow;
    if (handThrow && (!handThrow.team || !scoringTeam || handThrow.team === scoringTeam)) {
        // A keeper's direct hand throw cannot score against the opponents.
        if (strict) {
            let field, serial;
            try {
                if (center) {
                    field = { dimension: ball.dimension.id, x: center.x, y: center.y, z: center.z };
                    serial = readSoccerMatch(field)?.serial;
                }
            }
            catch { /* The general notice still reaches available recipients. */ }
            announceRejectedGoal({ allowed: false, reason: "el lanzamiento directo del portero no es gol", actor: handThrow.playerId, field, serial });
        }
        ball.clearVelocity();
        recordSoccerTouch(state, undefined, "unknown");
        state.directHandThrow = undefined;
        state.possessorId = null;
        state.offside = null;
        state.goalCrossing = null;
        state.freeUntil = system.currentTick + 25;
        state.goalPauseUntil = system.currentTick + 20;
        if (center && crossing.axis === "x") {
            const side = Math.sign(point.x - center.x - 0.5) || 1;
            const restart = { x: center.x + 0.5 + side * (fieldSize(ball.dimension, center).length - 4), y: center.y + 1.32, z: center.z + 0.5 };
            ball.teleport(restart);
            state.previousPosition = restart;
            state.goalArmed = true;
        }
        else
            state.goalArmed = false;
        if (!strict)
            try {
                world.sendMessage("§eEl lanzamiento directo del portero no es gol. §fSaque de meta.");
            }
            catch { }
        return;
    }
    let approvedMatch;
    if (strict) {
        const decision = evaluateSoccerGoal(state, point);
        if (!decision.allowed || !center || crossing.axis !== "x" || !sameSoccerField(decision.field, { dimension: ball.dimension.id, x: center.x, y: center.y, z: center.z })) {
            state.goalArmed = false;
            state.rejectedGoal = true;
            state.goalCrossing = null;
            announceRejectedGoal(!decision.allowed ? decision : { allowed: false, reason: "portería de cancha no verificable", field: decision.field, serial: decision.serial });
            return;
        }
        try {
            approvedMatch = strictSoccerMatches.pointOnce(decision.field, point.x > center.x + 0.5 ? "red" : "blue", soccerGoalOperation(state));
        }
        catch {
            approvedMatch = null;
        }
        if (!approvedMatch) {
            state.goalArmed = false;
            state.rejectedGoal = true;
            state.goalCrossing = null;
            announceRejectedGoal({ allowed: false, reason: "no se pudo confirmar el marcador", field: decision.field, serial: decision.serial });
            return;
        }
    }
    ball.clearVelocity();
    recordSoccerTouch(state, undefined, "unknown");
    state.possessorId = null;
    state.offside = null;
    state.directHandThrow = undefined;
    state.freeUntil = system.currentTick + 80;
    state.goalPauseUntil = state.freeUntil;
    state.goalArmed = false;
    state.goalCrossing = null;
    let score = "", matchScored = false;
    if (center && crossing.axis === "x") {
        const side = Math.sign(point.x - (center.x + 0.5));
        if (side) {
            const team = side > 0 ? "red" : "blue";
            const key = `warland:soccer_${team}_score`;
            const field = { dimension: ball.dimension.id, x: center.x, y: center.y, z: center.z };
            let match;
            try {
                match = strict ? approvedMatch : fieldMatches.point(field, "soccer", team);
            }
            catch (error) {
                console.warn(`[Warland Soccer] Marcador de cancha no disponible: ${error}`);
                score = " §eMarcador de cancha no disponible";
            }
            if (match) {
                matchScored = true;
                score = ` §cRojo ${match.red} §f- §9Azul ${match.blue} §7· cancha X ${center.x}, Z ${center.z}`;
            }
            else if (!score) {
                setScore(key, scoreValue(key) + 1);
                score = ` §cRojo ${scoreValue("warland:soccer_red_score")} §f- §9Azul ${scoreValue("warland:soccer_blue_score")} §7· práctica`;
            }
        }
    }
    const goalMessage = center ? `§6§l¡GOL!§r${score} §eSaque desde el centro en 4 segundos.` : "§6§l¡GOL!§r §eLleva el balón al centro del campo.";
    try {
        if (matchScored)
            for (const player of ball.dimension.getPlayers({ location: p, maxDistance: 48 }))
                player.sendMessage(goalMessage);
        else
            world.sendMessage(goalMessage);
    }
    catch { }
    try {
        ball.dimension.playSound("warland.preview.point", p, { volume: 0.8 });
    }
    catch { }
    for (const player of ball.dimension.getPlayers({ location: p, maxDistance: 48 })) {
        try {
            ActionBar.show(player, center ? "§6§l¡GOL! §r§eSaque en 4 segundos" : "§6§l¡GOL! §r§eLleva el balón al centro");
        }
        catch { }
    }
    if (center)
        system.runTimeout(() => {
            try {
                if (!ball.isValid() || ball.dimension.getBlock(center)?.typeId !== CENTER)
                    return;
                const restart = { x: center.x + 0.5, y: center.y + 1.32, z: center.z + 0.5 };
                ball.teleport(restart);
                ball.clearVelocity();
                state.previousPosition = ball.location;
                state.goalPauseUntil = 0;
                state.freeUntil = system.currentTick + 20;
                state.goalArmed = true;
                state.kickoffReady = true;
                if (matchScored)
                    for (const player of ball.dimension.getPlayers({ location: restart, maxDistance: 48 }))
                        player.sendMessage("§a¡Saque desde el centro!");
                else
                    world.sendMessage("§a¡Saque desde el centro!");
            }
            catch { }
        }, 80);
    return;
}
export function tickOutOfBounds(state) {
    if (system.currentTick < (state.goalPauseUntil ?? 0))
        return;
    const ball = state.entity, p = ball.location;
    const center = nearestCenter(ball.dimension, p);
    if (!center)
        return;
    const dx = p.x - (center.x + 0.5), dz = p.z - (center.z + 0.5);
    const size = fieldSize(ball.dimension, center);
    // A ball is out only when its whole body passes the outer edge of the field.
    const outSide = Math.abs(dz) > size.width + 1.3;
    const outEnd = Math.abs(dx) > size.length + 1.3;
    if (!outSide && !outEnd)
        return;
    const last = state.lastTouchTeam;
    let label, team, restart;
    if (outSide) {
        label = "Saque de banda";
        team = last === "red" ? "blue" : last === "blue" ? "red" : null;
        restart = { x: center.x + 0.5 + Math.max(-size.length + 1, Math.min(size.length - 1, dx)), y: center.y + 1.32, z: center.z + 0.5 + Math.sign(dz) * (size.width - 0.6) };
    }
    else {
        const defender = dx > 0 ? "blue" : "red";
        const corner = last === defender;
        label = corner ? "Córner" : "Saque de meta";
        team = corner ? (defender === "red" ? "blue" : "red") : defender;
        restart = { x: center.x + 0.5 + Math.sign(dx) * (size.length - (corner ? 0.8 : 1.6)), y: center.y + 1.32, z: center.z + 0.5 + (corner ? (Math.sign(dz) || 1) * (size.width - 0.8) : 0) };
    }
    ball.teleport(restart);
    ball.clearVelocity();
    recordSoccerTouch(state, undefined, "unknown");
    state.previousPosition = restart;
    state.goalCrossing = null;
    state.goalArmed = true;
    state.possessorId = null;
    state.offside = null;
    state.directHandThrow = undefined;
    state.freeUntil = system.currentTick + 25;
    state.goalPauseUntil = system.currentTick + 20;
    state.lastTouchTeam = null;
    const recipient = team === "red" ? " §cRojo" : team === "blue" ? " §9Azul" : "";
    try {
        world.sendMessage(`§e${label}${recipient} §7· §fBalón en X ${Math.floor(restart.x)}, Z ${Math.floor(restart.z)}`);
    }
    catch { }
}
system.afterEvents?.scriptEventReceive?.subscribe(event => {
    if (event.id === "warland:register_field") {
        const player = event.sourceEntity;
        if (player?.typeId === "minecraft:player")
            findCenterSpotNearPlayer(player);
        return;
    }
    if (event.id !== "warland:soccer_reset")
        return;
    setScore("warland:soccer_red_score", 0);
    setScore("warland:soccer_blue_score", 0);
    try {
        world.sendMessage("§aFútbol reiniciado: §cRojo 0 §f- §9Azul 0§f.");
    }
    catch { }
});
