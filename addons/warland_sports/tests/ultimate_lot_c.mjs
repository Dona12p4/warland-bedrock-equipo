import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

if (!vm.SourceTextModule) {
  const child = spawnSync(process.execPath, ["--experimental-vm-modules", fileURLToPath(import.meta.url)], { stdio: "inherit" });
  process.exit(child.status ?? 1);
}

const root = new URL("../behavior_packs/scripts/", import.meta.url);
const store = new Map(), online = [], messages = [], bars = [], forms = [], nextForm = [];
let failWrite, failRead, afterWrite, afterSetThrow, rejectDiscTag = false, overlaid = false, unloaded = false;
const modeKey = "warland:ultimate_by_field_v1", activeKey = "warland:ultimate_match_active";
const fieldKey = "warland:field_match_v1_ultimate_";
const A = { dimension: "overworld", x: 0, y: 0, z: 0 };
const B = { ...A, x: 100 };
const N = { ...A, dimension: "nether" };
const spawned = [], sounds = [];
const soundCount = (listener, id) => sounds.filter(([who, cue]) => who === listener && cue === id).length;
const centers = { overworld: [0, 100, 200], nether: [0] };
const dimensions = Object.fromEntries(Object.keys(centers).map(id => [id, {
  id,
  getBlock({ x, y, z }) {
    if (unloaded && id === A.dimension && x === A.x && y === A.y && z === A.z) return;
    let typeId = "minecraft:air";
    const xs = overlaid && id === "overworld" ? [...centers[id], 25] : centers[id];
    for (const cx of xs) {
      if (y !== 0) continue;
      if (x === cx && z === 0) typeId = "warland:center_spot_block";
      else if (Math.abs(x - cx) === 30 && Math.abs(z) <= 7) typeId = "warland:goal_line_block";
      else if (Math.abs(x - cx) >= 20 && Math.abs(x - cx) < 30 && Math.abs(z) <= 12) typeId = "warland:penalty_area_block";
    }
    return { typeId, location: { x, y, z }, isAir: typeId === "minecraft:air" };
  },
  getPlayers({ location, maxDistance } = {}) {
    return online.filter(p => p.dimension === this && (!location || Math.hypot(p.location.x - location.x, p.location.y - location.y, p.location.z - location.z) <= maxDistance));
  },
  getEntities: () => [],
  spawnEntity(typeId, location) {
    const properties = new Map();
    let stocked;
    const stock = {
      getItem: () => {
        if (e.unreadableStock) throw Error("source inventory unavailable");
        return stocked;
      },
      setItem: (_slot, item) => { stocked = item; },
      moveItem(_from, to, destination) {
        if (e.failMove === "before") { e.failMove = undefined; throw Error("move rejected"); }
        destination.setItem(to, stocked);
        stocked = undefined;
        if (e.afterMove) e.afterMove();
        if (e.failMove === "after") { e.failMove = undefined; throw Error("move already committed"); }
      }
    };
    const e = {
      id: `entity-${spawned.length}`, typeId, dimension: this, location,
      velocity: { x: 0, y: 0, z: 0 }, valid: true,
      triggerEvent() {}, getComponent(name) { return name === "minecraft:inventory" ? { container: stock } : undefined; }, clearVelocity() { this.velocity = { x: 0, y: 0, z: 0 }; },
      applyImpulse(v) { this.velocity = v; }, getVelocity() { return this.velocity; },
      get isValid() { return this.valid; }, remove() {
        if (this.failRemove === "before") { this.failRemove = undefined; throw Error("remove failed before writing"); }
        this.valid = false;
        if (this.failRemove === "after") { this.failRemove = undefined; throw Error("remove failed after writing"); }
      },
      teleport(p) { this.location = p; },
      setDynamicProperty(k, v) { properties.set(k, v); }, getDynamicProperty: k => properties.get(k)
    };
    spawned.push(e); return e;
  },
  playSound(cue) { sounds.push([id, cue]); }
}]));
function signals() {
  const handlers = new Map();
  return {
    fire(name, event) { for (const handler of handlers.get(name) ?? []) handler(event); },
    api: new Proxy({}, { get(_, name) {
      return { subscribe(fn) { if (!handlers.has(name)) handlers.set(name, []); handlers.get(name).push(fn); } };
    } })
  };
}
class ItemStack {
  constructor(typeId, amount = 1) { this.typeId = typeId; this.amount = amount; this.properties = new Map(); }
  clone() { const copy = new ItemStack(this.typeId, this.amount); copy.properties = new Map(this.properties); return copy; }
  setDynamicProperty(key, value) { if (rejectDiscTag) throw Error("disc tag failed"); this.properties.set(key, value); }
  getDynamicProperty(key) { return this.properties.get(key); }
}
const disc = () => new ItemStack("warland:frisbee");

