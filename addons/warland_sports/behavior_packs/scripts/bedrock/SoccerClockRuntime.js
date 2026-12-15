import { tickPlayers } from "./TickPlayers.js";
import { system, world } from "@minecraft/server";
import { SoccerClockStore } from "../core/SoccerClock.js";
import { membership, soccerDiagnostic, soccerMembers, soccerTeamsEnabled, strictSoccerMatches } from "./SoccerMatchData.js";
import { ActionBar } from "../core/ActionBar.js";
import { hasSelectedDisc } from "../ultimate/DiscHolder.js";
const CLOCKS = "warland:soccer_clocks_v1";
const SWITCH = "warland:soccer_clock_enabled_v1";
const FORCE_SOCCER_CLOCK = true;
export const soccerClocks = new SoccerClockStore({
    read() {
        const value = world.getDynamicProperty(CLOCKS);
        if (value === undefined)
            return undefined;
        if (typeof value !== "string")
            throw Error("Registro de relojes incompatible");
        return value;
    },
    write(value) {
        world.setDynamicProperty(CLOCKS, value);
        if (world.getDynamicProperty(CLOCKS) !== value)
            throw Error("Relojes no confirmados");
    }
});
export function soccerClockEnabled() {
    const value = world.getDynamicProperty(SWITCH);
    if (value === undefined)
        return true;
    if (typeof value !== "boolean")
        throw Error("Interruptor de reloj incompatible");
    return FORCE_SOCCER_CLOCK || value;
}
export function setSoccerClockEnabled(value) {
    // Account for elapsed time under the old setting before changing it.
    tickSoccerClocks();
    world.setDynamicProperty(SWITCH, value);
    if (world.getDynamicProperty(SWITCH) !== value)
        throw Error("Interruptor no confirmado");
    lastTime = Date.now();
    lastTick = system.currentTick;
}
export function prepareSoccerClock(field, serial, minutes) {
    if (minutes !== null)
        soccerClocks.set({ field, serial, remainingMs: minutes * 60000 });
}
let lastTime = Date.now();
let lastTick = system.currentTick;
const CHECKPOINT_TICKS = 20;
const MS_PER_TICK = 50;
const CLOCK_JUMP_TOLERANCE_MS = 2000;
export function tickSoccerClocks() {
    const now = Date.now();
    const tick = system.currentTick;
    const wallElapsed = now - lastTime;
    const tickElapsed = Math.max(0, tick - lastTick) * MS_PER_TICK;
    // Date.now drives the clock. Bound large discontinuities with simulation time.
    const elapsed = wallElapsed < 0 || Math.abs(wallElapsed - tickElapsed) >= CLOCK_JUMP_TOLERANCE_MS
        ? tickElapsed : wallElapsed;
    if (!soccerClockEnabled()) {
        lastTime = now;
        lastTick = tick;
        return;
    }
    const clocks = soccerClocks.advance(elapsed);
    lastTime = now;
    lastTick = tick;
    for (const clock of clocks) {
        const match = strictSoccerMatches.read(clock.field, "soccer");
        if (!match || match.serial !== clock.serial || (match.status !== "active" && clock.remainingMs > 0)) {
            soccerClocks.remove(clock.field, clock.serial);
            continue;
        }
        if (clock.remainingMs > 0)
            continue;
        const finished = match.status === "finished" ? match : strictSoccerMatches.finish(clock.field, "soccer");
        if (!finished || finished.serial !== clock.serial)
            continue;
        try {
            soccerMembers.releaseFinished(clock.field, clock.serial);
        }
        catch {
            console.warn("[Warland Soccer] Limpieza de miembros pendiente");
        }
        const message = `§6Partido finalizado · X ${clock.field.x}, Z ${clock.field.z} · §cRojo ${finished.red} §f- §9Azul ${finished.blue}`;
        world.sendMessage(message);
        soccerDiagnostic(`Tiempo agotado · partido ${clock.serial} · ${clock.field.dimension} X ${clock.field.x}, Z ${clock.field.z}.`);
        soccerClocks.remove(clock.field, clock.serial);
    }
    showSoccerScores();
}
export function soccerScoreText(player) {
    if (hasSelectedDisc(player))
        return undefined;
    const member = membership(player);
    if (!member || player.dimension.id !== member.field.dimension)
        return undefined;
    const f = member.field, p = player.location;
    if (player.dimension.getBlock(f)?.typeId !== "warland:center_spot_block")
        return undefined;
    const marker = player.dimension.getBlock({ x: f.x + 30, y: f.y, z: f.z });
    if (!marker)
        return undefined;
    const length = marker.typeId === "warland:goal_line_block" ? 30 : 15;
    const width = length === 30 ? 18 : 9;
    if (Math.abs(p.x - f.x - 0.5) > length + 2 || Math.abs(p.z - f.z - 0.5) > width + 2 || p.y < f.y || p.y > f.y + 5)
        return undefined;
    const match = strictSoccerMatches.read(f, "soccer");
    if (!match || match.status !== "active" || match.serial !== member.serial)
        return undefined;
    const clock = soccerClocks.get(f, member.serial);
    const seconds = clock ? Math.ceil(clock.remainingMs / 1000) : null;
    const time = seconds === null ? "Sin límite" : `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    return `§cRojo ${match.red} §f- §9${match.blue} Azul §7· §f${time}`;
}
export function showSoccerScores() {
    if (!soccerClockEnabled() || !soccerTeamsEnabled())
        return;
    for (const player of tickPlayers()) {
        try {
            const text = soccerScoreText(player);
            if (text !== undefined)
                ActionBar.showScore(player, text);
        }
        catch (error) {
            console.warn(`[Warland Soccer] Marcador no disponible: ${error}`);
        }
    }
}
system.runInterval(() => {
    try {
        tickSoccerClocks();
    }
    catch (error) {
        console.warn(`[Warland Soccer] Reloj no confirmado: ${error}`);
    }
}, CHECKPOINT_TICKS);
