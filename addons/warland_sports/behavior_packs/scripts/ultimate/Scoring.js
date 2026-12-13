import { ultimateByFieldEnabled, ultimateModeGeneration } from "./UltimateMode.js";
import { ActionBar } from "../core/ActionBar.js";
import { world, system } from "@minecraft/server";
import { teamOf } from "../core/Teams.js";
import { sportsWorldState as state } from "../bedrock/WorldStateAdapter.js";
// The football penalty areas become Ultimate end zones. Their boundary lines do
// not count: the receiver's whole footprint must be inside an interior tile.
const END_ZONE = new Set([
    "warland:penalty_area_block", "warland:goal_area_block", "warland:penalty_spot_block"
]);
const CENTER = "warland:center_spot_block";
const pending = new Map();
let globalGeneration;
function syncGlobalPending() {
    const generation = ultimateModeGeneration();
    if (globalGeneration !== generation) {
        globalGeneration = generation;
        pending.clear();
    }
}
const centerCache = new Map();
function scoreValue(key) { return state.number(key); }
function setScore(key, value) { state.set(key, value); }
function pullTeam() {
    const team = state.string("warland:ultimate_pull_team");
    return team === "red" || team === "blue" ? team : null;
}
function setPullTeam(team) {
    state.set("warland:ultimate_pull_team", team ?? "");
}
/** Current global score and ends, without creating or changing a match. */
export function ultimateStatus() {
    return { red: scoreValue("warland:ultimate_red_score"), blue: scoreValue("warland:ultimate_blue_score"),
        practice: scoreValue("warland:ultimate_practice_score"), redPositive: scoreValue("warland:ultimate_red_positive") !== -1, pull: pullTeam() };
}
function attackEnd(team) {
    return (team === "red") === ultimateStatus().redPositive ? "este (+X)" : "oeste (-X)";
}
/** A drop leaves the disc available to be picked up; no team is assigned. */
export function onDiscLanded(_flight, dimension, location) {
    try {
        for (const player of dimension.getPlayers({ location, maxDistance: 24 })) {
            try {
                player.sendMessage(`§eDisco en el suelo §7· §fX ${Math.floor(location.x)}, Z ${Math.floor(location.z)}. Recógelo para continuar.`);
            }
            catch { }
        }
    }
    catch { }
}
function floorY(player) { return Math.floor(player.location.y - 0.42); }
function endZoneSide(player, needSide) {
    const p = player.location, y = floorY(player);
    for (const dx of [-0.27, 0.27])
        for (const dz of [-0.27, 0.27]) {
            const block = player.dimension.getBlock({ x: Math.floor(p.x + dx), y, z: Math.floor(p.z + dz) });
            if (!block || !END_ZONE.has(block.typeId))
                return { inside: false, side: 0 };
        }
    const center = needSide ? findCenter(player) : null;
    return { inside: true, side: center ? Math.sign(p.x - (center.x + 0.5)) : 0 };
}
function findCenter(player) {
    const dim = player.dimension, p = player.location, y = floorY(player);
    const cached = centerCache.get(dim.id);
    if (cached && dim.getBlock(cached)?.typeId === CENTER && Math.abs(p.x - cached.x) <= 35 && Math.abs(p.z - cached.z) <= 22)
        return cached;
    // /function warland_sports/build_field places a center block without a
    // playerPlaceBlock event. Search only when somebody actually catches a pass.
    for (let dx = -32; dx <= 32; dx++)
        for (let dz = -18; dz <= 18; dz++) {
            const pos = { x: Math.floor(p.x) + dx, y, z: Math.floor(p.z) + dz };
            if (dim.getBlock(pos)?.typeId === CENTER) {
                centerCache.set(dim.id, pos);
                return pos;
            }
        }
    return null;
}
function stillHasDisc(player, color) {
    const item = color === "blue" ? "warland:frisbee" : `warland:frisbee_${color}`;
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory)
        return false;
    for (let i = 0; i < inventory.size; i++)
        if (inventory.getItem(i)?.typeId === item)
            return true;
    return false;
}
function award(catchData) {
    const { player, team, color } = catchData;
    try {
        if (!player.isValid() || (catchData.airborne && !stillHasDisc(player, color)))
            return false;
        const zone = endZoneSide(player, !!team);
        if (!zone.inside)
            return false;
        if (team) {
            if (!zone.side) {
                player.sendMessage("§eUltimate: no se encontró el centro de la cancha; no se pudo determinar tu zona de ataque.");
                return false;
            }
            const attacksPositive = scoreValue("warland:ultimate_red_positive") !== -1;
            if (zone.side !== (team === "red" ? (attacksPositive ? 1 : -1) : (attacksPositive ? -1 : 1))) {
                player.sendMessage(`§eUltimate: esta es tu zona de defensa. Tu equipo ataca al ${attackEnd(team)}.`);
                return false;
            }
            const key = `warland:ultimate_${team}_score`;
            setScore(key, scoreValue(key) + 1);
            setScore("warland:ultimate_red_positive", attacksPositive ? -1 : 1);
            setPullTeam(team);
            world.sendMessage(`§6§l¡PUNTO ULTIMATE!§r §f${player.name} · ${team === "red" ? "§cRojo" : "§9Azul"}§f | §c${scoreValue("warland:ultimate_red_score")} §f- §9${scoreValue("warland:ultimate_blue_score")} §7· Cambian de lado. §cRojo §fataca al ${attackEnd("red")}; §9Azul §fal ${attackEnd("blue")}. Quien anotó saca al rival.`);
        }
        else {
            const score = scoreValue("warland:ultimate_practice_score") + 1;
            setScore("warland:ultimate_practice_score", score);
            world.sendMessage(`§6§l¡PUNTO ULTIMATE!§r §f${player.name} atrapó un pase en la zona de anotación. §7Práctica: ${score}`);
        }
        try {
            player.dimension.playSound("warland.preview.point", player.location, { volume: 0.8 });
        }
        catch { }
        try {
            for (const nearby of player.dimension.getPlayers({ location: player.location, maxDistance: 40 })) {
                try {
                    ActionBar.show(nearby, "§6§l¡PUNTO! §r§eRecepción en zona de anotación");
                }
                catch { }
            }
        }
        catch { }
        return true;
    }
    catch {
        return false;
    }
}
export function onFlyingCatch(flight, catcher) {
    if (ultimateByFieldEnabled())
        return false;
    syncGlobalPending();
    const catcherTeam = teamOf(catcher);
    const pull = pullTeam();
    if (pull) {
        if (catcherTeam && catcherTeam !== pull) {
            setPullTeam(null);
            try {
                world.sendMessage("§bSaque de Ultimate recibido: §fla jugada continúa.");
            }
            catch { }
        }
        else {
            try {
                catcher.sendMessage("§eUltimate: el saque debe recibirlo o recogerlo el equipo contrario antes de poder anotar.");
            }
            catch { }
        }
        return false;
    }
    if (catcherTeam) {
        const label = catcherTeam === "red" ? "§cRojo" : "§9Azul";
        try {
            ActionBar.show(catcher, `§a¡Recepción! ${label} §f· Ataca al ${attackEnd(catcherTeam)}`);
        }
        catch { }
    }
    if (flight.bounced)
        return false; // A wall rebound is not a legal completed pass.
    if (flight.owner === catcher.id)
        return false; // A self-catch is not a legal goal.
    if (flight.team !== catcherTeam) {
        if (flight.team && catcherTeam) {
            const team = catcherTeam === "red" ? "§cRojo" : "§9Azul";
            try {
                ActionBar.show(catcher, `§e¡Intercepción! ${team} §f· Ataca al ${attackEnd(catcherTeam)}`);
            }
            catch { }
        }
        return false; // Interceptions transfer possession.
    }
    const data = { player: catcher, team: catcherTeam, color: flight.color, airborne: catcher.isOnGround === false, until: system.currentTick + 20 };
    if (data.airborne) {
        pending.set(catcher.id, data);
        return false;
    }
    return award(data);
}
export function onDiscPickedUp(player) {
    if (ultimateByFieldEnabled())
        return;
    const pull = pullTeam();
    const team = teamOf(player);
    if (pull && team && team !== pull) {
        setPullTeam(null);
        try {
            world.sendMessage("§bSaque de Ultimate recuperado: §fla jugada continúa.");
        }
        catch { }
    }
}
export function tickPendingScores() {
    syncGlobalPending();
    if (ultimateByFieldEnabled())
        return;
    for (const [id, data] of pending) {
        try {
            if (!data.player.isValid() || system.currentTick > data.until) {
                pending.delete(id);
                continue;
            }
            if (data.player.isOnGround === false)
                continue;
            pending.delete(id);
            award(data);
        }
        catch {
            pending.delete(id);
        }
    }
}
system.afterEvents?.scriptEventReceive?.subscribe(event => {
    if (event.id !== "warland:ultimate_reset")
        return;
    if (ultimateByFieldEnabled()) {
        const message = "§eUltimate por cancha: el reinicio global está bloqueado. Gestiona cada partido desde su ficha.";
        try {
            if (event.sourceEntity?.typeId === "minecraft:player")
                event.sourceEntity.sendMessage(message);
            else
                world.sendMessage(message);
        }
        catch {
            console.warn(message);
        }
        return;
    }
    pending.clear();
    setScore("warland:ultimate_red_score", 0);
    setScore("warland:ultimate_blue_score", 0);
    setScore("warland:ultimate_practice_score", 0);
    setScore("warland:ultimate_red_positive", 1);
    setPullTeam(null);
    try {
        world.sendMessage("§bUltimate reiniciado: §cRojo 0 §f- §9Azul 0§f. Rojo ataca hacia X positivo.");
    }
    catch { }
});
