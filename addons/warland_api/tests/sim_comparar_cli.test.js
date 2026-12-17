// Comparación, Task 11: flags --comparar, --desfase, --recorte y --laminas de `npm run animar` (procesos hijos; medios sintéticos).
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
const {omitirSinFfmpeg, crearOggPitido, crearVideoPitido, binariosPrueba} = await imp('tests/helpers/medios_prueba.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');

const omitir = omitirSinFfmpeg();
const opc = {skip: omitir || false};
const info = omitir ? undefined : binariosPrueba(); // un único sondeo, el mismo que decide si se omite
const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cmp-cli-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const SIN_CLIENTE = path.join(os.tmpdir(), 'no-existe-cliente');
function correr(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: SIN_CLIENTE, ...env}});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {codigo: r.status, stdout: r.stdout, stderr: r.stderr, traza};
}
const sha = (ruta) => crypto.createHash('sha256').update(fs.readFileSync(ruta)).digest('hex');

// Escenario con dos sonidos (0,5 s y 1,5 s) sobre un pack inventado; la CLI lo carga por ruta.
function montaje() {
  const d = tmp();
  const p = path.join(d, 'pack');
  packCriatura(p, {id: 'oso', addon: 'prueba'});
  crearOggPitido({dir: path.join(p, 'sounds/prueba/oso'), nombre: 'golpe', duracion_s: 0.2});
  const esc = path.join(d, 'esc.mjs');
  fs.writeFileSync(esc, `export default {nombre: 'esc_cmp', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 40, capturas: [{tick: 0}],
    eventos: [{tick: 10, tipo: 'sonido', id: 'prueba.oso.golpe'}, {tick: 30, tipo: 'sonido', id: 'prueba.oso.golpe'}], supuestos: {fps: 30}}};\n`);
  return {d, p, esc};
}
const args = (m, out, extra = []) => ['--escenario', m.esc, '--pack', m.p, '--salida', out, '--tam', '64', '--fps', '30', '--calidad', 'juego', ...extra];
const grabacion = (extra = {}) => crearVideoPitido({dir: tmp(), nombre: 'grab', duracion_s: 4, pitido_en_s: 1.25, ancho: 320, alto: 180, ...extra});
function grabacionMuda() {
  const ruta = path.join(tmp(), 'muda.mp4');
  const r = spawnSync(info.ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30', '-t', '4', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-y', ruta]);
  assert.equal(r.status, 0, String(r.stderr));
  return ruta;
}

test('(a) --comparar con grabación sintética: tres archivos, desfase impreso y código 0', opc, () => {
  const m = montaje(); const out = path.join(tmp(), 's'); const g = grabacion();
  const r = correr(args(m, out, ['--comparar', g]));
  assert.equal(r.codigo, 0, r.stderr);
  const f = fs.readdirSync(out);
  for (const n of ['esc_cmp_lado_a_lado.mp4', 'esc_cmp_lamina.png', 'esc_cmp_comparacion.json']) assert.ok(f.includes(n), f.join());
  assert.ok(f.includes('esc_cmp.mp4') && f.includes('esc_cmp.json'), 'implica --video');
  const c = r.traza.comparacion;
  assert.deepEqual(Object.keys(c).sort(), ['desfase_s', 'json', 'lado_a_lado', 'lamina', 'origen_desfase']);
  assert.equal(c.origen_desfase, 'automatico');
  assert.equal(c.lado_a_lado, 'esc_cmp_lado_a_lado.mp4');
  assert.equal(c.lamina, 'esc_cmp_lamina.png');
  assert.equal(c.json, 'esc_cmp_comparacion.json');
  assert.ok(Math.abs(c.desfase_s - 0.75) < 0.06, `desfase ${c.desfase_s}`); // grabación 1,25 s menos simulación 0,5 s
  const meta = JSON.parse(fs.readFileSync(path.join(out, c.json), 'utf8'));
  assert.equal(meta.desfase_s, c.desfase_s);
  assert.equal(meta.fotogramas_lamina.t_s_simulacion.length, 8);
  assert.match(r.stderr, /comparación: desfase/);
  assert.ok(!r.stderr.includes(os.homedir()) && !r.stdout.includes(os.homedir()));
});

test('(b) grabación muda sin --desfase: código 1, el mensaje pide --desfase y no queda ningún archivo', opc, () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const r = correr(args(m, out, ['--comparar', grabacionMuda()]));
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /--desfase/);
  assert.deepEqual(fs.existsSync(out) ? fs.readdirSync(out) : [], []);
  const ok = correr(args(m, out, ['--comparar', grabacionMuda(), '--desfase', '0.25', '--laminas', '4']));
  assert.equal(ok.codigo, 0, ok.stderr);
  assert.equal(ok.traza.comparacion.origen_desfase, 'manual');
  assert.equal(ok.traza.comparacion.desfase_s, 0.25);
  const meta = JSON.parse(fs.readFileSync(path.join(out, ok.traza.comparacion.json), 'utf8'));
  assert.equal(meta.fotogramas_lamina.t_s_simulacion.length, 4);
});

