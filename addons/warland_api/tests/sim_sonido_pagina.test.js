// Sonido de la página (web/sonido.js): todo por inyección, sin DOM ni red.
import assert from 'node:assert/strict';
import test from 'node:test';
import {elegirPonderado, crearSonido} from '../tools/simulador/web/sonido.js';

const a = (nombre, extra = {}) => ({nombre, existe: true, reproducible: true, peso: 1, volumen: 0.8, tono: 1.25, ...extra});
const DEFS = {
  'regr.pulsar': {ok: true, archivos: [a('sounds/p.ogg')]},
  'regr.variado': {ok: true, archivos: [a('sounds/a.ogg', {peso: 3}), a('sounds/b.ogg', {peso: 1})]},
  'regr.parcial': {ok: true, motivo: 'sin archivo', archivos: [a('sounds/a.ogg'), a('sounds/z.ogg', {existe: false, reproducible: false})]},
  'regr.invertido': {ok: true, archivos: [a('sounds/z.ogg', {existe: false, reproducible: false}), a('sounds/b.ogg')]},
  'regr.grave': {ok: false, motivo: 'sin definición', archivos: []},
  'regr.agudo': {ok: false, motivo: 'formato no reproducible', archivos: [a('sounds/x.fsb', {reproducible: false})]},
  'a b&c': {ok: true, archivos: [a('sounds/p.ogg')]},
};
const MSG_BLOQ = 'El navegador mantiene el audio bloqueado: haz clic en la página y vuelve a pulsar.';

function montar({defs = DEFS, aleatorio = () => 0, plazoResume = 1000, resume, sinCtx = false, opciones = {}, decodeFalla = false, archivoFalla = false} = {}) {
  const peticiones = [];
  const avisos = [];
  const mensajes = [];
  const fuentes = [];
  const ctxs = [];
  class Ctx {
    state = 'suspended';
    destination = {};
    constructor() { ctxs.push(this); }
    resume() { return resume ? resume(this) : (this.state = 'running', Promise.resolve()); }
    async decodeAudioData(ab) {
      if (ab.detached) throw new Error('ArrayBuffer ya consumido');
      ab.detached = true; // como el real: lo consume
      if (decodeFalla) throw new Error('no decodifica');
      return {buffer: true};
    }
    createGain() { return {gain: {value: 1}, connect() {}}; }
    createBufferSource() {
      const f = {playbackRate: {value: 1}, connect() {}, started: false, start() { this.started = true; }};
      fuentes.push(f);
      return f;
    }
  }
  const buscar = async (url) => {
    peticiones.push(url);
    const m = /sonido_ui\?id=([^&]*)$/.exec(url);
    if (m) {
      const def = defs[decodeURIComponent(m[1])];
      if (!def) return {ok: false, status: 404, json: async () => ({})};
      if (def.red) throw new Error('red');
      return {ok: true, status: 200, json: async () => def};
    }
    if (archivoFalla) return {ok: false, status: 404};
    return {ok: true, status: 200, arrayBuffer: async () => ({detached: false})};
  };
  const s = crearSonido({
    AudioContextClase: sinCtx ? undefined : Ctx, buscar, aleatorio, plazoResume,
    avisar: (t) => avisos.push(t), mensaje: (t) => mensajes.push(t),
    activo: () => opciones.activo ?? true, encendido: () => opciones.encendido ?? true,
  });
  return {s, peticiones, avisos, mensajes, fuentes, ctxs};
}

test('elegirPonderado sortea por pesos', () => {
  assert.equal(elegirPonderado([3, 1], () => 0), 0);
  assert.equal(elegirPonderado([3, 1], () => 0.74), 0);
  assert.equal(elegirPonderado([3, 1], () => 0.75), 1);
  assert.equal(elegirPonderado([3, 1], () => 0.999), 1);
  assert.equal(elegirPonderado([1], () => 0.5), 0);
  assert.equal(elegirPonderado([1, 1, 1], () => 0.5), 1);
});