function player(id, x, dimension = A.dimension) {
  const properties = new Map();
  const slots = [disc(), undefined];
  let walk = true;
  const container = { size: slots.length, getItem(i) { if (p.inventoryError) throw Error("inventory unreadable"); return slots[i]; }, setItem(i, value) {
      if (p.failInsert === "before") { p.failInsert = undefined; throw Error("setItem failed before writing"); }
      slots[i] = value;
      if (p.failInsert === "after") { p.failInsert = undefined; throw Error("setItem failed after writing"); }
    },
    addItem(item) { const i = slots.indexOf(undefined); if (i < 0) return item; slots[i] = item; }
  };
  const p = {
    id, name: id, typeId: "minecraft:player", dimension: dimensions[dimension], location: { x, y: 1, z: 0.5 }, slots,
    inputPermissions: { isPermissionCategoryEnabled: () => walk, setPermissionCategory: (_category, value) => { walk = value; } },
    selectedSlotIndex: 0, isValid: true, playerPermissionLevel: 2, isOnGround: true, playSound(cue) { sounds.push([id, cue]); },
    hasTag: tag => tag === "warland_blue",
    getRotation: () => ({ x: 0, y: 0 }), getViewDirection: () => ({ x: 1, y: 0, z: 0 }),
    getHeadLocation() { return { ...this.location, y: 1.55 }; },
    onScreenDisplay: { setActionBar: text => bars.push([id, text]) },
    sendMessage: text => messages.push([id, text]),
    getComponent: name => name === "minecraft:inventory" ? { container } : { getEquipment: () => slots[p.selectedSlotIndex] },
    getDynamicProperty: key => properties.get(key),
    setDynamicProperty: (key, value) => properties.set(key, value)
  };
  online.push(p);
  return p;
}

class ActionFormData {
  constructor() { this.buttons = []; }
  title(title) { this.heading = title; return this; }
  body(body) { this.content = body; return this; }
  button(label) { this.buttons.push(label); return this; }
  show() {
    forms.push(this);
    assert.ok(nextForm.length, "unexpected form " + this.heading);
    const step = nextForm.shift();
    const label = typeof step === "function" ? step() : step, selection = this.buttons.indexOf(label);
    assert.notEqual(selection, -1, "missing button " + label);
    return Promise.resolve({ selection, canceled: false });
  }
}

