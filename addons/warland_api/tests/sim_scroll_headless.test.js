// Proyecto 2, Task 3: pasos de entrada en headless, clic por zona visible y fueraDeVista.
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
const {localizarCliente} = await import(url('tools/simulador/render/cliente_vanilla.mjs'));
const hayVanilla = localizarCliente().disponible;

/** Ejecuta un escenario en un hijo; `pasos` es el cuerpo de una función async (api) que devuelve el resultado. */
function hijo(nombre, pasos, {dir, env} = {}) {
  const codigo = `
    process.on('unhandledRejection', (e) => { console.error('unhandledRejection: ' + (e && e.stack || e)); process.exit(3); });
    process.on('uncaughtException', (e) => { console.error('uncaughtException: ' + (e && e.stack || e)); process.exit(3); });
    import {ejecutarHeadless} from ${JSON.stringify(url('tools/simulador/headless.mjs'))};
    let salida;
    const traza = await ejecutarHeadless(${JSON.stringify(nombre)}, {${dir ? `dir: ${JSON.stringify(dir)}, ` : ''}pasos: async (api) => { salida = await (async () => {${pasos}})(); }});
    console.log('@@' + JSON.stringify({salida, errores: traza.errores}));
  `;
  const r = spawnSync(process.execPath, ['--import', registro, '--input-type=module', '-e', codigo],
    {encoding: 'utf8', cwd: process.cwd(), timeout: 120000, env: env ?? {...process.env, WARLAND_SIM_RP_OVERRIDES: JSON.stringify(OVERRIDES)}});
  assert.equal(r.status, 0, `${r.stderr}\n${r.stdout}`);
  const res = JSON.parse(r.stdout.split('\n').find((l) => l.startsWith('@@')).slice(2));
  assert.deepEqual(res.errores, []);
  return res.salida;
}
const lista = (pasos) => hijo('lista_larga', pasos, {dir: DIR});

// Preludio común: vista del primer scroll y columna central.
const PRE = `
  await api.formulario();
  const v = api.desplazamiento()[0].vista; const x = v.x + 30;
  const y = () => api.desplazamiento()[0].y;
`;

test('(a) lista_larga: yMax, fueraDeVista y supuestos', () => {
  const s = lista(`
    await api.formulario();
    const d = await api.dibujo();
    return {scrolls: d.scrolls, botones: d.botones, fuera: d.fueraDeVista, sinDibujar: d.botonesSinDibujar, sup: d.supuestosScroll, total: d.botonesFormulario};
  `);
  assert.equal(s.scrolls.length, 1);
  assert.equal(s.scrolls[0].yMax, 80);
  assert.equal(typeof s.scrolls[0].contenido, 'number');
  for (const i of [0, 1, 2, 3]) assert.ok(s.botones.includes(i), `botón ${i}`);
  assert.ok(s.fuera.some((f) => f.indice === 4 && f.y_necesario === 10));
  assert.ok(s.fuera.some((f) => f.indice === 11 && f.y_necesario === 80));
  assert.ok(!s.fuera.some((f) => f.indice === 12 || f.indice < 4), 'Cerrar y las filas visibles no cuentan');
  assert.deepEqual(s.sinDibujar, []);
  assert.equal(s.sup.pxPorMuesca, 16);
  assert.equal(s.sup.umbralArrastre, 6);
  assert.equal(s.sup.solapePagina, 8);
});

test('(b) rueda y clic por zona visible', () => {
  const s = lista(`${PRE}
    const natural = await api.clic(x, v.y + 115);
    const trasNatural = (await api.formulario()).cuerpo;
    const r = await api.rueda(5);
    const y80 = y();
    const clic = await api.clic(x, v.y + v.h - 5);
    return {natural, trasNatural, r, y80, clic, cuerpo: (await api.formulario()).cuerpo};
  `);
  assert.deepEqual({destino: s.natural.destino, causa: s.natural.causa}, {destino: null, causa: 'fuera_del_recorte'});
  assert.equal(s.trasNatural, 'pulsado: -');
  assert.equal(s.y80, 80);
  assert.deepEqual({destino: s.clic.destino, causa: s.clic.causa}, {destino: 11, causa: 'ok'});
  assert.equal(s.cuerpo, 'pulsado: 11');
});

test('(c) arrastre: desplaza, no activa pasado el umbral y cuenta como clic bajo él', () => {
  const s = lista(`${PRE}
    const a = await api.arrastrar([x, v.y + 30], [x, v.y - 10]); const y40 = y();
    await api.rueda(-5);
    const b = await api.arrastrar([x, v.y + 20], [x, v.y + 12]); const y8 = y();
    const c = await api.arrastrar([x, v.y + 25], [x, v.y + 22]); const yClic = y();
    const d = await api.arrastrar([x, v.y + 39], [x, v.y - 300]); const yTope = y();
    return {a, y40, b, y8, c, yClic, yTope, cuerpo: (await api.formulario()).cuerpo};
  `);
  assert.equal(s.y40, 40);
  assert.equal(s.b.destino, null);
  assert.equal(s.y8, 8);
  assert.deepEqual({destino: s.c.destino, causa: s.c.causa}, {destino: 3, causa: 'ok'});
  assert.equal(s.yClic, 8);
  assert.equal(s.yTope, 80);
  assert.equal(s.cuerpo, 'pulsado: 3');
});

