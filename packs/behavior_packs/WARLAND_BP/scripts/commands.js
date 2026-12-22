import { operator } from './operators.js';
import { world, system, Player, GameMode, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { W3 } from './warland3/domain.js';
import { teamFor, plotZones, sameChunk, leaveTeam, releaseZone, acceptInvite } from "./core.js";
import { registerAction, performAction } from './actions.js';
import { validateTeamName, teamNameKey } from './team-style.js';
import { createTerritorySelector } from './territory-selector.js';
export function registerCommands(ctx) {
    const selector = createTerritorySelector(ctx);
    const { teams, records, recordFor, persistTeam, message, audit } = ctx;
    function ownTeam(p) { const t = teamFor(teams, recordFor(p).id); if (!t)
        throw new Error("Crea un equipo con /warland:crear Nombre o acepta una invitación."); return t; }
    function leader(p) { const t = ownTeam(p); if (t.owner !== recordFor(p).id)
        throw new Error("Solo el líder puede hacer esto."); return t; }
    system.beforeEvents.startup.subscribe(({ customCommandRegistry: registry }) => {
        const register = (name, description, action, param) => {
            registerAction(name, (p, arg) => { if (!ctx.ready())
                throw Error('WARLAND está iniciando.'); action(p, arg); });
            registry.registerCommand({ name: `warland:${name}`, description, permissionLevel: CommandPermissionLevel.Any, cheatsRequired: false,
                ...(param ? { mandatoryParameters: [{ name: param, type: CustomCommandParamType.String }] } : {}) }, (origin, arg) => {
                if (!(origin.sourceEntity instanceof Player))
                    return { status: CustomCommandStatus.Failure, message: "Este comando requiere un jugador." };
                const p = origin.sourceEntity;
                system.run(() => { try {
                    performAction(name, p, arg);
                }
                catch (e) {
                    message(p, `§c${e instanceof Error ? e.message : String(e)}`);
                } });
                return { status: CustomCommandStatus.Success };
            });
        };
        register("ayuda", "Ver comandos de WARLAND", p => message(p, "Menú: /warland:menu\n/warland:stats · /warland:misiones · /warland:temporada\nEquipo: /warland:equipo · /warland:crear Nombre · /warland:invitar Gamertag · /warland:aceptar Equipo\nTerrenos: /warland:reclamar · /warland:liberar · /warland:salir"));
        register("stats", "Ver estadísticas y Warcoins", p => {
            const r = recordFor(p);
            message(p, `${r.coins} Warcoins · ${Math.floor(r.playMs / 60000)} min · Próxima moneda: ${Math.ceil((W3.timeRewardMs - r.playMs % W3.timeRewardMs) / 60000)} min.\nMuertes: ${r.deaths} · Bajas: ${r.kills} · Mobs: ${r.mobs}\nBloques survival: ${r.broken} rotos / ${r.placed} colocados.`);
        });
        register("modo", "Administradores: creativo o survival", (p, mode) => {
            if (!operator(p))
                throw new Error("Solo administradores autorizados.");
            if (mode !== "creativo" && mode !== "survival")
                throw new Error("Usa /warland:modo creativo|survival.");
            p.setGameMode(mode === "creativo" ? GameMode.Creative : GameMode.Survival);
            message(p, `Modo: ${mode}.`);
            audit("gamemode", p.name, mode);
        }, "modo");
        register("crear", "Crear equipo, incluso personal", (p, name) => {
            const r = recordFor(p);
            if (teamFor(teams, r.id))
                throw new Error("Ya tienes equipo.");
            name = validateTeamName(name);
            if (teams.some(t => teamNameKey(t.name) === teamNameKey(name)))
                throw new Error("Ese nombre ya existe.");
            const t = { id: `${Date.now()}_${r.id}`, name, owner: r.id, members: [r.id], claims: [], invites: {} };
            teams.push(t);
            persistTeam(t);
            audit("team_create", p.name, name);
            message(p, `Equipo ${name}§r creado.`);
        }, "nombre");
        register("invitar", "Invitar a jugador conectado", (p, name) => {
            const t = leader(p);
            const target = world.getAllPlayers().find(q => q.name.toLowerCase() === name?.toLowerCase());
            if (!target)
                throw new Error("Jugador sin conexión.");
            const r = recordFor(target);
            if (teamFor(teams, r.id))
                throw new Error("Ese jugador ya tiene equipo.");
            t.invites[r.id] = Date.now() + 10 * 60000;
            persistTeam(t);
            message(target, `${p.name} te invita a ${t.name}§r (10 min). Acepta en Bitácora > Equipos.`, 'important');
            message(p, "Invitación enviada.");
        }, "jugador");
        register("aceptar", "Aceptar invitación", (p, name) => {
            // UI actions pass the original record. Commands still accept a typed team name.
            const t = typeof name === 'object' ? teams.find(t => t === name)
                : teams.find(t => teamNameKey(t.name) === teamNameKey(name ?? ''));
            if (!t)
                throw new Error("Equipo inexistente.");
            acceptInvite(teams, t, recordFor(p).id, Date.now());
            persistTeam(t);
            audit("team_join", p.name, t.name);
            message(p, `Te uniste a ${t.name}§r. Acceso a sus terrenos activo.`);
        }, "equipo");
        register("salir", "Salir del equipo y liberar tu parcela", (p, expected) => {
            const t = ownTeam(p);
            if (expected !== undefined && expected !== t.id) throw Error('Tu equipo cambió. Abre la Bitácora otra vez.');
            const released = leaveTeam(t, recordFor(p).id, persistTeam);
            if (!t.members.length) teams.splice(teams.indexOf(t), 1);
            selector.clear(p);
            audit("team_leave", p.name, JSON.stringify({team:t.id, name:t.name, released}));
            message(p, released.length ? "Saliste del equipo. Tu parcela quedó libre. Las construcciones se conservan." : "Saliste del equipo.");
        });
        register('disolver', 'Disolver tu equipo; admins pueden elegir cualquiera', (p, name) => {
            const matches = typeof name === 'object' ? teams.filter(t => t === name)
                : teams.filter(t => t.id === name || teamNameKey(t.name) === teamNameKey(name ?? ''));
            if (matches.length > 1)
                throw Error('Coinciden varios equipos. Usa la Bitácora o elige otro identificador.');
            const t = matches[0];
            if (!t)
                throw Error('Equipo inexistente.');
            if (t.owner !== recordFor(p).id && !operator(p))
                throw Error('Solo el líder o un administrador puede disolverlo.');
            const detail = JSON.stringify({ id: t.id, name: t.name, members: [...t.members], claims: [...t.claims] });
            const members = new Set(t.members);
            t.members = [];
            t.claims = [];
            t.invites = {};
            persistTeam(t);
            teams.splice(teams.indexOf(t), 1);
            audit('team_dissolve', p.name, detail);
            for (const q of world.getAllPlayers())
                if (members.has(recordFor(q).id) || q.id === p.id)
                    message(q, `Equipo ${t.name}§r disuelto. Sus terrenos quedan libres; las construcciones se conservan.`);
        }, 'equipo');
        register("equipo", "Ver miembros y parcelas", p => {
            const t = ownTeam(p);
            const zones=plotZones(t);
            const members=t.members.map(id=>records.get(id)?.name??id).join(', ');
            const area=zones.map(([c,...rest],i)=>'Zona '+(i+1)+' · X '+c.x*16+' Z '+c.z*16).join('\n');
            message(p,t.name+'§r · '+members+'\n'+(area||'Sin zonas.'));
        });
        register('reclamar', 'Aportar tu superficie al equipo, unida o separada', p => selector.begin(p));
        register('verparcela', 'Mostrar el contorno de un terreno del equipo', p => selector.view(p));
        register('nombre', 'El líder edita nombre y formato del equipo', (p, name) => {
            const t = leader(p), next = validateTeamName(name);
            if (teams.some(other => other.id !== t.id && teamNameKey(other.name) === teamNameKey(next)))
                throw Error('Ese nombre ya existe.');
            const previous = t.name;
            const oldColor=t.color;
            t.name = next;
            delete t.color;
            try { persistTeam(t); } catch(e) {
                t.name=previous;
                if(oldColor!==undefined)t.color=oldColor;
                throw e;
            }
            audit('team_rename', p.name, JSON.stringify({ team: t.id, previous, name: next }));
            message(p, `Equipo: ${next}§r.`);
        }, 'nombre');
        register("liberar", "Selecciona una zona completa en Mis zonas", p => {
            // No unconfirmed command can turn the old one-cell action into a bulk release.
            message(p,'Bitácora → Parcelas → Mis zonas. Pulsa Eliminar junto a la zona y confirma.');
        });
        register('liberarparcela', 'Libera la parcela elegida en el menú', (p, arg) => {
            const t = ownTeam(p);
            let selected;
            try {
                selected = JSON.parse(arg ?? '');
            }
            catch {
                throw Error('Elige una zona en Mis zonas.');
            }
            if (selected.team !== t.id || !Number.isInteger(selected.x) || !Number.isInteger(selected.z) || typeof selected.dimension !== 'string')
                throw Error('La selección ya no es válida; abre el menú otra vez.');
            const current = t.claims.find(c => sameChunk(c, selected));
            if (!current || current.contributor !== selected.contributor)
                throw Error('Esta parcela cambió mientras el menú estaba abierto. Vuelve a seleccionarla.');
            if(typeof selected.zone !== 'string')throw Error('Confirma la zona en Mis zonas.');
            const cells=releaseZone(t,recordFor(p).id,current,selected.zone,persistTeam);
            selector.clear(p);
            audit('unclaim',p.name,JSON.stringify({team:t.id,cells}));
            message(p,'Zona liberada. Se conservan las construcciones.');
        }, 'seleccion');
        registry.registerCommand({ name: "warland:exportar", description: "Guardar estadísticas para Excel", permissionLevel: CommandPermissionLevel.Owner, cheatsRequired: false }, () => {
            system.run(() => { if (ctx.ready())
                ctx.exportData(); });
            return { status: CustomCommandStatus.Success };
        });
        registerAction('exportar', p => { if (!operator(p))
            throw Error('Solo administradores.'); if (ctx.ready())
            ctx.exportData(); });
    });
}
//# sourceMappingURL=commands.js.map