// Animaciones, Task 13: escenarios, ejecución con PNG y CLI `npm run animar`. Todo en procesos hijos con packs inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');

const raices = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-cli-')); raices.push(d); return d; };
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

function arbol(dir) {
  const out = [];
  const rec = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { const p = path.join(d, e.name); if (e.isDirectory()) rec(p); else out.push(`${path.relative(dir, p)}:${fs.statSync(p).size}`); } };
  rec(dir);
  return out.sort();
}

function pack() {
  const d = tmp();
  packCriatura(d, {id: 'oso', addon: 'prueba'});
  return d;
}

function correr(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: path.join(os.tmpdir(), 'no-existe-cliente'), ...env}});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {codigo: r.status, stdout: r.stdout, stderr: r.stderr, traza};
}

function escenarios(contenidos) {
  const d = tmp();
  for (const [nombre, obj] of Object.entries(contenidos)) fs.writeFileSync(path.join(d, `${nombre}.mjs`), `export default ${JSON.stringify(obj)};\n`);
  return d;
}
const base = (animacion, nombre = 'esc') => ({nombre, animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 10, ...animacion}});
const anchoPng = (f) => fs.readFileSync(f).readUInt32BE(16);

test('--criatura: traza versión 1, dos PNG del ancho pedido y archivos en --salida', () => {
  const p = pack(); const out = path.join(tmp(), 'png');
  const r = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', out, '--tam', '48', '--hasta-tick', '20']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.version, 1);
  assert.equal(r.traza.clientes[0].png.length, 2);
  for (const n of r.traza.clientes[0].png) { assert.ok(!path.isAbsolute(n)); assert.equal(anchoPng(path.join(out, n)), 48); }
  assert.deepEqual(r.traza.errores, []);
  assert.match(r.stderr, /memoria máxima/);
});

test('escenario fuera de rango: fps 1000 y hastaTick 99999 salen con 1, motivo por stderr y sin traza', () => {
  const p = pack();
  const dir = escenarios({fps: base({supuestos: {fps: 1000}}, 'fps'), largo: base({hastaTick: 99999}, 'largo')});
  for (const [nombre, motivo] of [['fps', /fps/], ['largo', /hastaTick/]]) {
    const r = correr([nombre, '--escenarios', dir, '--pack', p, '--sin-png']);
    assert.equal(r.codigo, 1);
    assert.match(r.stderr, motivo);
    assert.equal(r.stdout, '');
  }
});

test('criatura o escenario inexistentes y argumentos inválidos: código 1', () => {
  const p = pack();
  assert.equal(correr(['--criatura', 'prueba:nada', '--pack', p]).codigo, 1);
  assert.equal(correr(['no_existe', '--pack', p, '--escenarios', tmp()]).codigo, 1);
  assert.equal(correr(['--pack', p]).codigo, 1);
  assert.equal(correr(['--criatura', 'prueba:oso', '--pack', p, '--tam', '5']).codigo, 1);
  assert.equal(correr(['--criatura', 'prueba:oso', '--pack', path.join(p, 'no-existe')]).codigo, 1);
});

test('observar con un evento de propiedad devuelve muestras', () => {
  const p = pack();
  const dir = escenarios({obs: base({eventos: [{tick: 2, tipo: 'propiedad', clave: 'prueba:modo', valor: 7}], observar: ["q.property('prueba:modo')"], hastaTick: 10}, 'obs')});
  const r = correr(['obs', '--escenarios', dir, '--pack', p, '--sin-png']);
  assert.equal(r.codigo, 0, r.stderr);
  const m = r.traza.clientes[0].observaciones[0].muestras;
  assert.ok(m.length >= 10);
  assert.equal(m[0][1], 3);   // valor por defecto del pack
  assert.equal(m[m.length - 1][1], 7);
  assert.equal(r.traza.clientes[0].png, undefined);
});

test('--listar-criaturas imprime JSON agrupado por addon', () => {
  const p = pack();
  const r = correr(['--listar-criaturas', '--pack', p]);
  assert.equal(r.codigo, 0, r.stderr);
  const g = r.traza.grupos.find((x) => x.addon === 'prueba');
  assert.ok(g);
  assert.deepEqual(g.criaturas.map((c) => c.id).sort(), ['prueba:oso', 'prueba:oso_arma']);
});

