import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
let code = readFileSync(new URL("../behavior_packs/scripts/bedrock/SportsMenu.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
code += "\nglobalThis.api={showFieldDetails,showSoccerPlayers,openDevelopmentTools};";
const queue = [], forms = [], messages = [], fieldMap = new Map();
class ActionFormData {
  constructor() { this.buttons = []; }
  title(t) { this.titleText = t; return this; } body(t) { this.bodyText = t; return this; }
  button(label) { this.buttons.push(label); return this; }
  show() { assert.ok(queue.length, `Falta respuesta para ${this.titleText}`); forms.push(this);
    const step = queue.shift();
    const answer = typeof step === "function" ? step() : step;
    if (typeof answer !== "string") return Promise.resolve(answer);
    const selection = this.buttons.indexOf(answer);
    assert.notEqual(selection, -1, `falta «${answer}» en ${this.titleText}`);
    return Promise.resolve({ selection }); }
}
const A = { dimension: "overworld", x: 0, y: 0, z: 0 }, B = { ...A, x: 100 };
const key = field => [field.dimension, field.x, field.y, field.z].join(":"), matchData = new Map();
const store = { read: field => matchData.get(key(field)) ?? null,
  start(field) { const m = { status: "active", serial: 1, red: 0, blue: 0 }; matchData.set(key(field), m); return m; },
  finish(field) { const m = matchData.get(key(field)); const finished = { ...m, status: "finished" }; matchData.set(key(field), finished); return finished; } };
const dimension = { id: "overworld" }, player = { id: "p", name: "Jugador", dimension, location: { x: 0, y: 1, z: 0 }, isValid: true, playerPermissionLevel: 2, sendMessage: m => messages.push(m) };
let own = null, revision = 0, teams = true, scoring = true, diagnostics = false, released = false;
let clockEnabled = false, prepared;
const players = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `Jugador ${String(i).padStart(2, "0")}`, team: i < 6 ? "red" : "blue" }));
const event = { subscribe() {} };
const ctx = { ultimateMatchId: () => 0, ultimateModeGeneration: () => 0, ultimateByFieldEnabled: () => false, ActionFormData, FormCancelationReason: { UserClosed: "UserClosed" }, world: { getDimension: () => dimension, getAllPlayers: () => [player], afterEvents: { itemUse: event } },
  system: { beforeEvents: { startup: event }, afterEvents: { scriptEventReceive: event } }, Player: class Player {}, CommandPermissionLevel: {}, CustomCommandStatus: {}, console, Set, Math,
  fieldMatches: store, strictSoccerMatches: store, registeredSoccerFields: (_dimension, _location) => [A, B].map(f => ({ center: { x: f.x, y: f.y, z: f.z }, status: "available", distance: 1 })),
  soccerFieldAvailability: () => "available", fieldReference: () => null, sameField: (a, b) => !!a && !!b && a.dimension === b.dimension && a.center.x === b.center.x,
  soccerClockEnabled: () => clockEnabled, setSoccerClockEnabled(v) { clockEnabled = v; }, prepareSoccerClock(field, serial, minutes) { prepared = { field, serial, minutes }; }, soccerClocks: { get() { return undefined; }, remove() {} }, soccerContactMargin: () => 0.6, cycleSoccerContactMargin: () => 0.75, soccerTeamsEnabled: () => teams, soccerScoringSetting: () => scoring, soccerDiagnosticEnabled: () => diagnostics,
  setSoccerSwitch(k, v) { if (k === "teams") teams = v; else scoring = v; }, setSoccerDiagnostic(_p, v) { diagnostics = v; }, soccerDiagnostic() {},
  sameSoccerField: (a, b) => a.dimension === b.dimension && a.x === b.x && a.y === b.y && a.z === b.z,
  membership: () => own, membersOf: () => players,
  joinSoccer: (_p, field, serial, team) => own = { field, serial, team, revision: ++revision },
  soccerMembers: { leave() { own = null; return true; }, releaseFinished() { released = true; } },
  dummyTestsEnabled: () => false, closestDummy: () => null, removeLoadedDummies: () => ({ removed: 0, failed: 0 }) };
