// Vídeo, Task 8: flags --video, --png, --fps, --bucles, --duracion-max y --lado-max de `npm run animar` (procesos hijos, packs inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {omitirSinFfmpeg, crearOggPitido} = await imp('tests/helpers/medios_prueba.mjs');
const {sondear} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');

const omitir = omitirSinFfmpeg();
const opc = {skip: omitir || false};
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'video-cli-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const SIN_CLIENTE = path.join(os.tmpdir(), 'no-existe-cliente');
function correr(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: SIN_CLIENTE, ...env}});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {codigo: r.status, stdout: r.stdout, stderr: r.stderr, traza};
}
function pack() { const d = tmp(); packCriatura(d, {id: 'oso', addon: 'prueba'}); return d; }
const base = (p, out) => ['--criatura', 'prueba:oso', '--pack', p, '--salida', out, '--hasta-tick', '10'];

test('--video .mp4 (sin nombre) es un error de argumentos y no escribe nada', () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', '.mp4']);
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /--video/);
  assert.equal(fs.existsSync(out), false);
});

test('(a) --video out.mp4 --calidad juego: MP4 y JSON en --salida, sin PNG; el JSON cumple el contrato', opc, async () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', 'out.mp4', '--calidad', 'juego', '--tam', '64', '--fps', '30']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(out).sort(), ['out.json', 'out.mp4']);
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'out.json'), 'utf8'));
  assert.equal(meta.version, 1);
  assert.deepEqual(Object.keys(meta.video).sort(), ['alto', 'ancho', 'archivo', 'duracion_s', 'fotogramas', 'fps', 'recortado']);
  assert.equal(meta.video.ancho, 64);
  assert.equal(meta.video.fps, 30);
  assert.equal(meta.calidad.perfil, 'juego');
  assert.deepEqual(r.traza.video, {archivo: 'out.mp4', json: 'out.json'});
  assert.match(r.stderr, /vídeo: out\.mp4/);
  assert.match(r.stderr, /avisos del vídeo/);
  const s = await sondear(path.join(out, 'out.mp4'));
  assert.equal(s.ancho, 64);
  assert.equal(meta.video.duracion_s, (10 / 20) + 1); // criatura implícita: clip + 1 s de cola
});

test('(b) --video --png escribe también los PNG; el nombre por defecto sale del escenario', opc, () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', '--png', '--calidad', 'juego', '--tam', '64', '--fps', '10']);
  assert.equal(r.codigo, 0, r.stderr);
  const f = fs.readdirSync(out);
  assert.ok(f.some((n) => n.endsWith('.png')), f.join());
  assert.ok(f.includes('criatura_prueba_oso.mp4') && f.includes('criatura_prueba_oso.json'), f.join());
});

test('(c) valores fuera de rango: código 1 y el mensaje nombra el flag', () => {
  const p = pack(); const out = path.join(tmp(), 's');
  for (const [args, re] of [[['--fps', '0'], /--fps/], [['--fps', '200'], /--fps/], [['--bucles', '0'], /--bucles/], [['--tam', '63'], /--tam/],
    [['--duracion-max', '0'], /--duracion-max/], [['--lado-max', '8'], /--lado-max/], [['--video', '../x.mp4'], /--video/], [['--video', '/tmp/x.mp4'], /--video/]]) {
    const r = correr([...base(p, out), '--video', ...args]);
    assert.equal(r.codigo, 1, `${args}: ${r.stderr}`);
    assert.match(r.stderr, re, args.join(' '));
  }
  const sin = correr([...base(p, out), '--fps', '30']);
  assert.equal(sin.codigo, 1);
  assert.match(sin.stderr, /--fps.*--video/);
  assert.equal(fs.existsSync(out), false, 'ningún argumento erróneo escribe nada');
});

test('(d) sin ffmpeg: código 1, "ffmpeg no disponible" y con --png los PNG existen', () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', '--png', '--tam', '32'], {WARLAND_FFMPEG: path.join(os.tmpdir(), 'no-hay-ffmpeg')});
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /ffmpeg no disponible: /);
  assert.ok(fs.readdirSync(out).some((n) => n.endsWith('.png')));
  assert.ok(!fs.readdirSync(out).some((n) => n.endsWith('.mp4')));
});

test('(e) --video con perfil básico emite el aviso del perfil', opc, () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', '--tam', '32', '--fps', '10']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.includes('vídeo con perfil básico: sin luz, niebla ni cielo'), JSON.stringify(r.traza.avisos));
  assert.match(r.stderr, /vídeo con perfil básico: sin luz, niebla ni cielo/);
});