test('campo desconocido en animacion: sale 0 con aviso en la traza', () => {
  const p = pack();
  const dir = escenarios({raro: base({rarisimo: 1}, 'raro')});
  const r = correr(['raro', '--escenarios', dir, '--pack', p, '--sin-png']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((a) => /rarisimo/.test(a)));
});

test('consultas fijas: desde el escenario y desde --consulta, y salen en los supuestos', () => {
  const p = pack();
  const dir = escenarios({q: base({consultas: {health: 5}, observar: ['q.health', 'q.is_enchanted']}, 'q')});
  const a = correr(['q', '--escenarios', dir, '--pack', p, '--sin-png', '--consulta', 'is_enchanted=1']);
  assert.equal(a.codigo, 0, a.stderr);
  const obs = Object.fromEntries(a.traza.clientes[0].observaciones.map((o) => [o.expr, o.muestras[0][1]]));
  assert.deepEqual(obs, {'q.health': 5, 'q.is_enchanted': 1});
  assert.deepEqual(a.traza.supuestos.consultas.valor, {health: 5, is_enchanted: 1});
  assert.ok(a.traza.supuestosAplicados.some((s) => /q\.is_enchanted = 1/.test(s)));
  const mala = correr(['q', '--escenarios', dir, '--pack', p, '--sin-png', '--consulta', 'x']);
  assert.equal(mala.codigo, 1);
});

test('determinismo y aislamiento: trazas iguales y nada escrito en el pack', () => {
  const p = pack();
  const antes = arbol(p);
  const o1 = path.join(tmp(), 'a'); const o2 = path.join(tmp(), 'b');
  const r1 = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', o1]);
  const r2 = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', o2]);
  assert.equal(r1.stdout, r2.stdout);
  assert.deepEqual(arbol(p), antes);
  assert.deepEqual(arbol(o1), arbol(o2));
  const r3 = correr(['--criatura', 'prueba:oso', '--pack', p]);   // directorio temporal por defecto
  assert.equal(r3.codigo, 0);
  assert.deepEqual(arbol(p), antes);
  assert.ok(!/\/home\//.test(r1.stdout + r1.stderr), 'sin rutas de home');
});

test('attachable sin cliente vanilla: se dibuja solo con aviso', () => {
  const p = pack(); const out = tmp();
  const r = correr(['--criatura', 'prueba:oso_arma', '--pack', p, '--salida', out]);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((a) => /sin cliente vanilla/.test(a)), r.traza.avisos.join('|'));
  assert.equal(r.traza.clientes[0].png.length, 2);
});

test('un fallo al escribir una captura da código 2, queda en traza.errores y stderr no lleva rutas absolutas', () => {
  const p = pack(); const out = path.join(tmp(), 'png');
  fs.mkdirSync(path.join(out, 'criatura_prueba_oso_principal_0.png'), {recursive: true});   // un directorio ocupa el nombre del PNG
  const r = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', out, '--tam', '32', '--hasta-tick', '5']);
  assert.equal(r.codigo, 2, r.stderr);
  assert.ok(r.traza.errores.some((e) => /captura principal tick 0/.test(e)), JSON.stringify(r.traza.errores));
  assert.match(r.stderr, /ERROR: captura principal tick 0/);
  for (const t of [r.stdout, r.stderr]) assert.ok(!t.includes(os.tmpdir()) && !t.includes(os.homedir()), 'sin rutas absolutas');
  assert.ok(r.traza.clientes[0].png.length === 1, 'la otra captura sí se escribió');
  assert.match(r.stderr, /PNG \(1\) en /);
});

test('error inesperado: se imprime el mensaje, no todo el uso', () => {
  const p = pack(); const archivo = path.join(tmp(), 'es_un_archivo');
  fs.writeFileSync(archivo, 'x');
  const r = correr(['--criatura', 'prueba:oso', '--pack', p, '--salida', archivo]);
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /error inesperado/);
  assert.ok(!/Uso: npm run animar/.test(r.stderr), r.stderr);
  assert.ok(!r.stderr.includes(os.tmpdir()), 'sin rutas absolutas');
});

