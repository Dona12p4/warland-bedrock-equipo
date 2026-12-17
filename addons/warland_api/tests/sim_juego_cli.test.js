// Calidad juego, Task 5: el perfil 'juego' en el escenario, ejecutarAnimacion y `npm run animar`. Procesos hijos con packs inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {decodificarImagen} = await imp('tools/simulador/packs/imagen.mjs');
const {medirImagen} = await imp('tools/simulador/dibujo/../render/imagen.js');
const {PERFIL_JUEGO} = await imp('tools/simulador/dibujo/perfil_juego.js');
const {validarEscenarioAnimacion} = await imp('tools/simulador/animacion/escenario_animacion.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');
const TAM_JUEGO = PERFIL_JUEGO.TAM_JUEGO;

const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'juego-cli-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const SIN_CLIENTE = path.join(os.tmpdir(), 'no-existe-cliente');
const vacio = tmp(); // directorio existente sin ninguna textura: "cliente" sin material

function correr(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: SIN_CLIENTE, ...env}});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {codigo: r.status, stdout: r.stdout, stderr: r.stderr, traza};
}
function pack() { const d = tmp(); packCriatura(d, {id: 'oso', addon: 'prueba'}); return d; }
function una(args, extra = {}) {
  const p = pack(); const out = path.join(tmp(), 'png');
  const r = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', out, '--hasta-tick', '4', ...args], extra);
  const nombre = r.traza?.clientes?.[0]?.png?.[0];
  const bytes = nombre ? fs.readFileSync(path.join(out, nombre)) : undefined;
  return {...r, bytes, img: bytes ? decodificarImagen(new Uint8Array(bytes), 'x.png') : undefined};
}
const luminancia = (img) => { let s = 0; for (let i = 0; i < img.ancho * img.alto; i++) s += 0.2126 * img.rgba[i * 4] + 0.7152 * img.rgba[i * 4 + 1] + 0.0722 * img.rgba[i * 4 + 2]; return s / (img.ancho * img.alto); };
const px = (img, x, y) => [...img.rgba.slice((y * img.ancho + x) * 4, (y * img.ancho + x) * 4 + 4)];