test('(d) teclado: Home, End, PageDown, puntero y varios scrolls', () => {
  const s = lista(`${PRE}
    await api.rueda(1);
    await api.tecla('End'); const fin = y();
    await api.tecla('Home'); const inicio = y();
    await api.tecla('PageDown'); const pagina = y();
    return {fin, inicio, pagina};
  `);
  assert.deepEqual(s, {fin: 80, inicio: 0, pagina: 32});
  const sinPuntero = lista(`${PRE} await api.tecla('End'); return y();`);
  assert.equal(sinPuntero, 80);
  const varios = lista(`
    await api.formulario();
    globalThis.__scrollfix.interfaz = 'doble';
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    try { await api.tecla('End'); return 'sin error'; } catch (e) { return e.message; }
  `);
  assert.equal(varios, 'tecla: hay varios scrolls; indica {scroll: id} o mueve el puntero antes');
});

test('(d2) teclas con el puntero fuera de toda vista: el único scroll actúa; con varios, error', () => {
  const unico = lista(`${PRE} await api.clic(1, 1); await api.tecla('End'); return y();`);
  assert.equal(unico, 80);
  const dentro = lista(`
    await api.formulario();
    globalThis.__scrollfix.interfaz = 'doble';
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    const v = api.desplazamiento()[1].vista;
    await api.clic(v.x + 5, v.y + 5);
    await api.tecla('End');
    return api.desplazamiento().map((c) => c.y);
  `);
  assert.equal(dentro[0], 0);
  assert.ok(dentro[1] > 0);
  const fuera = lista(`
    await api.formulario();
    globalThis.__scrollfix.interfaz = 'doble';
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    await api.clic(1, 1);
    try { await api.tecla('End'); return 'sin error'; } catch (e) { return e.message; }
  `);
  assert.equal(fuera, 'tecla: hay varios scrolls; indica {scroll: id} o mueve el puntero antes');
});

test('(e) margen parcial: solo cuenta la zona visible', () => {
  const s = lista(`${PRE}
    await api.rueda(5 / 16);
    const y5 = y();
    const dentro = await api.clic(x, v.y + 38);
    const fuera = await api.clic(x, v.y + 42);
    return {y5, dentro, fuera};
  `);
  assert.equal(s.y5, 5);
  assert.deepEqual({destino: s.dentro.destino, causa: s.dentro.causa}, {destino: 4, causa: 'ok'});
  assert.deepEqual({destino: s.fuera.destino, causa: s.fuera.causa}, {destino: null, causa: 'fuera_del_recorte'});
});

test('(f) persistencia: mismo título conserva, otro título vacía, el contenido que mengua recorta', () => {
  const s = lista(`${PRE}
    await api.rueda(2.5);
    const antes = y();
    await api.pulsar(6); await api.formulario();
    const tras = y();
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    const reabierto = y();
    globalThis.__scrollfix.titulo = 'Otra lista';
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    const otro = y();
    globalThis.__scrollfix.titulo = 'Lista larga';
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    await api.rueda(5);
    globalThis.__scrollfix.filas = 6;
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    return {antes, tras, reabierto, otro, mengua: api.desplazamiento()[0].y, yMax: api.desplazamiento()[0].yMax};
  `);
  assert.deepEqual(s, {antes: 40, tras: 40, reabierto: 40, otro: 0, mengua: 20, yMax: 20});
});

test('(g) texto largo: scroll sin botones en el contenido', () => {
  const s = hijo('texto_largo', `${PRE}
    const d = await api.dibujo();
    await api.tecla('End');
    return {yMax: d.scrolls[0].yMax, fuera: d.fueraDeVista, fin: y()};
  `, {dir: DIR});
  assert.deepEqual(s, {yMax: 80, fuera: [], fin: 80});
});