test('clic: contexto síncrono, peticiones, ajustes de la definición y caché del AudioBuffer', async () => {
  const t = montar();
  assert.equal(t.ctxs.length, 0, 'no se crea al montar');
  const p = t.s.reproducir('regr.pulsar', {});
  assert.equal(t.ctxs.length, 1, 'se crea antes de cualquier await');
  assert.equal(await p, 'sono');
  assert.deepEqual(t.peticiones, ['/api/animacion/sonido_ui?id=regr.pulsar', '/api/animacion/sonido_ui/archivo?id=regr.pulsar&n=0']);
  assert.equal(t.fuentes.length, 1);
  assert.ok(t.fuentes[0].started);
  assert.equal(t.fuentes[0].playbackRate.value, 1.25);
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'sono');
  assert.equal(t.peticiones.length, 2, 'sin nueva petición');
  assert.equal(t.fuentes.length, 2);
  assert.equal(t.ctxs.length, 1);
});

test('id con espacios y & va codificado', async () => {
  const t = montar();
  assert.equal(await t.s.reproducir('a b&c', {}), 'sono');
  assert.deepEqual(t.peticiones, ['/api/animacion/sonido_ui?id=a%20b%26c', '/api/animacion/sonido_ui/archivo?id=a%20b%26c&n=0']);
});

test('volumen y tono: manda la llamada, acotados, no finitos caen al archivo', async () => {
  const valores = async (op) => {
    const ganancias = [];
    const t = montar();
    // el contexto ya existe (se crea síncrono): interceptamos createGain
    const p = t.s.reproducir('regr.pulsar', op);
    const ctx = t.ctxs[0];
    const cg = ctx.createGain.bind(ctx);
    ctx.createGain = () => { const g = cg(); ganancias.push(g); return g; };
    await p;
    return {g: ganancias[0].gain.value, r: t.fuentes[0].playbackRate.value};
  };
  assert.deepEqual(await valores({volumen: 0.6, tono: 2}), {g: 0.6, r: 2});
  assert.deepEqual(await valores({volumen: 5, tono: 10}), {g: 1, r: 4});
  assert.deepEqual(await valores({volumen: -1, tono: 0.1}), {g: 0, r: 0.25});
  assert.deepEqual(await valores({volumen: NaN, tono: NaN}), {g: 0.8, r: 1.25});
  assert.deepEqual(await valores({volumen: Infinity}), {g: 0.8, r: 1.25});
});

test('sorteo ponderado solo entre reproducibles, n = índice en archivos', async () => {
  const n = async (id, aleatorio) => {
    const t = montar({aleatorio: () => aleatorio});
    await t.s.reproducir(id, {});
    return t.peticiones.at(-1);
  };
  assert.match(await n('regr.variado', 0.1), /&n=0$/);
  assert.match(await n('regr.variado', 0.9), /&n=1$/);
  for (const x of [0, 0.5, 0.99]) {
    assert.match(await n('regr.parcial', x), /&n=0$/);
    assert.match(await n('regr.invertido', x), /&n=1$/);
  }
});

test('avisos: sin definición, formato y parcial, una vez por texto', async () => {
  const t = montar();
  assert.equal(await t.s.reproducir('regr.grave', {}), 'omitido');
  assert.equal(await t.s.reproducir('regr.grave', {}), 'omitido');
  assert.deepEqual(t.avisos, ["sonido 'regr.grave': sin definición en sound_definitions"]);
  assert.ok(t.peticiones.every((u) => !u.includes('/archivo')));
  assert.equal(t.fuentes.length, 0);
  for (let i = 0; i < 3; i++) assert.equal(await t.s.reproducir('regr.agudo', {}), 'omitido');
  assert.equal(t.avisos.filter((x) => x.includes('regr.agudo')).length, 1);
  assert.equal(await t.s.reproducir('regr.parcial', {}), 'sono');
  assert.equal(await t.s.reproducir('regr.parcial', {}), 'sono');
  assert.deepEqual(t.avisos.filter((x) => x.includes('regr.parcial')), ["sonido 'regr.parcial': sin archivo"]);
});