async function boot() {
  const script = signals(), before = signals(), after = signals();
  const intervals = [];
  const sysBefore = signals(), system = { currentTick: 0, afterEvents: script.api, beforeEvents: sysBefore.api, run: fn => fn(), runTimeout() {}, runInterval: (fn, ticks) => intervals.push({ fn, ticks }) };
  const world = {
    beforeEvents: before.api, afterEvents: after.api,
    getAllPlayers: () => [...online], getDimension: id => dimensions[id],
    getDynamicProperty(key) { if (failRead?.(key)) throw Error("read failure"); return store.get(key); },
    setDynamicProperty(key, value) {
      if (failWrite?.(key)) throw Error("write failure");
      store.set(key, value);
      afterWrite?.(key, value);
      if (afterSetThrow?.(key)) throw Error("setter failed after committing");
    },
    sendMessage: text => messages.push(["world", text])
  };
  const context = vm.createContext({ console });
  const modules = new Map();
  function shim(identifier, values) {
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [name, value] of Object.entries(values)) this.setExport(name, value);
    }, { context, identifier });
  }
  modules.set("@minecraft/server", shim("@minecraft/server", { system, world, ItemStack,
    GameMode: { Survival: "survival", Adventure: "adventure" }, Player: class Player {}, CommandPermissionLevel: { Any: "Any" }, CustomCommandStatus: { Success: "Success", Failure: "Failure" }, InputButton: { Jump: "Jump" },
    ButtonState: { Pressed: "Pressed", Released: "Released" }, ItemLockMode: { slot: "slot" }, InputPermissionCategory: { LateralMovement: 4 }, EquipmentSlot: { Mainhand: "mainhand", Offhand: "offhand", Chest: "chest" }, BlockTypes: {}, LiquidType: { Water: "Water" } }));
  modules.set("@minecraft/server-ui", shim("@minecraft/server-ui", { ActionFormData, FormCancelationReason: {} }));
  function moduleAt(identifier) {
    if (!modules.has(identifier)) modules.set(identifier, new vm.SourceTextModule(readFileSync(new URL(identifier), "utf8"), { identifier, context }));
    return modules.get(identifier);
  }
  const main = moduleAt(new URL("main.js", root).href);
  await main.link((spec, ref) => moduleAt(modules.has(spec) ? spec : new URL(spec, ref.identifier).href));
  await main.evaluate();
  const api = name => moduleAt(new URL(name + ".js", root).href).namespace;
  return {
    system, script, before, after,
    mode: api("ultimate/UltimateMode"), global: api("ultimate/UltimateMatch"), data: api("ultimate/UltimateFieldData"),
    play: api("ultimate/UltimateFieldPlay"), pivot: api("ultimate/UltimateFieldPivot"), stall: api("ultimate/UltimateStall"),
    field: api("soccer/FieldRegistry"), football: api("bedrock/SoccerMatchData"), display: api("bedrock/UltimateFieldDisplay"),
    action: api("core/ActionBar").ActionBar, menu: api("bedrock/SportsMenu"), fieldsMenu: api("bedrock/UltimateFieldMenu"), state: api("bedrock/WorldStateAdapter").sportsWorldState,
    intervals, modules
  };
}

let game = await boot();
const a = player("A", 0.5), mate = player("Mate", 24.5), opp = player("Rival", 0.5), guest = player("Ajeno", 24.5), remote = player("OtraCancha", 100.5);
store.set("warland:soccer_centers_overworld", JSON.stringify(centers.overworld.map(x => ({ x, y: 0, z: 0 }))));
store.set("warland:soccer_centers_nether", JSON.stringify([{ x: 0, y: 0, z: 0 }]));
store.set("warland:ultimate_red_score", 7);
assert.equal(game.mode.ultimateByFieldEnabled(), false);
assert.equal(game.global.startUltimateMatch(), true);
assert.equal(game.global.setUltimateParticipation(a, true), true);
assert.equal(game.global.inUltimateMatch(a), true);
const serial = game.global.ultimateMatchId();
nextForm.push("Modo de Ultimate", "Activar Ultimate por cancha", "Cancelar", "Volver", "Cerrar");
game.after.fire("itemUse", { source: a, itemStack: new ItemStack("warland:development_tools") });
await new Promise(resolve => setImmediate(resolve));
assert.equal(nextForm.length, 0);
assert.equal(game.global.ultimateMatchId(), serial, "canceling activation preserves the current world session");
assert.equal(game.mode.ultimateByFieldEnabled(), false);
failRead = key => key === modeKey;
assert.throws(() => game.mode.setUltimateByField(true));
assert.equal(store.get(activeKey), serial);
failRead = undefined;
failWrite = key => key === activeKey;
assert.throws(() => game.mode.setUltimateByField(true), /confirmar el cierre mundial/);
assert.equal(game.global.ultimateMatchId(), serial);
assert.equal(game.mode.ultimateByFieldEnabled(), false);
failWrite = key => key === modeKey;
assert.throws(() => game.mode.setUltimateByField(true), /mundial quedó cerrada y C sigue apagado/);
assert.equal(store.get(activeKey), 0);
assert.equal(game.mode.ultimateByFieldEnabled(), false);
failWrite = undefined;
game = await boot(); // Interrupted between the two confirmed writes.
assert.equal(game.global.ultimateMatchId(), 0);
assert.equal(game.global.inUltimateMatch(a), false);
nextForm.push("Modo de Ultimate", "Activar Ultimate por cancha", "Confirmar cambio de modo", "Volver", "Cerrar");
await game.menu.openDevelopmentTools(a);
assert.equal(nextForm.length, 0);
assert.equal(game.mode.ultimateByFieldEnabled(), true);
assert.equal(store.get("warland:ultimate_red_score"), 7);
assert.equal(game.global.startUltimateMatch(), false);
game.script.fire("scriptEventReceive", { id: "warland:ultimate_reset", sourceEntity: a });
assert(messages.some(([, text]) => text.includes("reinicio global está bloqueado")));
assert.equal(store.get("warland:ultimate_red_score"), 7);

