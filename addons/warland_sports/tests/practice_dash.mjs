import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../behavior_packs/scripts/bedrock/PracticeDash.js", import.meta.url), "utf8")
  .replace(/^import .*;$/gm, "");
function fixture(previousPreference) {
  const events = {}, timers = [], pushes = [], hints = [];
  const state = { mode: "survival", vy: 0, yaw: -90, pitch: { x: 0, z: 0, halfX: 30.5, halfZ: 18.5 } };
  const player = { id: "p", location: { x: 0, y: 65, z: 0 }, dimension: { id: "overworld" }, isOnGround: true,
    getDynamicProperty: () => previousPreference, getGameMode: () => state.mode, getRotation: () => ({ x: 87, y: state.yaw }), getComponent: () => state.riding,
    getVelocity: () => ({ x: 0, y: state.vy, z: 0 }), applyImpulse: vector => pushes.push({ ...vector }), isValid: () => true };
  const afterEvents = {};
  for (const name of ["playerSpawn", "playerDimensionChange", "playerLeave", "playerButtonInput"])
    afterEvents[name] = { subscribe(fn) { events[name] = fn; } };
  const system = { currentTick: 0, run: fn => fn(), runInterval: fn => { events.tick = fn; },
    runTimeout(fn, ticks) { timers.push({ fn, at: system.currentTick + ticks }); } };
  runInNewContext(source, { world: { afterEvents, getAllPlayers: () => [player] }, system, InputButton: { Jump: "jump" },
    GameMode: { survival: "survival", adventure: "adventure" }, ButtonState: { Released: "up", Pressed: "down" },
    practiceDashField: () => state.pitch, ActionBar: { forgetPlayer() {}, show: (_, msg) => hints.push(msg), showIfIdle: (_, msg) => hints.push(msg) } });
  function tick(n = 1) {
    for (let i = 0; i < n; i++) {
      system.currentTick++;
      for (const timer of timers) if (timer.at === system.currentTick) timer.fn();
      events.tick();
    }
  }
  const button = (newButtonState, button = "jump") => events.playerButtonInput({ player, button, newButtonState });
  function takeoff() { player.isOnGround = false; state.vy = 0.32; tick(); }
  function jump() { button("down"); takeoff(); button("up"); button("down"); }
  tick(3);
  return { player, state, events, tick, button, jump, takeoff, pushes, hints };
}
const f = fixture();
f.jump();
assert.equal(f.pushes.length, 1);
assert.equal(f.pushes[0].y, 0);
assert(Math.abs(f.pushes[0].x - 0.39) < 0.00001 && Math.abs(f.pushes[0].z) < 0.00001);
f.button("up"); f.button("down"); assert.equal(f.pushes.length, 1);
f.player.isOnGround = true; f.state.vy = 0; f.tick(6); f.jump();
assert.equal(f.pushes.length, 1, "landing cannot bypass cooldown");
f.player.isOnGround = true; f.state.vy = 0; f.tick(80); f.state.yaw = 0; f.jump();
assert.equal(f.pushes.length, 2); assert.equal(f.pushes[1].z, 0.39);
for (const modify of [
  x => x.state.mode = "creative", x => x.state.mode = "spectator", x => x.player.isGliding = true,
  x => x.player.isInWater = true, x => x.player.isClimbing = true, x => x.state.riding = {},
  x => x.state.pitch = undefined, x => x.player.location.x = 28
]) {
  const x = fixture(); modify(x); x.jump(); assert.equal(x.pushes.length, 0);
}
for (const interrupt of [
  x => x.tick(9), x => x.state.pitch = undefined, x => x.player.dimension.id = "the_end",
  x => x.events.playerDimensionChange({ player: x.player }), x => x.events.playerSpawn({ player: x.player }),
  x => x.events.playerLeave({ playerId: x.player.id }), x => x.state.mode = "creative",
  x => { x.player.isOnGround = true; x.tick(2); }
]) {
  const x = fixture(); x.button("down"); x.takeoff(); x.button("up"); interrupt(x); x.button("down"); assert.equal(x.pushes.length, 0);
}
const countdown = fixture();
countdown.jump();
assert.deepEqual(countdown.hints, ["Dash · 2,3 s"]);
countdown.tick(5);
assert.deepEqual(countdown.hints, ["Dash · 2,3 s"]);
countdown.tick(1);
assert.equal(countdown.hints.at(-1), "Dash · 2 s");
countdown.tick(20);
assert.equal(countdown.hints.at(-1), "Dash · 1 s");
countdown.tick(19);
assert.deepEqual(countdown.hints, ["Dash · 2,3 s", "Dash · 2 s", "Dash · 1 s"]);
countdown.tick(1);
assert.equal(countdown.hints.at(-1), "Dash listo");
countdown.tick(100);
assert.equal(countdown.hints.length, 4, "ready is shown once");
for (const interrupt of [
  x => x.events.playerLeave({ playerId: x.player.id }),
  x => x.events.playerDimensionChange({ player: x.player }),
  x => x.events.playerSpawn({ player: x.player })
]) {
  const x = fixture(); x.jump(); x.tick(3); interrupt(x); x.tick(80);
  assert.deepEqual(x.hints, ["Dash · 2,3 s"], "discard pending HUD after leaving this dash session");
}
for (const elapsed of [45, 46]) {
  const x = fixture(); x.jump(); x.player.isOnGround = true; x.state.vy = 0;
  x.tick(elapsed); x.jump();
  assert.equal(x.pushes.length, elapsed === 46 ? 2 : 1, "first press becomes available at tick 46");
}
const held = fixture(); held.button("down"); held.takeoff(); held.button("down"); assert.equal(held.pushes.length, 0);
const fall = fixture(); fall.player.isOnGround = false; fall.state.vy = -0.12; fall.button("down"); fall.tick(); fall.button("up"); fall.button("down"); assert.equal(fall.pushes.length, 0);
for (const saved of [undefined, true, false]) {
  const x = fixture(saved);
  x.jump();
  assert.equal(x.pushes.length, 1, "all players can dash on joining with any legacy preference");
  x.events.playerLeave({ playerId: x.player.id });
  x.player.isOnGround = true; x.state.vy = 0;
  x.tick(46);
  x.events.playerSpawn({ player: x.player });
  x.tick(3); x.jump();
  assert.equal(x.pushes.length, 2, "dash is automatically available after reconnecting");
}
const outside = fixture();
outside.state.pitch = undefined;
outside.jump();
assert.deepEqual(outside.hints, [], "ordinary jumps outside sports pitches stay silent");
const delayed = fixture(); delayed.button("down"); delayed.button("up"); delayed.button("down"); delayed.takeoff(); assert.equal(delayed.pushes.length, 1);
// Dash hints share the action bar with catches, the kick meter and other match feedback.
const barSource = readFileSync(new URL("../behavior_packs/scripts/core/ActionBar.js", import.meta.url), "utf8");
let now = 1000;
const barContext = { Date: { now: () => now } };
const bar = runInNewContext(barSource.replace("export class", "class") + "\nActionBar;", barContext);
function hud(id) {
  const lines = [];
  return { id, lines, onScreenDisplay: { setActionBar: text => lines.push(text) } };
}
const keeper = hud("keeper"), runner = hud("runner");
bar.show(keeper, "¡Atajada!");
bar.showIfIdle(keeper, "Dash · 1 s");
bar.showIfIdle(runner, "Dash · 1 s");
assert.deepEqual(keeper.lines, ["¡Atajada!"]);
assert.deepEqual(runner.lines, ["Dash · 1 s"]);
now += 2000;
bar.showIfIdle(keeper, "Dash listo");
assert.deepEqual(keeper.lines, ["¡Atajada!", "Dash listo"]);
bar.showScore(keeper, "Marcador");
assert.equal(keeper.lines.at(-1), "Dash listo", "score refresh cannot erase a fresh dash notice");
bar.showIfIdle(keeper, "Dash · 2,3 s");
assert.equal(keeper.lines.at(-1), "Dash · 2,3 s", "a new dash notice can replace the previous one");
bar.showControl(keeper, "ball", "Conducción");
assert.equal(keeper.lines.at(-1), "Conducción", "possession notices take priority during a match");
bar.showIfIdle(keeper, "Dash · 2 s");
assert.equal(keeper.lines.at(-1), "Conducción");
bar.showIfIdle(runner, "Dash listo");
now += 1500;
bar.showScore(runner, "Marcador");
assert.equal(runner.lines.at(-1), "Marcador", "score returns after the ready notice");
console.log("Practice dash gesture, physics request, boundaries, exclusions and lifecycle passed");
