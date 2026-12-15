import { showFirstSteps, showSoundSamples } from "./SportsHelp.js";
import { system, world, CommandPermissionLevel, CustomCommandStatus, Player } from "@minecraft/server";
import { teamOf } from "../core/Teams.js";
import { registeredSoccerFields, soccerFieldAvailability } from "../soccer/FieldRegistry.js";
import { ultimateByFieldEnabled, ultimateModeGeneration, setUltimateByField } from "../ultimate/UltimateMode.js";
import { ultimateDiagnosticEnabled, setUltimateDiagnostic, ultimateMember } from "../ultimate/UltimateFieldData.js";
import { ultimateStatus } from "../ultimate/Scoring.js";
import { ultimateMatchId, inUltimateMatch, startUltimateMatch, endUltimateMatch, setUltimateParticipation } from "../ultimate/UltimateMatch.js";
import { clearUltimatePivot, establishUltimatePivot } from "../ultimate/UltimateMovement.js";
import { hasAnyDisc } from "../ultimate/DiscHolder.js";
import { showUltimateFields, showMyUltimateField } from "./UltimateFieldMenu.js";
import { sportsWorldState } from "./WorldStateAdapter.js";
import { closestDummy, configureNearbyDummy, createDummy, dummyReceiverEnabled, dummyTestsEnabled, removeLoadedDummies, setDummyTestsEnabled, toggleDummyReceiver } from "./TestDummyTools.js";
import { fieldReference, saveFieldReference, sameField, fieldDirection } from "./FieldReference.js";
import { fieldMatches } from "./FieldMatches.js";
import { joinSoccer, membersOf, membership, soccerDiagnostic, soccerDiagnosticEnabled, soccerMembers, soccerTeamsEnabled, setSoccerDiagnostic, strictSoccerMatches } from "./SoccerMatchData.js";
import { sameSoccerField } from "../core/SoccerMembership.js";
import { prepareSoccerClock, soccerClockEnabled, soccerClocks } from "./SoccerClockRuntime.js";
import { back, cancel, choose, confirm, coordinates, teamLabel } from "./SportsForm.js";
const openPlayers = new Set();
const nameOf = (sport) => sport === "soccer" ? "Fútbol" : "Ultimate Frisbee";
const soccerStore = () => soccerTeamsEnabled() ? strictSoccerMatches : fieldMatches;
async function chooseGlobalTeam(player, scope) {
    const generation = ultimateModeGeneration();
    const choice = await choose(player, scope === "world" ? "Equipo mundial" : "Equipo global de práctica", `Equipo actual: ${teamLabel(teamOf(player))}\nSe aplica a la práctica y al partido mundial de Ultimate cuando ese modo está activo. Cada partido por cancha tiene su propio equipo. En el estadio, el color se ve en tu camiseta si tienes el torso libre.`, [
        ["red", "Elegir Rojo", "team_red"], ["blue", "Elegir Azul", "team_blue"], ["neutral", "Quitar equipo global", "team_neutral"], back
    ]);
    if (choice === "close" || choice === "back")
        return choice;
    if (generation !== ultimateModeGeneration())
        return "back";
    const chosen = choice === "neutral" ? null : `warland_${choice}`;
    if (chosen)
        player.addTag(chosen);
    if (chosen !== "warland_red")
        player.removeTag("warland_red");
    if (chosen !== "warland_blue")
        player.removeTag("warland_blue");
    player.sendMessage(`§aEquipo global: ${teamLabel(choice === "neutral" ? null : choice)}.`);
    return "back";
}
async function showPractice(player, sport) {
    while (player.isValid) {
        const soccer = sport === "soccer";
        const tasks = soccer
            ? [["player", "Jugador de campo", "field_player"], ["keeper", "Portero", "keeper"]]
            : [["controls", "Controles de Ultimate", "controls"]];
        const practiceScore = soccer
            ? `Histórico global de fútbol · Rojo ${sportsWorldState.number("warland:soccer_red_score")} – ${sportsWorldState.number("warland:soccer_blue_score")} Azul.`
            : `Práctica mundial de Ultimate · ${ultimateStatus().practice} puntos.`;
        const choice = await choose(player, `Práctica y controles · ${nameOf(sport)}`, `${practiceScore}\nLos partidos por cancha llevan su propio marcador. Elige aquí el color global de práctica.\n\nDash en práctica y partidos: desde el suelo, pulsa salto, suelta y pulsa de nuevo mirando hacia donde quieras ir. Úsalo sin posesión. Recuperación: 2,3 s.`, [...tasks, ["team", "Equipo global de práctica", "global_team"], back]);
        if (choice === "back" || choice === "close")
            return choice;
        if (choice === "team") {
            if (await chooseGlobalTeam(player, "practice") === "close")
                return "close";
            continue;
        }
        const [title, body] = choice === "player"
            ? ["Jugador de campo", "Selecciona la bota y camina hacia el balón para conducirlo. Acércate para disputar la posesión. Mantén Usar y suelta para chutar. Gira la cámara al cargar para dar efecto."]
            : choice === "keeper"
                ? ["Portero", "Equipa los guantes en la mano secundaria. En tu área, mira al suelo para colocar el balón o al frente para sacar. Mantén Usar y suelta para elegir la fuerza. El saque directo con la mano a la meta rival no suma."]
                : ["Controles de Ultimate", "Mantén Usar y suelta para lanzar. Gira la cámara para dar efecto. Agáchate para lanzar alto. Recibe el pase de un compañero dentro de la zona de ataque para anotar."];
        if (await choose(player, title, body, [back]) === "close")
            return "close";
    }
    return "close";
}
function fieldStatus(status) {
    return status === "available" ? "Centro disponible" : status === "missing" ? "Centro retirado" : "Centro sin comprobar; la zona puede estar descargada";
}
async function showFieldReference(player, search) {
    while (player.isValid) {
        const ref = fieldReference(player);
        if (!ref) {
            const choice = await choose(player, "Cancha guardada", "Aún no tienes una cancha guardada. Puedes guardarla desde su ficha.", [
                ["search", "Buscar cancha", "search_field"], back
            ]);
            if (choice !== "search")
                return choice;
            if (await search() === "close")
                return "close";
            continue;
        }
        const sameDimension = ref.dimension === player.dimension.id;
        const entry = sameDimension ? registeredSoccerFields(player.dimension, player.location).find(field => sameField(ref, { dimension: ref.dimension, center: field.center })) : undefined;
        const direction = () => fieldDirection(ref, player.dimension.id, player.location);
        const choice = await choose(player, "Cancha guardada", `${coordinates(ref.center)} · ${ref.dimension}\n${sameDimension ? fieldStatus(entry?.status) : "Otra dimensión."}\n${direction()}`, [
            ["chat", "Enviar ruta al chat", "chat_route"], ["remove", "Quitar cancha guardada", "remove_field"], back
        ]);
        if (choice === "close" || choice === "back")
            return choice;
        if (!sameField(fieldReference(player), ref)) {
            player.sendMessage("§eLa cancha guardada cambió.");
            continue;
        }
        if (choice === "chat")
            player.sendMessage(`§aCancha · ${coordinates(ref.center)} · ${ref.dimension}\n${direction()}`);
        else
            player.sendMessage(saveFieldReference(player, null) ? "§aCancha guardada eliminada." : "§cNo se pudo quitar la cancha guardada.");
    }
    return "close";
}
async function showWorldOrientation(player) {
    const generation = ultimateModeGeneration();
    const directions = () => {
        const status = ultimateStatus(), team = teamOf(player);
        const red = status.redPositive ? "este (+X)" : "oeste (−X)", blue = status.redPositive ? "oeste (−X)" : "este (+X)";
        return `Rojo ataca al ${red}. Azul ataca al ${blue}.${team ? ` Tu equipo ataca al ${team === "red" ? red : blue}.` : ""}`;
    };
    const choice = await choose(player, "Zonas de ataque · Ultimate mundial", `${directions()}\nLa dirección cambia después de un punto.`, [["chat", "Enviar dirección al chat", "chat_orientation"], back]);
    if (choice === "chat" && generation === ultimateModeGeneration())
        player.sendMessage(`§bUltimate · ${directions()}`);
    return choice === "close" ? "close" : "back";
}
async function showWorldPlayers(player) {
    let page = 0;
    while (player.isValid && !ultimateByFieldEnabled()) {
        const members = world.getAllPlayers().filter(inUltimateMatch).map(p => `${teamLabel(teamOf(p))} · ${p.name}`).sort();
        const pages = Math.max(1, Math.ceil(members.length / 10));
        page = Math.min(page, pages - 1);
        const choice = await choose(player, "Jugadores del partido mundial", `${members.slice(page * 10, page * 10 + 10).join("\n") || "Nadie conectado."}\nPágina ${page + 1}/${pages}`, navigation(page, pages));
        if (choice === "back" || choice === "close")
            return choice;
        page += choice === "previous" ? -1 : 1;
    }
    return "back";
}
async function showWorldMatch(player) {
    const generation = ultimateModeGeneration();
    while (player.isValid && !ultimateByFieldEnabled() && generation === ultimateModeGeneration()) {
        const serial = ultimateMatchId(), active = serial !== 0, joined = inUltimateMatch(player);
        const status = ultimateStatus();
        const summary = `Rojo ${status.red} – ${status.blue} Azul`;
        const actions = active
            ? [joined ? ["participation", "Ver mi participación", "participation"] : ["join", "Unirme", "join"], ["roster", "Ver jugadores", "players"]]
            : [["join", "Abrir y unirme", "create_join"]];
        actions.push(["team", "Elegir equipo mundial", "world_team"]);
        if (active)
            actions.push(["finish", "Finalizar para todos", "finish"]);
        const choice = await choose(player, "Partido mundial de Ultimate", `${active ? "Abierto" : "Cerrado"} · ${summary}\n${joined ? `Participas · ${teamLabel(teamOf(player))}` : "Estás en práctica"}${status.pull ? `\nSaque pendiente: ${teamLabel(status.pull)}` : ""}\nMarcador compartido en todo el mundo.`, [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        const current = () => !ultimateByFieldEnabled() && ultimateModeGeneration() === generation && ultimateMatchId() === serial;
        if (!current())
            continue;
        if (choice === "team") {
            if (await chooseGlobalTeam(player, "world") === "close")
                return "close";
            continue;
        }
        if (choice === "roster") {
            if (await showWorldPlayers(player) === "close")
                return "close";
            continue;
        }
        if (choice === "participation") {
            const decision = await choose(player, "Mi participación · Ultimate mundial", `Equipo mundial: ${teamLabel(teamOf(player))}.\n${summary}`, [
                ["leave", "Salir del partido", "leave"], back
            ]);
            if (decision === "close")
                return "close";
            if (decision === "leave" && current() && inUltimateMatch(player)) {
                const answer = await confirm(player, "Salir del partido mundial", "Sale tu jugador. La sesión mundial continúa.", "Confirmar mi salida");
                if (answer === "close")
                    return "close";
                if (answer === "confirm" && current() && inUltimateMatch(player) && setUltimateParticipation(player, false)) {
                    clearUltimatePivot(player);
                    player.sendMessage("§aSaliste del partido; ahora estás en práctica.");
                }
            }
            continue;
        }
        if (choice === "finish") {
            const answer = await confirm(player, "Finalizar para todos · Ultimate mundial", `${summary}\nSe cierra la sesión mundial para todos. Se conserva el marcador.`, "Confirmar finalización");
            if (answer === "close")
                return "close";
            if (answer !== "confirm" || !current() || joined !== inUltimateMatch(player))
                continue;
            const latest = ultimateStatus();
            if (latest.red !== status.red || latest.blue !== status.blue) {
                player.sendMessage("§eEl tanteo cambió. Revisa el nuevo resultado antes de finalizar.");
                continue;
            }
            endUltimateMatch();
            clearUltimatePivot(player);
        }
        else if (choice === "join" && (active || startUltimateMatch()) && setUltimateParticipation(player, true)) {
            clearUltimatePivot(player);
            if (hasAnyDisc(player))
                establishUltimatePivot(player);
            player.sendMessage("§aTe uniste al partido mundial.");
        }
        else
            player.sendMessage("§eNo se pudo cambiar tu participación. Revisa el estado del partido.");
    }
    return "back";
}
function navigation(page, pages) {
    const actions = [];
    if (page > 0)
        actions.push(["previous", "Página anterior", "previous"]);
    if (page + 1 < pages)
        actions.push(["next", "Página siguiente", "next"]);
    return [...actions, back];
}
async function showSoccerFields(player, orientation = false) {
    let page = 0;
    const generation = ultimateModeGeneration();
    while (player.isValid) {
        if (orientation && (generation !== ultimateModeGeneration() || ultimateByFieldEnabled()))
            return "back";
        // Se ocultan canchas concretas de la dimensión warland:el_pasado (salvo en el modo de orientación para (9544,8200)).
        const dim = player.dimension, fields = registeredSoccerFields(dim, player.location)
            .filter(({ center }) => dim.id !== "warland:el_pasado" || center.x !== 9544 || center.z !== 8200 || orientation);
        const pages = Math.max(1, Math.ceil(fields.length / 5));
        page = Math.min(page, pages - 1);
        const visible = fields.slice(page * 5, page * 5 + 5);
        const buttons = visible.map(({ center, status, distance }, i) => {
            const field = { dimension: dim.id, ...center };
            const match = orientation ? null : soccerStore().read(field, "soccer");
            const state = status === "available" && soccerFieldAvailability(dim, field) === "available"
                ? orientation ? "Centro disponible" : match?.status === "active" ? "En juego" : match ? "Finalizado" : "Sin partido"
                : fieldStatus(status === "available" ? "unknown" : status);
            return [String(i), `A ${Math.round(distance)} bloques · ${state}\n${coordinates(center)}`, "field"];
        });
        const choice = await choose(player, orientation ? "Canchas para orientarte" : "Buscar partido de fútbol", fields.length ? `Página ${page + 1}/${pages} · ${dim.id}` : "Aún no hay centros registrados en esta dimensión. Coloca un balón quieto sobre el centro para registrarla.", [...buttons, ...navigation(page, pages)]);
        if (choice === "back" || choice === "close")
            return choice;
        if (orientation && (generation !== ultimateModeGeneration() || ultimateByFieldEnabled()))
            return "back";
        if (choice === "previous")
            page--;
        else if (choice === "next")
            page++;
        else {
            const entry = visible[Number(choice)];
            if (entry && await showFieldDetails(player, dim.id, entry.center, orientation) === "close")
                return "close";
        }
    }
    return "close";
}
async function showSoccerPlayers(player, field, serial) {
    let page = 0;
    while (player.isValid) {
        const members = membersOf(field, serial).sort((a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name));
        const online = new Set(world.getAllPlayers().map(p => p.id));
        const pages = Math.max(1, Math.ceil(members.length / 10));
        page = Math.min(page, pages - 1);
        const lines = members.slice(page * 10, page * 10 + 10).map(m => `${teamLabel(m.team)} · ${m.name}${online.has(m.id) ? "" : " (desconectado)"}`);
        const choice = await choose(player, "Jugadores del partido", `${coordinates(field)} · ${field.dimension}\n${lines.join("\n") || "Aún no hay jugadores unidos."}\nPágina ${page + 1}/${pages}`, navigation(page, pages));
        if (choice === "back" || choice === "close")
            return choice;
        page += choice === "previous" ? -1 : 1;
    }
    return "close";
}
async function chooseSoccerTeam(player, field, serial, started = false) {
    const previous = membership(player);
    const same = previous?.serial === serial && sameSoccerField(previous.field, field);
    const choice = await choose(player, started ? "Partido iniciado · unirme" : "Equipo de fútbol en esta cancha", `${coordinates(field)} · ${field.dimension}\nTu equipo global y el de Ultimate quedan igual.`, [
        ["red", same ? "Cambiar a Rojo" : "Unirme como Rojo", "team_red"],
        ["blue", same ? "Cambiar a Azul" : "Unirme como Azul", "team_blue"],
        ["back", "No ahora", "cancel"]
    ]);
    if (choice === "close" || choice === "back")
        return choice;
    if (same && previous.team === choice) {
        player.sendMessage(`§aYa juegas con ${teamLabel(choice)}.`);
        return "back";
    }
    if (previous && !same) {
        const answer = await confirm(player, "Cambiar de partido", `Saldrás de tu otro partido de fútbol para jugar como ${teamLabel(choice)}.`, "Confirmar cambio");
        if (answer !== "confirm")
            return answer;
    }
    if (!soccerTeamsEnabled() || soccerFieldAvailability(world.getDimension(field.dimension), field) !== "available")
        throw Error("Cancha no disponible.");
    if (previous?.revision !== membership(player)?.revision)
        throw Error("Tu participación cambió. Abre de nuevo la ficha.");
    const member = joinSoccer(player, field, serial, choice);
    const details = same && previous.team !== choice ? ` (antes ${teamLabel(previous.team)})` : "";
    player.sendMessage(`§aFútbol · Juegas con ${teamLabel(choice)}${details}.`);
    soccerDiagnostic(`${player.name} · ${coordinates(field)} · partido ${member.serial} · ${teamLabel(choice)}.`);
    return "back";
}
function soccerTime(field, serial) {
    try {
        const clock = soccerClocks.get(field, serial);
        if (!clock)
            return "Sin límite";
        const seconds = Math.ceil(clock.remainingMs / 1000);
        return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    }
    catch {
        return "Tiempo no disponible";
    }
}
async function showFieldDetails(player, dimensionId, center, orientation = false) {
    const field = { x: center.x, y: center.y, z: center.z, dimension: dimensionId };
    const ref = { dimension: dimensionId, center: { x: center.x, y: center.y, z: center.z } };
    const generation = ultimateModeGeneration();
    while (player.isValid) {
        if (orientation && (generation !== ultimateModeGeneration() || ultimateByFieldEnabled()))
            return "back";
        const mode = soccerTeamsEnabled(), store = soccerStore();
        const entry = dimensionId === player.dimension.id
            ? registeredSoccerFields(player.dimension, player.location).find(f => sameField(ref, { dimension: dimensionId, center: f.center })) : undefined;
        const available = !!entry && entry.status === "available" && soccerFieldAvailability(player.dimension, field) === "available";
        const match = orientation ? null : store.read(field, "soccer"), active = match?.status === "active";
        const mine = mode && !orientation ? membership(player) : null;
        const joined = active && mine?.serial === match.serial && sameSoccerField(mine.field, field);
        const status = dimensionId !== player.dimension.id ? "Estás en otra dimensión." : fieldStatus(entry?.status);
        const result = match ? `Rojo ${match.red} – ${match.blue} Azul` : "";
        const time = active && soccerClockEnabled() ? ` · ${soccerTime(field, match.serial)}` : "";
        const actions = [];
        if (!orientation && active) {
            if (available && mode)
                actions.push(["join", joined ? "Cambiar de equipo" : "Unirme", joined ? "change_team" : "join"]);
            if (mode)
                actions.push(["roster", "Ver jugadores", "players"]);
            if (joined)
                actions.push(["leave", "Salir del partido", "leave"]);
        }
        else if (!orientation && available)
            actions.push(["start", "Crear partido", "create"]);
        if (entry && entry.status !== "missing" && !sameField(fieldReference(player), ref))
            actions.push(["save", "Guardar cancha", "save_field"]);
        actions.push(["chat", "Enviar ruta al chat", "chat_route"]);
        if (active)
            actions.push(["finish", "Finalizar para todos", "finish"]);
        const choice = await choose(player, orientation ? "Ubicación de cancha" : "Cancha de fútbol", [
            orientation ? "Ubicación personal para Ultimate mundial" : match ? `${active ? "En juego" : "Finalizado"} · ${result}${time}` : "Sin partido",
            joined ? `Juegas con ${teamLabel(mine.team)}` : active && mode ? "Sin participación en esta cancha" : "",
            `${coordinates(center)} · ${dimensionId}`, status, entry?.status === "available" && !available ? "Disponibilidad de juego sin comprobar." : ""
        ].filter(Boolean).join("\n"), [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        if (mode !== soccerTeamsEnabled() || (orientation && generation !== ultimateModeGeneration()))
            return "back";
        try {
            const sameMatch = () => {
                const latest = store.read(field, "soccer");
                return latest?.serial === match?.serial && latest?.status === match?.status;
            };
            if (choice === "chat")
                player.sendMessage(`§aCancha · ${coordinates(center)} · ${dimensionId}. ${fieldDirection(ref, player.dimension.id, player.location)}`);
            else if (choice === "save") {
                const latest = player.dimension.id === dimensionId && registeredSoccerFields(player.dimension, player.location)
                    .find(f => sameField(ref, { dimension: dimensionId, center: f.center }));
                if (!latest || latest.status === "missing")
                    throw Error("El bloque central ya no está disponible en el registro.");
                if (!saveFieldReference(player, ref))
                    throw Error("No se pudo guardar la cancha.");
                player.sendMessage("§aCancha guardada.");
            }
            else if (choice === "join" && active) {
                if (await chooseSoccerTeam(player, field, match.serial) === "close")
                    return "close";
            }
            else if (choice === "roster" && active) {
                if (await showSoccerPlayers(player, field, match.serial) === "close")
                    return "close";
            }
            else if (choice === "leave" && joined) {
                const answer = await confirm(player, "Salir del partido de fútbol", "Sale tu jugador. El partido continúa.", "Confirmar mi salida");
                if (answer === "close")
                    return "close";
                if (answer !== "confirm")
                    continue;
                if (!soccerTeamsEnabled() || !sameMatch() || membership(player)?.revision !== mine.revision)
                    throw Error("Tu participación cambió.");
                if (soccerMembers.leave(player.id)) {
                    player.sendMessage("§aSaliste del partido de fútbol.");
                    soccerDiagnostic(`${player.name} salió · ${coordinates(field)} · partido ${mine.serial}.`);
                }
            }
            else if (choice === "finish" && active) {
                const answer = await confirm(player, "Finalizar para todos · Fútbol", `${coordinates(field)} · ${dimensionId}\n${result}\nSe cierra el partido de esta cancha para todos y se conserva el resultado.`, "Confirmar finalización");
                if (answer === "close")
                    return "close";
                if (answer !== "confirm")
                    continue;
                if (mode !== soccerTeamsEnabled() || !sameMatch())
                    throw Error("El partido cambió. Reabre la ficha.");
                const latest = store.read(field, "soccer");
                if (latest?.red !== match.red || latest?.blue !== match.blue) {
                    player.sendMessage("§eEl tanteo cambió. Revisa el nuevo resultado antes de finalizar.");
                    continue;
                }
                const ended = store.finish(field, "soccer");
                if (ended) {
                    if (mode)
                        try {
                            soccerMembers.releaseFinished(field, ended.serial);
                        }
                        catch {
                            console.warn("[Warland Soccer] Limpieza pendiente.");
                        }
                    player.sendMessage(`§aPartido finalizado · Rojo ${ended.red} – ${ended.blue} Azul.`);
                    if (mode)
                        soccerDiagnostic(`${player.name} finalizó · ${coordinates(field)} · partido ${ended.serial}.`);
                }
            }
            else if (choice === "start") {
                const clock = soccerClockEnabled();
                const option = clock ? await choose(player, "Duración del partido", "El marcador comienza en cero.", [
                    ["10", "10 minutos", "clock_10"], ["1", "1 minuto · prueba", "clock_1"], ["5", "5 minutos", "clock_5"],
                    ["15", "15 minutos", "clock_15"], ["20", "20 minutos", "clock_20"], ["unlimited", "Sin límite", "clock_unlimited"], cancel
                ]) : "unlimited";
                if (option === "close")
                    return "close";
                if (option === "back")
                    continue;
                if (mode !== soccerTeamsEnabled() || clock !== soccerClockEnabled() || !sameMatch() ||
                    player.dimension.id !== dimensionId || soccerFieldAvailability(player.dimension, field) !== "available")
                    throw Error("El partido o la cancha cambió. Reabre la ficha.");
                const serial = (match?.serial ?? 0) + 1;
                const minutes = option === "unlimited" ? null : Number(option);
                if (clock)
                    prepareSoccerClock(field, serial, minutes);
                let started;
                try {
                    started = store.start(field, "soccer");
                }
                catch (error) {
                    if (clock && minutes !== null)
                        soccerClocks.remove(field, serial);
                    throw error;
                }
                if (!started && clock && minutes !== null)
                    soccerClocks.remove(field, serial);
                if (started && mode && await chooseSoccerTeam(player, field, started.serial, true) === "close")
                    return "close";
            }
        }
        catch (error) {
            player.sendMessage(`§eFútbol: ${error instanceof Error ? error.message : "No se pudo confirmar la operación."}`);
        }
    }
    return "close";
}
async function showSport(player, sport) {
    while (player.isValid) {
        const ultimate = sport === "ultimate", worldMode = ultimate && !ultimateByFieldEnabled();
        const search = () => ultimate && !worldMode ? showUltimateFields(player) : showSoccerFields(player, worldMode);
        const mine = worldMode ? inUltimateMatch(player) : ultimate ? ultimateMember(player) : soccerTeamsEnabled() ? membership(player) : null;
        const actions = worldMode
            ? [["world", "Partido mundial", "world_match"], ["orientation", "Zonas de ataque", "direction"], ["search", "Canchas para orientarte", "orientation_fields"]]
            : mine ? [["mine", "Mi partido", "my_match"], ["search", "Buscar partido", "search"]]
                : [["search", "Buscar partido", "search"]];
        actions.push(["reference", "Cancha guardada", "saved_field"], ["practice", "Práctica y controles", "practice"]);
        const choice = await choose(player, nameOf(sport), worldMode ? "Sesión y equipo mundiales." : mine && typeof mine === "object" ? `Juegas con ${teamLabel(mine.team)} en tu cancha.` : "Elige una cancha para unirte a un partido.", [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        if (ultimate && worldMode === ultimateByFieldEnabled())
            continue;
        let outcome = "back";
        if (choice === "search")
            outcome = await search();
        else if (choice === "world")
            outcome = await showWorldMatch(player);
        else if (choice === "orientation")
            outcome = await showWorldOrientation(player);
        else if (choice === "reference")
            outcome = await showFieldReference(player, search);
        else if (choice === "practice")
            outcome = await showPractice(player, sport);
        else if (choice === "mine") {
            if (ultimate)
                outcome = await showMyUltimateField(player);
            else {
                const current = membership(player);
                outcome = current ? await showFieldDetails(player, current.field.dimension, current.field) : await search();
            }
        }
        if (outcome === "close")
            return "close";
    }
    return "close";
}
async function showDummyTools(player) {
    while (player.isValid) {
        const enabled = dummyTestsEnabled();
        const choice = await choose(player, "Dummies", `Dummies de prueba ${enabled ? "activados" : "desactivados"}. Pueden simular jugadas sin unirse a partidos.`, [
            ["create", "Crear dummy", "dummy_add"], ["configure", "Configurar dummy cercano", "dummy_configure"],
            ["toggle", enabled ? "Desactivar dummies de prueba" : "Activar dummies de prueba", enabled ? "dummy_off" : "dummy_on"],
            ["delete", "Eliminar dummies disponibles", "dummy_delete"], back
        ]);
        if (choice === "back" || choice === "close")
            return choice;
        if (choice === "create") {
            const team = await choose(player, "Crear dummy", "Elige su uniforme.", [
                ["red", "Crear dummy rojo", "dummy_red"], ["blue", "Crear dummy azul", "dummy_blue"], ["neutral", "Crear dummy neutro", "dummy_neutral"], cancel
            ]);
            if (team === "close")
                return "close";
            if (team !== "back")
                player.sendMessage(createDummy(player, team) ? "§aDummy creado junto a ti." : "§cNo se pudo crear el dummy. Comprueba el espacio.");
        }
        else if (choice === "configure") {
            const dummy = closestDummy(player);
            const receiver = !!dummy && dummyReceiverEnabled(dummy);
            const options = dummy ? [
                ["still", "Quedarse quieto", "dummy_still"], ["follow", "Seguirme", "dummy_follow"], ["patrol", "Patrullar", "dummy_patrol"],
                ["receiver", receiver ? "Desactivar receptor" : "Activar receptor", receiver ? "receiver_off" : "receiver_on"]
            ] : [];
            const option = await choose(player, "Configurar dummy cercano", dummy ? "Mantente a menos de 4 bloques del dummy seleccionado." : "Acércate a menos de 4 bloques de un dummy.", [...options, back]);
            if (option === "close")
                return "close";
            if (option === "receiver") {
                if (dummy && dummyReceiverEnabled(dummy) !== receiver)
                    player.sendMessage("§eEl estado del receptor cambió.");
                else {
                    const state = toggleDummyReceiver(player, dummy);
                    player.sendMessage(state === null ? "§eAcércate al dummy y vuelve a intentarlo." : `§aReceptor ${state ? "activado" : "desactivado"}.`);
                }
            }
            else if (option !== "back")
                player.sendMessage(configureNearbyDummy(player, option, dummy) ? "§aConfiguración aplicada." : "§eAcércate al dummy y vuelve a intentarlo.");
        }
        else if (choice === "toggle" && enabled === dummyTestsEnabled()) {
            setDummyTestsEnabled(!enabled);
            player.sendMessage(`§bDummies de prueba ${enabled ? "desactivados" : "activados"}.`);
        }
        else if (choice === "delete") {
            const answer = await confirm(player, "Eliminar dummies", "Se eliminarán los dummies disponibles. Los de zonas descargadas pueden permanecer.", "Confirmar eliminación");
            if (answer === "close")
                return "close";
            if (answer === "confirm") {
                const result = removeLoadedDummies();
                player.sendMessage(`§eDummies eliminados: ${result.removed}. Fallos: ${result.failed}.`);
            }
        }
    }
    return "close";
}
async function showDiagnostics(player) {
    while (player.isValid) {
        const soccer = soccerDiagnosticEnabled(player), byField = ultimateByFieldEnabled(), ultimate = byField && ultimateDiagnosticEnabled(player);
        const actions = [["soccer", `Fútbol: ${soccer ? "activado" : "desactivado"}`, soccer ? "diag_soccer_on" : "diag_soccer_off"]];
        if (byField)
            actions.push(["ultimate", `Ultimate: ${ultimate ? "activado" : "desactivado"}`, ultimate ? "diag_ultimate_on" : "diag_ultimate_off"]);
        const choice = await choose(player, "Diagnósticos", "Los mensajes de diagnóstico son personales.", [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        try {
            if (choice === "soccer" && soccer === soccerDiagnosticEnabled(player))
                setSoccerDiagnostic(player, !soccer);
            if (choice === "ultimate" && ultimateByFieldEnabled() && ultimate === ultimateDiagnosticEnabled(player))
                setUltimateDiagnostic(player, !ultimate);
        }
        catch {
            player.sendMessage("§eNo se pudo cambiar el diagnóstico.");
        }
    }
    return "close";
}
async function showUltimateMode(player) {
    while (player.isValid) {
        const active = ultimateByFieldEnabled(), generation = ultimateModeGeneration(), worldSerial = active ? 0 : ultimateMatchId();
        const choice = await choose(player, "Modo de Ultimate", active ? "Modo actual: por cancha." : "Modo actual: mundial.", [
            ["change", active ? "Volver a Ultimate mundial" : "Activar Ultimate por cancha", active ? "mode_world" : "mode_field"], back
        ]);
        if (choice !== "change")
            return choice;
        const text = active ? "Los partidos por cancha quedan guardados. Puedes abrir otra sesión mundial."
            : `${worldSerial ? "La sesión mundial se cerrará. " : ""}Se conserva el marcador histórico. Los jugadores deberán unirse de nuevo.`;
        const answer = await confirm(player, "Cambiar modo de Ultimate", text, "Confirmar cambio de modo");
        if (answer === "close")
            return "close";
        if (answer !== "confirm")
            continue;
        if (generation !== ultimateModeGeneration() || active !== ultimateByFieldEnabled() || (!active && ultimateMatchId() !== worldSerial)) {
            player.sendMessage("§eEl modo o la sesión mundial cambió. Revisa el estado.");
            continue;
        }
        try {
            const closed = setUltimateByField(!active);
            const message = active ? "§aUltimate mundial disponible. Los partidos por cancha quedaron guardados."
                : `§aUltimate por cancha activado. ${closed ? "Sesión mundial cerrada. " : ""}Únanse desde la ficha de su cancha.`;
            if (active)
                player.sendMessage(message);
            else
                try {
                    world.sendMessage(message);
                }
                catch {
                    player.sendMessage(message);
                }
        }
        catch (error) {
            player.sendMessage(`§eUltimate: ${error instanceof Error ? error.message : "No se confirmó el cambio de modo."}`);
        }
    }
    return "close";
}
async function showTestTools(player) {
    while (player.isValid) {
        const choice = await choose(player, "Herramientas de prueba", "", [
            ["dummy", "Dummies", "dummies"], ["diagnostics", "Diagnósticos", "diagnostics"], ["mode", "Modo de Ultimate", "modes"], ["samples", "Muestras de sonido", "sound_samples"], ["close", "Cerrar", "close"]
        ]);
        if (choice === "back" || choice === "close")
            return;
        if (choice === "samples") {
            if (await showSoundSamples(player) === "close")
                return;
            continue;
        }
        const outcome = await (choice === "dummy" ? showDummyTools(player) : choice === "diagnostics" ? showDiagnostics(player) : showUltimateMode(player));
        if (outcome === "close")
            return;
    }
}
async function withMenu(player, open) {
    if (openPlayers.has(player.id))
        return;
    openPlayers.add(player.id);
    try {
        await open();
    }
    catch (error) {
        console.warn(`[Warland Sports] Menú: ${error}`);
        try {
            if (player.isValid)
                player.sendMessage("§eNo se pudo abrir el menú. Cierra el chat u otra pantalla y vuelve a intentarlo.");
        }
        catch { }
    }
    finally {
        openPlayers.delete(player.id);
    }
}
export async function openSportsMenu(player, sport) {
    await withMenu(player, async () => {
        if (sport === "soccer" || sport === "ultimate") {
            await showSport(player, sport);
            return;
        }
        while (player.isValid) {
            const choice = await choose(player, "Warland Sports", "", [
                ["soccer", "Fútbol", "soccer"], ["ultimate", "Ultimate Frisbee", "ultimate"], ["guide", "Primeros pasos", "first_steps"], ["close", "Cerrar", "close"]
            ]);
            if (choice === "back" || choice === "close")
                return;
            const outcome = choice === "guide"
                ? await showFirstSteps(player, ultimateByFieldEnabled, soccerTeamsEnabled)
                : await showSport(player, choice);
            if (outcome === "close")
                return;
        }
    });
}
export async function openDevelopmentTools(player) {
    if (!(player.playerPermissionLevel >= 2))
        return; // Solo operadores.
    await withMenu(player, () => showTestTools(player));
}
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (itemStack.typeId === "warland:sports_menu")
        void openSportsMenu(source);
    else if (itemStack.typeId === "warland:development_tools")
        void openDevelopmentTools(source);
});
system.afterEvents.scriptEventReceive.subscribe(event => {
    if (event.id === "warland:menu" && event.sourceEntity?.typeId === "minecraft:player")
        void openSportsMenu(event.sourceEntity);
});
// Acceso a deportes sin depender del objeto ni de permisos de operador.
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand({
        name: "warland:deportes", description: "Abrir Fútbol y Ultimate Frisbee",
        permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false
    }, origin => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player))
            return { status: CustomCommandStatus.Failure };
        system.run(() => { if (player.isValid)
            void openSportsMenu(player); });
        return { status: CustomCommandStatus.Success };
    });
});