nextForm.push("Crear partido", "5 puntos", "Unirme como Rojo", "Ver jugadores", "Volver", "Volver");
await game.fieldsMenu.showUltimateFieldDetails(a, A);
assert.equal(nextForm.length, 0);
assert(forms.some(f => f.heading === "Puntos objetivo" && f.buttons[0] === "10 puntos"));
assert(forms.some(f => f.heading === "Ultimate iniciado · unirme" && f.buttons.includes("Ahora no")));
const am = game.data.readUltimateFieldMatch(A);
const navigationStart = forms.length;
nextForm.push("Ultimate Frisbee", "Mi partido", "Finalizar para todos", "Cancelar", "Volver", "Volver", "Cerrar");
game.after.fire("itemUse", { source: a, itemStack: new ItemStack("warland:sports_menu") });
await new Promise(resolve => setImmediate(resolve));
assert.equal(nextForm.length, 0);
assert.equal(game.data.readUltimateFieldMatch(A).status, "active");
assert.equal(forms[navigationStart + 1].buttons[0], "Mi partido");
assert.equal(forms[navigationStart + 2].buttons[0], "Cambiar de equipo");
const untouchedRevision = game.data.ultimateMember(a).revision;
nextForm.push("Cambiar de equipo", "Cambiar a Rojo", "Volver");
await game.fieldsMenu.showUltimateFieldDetails(a, A);
assert.equal(game.data.ultimateMember(a).revision, untouchedRevision);
nextForm.push("Finalizar para todos", () => {
  game.data.updateUltimateMatch({ field: A, serial: am.serial }, match => ({ ...match, blue: match.blue + 1 }));
  return "Confirmar finalización";
}, "Volver");
await game.fieldsMenu.showUltimateFieldDetails(a, A);
assert.equal(game.data.readUltimateFieldMatch(A).status, "active");
assert(forms.at(-1).content.includes("Rojo 0 – 1 Azul"));
game.data.updateUltimateMatch({ field: A, serial: am.serial }, match => ({ ...match, blue: 0 }));
const rookie = player("Novato", 0.5);
const firstCourt = "A 0 bloques · En juego\nX 0, Y 0, Z 0";
nextForm.push("Ultimate Frisbee", "Buscar partido", firstCourt, "Volver", "Volver", "Volver", "Cerrar");
await game.menu.openSportsMenu(rookie);
assert.equal(nextForm.length, 0);
assert.equal(game.data.ultimateMember(rookie), null);
const bm = game.data.startUltimateField(B, null), nm = game.data.startUltimateField(N, 15);
assert.equal(am.objective, 5);
assert.equal(am.redPositive, true);
assert.equal(nm.serial, am.serial);
const join = (p, field, serial, team) => game.data.joinUltimateField(p, field, serial, team);
join(mate, A, am.serial, "red"); join(opp, A, am.serial, "blue"); join(remote, B, bm.serial, "red");
const footballMatch = game.football.strictSoccerMatches.start(A, "soccer");
game.football.joinSoccer(a, A, footballMatch.serial, "blue");
assert.equal(game.football.membership(a).team, "blue");
assert.equal(game.data.ultimateMember(a).team, "red");
assert.throws(() => join({ ...a, typeId: "warland:test_dummy_red" }, A, am.serial, "red"));
online.splice(online.indexOf(mate), 1);
nextForm.push("Ver jugadores", "Volver", "Volver");
await game.fieldsMenu.showUltimateFieldDetails(a, A);
assert(forms.at(-2).content.includes("Mate (desconectado)"));
online.push(mate);
const shot = () => game.play.ultimateThrowContext(a);
const catchDisc = (flight, p = mate, air = false, delivered = true) => game.play.fieldDiscCaught(flight, p, delivered, false, "", air);
const score = (f = A) => game.data.readUltimateFieldMatch(f);
unloaded = true;
assert.throws(() => join(guest, A, am.serial, "red"));
unloaded = false;
catchDisc(undefined); // Practice never mutates a historic or official score.
catchDisc(shot(), guest);
catchDisc(shot(), mate, false, false);
catchDisc(shot(), remote);
assert.equal(score().red, 0);
let flight = shot();
join(a, A, am.serial, "red");
catchDisc(flight);
assert.equal(score().red, 0, "membership revision invalidates an in-flight disc");
flight = shot();
catchDisc(flight, mate, true);
join(mate, A, am.serial, "red");
game.play.tickFieldReceptions();
assert.equal(score().red, 0, "receiver revision is checked again at landing");