test('(b) --calidad juego --tam 64: PNG de 64x64 con cielo arriba y suelo abajo; traza.calidad sin calibrar', () => {
  const r = una(['--calidad', 'juego', '--tam', '64']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(medirImagen(new Uint8Array(r.bytes)), {ancho: 64, alto: 64});
  assert.ok(px(r.img, 32, 0)[3] > 0, 'cielo en la primera fila');
  assert.ok(px(r.img, 32, 63)[3] > 0, 'suelo bajo los pies');
  assert.notDeepEqual(px(r.img, 32, 0), px(r.img, 32, 63));
  assert.deepEqual(r.traza.calidad, {perfil: 'juego', luz: 'dia', fondo: 'cielo', calibrado: false});
  assert.ok(r.traza.supuestosAplicados.some((s) => s.includes('sin calibrar')));
});

test('(c) sin --tam el PNG de juego mide TAM_JUEGO', () => {
  const r = una(['--calidad', 'juego']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(medirImagen(new Uint8Array(r.bytes)), {ancho: TAM_JUEGO, alto: TAM_JUEGO});
});

test('(d) --luz noche es mas oscuro que --luz dia; --luz 99 avisa y usa dia', () => {
  const dia = una(['--calidad', 'juego', '--tam', '64', '--luz', 'dia']);
  const noche = una(['--calidad', 'juego', '--tam', '64', '--luz', 'noche']);
  assert.ok(luminancia(noche.img) < luminancia(dia.img));
  const mala = una(['--calidad', 'juego', '--tam', '64', '--luz', '99']);
  assert.equal(mala.codigo, 0, mala.stderr);
  assert.ok(mala.traza.avisos.some((a) => /luz/.test(a) && /99/.test(a)), JSON.stringify(mala.traza.avisos));
  assert.deepEqual(mala.bytes, dia.bytes);
  const cueva = una(['--calidad', 'juego', '--tam', '64', '--luz', 'cueva']);
  assert.equal(cueva.codigo, 0, cueva.stderr);
  assert.ok(luminancia(cueva.img) < luminancia(dia.img));
});

test('--luz y --fondo con calidad básica avisan de que se ignoran; con juego no avisan', () => {
  const b = una(['--tam', '64', '--luz', 'noche', '--fondo', 'transparente']);
  assert.equal(b.codigo, 0, b.stderr);
  assert.ok(b.traza.avisos.some((a) => /--luz y --fondo solo se usan con --calidad juego|luz\/fondo solo se usan con --calidad juego/.test(a)), JSON.stringify(b.traza.avisos));
  assert.equal(b.traza.avisos.filter((a) => /solo se usan con --calidad juego/.test(a)).length, 1, 'un solo aviso');
  const sola = una(['--tam', '64', '--luz', '99']);
  assert.equal(sola.traza.avisos.filter((a) => /solo se usan con --calidad juego/.test(a)).length, 1, JSON.stringify(sola.traza.avisos));
  const j = una(['--calidad', 'juego', '--tam', '64', '--luz', 'noche', '--fondo', 'transparente']);
  assert.ok(!j.traza.avisos.some((a) => /solo se usan con --calidad juego/.test(a)), JSON.stringify(j.traza.avisos));
  const sin = una(['--tam', '64']);
  assert.ok(!sin.traza.avisos.some((a) => /solo se usan con --calidad juego/.test(a)));
});

test('(e) --fondo transparente deja alfa 0 en la esquina; un color plano rellena', () => {
  const t = una(['--calidad', 'juego', '--tam', '64', '--fondo', 'transparente']);
  assert.equal(t.codigo, 0, t.stderr);
  assert.equal(px(t.img, 0, 0)[3], 0);
  const c = una(['--calidad', 'juego', '--tam', '64', '--fondo', '10,20,30,255']);
  assert.equal(c.codigo, 0, c.stderr);
  assert.deepEqual(px(c.img, 0, 0), [10, 20, 30, 255]);
});

test('(f) --calidad raro y --fondo 1,2 salen con 1 y mensaje', () => {
  const p = pack();
  for (const [args, motivo] of [[['--calidad', 'raro'], /calidad/], [['--fondo', '1,2'], /fondo/], [['--luz', 'raro'], /luz/], [['--calidad', 'juego', '--tam', '1081'], /tam/], [['--tam', '1025'], /tam/]]) {
    const r = correr(['--criatura', 'prueba:oso', '--pack', p, ...args]);
    assert.equal(r.codigo, 1, args.join(' '));
    assert.match(r.stderr, motivo);
    assert.equal(r.stdout, '');
  }
});

test('juego admite --tam hasta 1080 y basica solo hasta 1024', () => {
  const j = una(['--calidad', 'juego', '--tam', '1080', '--sin-png']);
  assert.equal(j.codigo, 0, j.stderr);
});

test('(g) dos ejecuciones iguales dan el mismo PNG byte a byte', () => {
  const a = una(['--calidad', 'juego', '--tam', '64']);
  const b = una(['--calidad', 'juego', '--tam', '64']);
  assert.deepEqual(a.bytes, b.bytes);
});

test('(h) sin cliente vanilla: aviso de suelo plano y el PNG sale', () => {
  const r = una(['--calidad', 'juego', '--tam', '64'], {WARLAND_BEDROCK_VERSION_DIR: vacio});
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.bytes);
  assert.ok(r.traza.avisos.some((a) => /suelo de color plano/.test(a)), JSON.stringify(r.traza.avisos));
});

test('sin --calidad la traza no lleva el campo calidad ni supuestos del perfil', () => {
  const r = una(['--tam', '48']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal('calidad' in r.traza, false);
  assert.ok(!r.traza.supuestosAplicados.some((s) => /perfil juego/.test(s)));
});

test('--sin-png con juego: traza.calidad y supuestos del perfil sin dibujar', () => {
  const r = una(['--calidad', 'juego', '--sin-png']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.calidad.perfil, 'juego');
  assert.ok(r.traza.supuestosAplicados.some((s) => s.includes('sin calibrar')));
});

test('escenario: calidad, luz y fondo se validan; la CLI manda sobre el escenario', () => {
  const base = (extra) => ({nombre: 'esc', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 4, ...extra}});
  assert.deepEqual(validarEscenarioAnimacion(base({calidad: 'juego', luz: 7, fondo: [1, 2, 3, 255]})), []);
  assert.deepEqual(validarEscenarioAnimacion(base({calidad: 'basica', luz: 'cueva', fondo: 'transparente'})), []);
  for (const mal of [{calidad: 'raro'}, {luz: 16}, {luz: -1}, {luz: 'raro'}, {luz: NaN}, {luz: 2.5}, {fondo: 'rojo'}, {fondo: [1, 2]}, {fondo: [1, 2, 3, 300]}, {fondo: [1, 2, 3, NaN]}]) {
    assert.throws(() => validarEscenarioAnimacion(base(mal)), /animacion\.(calidad|luz|fondo)/, JSON.stringify(mal));
  }
  const p = pack(); const dir = tmp();
  fs.writeFileSync(path.join(dir, 'esc.mjs'), `export default ${JSON.stringify(base({calidad: 'juego', luz: 'noche', fondo: 'transparente'}))};\n`);
  const out = path.join(tmp(), 'png');
  const r = correr(['esc', '--escenarios', dir, '--pack', p, '--salida', out, '--tam', '32']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.traza.calidad, {perfil: 'juego', luz: 'noche', fondo: 'transparente', calibrado: false});
  const r2 = correr(['esc', '--escenarios', dir, '--pack', p, '--salida', out, '--tam', '32', '--luz', '3', '--fondo', 'cielo']);
  assert.deepEqual(r2.traza.calidad, {perfil: 'juego', luz: 3, fondo: 'cielo', calibrado: false});
  const r3 = correr(['esc', '--escenarios', dir, '--pack', p, '--tam', '32', '--calidad', 'basica']);
  assert.equal('calidad' in r3.traza, false);
  // escenario con un valor inválido: código 1 sin traza
  fs.writeFileSync(path.join(dir, 'mal.mjs'), `export default ${JSON.stringify(base({luz: 99}, 'mal'))};\n`.replace('"esc"', '"mal"'));
  const r4 = correr(['mal', '--escenarios', dir, '--pack', p, '--sin-png']);
  assert.equal(r4.codigo, 1);
  assert.match(r4.stderr, /luz/);
  assert.equal(r4.stdout, '');
});