test('(c) --comparar de un archivo que no existe: código 1, nombra el flag y no escribe nada', () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const r = correr(args(m, out, ['--comparar', 'noexiste.mp4']));
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /--comparar/);
  assert.equal(fs.existsSync(out), false);
});

test('(d) --recorte, --desfase y --laminas mal formados: código 1 con el flag en el mensaje', () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const g = path.join(m.d, 'x.mp4'); fs.writeFileSync(g, 'no es un vídeo');
  for (const [extra, re] of [[['--recorte', '1,2,3'], /--recorte/], [['--recorte', '1,2,0,4'], /--recorte/], [['--recorte', '-1,2,3,4'], /--recorte/], [['--recorte', '1,2,3,x'], /--recorte/],
    [['--desfase', 'abc'], /--desfase/], [['--desfase', 'Infinity'], /--desfase/], [['--laminas', '0'], /--laminas/], [['--laminas', '17'], /--laminas/], [['--laminas', '2.5'], /--laminas/]]) {
    const r = correr(args(m, out, ['--comparar', g, ...extra]));
    assert.equal(r.codigo, 1, `${extra}: ${r.stderr}`);
    assert.match(r.stderr, re, extra.join(' '));
  }
  for (const f of ['--desfase', '--recorte', '--laminas']) {
    const r = correr(args(m, out, [f, f === '--recorte' ? '1,2,3,4' : '1']));
    assert.equal(r.codigo, 1, f);
    assert.match(r.stderr, new RegExp(`${f}.*--comparar`));
  }
  assert.equal(fs.existsSync(out), false);
});

test('(d2) --recorte válido llega al JSON; uno fuera del encuadre es código 1 sin archivos', opc, () => {
  const m = montaje(); const out = path.join(tmp(), 's'); const g = grabacion();
  const r = correr(args(m, out, ['--comparar', g, '--recorte', '10,10,200,100']));
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, r.traza.comparacion.json), 'utf8')).recorte, [10, 10, 200, 100]);
  const fuera = path.join(tmp(), 'f');
  const q = correr(args(m, fuera, ['--comparar', g, '--recorte', '300,10,200,100']));
  assert.equal(q.codigo, 1, q.stderr);
  assert.match(q.stderr, /recorte/);
  assert.deepEqual(fs.existsSync(fuera) ? fs.readdirSync(fuera) : [], []);
});

test('(e) no modifica la grabación ni escribe fuera de --salida', opc, () => {
  const m = montaje(); const out = path.join(tmp(), 's'); const g = grabacion();
  const dirG = path.dirname(g);
  const antes = [sha(g), fs.readdirSync(dirG).join(), fs.readdirSync(m.d).sort().join()];
  const r = correr(args(m, out, ['--comparar', g]));
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual([sha(g), fs.readdirSync(dirG).join(), fs.readdirSync(m.d).sort().join()], antes);
});

test('(f) sin --comparar la traza no trae `comparacion` y es idéntica a la de --video', opc, () => {
  const m = montaje();
  const a = correr(args(m, path.join(tmp(), 'a'), ['--video']));
  const b = correr(args(m, path.join(tmp(), 'b'), ['--video']));
  assert.equal(a.codigo, 0, a.stderr);
  assert.equal(a.traza.comparacion, undefined);
  assert.equal(a.stdout, b.stdout);
  const con = correr(args(m, path.join(tmp(), 'c'), ['--comparar', grabacion()]));
  const sin = {...con.traza}; delete sin.comparacion;
  assert.equal(JSON.stringify(sin), JSON.stringify(a.traza));
});

test('(g) sin ffmpeg: código 1 y mensaje de ffmpeg', () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const g = path.join(m.d, 'x.mp4'); fs.writeFileSync(g, 'x');
  const r = correr(args(m, out, ['--comparar', g]), {WARLAND_FFMPEG: path.join(os.tmpdir(), 'no-hay-ffmpeg')});
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /ffmpeg no disponible/);
});

test('(h) --desfase vacío o en blanco es error de argumentos', () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const g = path.join(m.d, 'x.mp4'); fs.writeFileSync(g, 'x');
  for (const v of ['', '   ']) {
    const r = correr(args(m, out, ['--comparar', g, '--desfase', v]));
    assert.equal(r.codigo, 1, JSON.stringify(v));
    assert.match(r.stderr, /--desfase/);
  }
  assert.equal(fs.existsSync(out), false);
});