flight = shot();
catchDisc(flight); catchDisc(flight);
assert.equal(score().red, 1);
assert.equal(soundCount("overworld", "warland.preview.point"), 1);
assert.equal(score().redPositive, false);
assert.equal(score().pull, "red");
assert.equal(score(B).red, 0); assert.equal(score(N).red, 0);
const ground = shot();
game.play.rememberUltimateGroundPull("ground-guest", ground, false);
game.play.fieldDiscPickedUp(guest, "ground-guest", true);
assert.equal(score().pull, "red");
game.play.rememberUltimateGroundPull("ground-dummy", ground, true);
game.play.fieldDiscPickedUp(opp, "ground-dummy", true);
assert.equal(score().pull, "red");

game.play.rememberUltimateGroundPull("ground-reload", ground, false);
game = await boot();
game.play.fieldDiscPickedUp(opp, "ground-reload", true);
assert.equal(score().pull, "red");
assert(messages.some(([id, text]) => id === opp.id && text.includes("puede repetirlo")));
assert.equal(game.data.ultimateMember(mate).team, "red");
game.play.rememberUltimateGroundPull("ground-new", shot(), false);
game.play.fieldDiscPickedUp(opp, "ground-new", true);
assert.equal(score().pull, null);

mate.location.x = -24.5;
const beforeFailure = shot();
failWrite = key => key.startsWith(fieldKey);
catchDisc(beforeFailure);
failWrite = undefined;
game.play.tickFieldReceptions();
assert.equal(score().red, 1, "a failed write must not become a later point");
flight = shot();
afterWrite = key => { if (key.startsWith(fieldKey)) failRead = k => k === key; };
catchDisc(flight);
afterWrite = undefined; failRead = undefined;
assert.equal(score().red, 2);
const announcements = () => messages.filter(([id, m]) => id === a.id && m.includes("¡PUNTO ULTIMATE!")).length;
const beforeRetry = announcements();
game.play.tickFieldReceptions(); game.play.tickFieldReceptions();
assert.equal(announcements(), beforeRetry + 1);
assert.equal(soundCount("overworld", "warland.preview.point"), 2, "only a confirmed write sounds, even after retry");
assert.equal(score().red, 2);
catchDisc(shot(), opp);
assert.equal(score().pull, null);
mate.location.x = 24.5;
catchDisc(shot(), mate, true);
game.play.tickFieldReceptions();
assert.equal(score().red, 3, "valid landing can score");
catchDisc(shot(), opp);
mate.location.x = -24.5;
catchDisc(shot());
catchDisc(shot(), opp);
mate.location.x = 24.5;
const final = shot();
catchDisc(final); catchDisc(final);
assert.equal(score().red, 5); assert.equal(score().status, "finished"); assert.equal(score().pull, null);
assert.equal(messages.filter(([id, m]) => id === a.id && m.includes("Partido de Ultimate finalizado")).length, 1);
assert.equal(game.data.ultimateMember(a), null);
assert.equal(game.data.ultimateMember(remote).serial, bm.serial);
assert.equal(game.football.membership(a).team, "blue");
assert.equal(score(B).status, "active");