test('--hasta-tick que deja sin capturas al escenario: aviso y capturas por defecto', () => {
  const p = pack(); const out = tmp();
  const dir = escenarios({c: base({hastaTick: 40, capturas: [{tick: 30}, {tick: 40}]}, 'c')});
  const r = correr(['c', '--escenarios', dir, '--pack', p, '--salida', out, '--tam', '16', '--hasta-tick', '10']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((a) => /--hasta-tick 10: ninguna de las 2 capturas/.test(a)), r.traza.avisos.join('|'));
  assert.equal(r.traza.clientes[0].png.length, 2);
});

test('nombres de cliente que se parecen una vez saneados no se pisan los PNG', () => {
  const p = pack(); const out = tmp();
  const dir = escenarios({k: base({clientes: [{nombre: 'a b'}, {nombre: 'a_b'}], capturas: [{tick: 5}]}, 'k')});
  const r = correr(['k', '--escenarios', dir, '--pack', p, '--salida', out, '--tam', '16']);
  assert.equal(r.codigo, 0, r.stderr);
  const nombres = r.traza.clientes.flatMap((c) => c.png);
  assert.equal(nombres.length, 2);
  assert.equal(new Set(nombres).size, 2, nombres.join(','));
  assert.deepEqual(fs.readdirSync(out).sort(), [...nombres].sort());
});

test('una excepción del motor llega a traza.errores como "motor: ..." sin romper la ejecución', async () => {
  const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
  const {paqueteMinimo} = await imp('tests/helpers/paquetes_animacion.mjs');
  const mala = new Proxy({}, {ownKeys() { throw new Error('fallo interno del motor'); }, get() { throw new Error('fallo interno del motor'); }, getOwnPropertyDescriptor() { throw new Error('fallo interno del motor'); }, has() { throw new Error('fallo interno del motor'); }});
  const base = paqueteMinimo();
  const paquete = paqueteMinimo({descripcion: {...base.descripcion, animaciones: mala, scripts: mala}});
  const escenario = {nombre: 'e', animacion: {criatura: {id: paquete.id}, hastaTick: 5}};
  const {traza} = await ejecutarAnimacion({escenario, fuentes: {avisos: []}, paquete, png: false});
  assert.ok(traza.errores.some((e) => /^motor: .*fallo interno del motor/.test(e)), JSON.stringify(traza.errores));
  assert.deepEqual(traza.clientes, []);
});

// ---- Fix wave Plan 3: aviso cuando todas las imágenes dibujadas salen vacías ----
test('textura 100 % transparente: aviso de imagen vacía y de textura; textura opaca: ninguno', () => {
  const opaco = pack();
  const ok = correr(['--criatura', 'prueba:oso', '--pack', opaco, '--salida', path.join(tmp(), 'png'), '--hasta-tick', '4']);
  assert.equal(ok.codigo, 0, ok.stderr);
  assert.ok(!ok.traza.avisos.some((a) => /imagen vacía|100 % transparente/.test(a)), ok.traza.avisos.join('|'));
  const transparente = pack();
  fs.writeFileSync(path.join(transparente, 'textures/entity/prueba/oso.png'), pngConAlfa(2, 2, () => [10, 20, 30, 0]));
  const r = correr(['--criatura', 'prueba:oso', '--pack', transparente, '--salida', path.join(tmp(), 'png'), '--hasta-tick', '4']);
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((a) => /^imagen vacía/.test(a)), r.traza.avisos.join('|'));
  assert.ok(r.traza.avisos.some((a) => /^textura textures\/entity\/prueba\/oso: 100 % transparente/.test(a)), r.traza.avisos.join('|'));
  // sin PNG no se dibuja nada: no hay nada que decir
  const sinPng = correr(['--criatura', 'prueba:oso', '--pack', transparente, '--sin-png', '--hasta-tick', '4']);
  assert.ok(!sinPng.traza.avisos.some((a) => /imagen vacía/.test(a)));
});