test('(f) sin flags de vídeo la salida de la traza no cambia (sin campo video) y --png se acepta', () => {
  const p = pack();
  const a = correr([...base(p, path.join(tmp(), 'a'))]);
  const b = correr([...base(p, path.join(tmp(), 'b')), '--png']);
  assert.equal(a.codigo, 0, a.stderr);
  assert.equal(a.traza.video, undefined);
  const h = (t) => crypto.createHash('sha256').update(JSON.stringify({...t, clientes: t.clientes.map((c) => ({...c, png: undefined}))})).digest('hex');
  assert.equal(h(a.traza), h(b.traza));
});

test('(g) --duracion-max 1 recorta con aviso en stderr y en el JSON', opc, () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', 'c.mp4', '--tam', '32', '--fps', '10', '--bucles', '4', '--duracion-max', '1']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.match(r.stderr, /recortado a 1 s/);
  const meta = JSON.parse(fs.readFileSync(path.join(out, 'c.json'), 'utf8'));
  assert.equal(meta.video.recortado, true);
  assert.ok(meta.avisos.some((t) => /recortado a 1 s/.test(t)));
});

test('(h) ni la salida ni el JSON contienen el directorio personal', opc, () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', 'h.mp4', '--tam', '32', '--fps', '10']);
  assert.equal(r.codigo, 0, r.stderr);
  const casa = os.homedir();
  const json = fs.readFileSync(path.join(out, 'h.json'), 'utf8');
  for (const t of [r.stdout, r.stderr, json]) assert.ok(!t.includes(casa), 'ruta personal en la salida');
});

test('(i) con sonido: el audio del MP4 existe y --sin-png/--luz inválida avisan', opc, async () => {
  const p = pack();
  crearOggPitido({dir: path.join(p, 'sounds/prueba/oso'), nombre: 'golpe', duracion_s: 0.2});
  const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', 'a.mp4', '--tam', '32', '--fps', '10', '--calidad', 'juego', '--luz', '99']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((t) => /luz/.test(t) && /99/.test(t)));
  const s = await sondear(path.join(out, 'a.mp4'));
  assert.ok(s.audio, 'pista de audio presente');
});

test('(j) --luz inválida con calidad básica y con --sin-png avisa', () => {
  const p = pack();
  const a = correr([...base(p, path.join(tmp(), 'a')), '--luz', '99', '--sin-png']);
  assert.equal(a.codigo, 0, a.stderr);
  assert.ok(a.traza.avisos.some((t) => /--luz y --fondo solo se usan con --calidad juego/.test(t)), JSON.stringify(a.traza.avisos)); // en básica se ignora: un solo aviso general
  const b = correr([...base(p, path.join(tmp(), 'b')), '--calidad', 'juego', '--luz', '99', '--sin-png']);
  assert.ok(b.traza.avisos.some((t) => /luz/.test(t) && /99/.test(t)), JSON.stringify(b.traza.avisos));
});

test('(k) --supuesto fps con --video: manda --fps y avisa', opc, () => {
  const p = pack(); const out = path.join(tmp(), 's');
  const r = correr([...base(p, out), '--video', 'k.mp4', '--tam', '32', '--fps', '10', '--supuesto', 'fps=20']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.fps, 10);
  assert.ok(r.traza.avisos.some((t) => /--supuesto fps=20/.test(t) && /--fps/.test(t)), JSON.stringify(r.traza.avisos));
});

test('(l) sin --salida el resumen del vídeo nombra el directorio', opc, () => {
  const p = pack();
  const r = correr(['--criatura', 'prueba:oso', '--pack', p, '--hasta-tick', '10', '--video', '--tam', '32', '--fps', '10']);
  assert.equal(r.codigo, 0, r.stderr);
  const linea = r.stderr.split('\n').find((l) => l.startsWith('vídeo: '));
  assert.match(linea, / en \S*warland-animar-\S+$/);
  const dir = /en (\S+)$/.exec(linea)[1];
  const real = fs.readdirSync(os.tmpdir()).filter((n) => dir.endsWith(n) && n.startsWith('warland-animar-'));
  assert.equal(real.length, 1, dir);
  assert.ok(fs.existsSync(path.join(os.tmpdir(), real[0], 'criatura_prueba_oso.mp4')));
  assert.ok(!linea.includes(os.tmpdir()), 'sin ruta absoluta');
  fs.rmSync(path.join(os.tmpdir(), real[0]), {recursive: true, force: true});
});