const next = game.data.startUltimateField(A, 10);
assert.notEqual(next.serial, am.serial);
assert.throws(() => join(a, A, am.serial, "red"));
join(a, A, next.serial, "red"); join(opp, A, next.serial, "blue");
a.location.x = 24.5; a.slots[0] = disc();
assert.equal(game.pivot.fieldTravelBlocked(a), false);
const beforeTravelSounds = soundCount(a.id, "warland.preview.foul");
a.location.x = 28.5;
assert.equal(game.pivot.fieldTravelBlocked(a), true);
a.inventoryError = true;
assert.equal(game.pivot.fieldTravelBlocked(a), true);
a.inventoryError = false;
game = await boot();
assert.equal(game.pivot.fieldTravelBlocked(a), true, "reloading preserves the current violation");
assert.equal(soundCount(a.id, "warland.preview.foul"), beforeTravelSounds + 1);
assert.equal(game.play.finishUltimateField({ field: A, serial: next.serial }), true);
const rebuilt = game.data.startUltimateField(A, 10);
assert.throws(() => join(a, A, next.serial, "red"));
join(a, A, rebuilt.serial, "red");
assert.equal(game.pivot.fieldTravelBlocked(a), false, "old pivot cannot survive a new serial even with the same disc");
a.location.x = 24;
assert.equal(game.pivot.fieldTravelBlocked(a), true);
join(a, A, rebuilt.serial, "blue");
assert.equal(game.pivot.fieldTravelBlocked(a), false, "team revision resets the stale pivot");
join(opp, A, rebuilt.serial, "red");
opp.location.x = 24.5; remote.location.x = 24.5;
opp.slots[0] = new ItemStack("minecraft:stick"); opp.slots[1] = new ItemStack("minecraft:stick"); remote.slots[0] = undefined;
game.stall.tickUltimateStall();
game.system.currentTick += 200;
game.stall.tickUltimateStall();
assert(a.slots[0]);
assert(messages.some(([id, m]) => id === opp.id && m.includes("Libera una ranura")));
opp.slots[1] = undefined;
game.system.currentTick += 5;
game.stall.tickUltimateStall();
assert.equal(a.slots[0], undefined); assert.equal(opp.slots[1].typeId, "warland:frisbee");
assert.equal(remote.slots[0], undefined, "same location but other match cannot receive");
a.slots[0] = disc();
game.action.show(a, "Carga prioritaria");
game.display.showUltimateFieldScores();
assert.equal(bars.findLast(([id]) => id === a.id)?.[1], "Carga prioritaria");

const savedB = JSON.stringify(score(B));
game.mode.setUltimateByField(false);
assert.equal(game.global.ultimateMatchId(), 0);
assert.equal(game.global.startUltimateMatch(), true);
assert.equal(game.global.inUltimateMatch(a), false);
afterSetThrow = key => key === modeKey;
assert.equal(game.mode.setUltimateByField(true), true);
afterSetThrow = undefined;
assert.equal(game.mode.ultimateByFieldEnabled(), true);
assert.equal(store.get(activeKey), 0);
assert.equal(JSON.stringify(score(B)), savedB);
assert.equal(store.get("warland:ultimate_red_score"), 7);