test('ok sin archivo reproducible: fallo con aviso una vez', async () => {
  const t = montar({defs: {v: {ok: true, archivos: [a('sounds/x.fsb', {reproducible: false})]}}});
  assert.equal(await t.s.reproducir('v', {}), 'fallo');
  assert.equal(await t.s.reproducir('v', {}), 'fallo');
  assert.deepEqual(t.avisos, ["sonido 'v': formato no reproducible"]);
});

test('fallos: HTTP, red, descarga y decodificación; con caché de promesas', async () => {
  let t = montar();
  assert.equal(await t.s.reproducir('x', {}), 'fallo');
  assert.equal(await t.s.reproducir('x', {}), 'fallo');
  assert.deepEqual(t.avisos, ["sonido 'x': sin archivo"]);
  assert.equal(t.peticiones.length, 1);

  t = montar({defs: {...DEFS, x: {red: true}}});
  assert.equal(await t.s.reproducir('x', {}), 'fallo');
  assert.deepEqual(t.avisos, ["sonido 'x': sin archivo"]);

  t = montar({archivoFalla: true});
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'fallo');
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'fallo');
  assert.deepEqual(t.avisos, ["sonido 'regr.pulsar': sin archivo"]);
  assert.equal(t.peticiones.length, 2);

  t = montar({decodeFalla: true});
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'fallo');
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'fallo');
  assert.deepEqual(t.avisos, ["sonido 'regr.pulsar': formato no reproducible"]);
  assert.equal(t.peticiones.length, 2);
});

test('llamadas simultáneas: una petición por URL', async () => {
  const t = montar();
  const r = await Promise.all([t.s.reproducir('regr.pulsar', {}), t.s.reproducir('regr.pulsar', {})]);
  assert.deepEqual(r, ['sono', 'sono']);
  assert.equal(t.peticiones.length, 2);
});

test('activo falso: nada; casilla apagada: solo sonido_ui y sin contexto', async () => {
  let t = montar({opciones: {activo: false}});
  assert.equal(await t.s.reproducir('regr.grave', {}), 'omitido');
  assert.deepEqual([t.peticiones, t.avisos, t.ctxs.length], [[], [], 0]);
  t = montar({opciones: {encendido: false}});
  assert.equal(await t.s.reproducir('regr.grave', {}), 'omitido');
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'omitido');
  assert.deepEqual(t.peticiones, ['/api/animacion/sonido_ui?id=regr.grave', '/api/animacion/sonido_ui?id=regr.pulsar']);
  assert.equal(t.avisos.length, 1);
  assert.equal(t.ctxs.length, 0);
});

test('bloqueo: resume pendiente o contexto que no queda running', async () => {
  let t = montar({plazoResume: 5, resume: () => new Promise(() => {})});
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'bloqueado');
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'bloqueado');
  assert.equal(t.peticiones.length, 2, 'descarga y decodificación ya hechas');
  assert.deepEqual(t.mensajes, [MSG_BLOQ]);
  assert.equal(t.fuentes.length, 0);

  t = montar({resume: () => Promise.resolve()});
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'bloqueado');
  assert.deepEqual(t.mensajes, [MSG_BLOQ]);

  t = montar({sinCtx: true});
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'omitido');
  assert.equal(await t.s.reproducir('regr.pulsar', {}), 'omitido');
  assert.deepEqual(t.peticiones, []);
  assert.deepEqual(t.mensajes, ['Este navegador no tiene AudioContext: no se oirán los sonidos.']);
});

test('resume() se llama dentro del gesto y un sonido posterior limpia el mensaje de bloqueo', async () => {
  const llamadas = [];
  const t = montar({resume: (c) => { llamadas.push('resume'); c.state = 'running'; return Promise.resolve(); }});
  const p = t.s.reproducir('regr.pulsar', {});
  assert.deepEqual(llamadas, ['resume'], 'resume antes de cualquier await');
  assert.equal(await p, 'sono');
  assert.deepEqual(t.mensajes, ['']);
});
