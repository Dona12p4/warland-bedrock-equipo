// Simulador F1, Task 10: aceptación e2e. El cuaderno real de Experiencias (solo lectura) navega 3 páginas.
// Cada escenario corre en un proceso hijo; las pruebas que dependen de Experiencias se omiten con aviso visible.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const imp = (p) => import(url(p));
const {DEFAULT_EXTERNAL_ROOT} = await imp('tools/router/cli.mjs');
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;

const RAIZ = process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT;
const SCRIPTS = path.join(RAIZ, 'experiencias/addon/BP/scripts');
const hayExp = fs.existsSync(SCRIPTS);
const OMITIR = hayExp ? false : `Experiencias compilado ausente: ${SCRIPTS} (compílalo con experiencias/addon/tools/build.py)`;
if (!hayExp) console.warn(`AVISO: pruebas e2e del cuaderno omitidas, ${OMITIR}`);

/** Ejecuta un escenario headless en un hijo; excepciones/rechazos no controlados hacen fallar el hijo (código 3). */
function hijo(nombre, pasos, {dir} = {}) {
  const codigo = `
    process.on('unhandledRejection', (e) => { console.error('unhandledRejection: ' + (e && e.stack || e)); process.exit(3); });
    process.on('uncaughtException', (e) => { console.error('uncaughtException: ' + (e && e.stack || e)); process.exit(3); });
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    const traza = await ejecutarHeadless(${JSON.stringify(nombre)}, {${dir ? `dir: ${JSON.stringify(dir)}, ` : ''}pasos: async (api) => {${pasos}}});
    console.log('@@' + JSON.stringify(traza));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo],
    {encoding: 'utf8', cwd: process.cwd(), timeout: 90000});
  return {...r, traza: (() => {
    const l = (r.stdout || '').split('\n').find((x) => x.startsWith('@@'));
    return l ? JSON.parse(l.slice(2)) : undefined;
  })()};
}

/** Texto del título sin la marca [WLUI1|a|i] ni los marcadores [..] que le siguen. */
const tituloLimpio = (t) => t.replace(/^\[WLUI1\|[^|\]]*\|[^|\]]*\]/, '').replace(/\[.*$/s, '');

/** Hash de contenido: sha256 sobre la lista ordenada de ruta + tamaño + mtimeMs. */
function hashArbol(...raices) {
  const lista = [];
  const rec = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else { const s = fs.statSync(p); lista.push(`${p}|${s.size}|${s.mtimeMs}`); }
    }
  };
  for (const r of raices) if (fs.existsSync(r)) rec(r);
  assert.ok(lista.length > 0, `hashArbol: ningún archivo bajo ${raices.join(', ')} (el hash no protegería nada)`);
  return crypto.createHash('sha256').update(lista.join('\n')).digest('hex');
}
const RAICES_HASH = ['src', 'BP', 'RP'].map((d) => path.join(RAIZ, 'experiencias/addon', d));

const PASOS = `
  const f1 = await api.formulario();
  if (f1.botones.length < 1) throw new Error('portada sin botones');
  await api.pulsar(0);                       // Portada -> Guía de especies
  const f2 = await api.formulario();
  await api.pulsar(f2.botones.findIndex((b) => b.texto === 'Detalles'));   // Guía -> Ficha
  const f3 = await api.formulario();
  await api.pulsar(f3.botones.findIndex((b) => b.texto === 'Volver'));     // Ficha -> Guía
  await api.formulario();
  await api.cerrar();
`;

test('aceptación: el cuaderno real navega Portada, Guía y Ficha y vuelve', {skip: OMITIR, timeout: 180000}, (t) => {
  const antes = hashArbol(...RAICES_HASH);
  const r = hijo('exp_journal', PASOS);
  assert.equal(r.status, 0, `${r.stderr}\n(¿falta el BP compilado? ejecuta npx tsc)`);
  const traza = r.traza;
  assert.ok(traza, r.stdout);
  const fs3 = traza.formularios;
  assert.deepEqual(fs3.map((f) => tituloLimpio(f.titulo)), [
    'Cuaderno de pesca · Portada',
    'Cuaderno de pesca · Guía',
    'Cuaderno de pesca · Ficha',
    'Cuaderno de pesca · Guía',
  ]);
  for (const f of fs3) assert.match(f.titulo, /^\[WLUI1\|exp\|journal\]/, 'la marca debe ser exp/journal');
  assert.ok(fs3[0].botones.length >= 1);
  assert.ok(fs3[1].botones.some((b) => b.texto === 'Detalles'));
  assert.ok(fs3[2].botones.some((b) => b.texto === 'Volver'));
  assert.deepEqual(traza.errores, []);
  // Lo no simulado queda a la vista en la salida de la prueba (Task 11 lo vuelca a DIFERENCIAS.md).
  t.diagnostic(`no simulado: ${JSON.stringify(traza.noSimulado)}`);
  assert.equal(hashArbol(...RAICES_HASH), antes, 'Experiencias (src, BP, RP) cambió durante la ejecución');
  try {
    const g = spawnSync('git', ['status', '--short', 'experiencias'], {cwd: RAIZ, encoding: 'utf8'});
    t.diagnostic(`git status (solo informativo, sin seguimiento): ${(g.stdout || '').split('\n').slice(0, 3).join(' | ')}`);
  } catch { /* informativo */ }
});

// Regresión de la revisión final F2 (recorrido de docs/REVISION_SIMULADOR_EXP_JOURNAL.md): el cuaderno real usa plantillas de
// scroll de vanilla; cada botón enviado debe dibujarse y el cuerpo de la Ficha ser visible. Necesita el cliente vanilla.
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');
const hayCliente = localizarCliente().disponible;
const OMITIR_RENDER = OMITIR || (hayCliente ? false : 'cliente vanilla ausente (el render del cuaderno usa sus plantillas)');
if (!OMITIR && !hayCliente) console.warn(`AVISO: regresión de render del cuaderno omitida, ${OMITIR_RENDER}`);

const PASOS_RENDER = `
  const vistos = [];
  for (const paso of ['Especies y récords', 'Legendarios', 'Siguiente', 'Detalles', 'Volver', 'Volver', null]) {
    const f = await api.formulario();
    const d = await api.dibujo();
    vistos.push({titulo: f.titulo, cuerpo: f.cuerpo, nBotones: f.botones.length, d});
    if (!paso) break;
    const i = f.botones.findIndex((b) => b.texto === paso);
    if (i < 0 || !d.botones.includes(i)) throw new Error('el botón ' + paso + ' no se dibuja');
    await api.pulsar(i);
  }
  console.log('##' + JSON.stringify(vistos));
  await api.cerrar();
`;

test('regresión: el cuaderno real dibuja todos los botones enviados y el cuerpo de la Ficha', {skip: OMITIR_RENDER, timeout: 240000}, (t) => {
  const r = hijo('exp_journal', PASOS_RENDER);
  assert.equal(r.status, 0, r.stderr);
  const linea = (r.stdout || '').split('\n').find((x) => x.startsWith('##'));
  assert.ok(linea, r.stdout);
  const vistos = JSON.parse(linea.slice(2));
  assert.equal(vistos.length, 7);
  for (const v of vistos) {
    const todos = Array.from({length: v.nBotones}, (_, i) => i);
    assert.deepEqual(v.d.botones, todos, `${tituloLimpio(v.titulo)}: botones dibujados`);
    assert.deepEqual(v.d.botonesSinDibujar, []);
    assert.equal(v.d.botonesFormulario, v.nBotones);
    assert.deepEqual(v.d.noSoportados, [], `${tituloLimpio(v.titulo)}: noSoportados`);
    assert.deepEqual(v.d.texturasAusentes, []);
    assert.ok(!v.d.avisos.some((a) => /dimensión no soportada|offset/.test(a)), `${tituloLimpio(v.titulo)}: ${v.d.avisos.join(' | ')}`);
  }
  const ficha = vistos.find((v) => /Ficha/.test(tituloLimpio(v.titulo)));
  assert.ok(ficha, 'no se llegó a la Ficha');
  assert.ok(ficha.d.textos.join('\n').includes(ficha.cuerpo.split('\n')[0]), `el cuerpo de la Ficha no se ve: ${JSON.stringify(ficha.d.textos)}`);
  t.diagnostic(`dibujados/enviados por página: ${vistos.map((v) => `${v.d.botones.length}/${v.nBotones}`).join(' ')}`);
});

test('ruta falsa en un escenario: el error nombra el campo y la ruta (Task 6)', {timeout: 120000}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sim-e2e-'));
  try {
    const falsa = path.join(dir, 'no_existe', 'scripts');
    fs.writeFileSync(path.join(dir, 'ruta_falsa.mjs'), `export default {
      nombre: 'ruta_falsa', jugador: {id: 'p1'}, addon: {scripts: ${JSON.stringify(falsa)}}, async abrir() {},
    };`);
    const r = hijo('ruta_falsa', '', {dir});
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /ruta_falsa/);
    assert.match(r.stderr, /addon\.scripts no existe/);
    assert.ok(r.stderr.includes(falsa), r.stderr);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('estático: cada import de @minecraft/* del cuaderno existe en el simulador', {skip: OMITIR}, async () => {
  const exportes = {
    '@minecraft/server': new Set(Object.keys(await imp('tools/simulador/mc/server.js'))),
    '@minecraft/server-ui': new Set(Object.keys(await imp('tools/simulador/mc/server-ui.js'))),
  };
  const faltan = [];
  const rec = (d) => {
    for (const e of fs.readdirSync(d, {withFileTypes: true})) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { rec(p); continue; }
      if (!e.name.endsWith('.js')) continue;
      const src = fs.readFileSync(p, 'utf8');
      for (const m of src.matchAll(/import\s+\{([^}]*)\}\s*from\s*['"](@minecraft\/[a-z-]+)['"]/g)) {
        for (const n of m[1].split(',')) {
          const simbolo = n.trim().split(/\s+as\s+/)[0].trim();
          if (simbolo && exportes[m[2]] && !exportes[m[2]].has(simbolo)) faltan.push(`${path.relative(SCRIPTS, p)}: ${m[2]} no exporta '${simbolo}'`);
        }
      }
    }
  };
  rec(SCRIPTS);
  assert.deepEqual(faltan, [], faltan.join('\n'));
  // `import * as server/minecraft/serverUI`: sus miembros ausentes quedan undefined (los de mc/ son "no simulado"); solo se documentan.
});
