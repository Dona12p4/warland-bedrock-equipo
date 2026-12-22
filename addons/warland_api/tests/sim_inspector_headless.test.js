// Inspector de menús, Task 4: api.inspeccionar en headless.
// Cada escenario corre en un proceso hijo; `pasos` devuelve lo que la prueba comprueba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const url = (p) => pathToFileURL(path.resolve(p)).href;
const registro = pathToFileURL(path.resolve('tools/simulador/node_registro.mjs')).href;
const DIR = path.resolve('tests/fixtures/sim/scroll/escenarios');
const OVERRIDES = {
  exp: 'tests/fixtures/rps/experiencias', venue: 'tests/fixtures/rps/venue', cajero: 'tests/fixtures/rps/cajero', warland_ui: 'tests/fixtures/rps/warland_ui',
};

/** Ejecuta un escenario en un hijo; `pasos` es el cuerpo de una función async (api) que devuelve el resultado. */
function hijo(nombre, pasos, {dir, env, conTraza} = {}) {
  const codigo = `
    process.on('unhandledRejection', (e) => { console.error('unhandledRejection: ' + (e && e.stack || e)); process.exit(3); });
    process.on('uncaughtException', (e) => { console.error('uncaughtException: ' + (e && e.stack || e)); process.exit(3); });
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    let salida;
    const traza = await ejecutarHeadless(${JSON.stringify(nombre)}, {${dir ? `dir: ${JSON.stringify(dir)}, ` : ''}pasos: async (api) => { salida = await (async () => {${pasos}})(); }});
    console.log('@@' + JSON.stringify({salida, errores: traza.errores, dibujos: traza.dibujos.length, formularios: traza.formularios.length}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo],
    {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: env ?? {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
  assert.equal(r.status, 0, `${r.stderr}\n${r.stdout}`);
  const res = JSON.parse(r.stdout.split('\n').find((l) => l.startsWith('@@')).slice(2));
  assert.deepEqual(res.errores, []);
  return conTraza ? res : res.salida;
}
const lista = (pasos, o) => hijo('lista_larga', pasos, {dir: DIR, ...o});
const PRE = `
  await api.formulario();
  const v = api.desplazamiento()[0].vista;
`;
const ESPERADO = {1: [0, 'ok'], 39: [3, 'ok'], 45: [null, 'fuera_del_recorte'], 52: [12, 'ok'], 58: [null, 'fuera_del_recorte'], 150: [null, 'sin_boton']};

test('inspeccionar coincide con clic en la rejilla', () => {
  const s = lista(`${PRE}
    const out = [];
    for (const dx of [1, 30, 59]) for (const dy of [1, 39, 45, 52, 58, 150]) {
      const i = api.inspeccionar(v.x + dx, v.y + dy);
      const c = await api.clic(v.x + dx, v.y + dy);
      await api.formulario();
      out.push({dy, ind: i.objetivo?.indice ?? null, causa: i.causa, cd: c.destino, cc: c.causa});
    }
    return out;`);
  assert.equal(s.length, 18);
  for (const r of s) {
    // v.y+150 cae fuera de la pantalla 640x360: inspeccionar lo distingue, clic lo devuelve como sin_boton.
    const causa = r.causa === 'fuera_de_pantalla' ? 'sin_boton' : r.causa;
    if (r.dy === 150) assert.equal(r.causa, 'fuera_de_pantalla');
    assert.deepEqual([r.ind, causa], ESPERADO[r.dy]);
    assert.equal(r.ind, r.cd);
    assert.equal(causa, r.cc);
  }
});

test('inspeccionar no toca puntero, scroll ni traza', () => {
  const pasos = (llamar) => `${PRE}
    await api.rueda(5);
    const antes = api.desplazamiento()[0].y;
    await api.clic(1, 1);
    ${llamar ? 'api.inspeccionar(v.x + 30, v.y + 52); api.inspeccionTexto(v.x + 30, v.y + 52);' : ''}
    const despues = api.desplazamiento()[0].y;
    const t = await api.tecla('Home');
    return {antes, despues, t, fin: api.desplazamiento()[0].y};`;
  const con = lista(pasos(true), {conTraza: true});
  const sin = lista(pasos(false), {conTraza: true});
  assert.equal(con.salida.antes, 80);
  assert.equal(con.salida.despues, 80);
  assert.equal(con.salida.t.x, 1);
  assert.equal(con.salida.t.y, 1);
  assert.equal(con.salida.fin, 0);
  assert.equal(con.dibujos, sin.dibujos);
  assert.equal(con.formularios, sin.formularios);
});

test('inspeccionar: procedencia y texto', () => {
  const s = lista(`${PRE}
    const i = api.inspeccionar(v.x + 30, v.y + 52);
    return {pila: i.pila.map((c) => ({a: c.archivo})), texto: api.inspeccionTexto(v.x + 30, v.y + 52)};`);
  const ok = /^(scrollfix:ui\/[^/]+\.json|vanilla:[^/\\]+|generado)$/;
  for (const c of s.pila) if (c.a !== undefined && c.a !== null) { assert.match(c.a, ok); assert.ok(!c.a.startsWith('/')); }
  assert.ok(s.pila.some((c) => c.a?.startsWith('scrollfix:')));
  assert.ok(s.texto.includes('Pulsable: sí → botón 12'), s.texto);
});