const third = { ...A, x: 200 };
const three = game.data.startUltimateField(third, 10);
const from = player("Lanzador real", 200.5), to = player("Receptor real", 224.5);
const rival = player("Rival del saque", 218);
to.selectedSlotIndex = 1;
to.slots[0] = undefined;
to.slots[1] = new ItemStack("warland:soccer_boot");
to.isOnGround = false;
join(from, third, three.serial, "red"); join(to, third, three.serial, "red"); join(rival, third, three.serial, "blue");
const tickSport = () => {
  game.system.currentTick++;
  for (const { fn, ticks } of game.intervals) if (ticks === 1) fn();
};
function launchThroughEvents(player = from) {
  const itemStack = player.slots[player.selectedSlotIndex];
  game.after.fire("itemStartUse", { source: player, itemStack });
  game.system.currentTick += 15;
  game.after.fire("itemReleaseUse", { source: player, itemStack });
  assert.equal(player.slots[player.selectedSlotIndex], undefined, "launch removed the item");
  const entity = spawned.at(-1);
  assert.equal(entity.typeId, "warland:frisbee_projectile");
  return entity;
}
const firstFlight = launchThroughEvents();
const pointBeforeDelivery = soundCount("overworld", "warland.preview.point");
rival.location.x = 230; // Clear the pass to the red receiver.
firstFlight.location = { ...to.location, y: 1.55 };
rejectDiscTag = true;
tickSport();
rejectDiscTag = false;
assert.equal(firstFlight.valid, true, "a preparation failure leaves the original disc flying");
assert.equal(soundCount(to.id, "warland.preview.catch"), 0);
assert.equal(to.slots[0], undefined);
tickSport();
assert.equal(firstFlight.valid, false);
assert.equal(score(third).red, 0, "reception in flight waits for ground contact");
assert.equal(soundCount(to.id, "warland.preview.catch"), 1);
assert.equal(soundCount("overworld", "warland.preview.point"), pointBeforeDelivery);
assert.equal(to.slots[0].typeId, "warland:frisbee");
assert.equal(to.slots[1].typeId, "warland:soccer_boot");
assert.equal(to.inputPermissions.isPermissionCategoryEnabled(4), true, "airborne input stays available to land");
to.isOnGround = true;
tickSport();
assert.equal(score(third).red, 1, "airborne catch scores with boots still selected and the received disc in another slot");
assert.equal(score(third).pull, "red");
assert.equal(soundCount(to.id, "warland.preview.catch"), 1);
assert.equal(soundCount("overworld", "warland.preview.point"), pointBeforeDelivery + 1);
tickSport();
assert.equal(to.inputPermissions.isPermissionCategoryEnabled(4), true, "scoring team can reposition before the pull");
rival.location.x = 226;
const beforeStall = messages.length;
game.stall.tickUltimateStall();
game.system.currentTick += 201;
game.stall.tickUltimateStall();
assert(!messages.slice(beforeStall).some(([id, text]) => [from.id, to.id, rival.id].includes(id) && text.includes("Marcaje")), "there is no stall while preparing a pull");
assert.equal(game.play.fieldThrowAllowed(from), false, "pull has to be thrown from the new defending zone");
from.location.x = 224.5;
to.location.x = 226;
rival.location.x = 228;
rival.slots[0] = undefined;
from.slots[0] = disc();
const reservedFlight = launchThroughEvents();
reservedFlight.location = { ...rival.location, y: 1.55 };
tickSport();
assert.equal(reservedFlight.valid, false);
assert.equal(rival.slots[0].typeId, "warland:frisbee", "red teammate in front did not intercept the verified pull");
assert.equal(score(third).pull, null);
assert.equal(rival.inputPermissions.isPermissionCategoryEnabled(4), false);
rival.selectedSlotIndex = 1;
tickSport();
assert.equal(rival.inputPermissions.isPermissionCategoryEnabled(4), false, "switching slots preserves secured possession");
rival.slots[1] = new ItemStack("warland:soccer_boot");
from.location.x = rival.location.x + 1;
from.slots[0] = undefined;
game.stall.tickUltimateStall();
game.system.currentTick += 201;
game.stall.tickUltimateStall();
assert.equal(rival.slots[0], undefined, "selecting a boot does not prevent a live stall transfer");
assert.equal(from.slots[0]?.typeId, "warland:frisbee");
assert.equal(rival.inputPermissions.isPermissionCategoryEnabled(4), true, "losing the disc releases the lock");
from.slots[0] = undefined; rival.slots[1] = undefined;