test('(h) aceptación del Hogar: scroll vanilla del índice', (t) => {
  if (!hayVanilla) {
    console.warn('AVISO: sin cliente vanilla, aceptación del Hogar omitida');
    t.skip('sin cliente vanilla');
    return;
  }
  const hogar = (pasos) => hijo('hogar_indice', pasos, {dir: DIR});
  const s = hogar(`
    await api.formulario();
    const d = await api.dibujo();
    const sc = d.scrolls[0];
    const fuera = d.fueraDeVista;
    const v = sc.vista; const x = v.x + v.w / 2;
    await api.rueda(Math.ceil(sc.yMax / 16));
    const y = api.desplazamiento()[0].y;
    const ultima = await api.clic(x, v.y + v.h - 3);
    const recortada = await api.clic(x, v.y - sc.yMax + 19);
    const conserva = (await api.dibujo()).scrolls[0].y;
    return {sc, fuera, y, ultima, recortada, conserva};
  `);
  assert.equal(s.sc.yMax, 331);
  assert.ok(s.fuera.some((f) => f.indice === 11), JSON.stringify(s.fuera));
  assert.equal(s.y, s.sc.yMax);
  assert.equal(s.ultima.causa, 'ok');
  assert.equal(s.ultima.destino, 11);
  assert.equal(s.recortada.causa, 'fuera_del_recorte');
  assert.equal(s.conserva, s.sc.yMax);
  const arrastre = hogar(`
    await api.formulario();
    const sc = (await api.dibujo()).scrolls[0]; const v = sc.vista;
    await api.arrastrar([v.x + 10, v.y + v.h - 2], [v.x + 10, v.y - 2000]);
    return api.desplazamiento()[0].y === sc.yMax;
  `);
  assert.equal(arrastre, true);
});

test('(i) regresión: menu_muestra no trae claves de scroll; exp_journal solo con yMax > 0', (t) => {
  const NUEVAS = ['scrolls', 'fueraDeVista', 'supuestosScroll'];
  const m = hijo('menu_muestra', 'await api.formulario(); return api.dibujo();');
  for (const k of NUEVAS) assert.ok(!(k in m), k);
  if (!process.env.WARLAND_EXTERNAL_ROOT) {
    console.warn('AVISO: regresión de exp_journal omitida: falta WARLAND_EXTERNAL_ROOT');
    t.skip('falta WARLAND_EXTERNAL_ROOT');
    return;
  }
  const env = {...process.env};
  delete env.WARLAND_SIM_RP_OVERRIDES;
  const d = hijo('exp_journal', 'await api.formulario(); return api.dibujo();', {env});
  const con = NUEVAS.filter((k) => k in d);
  assert.ok(con.length === 0 || con.length === 3, `claves a medias: ${con}`);
  if (con.length) assert.ok(d.scrolls.some((s) => s.yMax > 0));
});

// Abre otra interfaz del escenario lista_larga (mismo título: la tabla no se vacía).
const ABRIR = (interfaz) => `
  await api.formulario();
  globalThis.__scrollfix.interfaz = ${JSON.stringify(interfaz)};
  await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
`;

test('(j) arrastre largo fuera de todo scroll no activa el botón', () => {
  const s = lista(`${PRE}
    const cerrar = await api.clic(v.x + 5, v.y + 52); // «Cerrar» (fuera del scroll) queda bajo este punto
    return {cerrar};
  `);
  assert.equal(s.cerrar.destino, 12, 'el punto de prueba cae sobre Cerrar');
  const t = lista(`${PRE}
    const a = await api.arrastrar([v.x + 5, v.y + 52], [v.x + 5, v.y + 102]);
    return {a, cuerpo: (await api.formulario()).cuerpo};
  `);
  assert.equal(t.a.destino, null);
  assert.equal(t.cuerpo, 'pulsado: -');
});

test('(k) fueraDeVista: sin altura/ancho 0, sin salirse en X y sin cruzar scrolls anidados', () => {
  const raros = lista(`${ABRIR('raros')} return (await api.dibujo()).fueraDeVista.map((f) => f.indice);`);
  for (const i of [6, 7, 8]) assert.ok(!raros.includes(i), `fila ${i} no se lista: ${raros}`);
  assert.ok(raros.includes(4));
  const anidado = lista(`${ABRIR('anidado')} const d = await api.dibujo(); return {fuera: d.fueraDeVista.map((f) => f.indice), n: d.scrolls.length};`);
  assert.equal(anidado.n, 2);
  assert.equal(new Set(anidado.fuera).size, anidado.fuera.length, `sin duplicados: ${anidado.fuera}`);
});

test('(l) causas sin efecto: rueda sin scroll no mueve el puntero y tecla en el tope es sin_cambio', () => {
  const s = lista(`${PRE}
    globalThis.__scrollfix.filas = 0;
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    const sin = await api.rueda(1);
    globalThis.__scrollfix.filas = 12;
    await api.cerrar(); globalThis.__scrollfix.abrir(); await api.formulario();
    await api.tecla('End'); // sin puntero previo: sigue actuando sobre el único scroll
    const fin = y();
    const tope = await api.tecla('End');
    return {sin, fin, tope};
  `);
  assert.equal(s.sin.causa, 'sin_scroll');
  assert.equal(s.fin, 80);
  assert.equal(s.tope.causa, 'sin_cambio');
});

test('(m) texto_largo no envía botones de fila', () => {
  const s = hijo('texto_largo', 'await api.formulario(); return (await api.dibujo()).botonesSinDibujar;', {dir: DIR});
  assert.deepEqual(s, []);
});