test('(i) un escenario cuyo nombre empieza por "_" da un nombre de comparación válido', opc, () => {
  const m = montaje(); const out = path.join(tmp(), 's');
  const esc = path.join(m.d, 'e2.mjs');
  fs.writeFileSync(esc, fs.readFileSync(m.esc, 'utf8').replace("'esc_cmp'", "'_raro'"));
  const r = correr(['--escenario', esc, ...args({...m, esc}, out, ['--comparar', grabacion()]).slice(2)]);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.comparacion.lado_a_lado, 'sim__raro_lado_a_lado.mp4');
});

test('(j) --comparar nunca pisa la grabación: salida en su carpeta con el nombre por defecto, --video igual, enlace simbólico y nombre propio sin choque', opc, () => {
  const m = montaje();
  const dir = tmp();
  const g = grabacion();
  // la grabación vive en la carpeta de salida y se llama como el vídeo que se va a escribir (esc_cmp.mp4)
  for (const nombre of ['esc_cmp.mp4', 'esc_cmp_lado_a_lado.mp4']) {
    const rec = path.join(dir, nombre);
    fs.copyFileSync(g, rec);
    const antes = sha(rec);
    const listaAntes = fs.readdirSync(dir).sort().join('|');
    const extra = nombre === 'esc_cmp.mp4' ? [] : ['--video', 'esc_cmp.mp4'];
    const r = correr(args(m, dir, ['--comparar', rec, ...extra]));
    assert.equal(r.codigo, 1, `${nombre}: ${r.stderr}`);
    assert.match(r.stderr, /--comparar.*grabaci[oó]n|grabaci[oó]n.*--comparar/i, r.stderr);
    assert.equal(sha(rec), antes, `${nombre}: la grabación no cambió`);
    assert.equal(fs.readdirSync(dir).sort().join('|'), listaAntes, `${nombre}: no se escribió nada`);
    assert.equal(r.stdout, '', 'se rechaza antes de dibujar: sin traza');
    fs.rmSync(rec);
  }
  // --video con nombre que choca (otro nombre de salida) contra la grabación
  const rec2 = path.join(dir, 'coloso.mp4');
  fs.copyFileSync(g, rec2);
  const antes2 = sha(rec2);
  const r2 = correr(args(m, dir, ['--comparar', rec2, '--video', 'coloso.mp4']));
  assert.equal(r2.codigo, 1, r2.stderr);
  assert.equal(sha(rec2), antes2);
  // un enlace simbólico en la carpeta de salida que apunta a la grabación es la misma grabación
  const otra = tmp();
  const real = path.join(otra, 'real.mp4');
  fs.copyFileSync(g, real);
  const dir2 = path.join(tmp(), 's');
  fs.mkdirSync(dir2);
  fs.symlinkSync(real, path.join(dir2, 'esc_cmp.mp4'));
  const antes3 = sha(real);
  const r3 = correr(args(m, dir2, ['--comparar', real]));
  assert.equal(r3.codigo, 1, r3.stderr);
  assert.equal(sha(real), antes3);
  assert.ok(fs.lstatSync(path.join(dir2, 'esc_cmp.mp4')).isSymbolicLink(), 'el enlace sigue ahí');
  // la misma carpeta con otro nombre de grabación funciona y la deja intacta
  const rec4 = path.join(dir, 'mi_grabacion.mp4');
  fs.copyFileSync(g, rec4);
  const antes4 = sha(rec4);
  const r4 = correr(args(m, dir, ['--comparar', rec4]));
  assert.equal(r4.codigo, 0, r4.stderr);
  assert.equal(sha(rec4), antes4);
});

test('(k) --comparar tampoco pisa la grabación con --video en mayúsculas o con otra capitalización (mismo tamaño y fecha)', opc, () => {
  const m = montaje();
  const g = grabacion();
  for (const [grab, video] of [['coloso.MP4', 'coloso.MP4'], ['Coloso.mp4', 'coloso.MP4'], ['COLOSO.mp4', 'coloso.mp4']]) {
    const dir = tmp();
    const rec = path.join(dir, grab);
    fs.copyFileSync(g, rec);
    const antes = fs.statSync(rec);
    const lista = fs.readdirSync(dir).join('|');
    const r = correr(args(m, dir, ['--comparar', rec, '--video', video]));
    assert.equal(r.codigo, 1, `${grab} / ${video}: ${r.stderr}`);
    assert.equal(r.stdout, '', 'rechazado antes de dibujar');
    const despues = fs.statSync(rec);
    assert.deepEqual([despues.size, despues.mtimeMs], [antes.size, antes.mtimeMs], `${grab} intacta`);
    assert.equal(fs.readdirSync(dir).join('|'), lista);
  }
});