const pullContext = game.play.ultimateThrowContext(from);
game.data.updateUltimateMatch(pullContext, match => ({ ...match, pull: "red" }));
const verified = game.play.ultimateThrowContext(from);
const groundEntity = from.dimension.spawnEntity("warland:frisbee_dropped", { x: 229, y: 1, z: 0.5 });
game.play.rememberUltimateGroundPull(groundEntity.id, verified, false);
const pickup = (player, target = groundEntity) => game.after.fire("playerInteractWithEntity", { player, target });
pickup(from);
pickup(to);
assert.equal(groundEntity.valid, true);
assert.equal(score(third).pull, "red");
const unrelated = from.dimension.spawnEntity("warland:frisbee_dropped", groundEntity.location);
pickup(rival, unrelated);
assert.equal(score(third).pull, "red", "a similar disc cannot lift the reservation");
rejectDiscTag = true;
pickup(rival);
rejectDiscTag = false;
assert.equal(groundEntity.valid, true, "a failed tag must keep the original reserved drop");
assert.equal(rival.slots.filter(Boolean).length, 1);
groundEntity.failMove = "before";
pickup(rival);
assert.equal(groundEntity.valid, true);
assert.equal(rival.slots.filter(Boolean).length, 1);
assert.equal(score(third).pull, "red");
groundEntity.failMove = "after";
groundEntity.failRemove = "before";
pickup(rival);
assert.equal(groundEntity.valid, true, "cleanup can retry after the single inventory transfer");
assert.equal(score(third).pull, null);
pickup(rival);
assert.equal(groundEntity.valid, false);
assert.equal(rival.slots.filter(Boolean).length, 2, "an empty initialized source cannot issue another item");
game.data.updateUltimateMatch(pullContext, match => ({ ...match, pull: "red" }));
from.slots[0] = disc(); to.slots[0] = undefined;
const oldFlight = launchThroughEvents();
game.mode.setUltimateByField(false);
assert.equal(game.global.startUltimateMatch(), true);
to.location.x = 226;
oldFlight.location = { ...to.location, y: 1.55 };
game.system.currentTick++;
for (const { fn, ticks } of game.intervals) if (ticks === 1) fn();
assert.equal(oldFlight.valid, false);
assert.equal(store.get("warland:ultimate_blue_score"), undefined, "a flight from C cannot alter a global score");
assert.equal(score(third).pull, "red", "the field match remained suspended");
game.script.fire("scriptEventReceive", { id: "warland:ultimate_reset", sourceEntity: a });
assert.equal(store.get("warland:ultimate_red_score"), 0, "the legacy reset still works with C disabled");
game.mode.setUltimateByField(true);
overlaid = true;
game.after.fire("playerPlaceBlock", { block: dimensions.overworld.getBlock({ x: 25, y: 0, z: 0 }), dimension: dimensions.overworld });
assert.throws(() => join(guest, A, rebuilt.serial, "red"), /solapada/);
assert.equal(score().serial, rebuilt.serial, "the overlap check preserves active and historical records");
overlaid = false;

// A native transfer may commit just before either the script or its source disappears.
for (const switchToGlobal of [false, true]) {
  rival.slots.fill(undefined);
  const shell = from.dimension.spawnEntity("warland:frisbee_dropped", groundEntity.location);
  game.play.rememberUltimateGroundPull(shell.id, game.play.ultimateThrowContext(from), false);
  shell.failMove = "after";
  shell.afterMove = () => { shell.unreadableStock = true; rival.inventoryError = true; };
  pickup(rival, shell);
  assert.equal(shell.valid, true, "the script could not confirm the transfer or remove the source");
  assert.equal(rival.slots[0]?.typeId, "warland:frisbee");
  shell.unreadableStock = false;
  rival.inventoryError = false;
  game = await boot();
  if (switchToGlobal) game.mode.setUltimateByField(false);
  pickup(rival, shell);
  assert.equal(shell.valid, false, "the recovered source is empty and removed on interaction");
  assert.equal(rival.slots.filter(Boolean).length, 1, "reload cannot reissue an already moved disc");
  assert.equal(score(third).pull, "red", "an unconfirmed pull survives reload");
  if (switchToGlobal) game.mode.setUltimateByField(true);
}
game.data.updateUltimateMatch(game.play.ultimateThrowContext(from), match => ({ ...match, pull: null }));
rival.slots.fill(undefined);
rival.selectedSlotIndex = 0;
const vanished = from.dimension.spawnEntity("warland:frisbee_dropped", groundEntity.location);
vanished.failMove = "after";
vanished.afterMove = () => { vanished.remove(); vanished.unreadableStock = true; };
pickup(rival, vanished);
assert.equal(vanished.valid, false);
assert.equal(rival.slots.filter(Boolean).length, 1);
const entitiesBeforeThrow = spawned.length;
game.system.currentTick += 16;
launchThroughEvents(rival);
assert.equal(spawned.length, entitiesBeforeThrow + 1, "removing the delivery source cannot lock the received disc");

const touch = new URL("soccer/SoccerTouch.js", root).href;
const soccerField = new URL("soccer/SoccerField.js", root).href;
const seen = new Set();
function reachesField(id) {
  if (id === soccerField) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  const mod = game.modules.get(id);
  const deps = mod.moduleRequests?.map(req => req.specifier) ?? mod.dependencySpecifiers;
  return deps.some(spec => spec.startsWith(".") && reachesField(new URL(spec, id).href));
}
assert.equal(reachesField(touch), false, "no direct or indirect SoccerTouch → SoccerField cycle");
console.log("Lot C module graph, storage failures, field isolation, match lifecycle, pull, pivot, stall and UI passed");