const formSource = readFileSync(new URL("../behavior_packs/scripts/bedrock/SportsForm.js", import.meta.url), "utf8").replace(/^import .*;\s*$/gm, "").replace(/^export /gm, "");
runInNewContext(formSource, ctx);
runInNewContext(code, ctx); const api = ctx.api;
const details = async (field, ...steps) => {
  queue.push(...steps, "Volver");
  const first = forms.length;
  await api.showFieldDetails(player, "overworld", field);
  assert.equal(queue.length, 0);
  return forms.slice(first);
};
const created = await details(A, "Crear partido", "Unirme como Rojo");
assert.equal(own.team, "red");
assert.equal(created[1].titleText, "Partido iniciado · unirme");
assert.deepEqual(created[1].buttons, ["Unirme como Rojo", "Unirme como Azul", "No ahora"]);
const newTeam = await details(A, "Cambiar de equipo", "Cambiar a Azul");
assert.equal(newTeam[0].buttons[0], "Cambiar de equipo");
assert(newTeam[0].bodyText.includes("Juegas con Rojo"));
assert.equal(own.team, "blue");
assert(messages.some(m => m.includes("antes Rojo")));
const currentRevision = own.revision;
await details(A, "Cambiar de equipo", "Cambiar a Azul");
assert.equal(own.revision, currentRevision);
await details(B, "Crear partido", "No ahora");
assert.equal(own.field.x, 0, "starting elsewhere does not move membership until choosing a team");
await details(B, "Unirme", "Unirme como Rojo", "Cancelar");
assert.equal(own.field.x, 0, "canceling a move leaves prior membership intact");
await details(B, "Unirme", "Unirme como Rojo", "Confirmar cambio");
assert.equal(own.field.x, 100);
assert.equal(own.team, "red");
queue.push("Página siguiente", "Volver");
await api.showSoccerPlayers(player, A, 1);
const lists = forms.filter(f => f.titleText === "Jugadores del partido");
assert.equal(lists.length, 2);
assert(lists[0].bodyText.includes("Página 1/2"));
assert(lists[1].bodyText.includes("Página 2/2"));
await details(B, "Salir del partido", "Confirmar mi salida");
assert.equal(own, null);
assert.equal(matchData.get(key(B)).status, "active");
await details(A, "Finalizar para todos", "Cancelar");
assert.equal(matchData.get(key(A)).status, "active");
const stale = await details(A, "Finalizar para todos", () => {
  matchData.set(key(A), { ...matchData.get(key(A)), red: 1 });
  return "Confirmar finalización";
});
assert.equal(matchData.get(key(A)).status, "active");
assert(stale.at(-1).bodyText.includes("Rojo 1 – 0 Azul"));
await details(A, "Finalizar para todos", "Confirmar finalización");
assert.equal(matchData.get(key(A)).status, "finished");
assert.equal(released, true);
queue.push("Diagnósticos", "Fútbol: desactivado", "Volver", "Modo de Ultimate", "Volver", "Cerrar");
await api.openDevelopmentTools(player);
assert.equal(queue.length, 0);
assert.equal(diagnostics, true);
const tools = forms.find(f => f.titleText === "Herramientas de prueba").buttons;
assert.deepEqual(tools, ["Dummies", "Diagnósticos", "Modo de Ultimate", "Muestras de sonido", "Cerrar"]);
assert(forms.every(form => form.buttons.every(label => !/Equipos por partido|Puntuación solo de miembros|Margen de contacto|Duración y marcador/.test(label))));
clockEnabled = true;
await details(A, "Crear partido", "1 minuto · prueba", "No ahora");
assert.equal(prepared.minutes, 1);
assert(forms.some(form => form.titleText === "Duración del partido" && form.buttons.length === 7));
console.log("Soccer membership, close confirmation, diagnostics and duration menu routes passed");
