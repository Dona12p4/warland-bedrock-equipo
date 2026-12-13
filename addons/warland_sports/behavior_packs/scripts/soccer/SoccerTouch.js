import { system, world } from "@minecraft/server";
import { sameSoccerField } from "../core/SoccerMembership.js";
import { membersOf, membership, readSoccerMatch, soccerDiagnosticEnabled, soccerMembers, soccerRulesEpoch, soccerScoringEnabled } from "../bedrock/SoccerMatchData.js";
import { soccerFieldContext } from "./FieldRegistry.js";
const KEY = "warland:soccer_touch_v1";
const CONTACT_MARGIN = 0.6;
// Calibration values in blocks, including the approximate ball radius.
export const CONTACT_MIN_HEIGHT = -0.3;
export const CONTACT_MAX_HEIGHT = 2.1;
function crossesContactBox(from, to, position, margin) {
    let first = 0, last = 1;
    for (const [axis, min, max] of [
        ["x", position.x - margin, position.x + margin],
        ["y", position.y + CONTACT_MIN_HEIGHT, position.y + CONTACT_MAX_HEIGHT],
        ["z", position.z - margin, position.z + margin]
    ]) {
        const start = from[axis], delta = to[axis] - start;
        if (Math.abs(delta) < 0.000001) {
            if (start < min || start > max)
                return false;
            continue;
        }
        const a = (min - start) / delta, b = (max - start) / delta;
        first = Math.max(first, Math.min(a, b));
        last = Math.min(last, Math.max(a, b));
        if (first > last)
            return false;
    }
    return true;
}
// A script restart invalidates prior touches, including a failed pending write.
const session = `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
const invalid = new Set();
export function recordSoccerTouch(state, actor, kind) {
    if (!soccerScoringEnabled())
        return;
    // A recognized contact can resolve one possible actor, but not several
    // simultaneous candidates. Leave those plays unattributed until a later touch.
    if (actor && state.uncertainContactTick === system.currentTick &&
        (state.uncertainContacts?.length !== 1 || state.uncertainContacts[0] !== actor.id)) {
        actor = undefined;
        kind = "unknown";
    }
    if (actor?.typeId === "minecraft:player" && state.directHandThrow?.playerId !== actor.id)
        state.directHandThrow = undefined;
    const ball = state.entity;
    invalid.add(ball.id);
    state.lastTrackedTouchTick = system.currentTick;
    state.lastTrackedActorId = actor?.typeId === "minecraft:player" ? actor.id : undefined;
    try {
        const touch = { version: 1, session, epoch: soccerRulesEpoch(), kind, actor: actor?.typeId === "minecraft:player" ? actor.id : undefined };
        const ctx = soccerFieldContext(ball.dimension, ball.location);
        if (touch.actor && ctx.kind === "field") {
            const match = readSoccerMatch(ctx.field), member = membership(actor);
            if (match?.status === "active" && member && member.serial === match.serial && sameSoccerField(member.field, ctx.field)) {
                touch.field = ctx.field;
                touch.serial = member.serial;
                touch.revision = member.revision;
                touch.team = member.team;
            }
        }
        const raw = JSON.stringify(touch);
        if (ball.getDynamicProperty(KEY) !== raw)
            ball.setDynamicProperty(KEY, raw);
        if (ball.getDynamicProperty(KEY) !== raw)
            throw Error("Huella no confirmada");
        invalid.delete(ball.id);
        if (actor)
            state.uncertainDetail = undefined;
    }
    catch { /* Keep invalid until a verified subsequent touch. */ }
}
/** Restore the previous touch only for a single, verified non-contact nutmeg. */
export function restoreNutmegTouch(state, rival) {
    if (!soccerScoringEnabled())
        return;
    if (state.uncertainContactTick !== system.currentTick)
        return;
    if (state.uncertainContacts?.length !== 1 || state.uncertainContacts[0] !== rival.id || !state.uncertainPreviousTouch)
        return;
    try {
        const previous = JSON.parse(state.uncertainPreviousTouch);
        if (previous.version !== 1 || previous.session !== session || previous.epoch !== soccerRulesEpoch() || !previous.actor)
            return;
        state.entity.setDynamicProperty(KEY, state.uncertainPreviousTouch);
        if (state.entity.getDynamicProperty(KEY) !== state.uncertainPreviousTouch)
            throw Error("Huella no confirmada");
        invalid.delete(state.entity.id);
        state.lastTrackedActorId = previous.actor;
        state.uncertainDetail = undefined;
    }
    catch {
        invalid.add(state.entity.id);
    }
}
export function evaluateSoccerGoal(state, position = state.entity.location) {
    const ball = state.entity;
    let field, serial;
    try {
        const ctx = soccerFieldContext(ball.dimension, position);
        if (ctx.kind !== "field")
            return { allowed: false, reason: ctx.kind === "none" ? "práctica sin partido" : "cancha ambigua o no disponible" };
        field = ctx.field;
        const match = readSoccerMatch(field);
        if (!match || match.status !== "active")
            return { allowed: false, reason: "práctica sin partido", field };
        serial = match.serial;
        if (invalid.has(ball.id))
            return { allowed: false, reason: "autoría no disponible", field, serial };
        const raw = ball.getDynamicProperty(KEY);
        if (typeof raw !== "string")
            return { allowed: false, reason: "autoría desconocida", field, serial };
        const touch = JSON.parse(raw);
        if (!touch || touch.version !== 1 || touch.session !== session || touch.epoch !== soccerRulesEpoch())
            return { allowed: false, reason: "autoría desconocida o anterior a la recarga", field, serial };
        if (!touch.actor)
            return { allowed: false, reason: touch.kind === "dummy" ? "contacto de dummy" : "autoría desconocida", field, serial, detail: state.uncertainDetail };
        if (!touch.field || !sameSoccerField(field, touch.field) || touch.serial !== serial)
            return { allowed: false, reason: "el último jugador no pertenece a este partido", actor: touch.actor, field, serial };
        const member = soccerMembers.get(touch.actor);
        if (!member || member.serial !== serial || !sameSoccerField(member.field, field) || member.revision !== touch.revision || member.team !== touch.team)
            return { allowed: false, reason: "la afiliación o el equipo cambiaron", actor: touch.actor, field, serial };
        return { allowed: true, field, serial };
    }
    catch {
        return { allowed: false, reason: "no se pudo verificar la autoría o el partido", field, serial };
    }
}
export function soccerGoalOperation(state) { return `${session}:${state.entity.id}:${system.currentTick}`; }
/** Reject possible unobserved contacts; proximity alone never grants authorship. */
export function invalidateUncertainContact(state, actors, to = state.entity.location, incoming) {
    if (!soccerScoringEnabled())
        return;
    try {
        const from = state.previousPosition;
        const margin = CONTACT_MARGIN;
        const dx = to.x - from.x, dz = to.z - from.z, length = dx * dx + dz * dz;
        const previous = state.previousVelocity;
        // Compare engine samples before this tick's rolling, curve and wall response.
        const velocityChange = previous && incoming
            ? Math.hypot(previous.x - incoming.x, previous.z - incoming.z) : undefined;
        const stable = velocityChange !== undefined && velocityChange <= 0.04 + 0.12 * Math.hypot(previous.x, previous.z);
        const possible = actors.flatMap(actor => {
            if (actor.id === state.lastTrackedActorId || actor.id === state.possessorId)
                return [];
            const p = actor.location;
            if (!crossesContactBox(from, to, p, margin))
                return [];
            const t = length > 0.0001 ? Math.max(0, Math.min(1, ((p.x - from.x) * dx + (p.z - from.z) * dz) / length)) : 1;
            const distance = Math.hypot(from.x + dx * t - p.x, from.z + dz * t - p.z);
            // A diagonal can clip a square corner while still clearing 0.60
            // radially. Keep the known touch if both engine samples agree.
            if (distance > margin && stable)
                return [];
            return [{ actor, distance }];
        });
        if (possible.length) {
            state.uncertainPreviousTouch = undefined;
            if (!invalid.has(state.entity.id)) {
                const previous = state.entity.getDynamicProperty(KEY);
                if (typeof previous === "string")
                    state.uncertainPreviousTouch = previous;
            }
            state.uncertainDetail = possible.map(({ actor, distance }) => `${actor.typeId} (${actor.id}), distancia horizontal ${distance.toFixed(2)} bloques`).join("; ") + `; barrido de caja ±${margin.toFixed(2)}, cambio de velocidad horizontal ${velocityChange?.toFixed(2) ?? "sin muestra"}; tramo X/Z ${from.x.toFixed(2)}/${from.z.toFixed(2)} → ${to.x.toFixed(2)}/${to.z.toFixed(2)}`;
            state.uncertainContactTick = system.currentTick;
            state.uncertainContacts = possible.map(({ actor }) => actor.id);
            recordSoccerTouch(state, undefined, possible.some(({ actor }) => actor.typeId.startsWith("warland:test_dummy")) ? "dummy" : "unknown");
        }
    }
    catch {
        recordSoccerTouch(state, undefined, "unknown");
    }
}
export function announceRejectedGoal(result) {
    const ids = new Set();
    if (result.actor)
        ids.add(result.actor);
    if (result.field && result.serial) {
        try {
            for (const m of membersOf(result.field, result.serial))
                ids.add(m.id);
        }
        catch { }
    }
    let notified = 0;
    for (const player of world.getAllPlayers()) {
        try {
            if (ids.has(player.id) || soccerDiagnosticEnabled(player)) {
                const message = result.reason === "el último jugador no pertenece a este partido" && player.id === result.actor
                    ? "§eJugada de práctica: no estás unido a este partido; el marcador no cambia."
                    : result.reason === "no se pudo confirmar el marcador"
                        ? "§eNo se pudo confirmar el marcador. Revisa el resultado antes de continuar."
                        : `§eJugada sin punto: ${result.reason}. El marcador no cambia.`;
                player.sendMessage(message);
                notified++;
                if (result.detail && soccerDiagnosticEnabled(player))
                    player.sendMessage(`§7[Fútbol] Posible contacto: ${result.detail}. Motivo: ${result.reason}.`);
            }
        }
        catch { }
    }
    if (!notified) {
        try {
            world.sendMessage(result.reason === "no se pudo confirmar el marcador" ? "§eNo se pudo confirmar el marcador. Revisa el resultado antes de continuar." : `§eJugada sin punto: ${result.reason}. El marcador no cambia.`);
        }
        catch { }
        console.warn(`[Warland Soccer] Jugada sin punto: ${result.reason}`);
    }
}
// Do not clear failed-write entries on entityRemove: that event also fires on
// chunk unload, and the entity may reload with its previous persisted touch.
// A confirmed later touch clears the entry; script reload changes the session.
