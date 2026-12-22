import { world } from "@minecraft/server";
import { sameMatchField } from "../core/MatchContracts.js";
import { registeredSoccerFields } from "../soccer/FieldRegistry.js";
import { joinUltimateField, readUltimateFieldMatch, startUltimateField, ultimateCourtAvailable, ultimateDiagnostic, ultimateMember, ultimateMembers } from "../ultimate/UltimateFieldData.js";
import { finishUltimateField } from "../ultimate/UltimateFieldPlay.js";
import { ultimateModeGeneration, ultimateByFieldEnabled } from "../ultimate/UltimateMode.js";
import { clearFieldPivot } from "../ultimate/UltimateFieldPivot.js";
import { fieldDirection, fieldReference, saveFieldReference, sameField } from "./FieldReference.js";
import { back, cancel, choose, confirm, coordinates, teamLabel } from "./SportsForm.js";
function canApply(player, generation) {
    if (!player.isValid)
        return false;
    if (ultimateByFieldEnabled() && generation === ultimateModeGeneration())
        return true;
    player.sendMessage("§eEl modo cambió. Abre el menú de Ultimate de nuevo.");
    return false;
}
async function chooseTeam(player, field, serial, generation, started) {
    const previous = ultimateMember(player);
    const same = previous?.serial === serial && sameMatchField(previous.field, field);
    const choice = await choose(player, started ? "Ultimate iniciado · unirme" : "Equipo de Ultimate en esta cancha", `${coordinates(field)} · ${field.dimension}\nEl equipo global de práctica queda igual.`, [
        ["red", same ? "Cambiar a Rojo" : "Unirme como Rojo", "team_red"],
        ["blue", same ? "Cambiar a Azul" : "Unirme como Azul", "team_blue"],
        ["back", "Ahora no", "cancel"]
    ]);
    if (choice !== "red" && choice !== "blue")
        return choice;
    if (!canApply(player, generation))
        return "back";
    if (same && previous.team === choice) {
        player.sendMessage(`§aYa juegas con ${teamLabel(choice)}.`);
        return "back";
    }
    if (previous && !same) {
        const decision = await confirm(player, "Cambiar de partido de Ultimate", "Saldrás de tu otro partido de Ultimate.", "Confirmar cambio");
        if (decision !== "confirm")
            return decision;
    }
    if (!canApply(player, generation))
        return "back";
    if (ultimateMember(player)?.revision !== previous?.revision)
        throw Error("Tu afiliación cambió. Abre la ficha de nuevo.");
    const member = joinUltimateField(player, field, serial, choice);
    clearFieldPivot(player);
    player.sendMessage(`§aUltimate · participas en el equipo ${teamLabel(member.team)}.`);
    ultimateDiagnostic(`Alta de ${player.name} · ${teamLabel(member.team)} · ${coordinates(field)} · partido ${serial}`);
    return "back";
}
async function showRoster(player, field, serial, generation) {
    let page = 0;
    while (canApply(player, generation)) {
        const members = ultimateMembers.list(field, serial).sort((a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name));
        const online = new Set(world.getAllPlayers().map(p => p.id));
        const pages = Math.max(1, Math.ceil(members.length / 10));
        page = Math.min(page, pages - 1);
        const lines = members.slice(page * 10, page * 10 + 10).map(m => `${teamLabel(m.team)} · ${m.name}${online.has(m.id) ? "" : " (desconectado)"}`);
        const actions = [];
        if (page > 0)
            actions.push(["previous", "Página anterior", "previous"]);
        if (page + 1 < pages)
            actions.push(["next", "Página siguiente", "next"]);
        const choice = await choose(player, "Jugadores de Ultimate", `${lines.join("\n") || "Nadie se ha unido."}\n\nPágina ${page + 1}/${pages}`, [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        page += choice === "previous" ? -1 : 1;
    }
    return "back";
}
export async function showUltimateFieldDetails(player, field) {
    const generation = ultimateModeGeneration();
    while (canApply(player, generation)) {
        const match = readUltimateFieldMatch(field), member = ultimateMember(player);
        const active = match?.status === "active";
        const joined = active && member?.serial === match.serial && sameMatchField(member.field, field);
        const dim = world.getDimension(field.dimension);
        const verified = ultimateCourtAvailable(dim, field);
        const summary = match ? `Rojo ${match.red} – ${match.blue} Azul` : "";
        const target = match?.objective == null ? "Sin límite" : `A ${match.objective} puntos`;
        const attacks = match ? `Rojo ataca a ${match.redPositive ? "+X" : "−X"} · Azul a ${match.redPositive ? "−X" : "+X"}` : "";
        const pull = match?.pull ? `\nSaca ${teamLabel(match.pull)} · recibe ${teamLabel(match.pull === "red" ? "blue" : "red")}` : "";
        const actions = [];
        if (active) {
            if (verified)
                actions.push(["join", joined ? "Cambiar de equipo" : "Unirme", joined ? "change_team" : "join"]);
            actions.push(["roster", "Ver jugadores", "players"]);
            if (joined)
                actions.push(["leave", "Salir del partido", "leave"]);
        }
        else if (verified)
            actions.push(["start", "Crear partido", "create"]);
        const ref = { dimension: field.dimension, center: { x: field.x, y: field.y, z: field.z } };
        if (verified && !sameField(fieldReference(player), ref))
            actions.push(["save", "Guardar cancha", "save_field"]);
        actions.push(["chat", "Enviar ruta al chat", "chat_route"]);
        if (active)
            actions.push(["finish", "Finalizar para todos", "finish"]);
        const choice = await choose(player, "Cancha de Ultimate", [
            match ? `${active ? "En juego" : "Finalizado"} · ${summary} · ${target}` : "Sin partido",
            joined ? `Juegas con ${teamLabel(member.team)}` : "Sin participación en esta cancha",
            match ? `${attacks}${pull}` : "",
            `${coordinates(field)} · ${field.dimension}`, verified ? "" : "Centro o zonas sin comprobar, o cancha solapada."
        ].filter(Boolean).join("\n"), [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        if (!canApply(player, generation))
            return "back";
        try {
            const currentMatch = () => readUltimateFieldMatch(field);
            const unchanged = () => currentMatch()?.serial === match?.serial && currentMatch()?.status === match?.status;
            if (choice === "start") {
                const option = await choose(player, "Puntos objetivo", "Elige el objetivo de Ultimate.", [
                    ["10", "10 puntos", "target_10"], ["5", "5 puntos", "target_5"], ["15", "15 puntos", "target_15"],
                    ["unlimited", "Sin límite", "target_unlimited"], cancel
                ]);
                if (option === "close")
                    return "close";
                if (option === "back" || !canApply(player, generation))
                    continue;
                if (!unchanged())
                    throw Error("El partido cambió. Revisa la ficha.");
                const started = startUltimateField(field, option === "unlimited" ? null : Number(option));
                if (!started)
                    throw Error("Ya hay un partido activo.");
                if (await chooseTeam(player, field, started.serial, generation, true) === "close")
                    return "close";
            }
            else if (choice === "join" && active) {
                if (await chooseTeam(player, field, match.serial, generation, false) === "close")
                    return "close";
            }
            else if (choice === "leave" && joined) {
                const answer = await confirm(player, "Salir del partido de Ultimate", "Sale tu jugador. El partido continúa.", "Confirmar mi salida");
                if (answer === "close")
                    return "close";
                if (answer !== "confirm" || !canApply(player, generation))
                    continue;
                if (ultimateMember(player)?.revision !== member.revision)
                    throw Error("Tu participación cambió.");
                ultimateMembers.leave(player.id);
                clearFieldPivot(player);
                player.sendMessage("§aSaliste del partido de Ultimate.");
            }
            else if (choice === "roster" && active) {
                if (await showRoster(player, field, match.serial, generation) === "close")
                    return "close";
            }
            else if (choice === "finish" && active) {
                const answer = await confirm(player, "Finalizar para todos · Ultimate", `${coordinates(field)} · ${field.dimension}\n${summary}\nSe cierra el partido de esta cancha para todos y se conserva el resultado.`, "Confirmar finalización");
                if (answer === "close")
                    return "close";
                if (answer !== "confirm" || !canApply(player, generation))
                    continue;
                if (!unchanged())
                    throw Error("El partido cambió o ya terminó.");
                const latest = currentMatch();
                if (latest?.red !== match.red || latest?.blue !== match.blue) {
                    player.sendMessage("§eEl tanteo cambió. Revisa el nuevo resultado antes de finalizar.");
                    continue;
                }
                if (!finishUltimateField({ field, serial: match.serial }))
                    throw Error("El partido cambió o ya terminó.");
                if (!joined)
                    player.sendMessage("§aPartido finalizado. Consulta el resultado en la ficha.");
            }
            else if (choice === "save") {
                if (!ultimateCourtAvailable(dim, field) || !saveFieldReference(player, ref))
                    throw Error("No se pudo guardar la cancha.");
                player.sendMessage("§aCancha guardada.");
            }
            else if (choice === "chat") {
                player.sendMessage(`§aUltimate · ${coordinates(field)}. ${fieldDirection(ref, player.dimension.id, player.location)}`);
            }
        }
        catch (error) {
            player.sendMessage(`§eUltimate: ${error instanceof Error ? error.message : "No se pudo confirmar la operación."}`);
        }
    }
    return "back";
}
export async function showUltimateFields(player) {
    const generation = ultimateModeGeneration();
    let page = 0;
    while (canApply(player, generation)) {
        const dim = player.dimension;
        // Se oculta una cancha concreta de la dimensión warland:el_pasado.
        const fields = registeredSoccerFields(dim, player.location)
            .filter(({ center }) => dim.id !== "warland:el_pasado" || center.x !== 9288 || center.z !== 8200);
        const pages = Math.max(1, Math.ceil(fields.length / 5));
        page = Math.min(page, pages - 1);
        const visible = fields.slice(page * 5, page * 5 + 5);
        const actions = visible.map(({ center, status, distance }, i) => {
            const field = { dimension: dim.id, ...center };
            const match = readUltimateFieldMatch(field);
            const state = status === "available" && ultimateCourtAvailable(dim, field)
                ? match?.status === "active" ? "En juego" : match ? "Finalizado" : "Sin partido"
                : status === "missing" ? "Centro retirado" : "Sin comprobar";
            return [String(i), `A ${Math.round(distance)} bloques · ${state}\n${coordinates(center)}`, "field"];
        });
        if (page > 0)
            actions.push(["previous", "Página anterior", "previous"]);
        if (page + 1 < pages)
            actions.push(["next", "Página siguiente", "next"]);
        const choice = await choose(player, "Buscar partido de Ultimate", fields.length ? `Página ${page + 1}/${pages} · ${dim.id}` : "Aún no hay centros registrados en esta dimensión. Registra el centro de una cancha.", [...actions, back]);
        if (choice === "back" || choice === "close")
            return choice;
        if (!canApply(player, generation))
            return "back";
        if (choice === "previous")
            page--;
        else if (choice === "next")
            page++;
        else {
            const entry = visible[Number(choice)];
            if (entry && await showUltimateFieldDetails(player, { dimension: dim.id, ...entry.center }) === "close")
                return "close";
        }
    }
    return "back";
}
export async function showMyUltimateField(player) {
    const member = ultimateMember(player);
    return member ? showUltimateFieldDetails(player, member.field) : showUltimateFields(player);
}
