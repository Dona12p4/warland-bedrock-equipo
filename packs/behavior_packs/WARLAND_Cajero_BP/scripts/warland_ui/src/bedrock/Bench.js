// Interfaz demo y banco de pruebas del coordinador (0.2.0), adaptador Bedrock.
//
// Demo: consumidor real de Warland API con la SDK, addonId 'warland_ui', interfaz 'demo'. Su título solo lleva la
// marca `[WLUI1|warland_ui|demo]` (sin prefijo heredado) más 'WLUI-SONDA', así que el enrutador la lleva a su
// diseño namespace (`@warland_ui_demo.demo`, ui/warland_ui_demo.json) y la sonda de rutas se dibuja encima.
//
// Banco: `/scriptevent warland_ui:test abrir <player|system> <segundos> [jugador]` y `... estado`.
// Misma política de origen que el diagnóstico: solo un jugador que ejecuta el comando (ScriptEventSource.Entity).
// El banco NO habla directamente con el coordinador: abre la demo con la SDK, cuyos mensajes salen por
// sendScriptEvent (origen Server), así que las reglas de confianza del coordinador no cambian.
import { Player, ScriptEventSource, system, world } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { warlandUI } from '../../sdk/bedrock.js';
import { EVENTS, decodeMessage } from '../../sdk/protocol.js';
import { BENCH_COMMAND_ID, DEMO_INTERFACE_ID, DEMO_PAGE_ID, RevokeExpectations, demoBody, foreignSession, grantedText, parseBenchCommand, rejectedText, revokedText, scheduledText, stateLines, } from '../core/bench.js';
export const DEMO_TITLE_TEXT = 'WLUI-SONDA Demo de Warland UI';
// Con revoke, el anterior propietario cierra sus formularios (Experiencias llama a closeAllForms al recibirlo) en el
// mismo lote de eventos que nuestro ack: la demo espera unos ticks para que ese cierre no se la lleve por delante.
const AFTER_REVOKE_TICKS = 10;
const REVOKE_WINDOW_MS = 5000;
function tell(player, text, actionbar = true) {
    try {
        if (!player.isValid)
            return;
        player.sendMessage(text);
        if (actionbar)
            player.onScreenDisplay.setActionBar(text);
    }
    catch { /* el jugador puede salir entre medias */ }
}
export function registerBench(wired) {
    const ui = warlandUI('warland_ui');
    ui.register([DEMO_INTERFACE_ID]);
    const sessionOf = (playerId) => wired.coordinator.snapshot().sessions.find((s) => s.playerId === playerId);
    // playerId → hasta cuándo un revoke de otro propietario se atribuye a una apertura del banco.
    const expectingRevoke = new RevokeExpectations();
    ui.page(DEMO_INTERFACE_ID, DEMO_PAGE_ID, (player, data) => {
        const req = data;
        if (!req.reported) {
            req.reported = true;
            const s = sessionOf(player.id);
            tell(player, grantedText(player.name, s?.owner === 'warland_ui' ? s : undefined));
        }
        const form = new ActionFormData()
            .title(ui.title(DEMO_INTERFACE_ID, DEMO_TITLE_TEXT))
            .body(demoBody(req.initiator, req.requestedBy))
            .button('Cerrar');
        if (!req.delayShow)
            return form;
        req.delayShow = false; // solo el primer intento; los reintentos por UserBusy de la SDK ya esperan 5 ticks
        const show = (p) => new Promise((resolve, reject) => {
            system.runTimeout(() => { form.show(p).then(resolve, reject); }, AFTER_REVOKE_TICKS);
        });
        // El enlace Bedrock de la SDK solo llama show(); la instancia nativa queda intacta.
        return { show };
    });
    ui.onRevoked((player, msg) => {
        if (player instanceof Player)
            tell(player, revokedText(player.name, msg.addonId, msg.interfaceId, msg.generation));
    });
    // Revoke enviado por el coordinador a OTRO consumidor por una apertura del banco: se informa al jugador afectado.
    system.afterEvents.scriptEventReceive.subscribe((ev) => {
        if (ev.id !== EVENTS.revoke || ev.sourceType !== ScriptEventSource.Server)
            return;
        const decoded = decodeMessage('revoke', ev.message);
        if (!decoded.ok || decoded.msg.addonId === 'warland_ui')
            return;
        if (!expectingRevoke.consume(decoded.msg.playerId, Date.now()))
            return;
        const player = world.getAllPlayers().find((p) => p.id === decoded.msg.playerId);
        if (player)
            tell(player, revokedText(player.name, decoded.msg.addonId, decoded.msg.interfaceId, decoded.msg.generation));
    });
    const openDemo = (target, initiator, requestedBy) => {
        if (!target.isValid)
            return;
        const foreign = foreignSession(sessionOf(target.id), Date.now());
        const willRevoke = foreign !== undefined && initiator === 'player';
        if (willRevoke) {
            const id = target.id;
            const deadline = expectingRevoke.expect(id, Date.now(), REVOKE_WINDOW_MS);
            system.runTimeout(() => expectingRevoke.expire(id, deadline), Math.ceil(REVOKE_WINDOW_MS / 50) + 1);
        }
        const req = { initiator, requestedBy, delayShow: willRevoke, reported: false };
        const name = target.name;
        void ui.open(target, DEMO_INTERFACE_ID, DEMO_PAGE_ID, req, { initiator }).then((outcome) => {
            if (outcome.ok)
                return; // concedida: ya se informó al construir la página
            const holder = sessionOf(target.id);
            tell(target, rejectedText(name, outcome.reason, holder));
        });
    };
    system.afterEvents.scriptEventReceive.subscribe((ev) => {
        // Único origen aceptado, como el diagnóstico: un jugador que ejecuta el comando.
        if (ev.id !== BENCH_COMMAND_ID || ev.sourceType !== ScriptEventSource.Entity)
            return;
        const sender = ev.sourceEntity;
        if (!(sender instanceof Player))
            return;
        const cmd = parseBenchCommand(ev.message);
        if (cmd.kind === 'error') {
            tell(sender, cmd.text, false);
            return;
        }
        if (cmd.kind === 'estado') {
            const names = new Map(world.getAllPlayers().map((p) => [p.id, p.name]));
            const [short, ...rest] = stateLines(wired.coordinator.snapshot(), Date.now(), (id) => names.get(id) ?? id, sender.id);
            if (short !== undefined)
                tell(sender, short);
            for (const line of rest)
                tell(sender, line, false);
            return;
        }
        const target = cmd.playerName === undefined ? sender : world.getPlayers({ name: cmd.playerName })[0];
        if (target === undefined) {
            tell(sender, `[Warland UI test] no hay ningún jugador conectado llamado ${cmd.playerName}`, false);
            return;
        }
        const text = scheduledText(cmd.initiator, cmd.seconds, target.name);
        tell(sender, text, false);
        if (target.id !== sender.id)
            tell(target, text, false);
        const requestedBy = sender.name;
        system.runTimeout(() => openDemo(target, cmd.initiator, requestedBy), Math.max(1, cmd.seconds * 20));
    });
}
