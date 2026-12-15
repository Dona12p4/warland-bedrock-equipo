import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const path = new URL("../behavior_packs/scripts/bedrock/SportsMenu.js", import.meta.url);
let script = readFileSync(path, "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
script += "\nglobalThis.open = openSportsMenu; globalThis.openDev = openDevelopmentTools;";
class Player {}
const queue = [], forms = [], handlers = {}, commands = [];
class ActionFormData {
  constructor() { this.buttons = []; }
  title(text) { this.titleText = text; return this; }
  body(text) { this.bodyText = text; return this; }
  button(label, icon) { this.buttons.push({ label, icon }); return this; }
  show() { assert.ok(queue.length, `missing response for ${this.titleText}`); forms.push(this);
    const step = queue.shift();
    const answer = typeof step === "function" ? step() : step;
    if (typeof answer !== "string") return Promise.resolve(answer);
    const selection = this.buttons.findIndex(b => b.label.startsWith(answer));
    assert.notEqual(selection, -1, `falta «${answer}» en ${this.titleText}`);
    return Promise.resolve({ selection }); }
}
const event = name => ({ subscribe(handler) { handlers[name] = handler; } });
let fieldEntries = [], stallLimit = 0, matchId = 0, joinedMatch = false;
const soccerMatches = new Map();
const fieldMatches = { read: field => soccerMatches.get(JSON.stringify(field)) ?? null,
  start(field) { const value = { status: "active", serial: 1, red: 0, blue: 0 }; soccerMatches.set(JSON.stringify(field), value); return value; },
  finish(field) { const value = this.read(field); value.status = "finished"; return value; } };
let redScore = 2, redPositive = false, dummyEnabled = false, dummyRemoved = 0;
const dummyCreated = [];
const configured = [];
let receiverOn = false; const selectedDummy = {};
const ctx = { ultimateModeGeneration: () => 0, ultimateByFieldEnabled: () => false, ActionFormData, fieldMatches, soccerClockEnabled: () => false, setSoccerClockEnabled() {}, prepareSoccerClock() {}, soccerClocks: { remove() {} }, soccerContactMargin: () => 0.6, cycleSoccerContactMargin: () => 0.75, soccerTeamsEnabled: () => false, soccerScoringSetting: () => true, soccerDiagnosticEnabled: () => false, closestDummy: () => selectedDummy, dummyReceiverEnabled: () => receiverOn, toggleDummyReceiver: (_p, dummy) => { assert.equal(dummy, selectedDummy); return receiverOn = !receiverOn; }, configureNearbyDummy: (_p, mode, dummy) => { assert.equal(dummy, selectedDummy); configured.push(mode); return true; }, createDummy: (_p, team) => { dummyCreated.push(team); return true; }, dummyTestsEnabled: () => dummyEnabled, setDummyTestsEnabled: value => { dummyEnabled = value; }, removeLoadedDummies: () => { dummyRemoved++; return { removed: 2, failed: 0 }; }, FormCancelationReason: { UserClosed: "UserClosed", UserBusy: "UserBusy" }, ultimateMatchId: () => matchId, inUltimateMatch: () => joinedMatch && matchId > 0, startUltimateMatch: () => { matchId = 1; return true; }, endUltimateMatch: () => { matchId = 0; return true; }, setUltimateParticipation: (_p, value) => { joinedMatch = value; return true; }, clearUltimatePivot() {}, establishUltimatePivot() {}, hasSelectedDisc: () => false, hasAnyDisc: () => false, ultimateStallLimit: () => stallLimit, setUltimateStallLimit: n => { stallLimit = n; }, soccerFieldAvailability: () => "available", registeredSoccerFields: () => fieldEntries, ultimateStatus: () => ({ red: redScore, blue: 1, practice: 3, redPositive, pull: "blue" }), sportsWorldState: { number: key => key === "warland:soccer_red_score" ? 3 : 2 }, teamOf: p => p.hasTag("warland_red") ? "red" : p.hasTag("warland_blue") ? "blue" : null,
  world: { getDimension: () => player.dimension, getAllPlayers: () => [player], afterEvents: { itemUse: event("item") } },
  system: { run: fn => fn(), beforeEvents: { startup: { subscribe(fn) { fn({ customCommandRegistry: { registerCommand(definition, callback) { commands.push({ definition, callback }); } } }); } } },
    afterEvents: { scriptEventReceive: event("script") } },
  Player, CommandPermissionLevel: { Any: "Any" }, CustomCommandStatus: { Success: "Success", Failure: "Failure" }, console, Set };
const formSource = readFileSync(new URL("../behavior_packs/scripts/bedrock/SportsForm.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
runInNewContext(formSource, ctx);
runInNewContext(readFileSync(new URL("../behavior_packs/scripts/bedrock/FieldReference.js", import.meta.url), "utf8").replace(/^export /gm, ""), ctx);
runInNewContext(readFileSync(new URL("../behavior_packs/scripts/bedrock/SportsHelp.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, ""), ctx);
runInNewContext(script, ctx);
const tags = new Set(["warland_red"]), messages = [];
const properties = new Map();
const sounds = [];
const player = Object.assign(new Player(), { playerPermissionLevel: 2, playSound: id => sounds.push(id), id: "p", name: "Jugador", typeId: "minecraft:player", isValid: true, dimension: { id: "minecraft:overworld" }, location: { x: 0, y: 64, z: 0 },
  getDynamicProperty: key => properties.get(key), setDynamicProperty(key, value) { if (value === undefined) properties.delete(key); else properties.set(key, value); },
  hasTag: t => tags.has(t), addTag: t => tags.add(t), removeTag: t => tags.delete(t),
  sendMessage: text => messages.push(text) });
const run = async (...steps) => {
  queue.push(...steps);
  const first = forms.length;
  await ctx.open(player);
  assert.equal(queue.length, 0, "the selected route consumed all responses");
  return forms.slice(first);
};
const runDev = async (...steps) => {
  queue.push(...steps);
  const first = forms.length;
  await ctx.openDev(player);
  assert.equal(queue.length, 0);
  return forms.slice(first);
};
const busy = { canceled: true, cancelationReason: "UserBusy", selection: 0 };
const nativeBack = { canceled: true, cancelationReason: "UserClosed", selection: 0 };
const home = await run("Cerrar");
assert.deepEqual(home[0].buttons.map(b => b.label), ["Fútbol", "Ultimate Frisbee", "Primeros pasos", "Cerrar"]);
const global = await run("Fútbol", "Práctica y controles", "Equipo global de práctica", "Elegir Azul", "Volver", "Volver", "Cerrar");
assert.deepEqual([...tags], ["warland_blue"], "global blue replaces red");
assert(global[2].bodyText.includes("Rojo 3 – 2 Azul"));
assert(global[3].bodyText.includes("partido mundial") && global[3].bodyText.includes("propio equipo"));
await run("Fútbol", "Práctica y controles", "Equipo global de práctica", "Quitar equipo global", "Volver", "Volver", "Cerrar");
assert.equal(tags.size, 0);
await run("Ultimate Frisbee", "Práctica y controles", "Equipo global de práctica", busy);
assert.equal(tags.size, 0, "busy response cannot choose red");
await run("Fútbol", nativeBack, "Cerrar");
for (const [sport, role] of [["Fútbol", "Jugador de campo"], ["Fútbol", "Portero"], ["Ultimate Frisbee", "Controles de Ultimate"]]) {
  const screens = await run(sport, "Práctica y controles", role, "Volver", "Volver", "Volver", "Cerrar");
  assert(screens.find(f => f.titleText === role).bodyText.includes("Mantén Usar"));
  assert(screens[2].bodyText.includes("Dash en práctica y partidos"));
  assert(!screens[2].buttons.some(b => /activar dash/i.test(b.label)));
  if (sport === "Ultimate Frisbee") assert(screens[2].bodyText.includes("Práctica mundial de Ultimate · 3 puntos"));
}
assert.equal(properties.size, 0);

const empty = await run("Fútbol", "Cancha guardada", "Buscar cancha", "Volver", "Volver", "Volver", "Cerrar");
assert.equal(empty[1].buttons[0].label, "Buscar partido");
assert(empty[3].bodyText.includes("Aún no hay centros"));
fieldEntries = Array.from({ length: 6 }, (_, i) => ({ center: { x: i, y: 64, z: 2 }, status: i === 5 ? "unknown" : "available", distance: i * 10 }));
const list = await run("Fútbol", "Buscar partido", "Página siguiente", "A 50 bloques", "Enviar ruta al chat", "Guardar cancha",
  "Volver", "Página anterior", "Volver", "Cancha guardada", "Volver", "Volver", "Cerrar");
assert(list.some(f => f.bodyText.includes("Página 2/2")));
assert(list.some(f => f.buttons.some(b => b.label.includes("A 50 bloques · Centro sin comprobar"))));
assert(list.some(f => f.titleText === "Cancha guardada" && f.bodyText.includes("X 5, Y 64, Z 2")));
assert(messages.some(msg => msg.includes("X 5, Y 64, Z 2") && msg.includes("minecraft:overworld")));
assert(!list.some(f => f.titleText === "Cancha de fútbol" && f.buttons.some(b => b.label === "Crear partido")));
// Canchas ocultas de la dimensión warland:el_pasado (Fútbol), solo en esa dimensión.
fieldEntries = [{ center: { x: 9544, y: 64, z: 8200 }, status: "available", distance: 111 }, { center: { x: 5, y: 64, z: 8200 }, status: "available", distance: 22 }];
player.dimension.id = "warland:el_pasado";
const hidden = await run("Fútbol", "Buscar partido", "Volver", "Volver", "Cerrar");
assert(hidden.some(f => f.buttons.some(b => b.label.includes("A 22 bloques"))), "other fields remain visible");
assert(!hidden.some(f => f.buttons.some(b => b.label.includes("A 111 bloques"))), "field (9544,8200) is hidden in warland:el_pasado");
player.dimension.id = "minecraft:overworld";
const shown = await run("Fútbol", "Buscar partido", "Volver", "Volver", "Cerrar");
assert(shown.some(f => f.buttons.some(b => b.label.includes("A 111 bloques"))), "the same field is visible in other dimensions");
player.dimension.id = "warland:el_pasado";
fieldEntries = [{ center: { x: 9288, y: 64, z: 8200 }, status: "available", distance: 77 }];
const hiddenOther = await run("Fútbol", "Buscar partido", "Volver", "Volver", "Cerrar");
assert(hiddenOther.some(f => f.buttons.some(b => b.label.includes("A 77 bloques"))), "(9288,8200) is only hidden by the Ultimate field menu");
player.dimension.id = "minecraft:overworld";
fieldEntries = [];
// Comando personalizado y acceso directo a un deporte.
assert.equal(commands.length, 1); assert.equal(commands[0].definition.name, "warland:deportes");
assert.equal(commands[0].definition.permissionLevel, "Any"); assert.equal(commands[0].definition.cheatsRequired, false);
assert.deepEqual({ ...commands[0].callback({ sourceEntity: {} }) }, { status: "Failure" }, "only players can run the command");
queue.push("Cerrar");
assert.deepEqual({ ...commands[0].callback({ sourceEntity: player }) }, { status: "Success" });
await new Promise(resolve => setImmediate(resolve));
assert.equal(queue.length, 0, "the command opens the sports menu");
const direct = forms.length; queue.push("Volver"); await ctx.open(player, "soccer");
assert(forms[direct].buttons.some(b => b.label === "Práctica y controles"), "a sport argument skips the home menu");
assert.equal(queue.length, 0);
// Las herramientas de desarrollo exigen permisos de operador.
player.playerPermissionLevel = 1; const denied = forms.length; await ctx.openDev(player);
assert.equal(forms.length, denied, "non-operators cannot open development tools");
player.playerPermissionLevel = 2;
const oldDimension = player.dimension.id;
player.dimension.id = "minecraft:nether";
const outside = await run("Fútbol", "Cancha guardada", "Enviar ruta al chat", "Quitar cancha guardada", "Volver", "Volver", "Cerrar");
assert(outside.some(f => f.bodyText.includes("Otra dimensión")));
assert(messages.some(msg => msg.includes("otra dimensión")));
assert.equal(properties.size, 0);
player.dimension.id = oldDimension;
fieldEntries = [{ center: { x: 30, y: 64, z: 0 }, status: "missing", distance: 30 }];
const missing = await run("Fútbol", "Buscar partido", "A 30 bloques", "Volver", "Volver", "Volver", "Cerrar");
assert(!missing.find(f => f.titleText === "Cancha de fútbol").buttons.some(b => b.label === "Guardar cancha"));

fieldEntries = [{ center: { x: 8, y: 64, z: 0 }, status: "available", distance: 8 }];
const worldFields = await run("Ultimate Frisbee", "Canchas para orientarte", "A 8 bloques", "Volver", "Volver", "Volver", "Cerrar");
assert.equal(worldFields[1].buttons[0].label, "Partido mundial");
assert(!worldFields.find(f => f.titleText === "Ubicación de cancha").buttons.some(b => b.label === "Crear partido"));
const directions = await run("Ultimate Frisbee", "Zonas de ataque", "Enviar dirección al chat", "Volver", "Cerrar");
assert(directions.some(f => f.bodyText.includes("Rojo ataca al oeste")));
redPositive = true;
await run("Ultimate Frisbee", "Zonas de ataque", "Enviar dirección al chat", "Volver", "Cerrar");
assert(messages.at(-1).includes("Rojo ataca al este"));
const worldRun = await run("Ultimate Frisbee", "Partido mundial", "Elegir equipo mundial", "Elegir Rojo", "Abrir y unirme",
  "Ver jugadores", "Volver", "Finalizar para todos", "Cancelar", "Ver mi participación", "Salir del partido", "Confirmar mi salida",
  "Volver", "Volver", "Cerrar");
assert.equal(joinedMatch, false);
assert.equal(matchId, 1, "individual exit and cancelled finish leave the world session active");
assert(worldRun.some(f => f.titleText === "Jugadores del partido mundial" && f.bodyText.includes("Rojo · Jugador")));
assert(worldRun.find(f => f.titleText.startsWith("Finalizar para todos")).bodyText.includes("Rojo 2 – 1 Azul"));
const stale = await run("Ultimate Frisbee", "Partido mundial", "Finalizar para todos", () => { redScore++; return "Confirmar finalización"; },
  "Volver", "Volver", "Cerrar");
assert.equal(matchId, 1);
assert(stale.some(f => f.bodyText.includes("Rojo 3 – 1 Azul")));
await run("Ultimate Frisbee", "Partido mundial", "Finalizar para todos", "Confirmar finalización", "Volver", "Volver", "Cerrar");
assert.equal(matchId, 0);

for (const [eventName, argument] of [["item", { source: player, itemStack: { typeId: "warland:sports_menu" } }],
  ["script", { id: "warland:menu", sourceEntity: player }],
  ["item", { source: player, itemStack: { typeId: "warland:development_tools" } }]]) {
  queue.push(busy);
  handlers[eventName](argument);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(queue.length, 0);
}
const tools = await runDev("Dummies", "Crear dummy", "Crear dummy rojo", "Crear dummy", "Crear dummy azul", "Crear dummy", "Crear dummy neutro",
  "Activar dummies de prueba", "Eliminar dummies disponibles", "Cancelar", "Eliminar dummies disponibles", "Confirmar eliminación",
  "Configurar dummy cercano", "Seguirme", "Configurar dummy cercano", "Activar receptor", "Configurar dummy cercano", "Desactivar receptor",
  "Volver", "Cerrar");
assert.deepEqual(dummyCreated, ["red", "blue", "neutral"]);
assert.equal(dummyEnabled, true);
assert.equal(dummyRemoved, 1, "cancelled removal leaves the dummies alone");
assert.deepEqual(configured, ["follow"]);
assert.equal(receiverOn, false);
assert(tools.some(f => f.titleText === "Dummies" && f.bodyText.includes("activados")));
const practiceState = [...tags];
const tutorial = await run("Primeros pasos", "Usar mi taquilla", "Guardar o retirar", "Cerrar la taquilla", "Volver",
  "Elegir mi camiseta", "Elegir el color", "Ver o quitar", nativeBack,
  "Entrar o salir", "Entrar en Ultimate", "Salir de Ultimate", "Volver", "Volver", "Cerrar");
assert(tutorial.some(f => f.titleText === "Mi taquilla" && f.bodyText.includes("cofre inferior")));
assert(tutorial.some(f => f.bodyText.includes("repisa")));
assert(tutorial.some(f => f.bodyText.includes("ranura del pecho")));
assert(tutorial.some(f => f.bodyText.includes("Ver mi participación")));
for (const f of tutorial.filter(f => ["Mi taquilla", "Mi camiseta", "Mi partido"].includes(f.titleText))) {
  assert.match(f.bodyText, /^[1-4]\. [^\n]+\n\n[^\n]+$/);
  assert(!/[→§]/.test(f.bodyText));
}
ctx.ultimateByFieldEnabled = () => true;
ctx.soccerTeamsEnabled = () => true;
const fieldsGuide = await run("Primeros pasos", "Entrar o salir", "Entrar en Ultimate", "Salir de Ultimate", "Volver", "Volver", "Cerrar");
assert(fieldsGuide.some(f => f.bodyText.includes("cancha en juego") && !f.bodyText.includes("Partido mundial")));
assert(fieldsGuide.some(f => f.bodyText.includes("Abre Mi partido")));
assert.deepEqual([...tags], practiceState);
await runDev("Muestras de sonido", "Lanzamiento de frisbee", "Chute de balón", "Punto", "Captura", "Desvío", "Falta", nativeBack, "Cerrar");
assert.deepEqual(sounds, ["warland.sport.disc_throw", "warland.sport.ball_kick",
  ...["point","catch","deflection","foul"].map(name => "warland.preview." + name)]);

for (const form of forms) for (const button of form.buttons) {
  assert.ok(button.icon && existsSync(new URL(`../resource_packs/${button.icon}.png`, import.meta.url)), `missing icon for ${form.titleText}: ${button.label}`);
}
console.log("Sports menu routes, player actions and individual PNG paths passed");

