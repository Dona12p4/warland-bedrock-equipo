// Plan 3, Task 12: bloque `script` en el escenario de animación, ejecución y CLI `--escenario <archivo>`.
// Todo corre en procesos hijos (la CLI y, dentro, el corredor de scripts) con packs y BP inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {crearBpPrueba} = await imp('tests/helpers/bp_prueba.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {ErrorEscenario} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {pareceRuta, correrScript} = await imp('tools/simulador/animacion/corredor_scripts.mjs');
const CLI = path.resolve('tools/simulador/animacion/cli.mjs');

const limpiezas = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-script-')); limpiezas.push(() => fs.rmSync(d, {recursive: true, force: true})); return d; };
test.after(() => { for (const f of limpiezas) f(); });

const MAIN_VACIO = '';
const EFECTOS = `
import {world} from '@minecraft/server';
export function lanzar(e, p) { p.setPropertyOverrideForEntity(e, 'prueba:modo', 7); e.playAnimation('animation.prueba.oso.mover'); }
export function sonar(p) { p.playSound('prueba.oso.golpe'); }
`;

/** Pack de criatura + BP de juguete en directorios temporales. */
function fixture(archivosBp = {}, opcionesBp) {
  const d = tmp();
  const pack = path.join(d, 'pack');
  packCriatura(pack, {id: 'oso', addon: 'prueba'});
  const bp = crearBpPrueba({'scripts/main.js': MAIN_VACIO, 'scripts/efectos.js': EFECTOS, ...archivosBp}, opcionesBp);
  limpiezas.push(() => bp.limpiar());
  return {d, pack, bp};
}

const MUNDO = {
  jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]}],
  entidades: [{id: 'e1', tipo: 'prueba:oso', posicion: [1, 64, 1], observada: true}],
};
const LLAMADAS = [
  {tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'lanzar', args: [{$entidad: 'e1'}, {$jugador: 'j1'}]},
  {tick: 1, tipo: 'llamada', modulo: 'efectos.js', funcion: 'sonar', args: [{$jugador: 'j1'}]},
];
const escenario = (f, script = {}, animacion = {}, nombre = 'sc') => ({
  nombre,
  animacion: {criatura: {id: 'prueba:oso'}, script: {origen: {pack: f.bp.dir}, mundo: MUNDO, acciones: LLAMADAS, ticks: 20, observa: 'j1', ...script}, ...animacion},
});
const escribir = (f, obj, nombre = 'sc.mjs') => {
  const a = path.join(f.d, nombre);
  fs.writeFileSync(a, `export default ${JSON.stringify(obj)};\n`);
  return a;
};
function correr(args, env = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], {encoding: 'utf8', env: {...process.env, WARLAND_BEDROCK_VERSION_DIR: path.join(os.tmpdir(), 'no-existe-cliente'), ...env}});
  let traza;
  try { traza = JSON.parse(r.stdout); } catch { traza = undefined; }
  return {codigo: r.status, stdout: r.stdout, stderr: r.stderr, traza};
}
const porArchivo = (f, obj, extra = [], env) => correr(['--escenario', escribir(f, obj), '--pack', f.pack, '--sin-png', ...extra], env);
const sinAbsolutas = (r, ...rutas) => { for (const ruta of rutas) { assert.ok(!r.stdout.includes(ruta), `stdout con ${ruta}`); assert.ok(!r.stderr.includes(ruta), `stderr con ${ruta}`); } };
const evProp = (r) => r.traza.clientes[0].eventos.find((e) => e.tipo === 'propiedad' && e.clave === 'prueba:modo' && e.origen === 'script');

test('(a) --escenario por ruta: marcas convertidas, propiedad con latencia, sonido, lista de marcas por stderr y supuestos del script', () => {
  const f = fixture();
  const r = porArchivo(f, escenario(f));
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.traza.errores, []);
  assert.deepEqual(r.traza.script.marcas.map((m) => [m.tipo, m.convertida]), [['propiedad_override', true], ['animacion', true], ['sonido', true]]);
  assert.equal(r.traza.script.entidadObservada, 'e1');
  assert.deepEqual(r.traza.script.jugadores.map((j) => j.id), ['j1']);
  assert.equal(r.traza.script.recortado, false);
  assert.equal(r.traza.hastaTick, 20, 'sin hastaTick vale script.ticks');
  const cl = r.traza.clientes[0];
  assert.equal(cl.nombre, 'j1');
  assert.equal(evProp(r).t_s, 0.1, 'latencia de propiedades por defecto (100 ms)');
  assert.ok(cl.eventos.some((e) => e.tipo === 'sonido' && e.id === 'prueba.oso.golpe' && e.t_s === 0.05));
  assert.equal(r.traza.resumen.desfases[0].desfase_s, -0.05, 'playAnimation llega sin latencia de propiedades; el sonido, un tick después');
  assert.match(r.stderr, /marcas del script: 3/);
  assert.match(r.stderr, /tick 1 sonido -> j1: convertida/);
  assert.match(r.stderr, /desfase j1/);
  // req. 9 y 6: supuestos del reloj/azar del script y orden de arranque
  const sup = r.traza.supuestosAplicados.join('\n');
  assert.match(sup, /new Date\(\) sin argumentos, Date\(\) y performance\.now\(\) del script son deterministas/);
  assert.match(sup, /Math\.random\(\) del script usa un generador sembrado \(semilla 1\)/);
  assert.match(sup, /startup y worldLoad se entregan al terminar de cargar el BP, en el tick 0 y en ese orden, antes de `preparar`/);
  assert.match(sup, /mezcla de eventos/);
  sinAbsolutas(r, f.bp.dir, f.d);
});

test('(a2) un BP que reacciona a entityHurt y a triggerEvent solo con las acciones aparecer y herir', () => {
  const f = fixture({
    'scripts/main.js': `
      import {world} from '@minecraft/server';
      world.afterEvents.entitySpawn.subscribe((ev) => { ev.entity.triggerEvent('prueba:cambia'); });
      world.afterEvents.entityHurt.subscribe((ev) => { ev.hurtEntity.setProperty('prueba:modo', 9); });`,
    'entities/oso.json': JSON.stringify({'minecraft:entity': {description: {identifier: 'prueba:oso', properties: {'prueba:modo': {type: 'int', range: [0, 20], default: 3}}}, events: {'prueba:cambia': {set_property: {'prueba:modo': 5}}}}}),
  });
  const esc = escenario(f, {
    mundo: {...MUNDO, entidades: [{...MUNDO.entidades[0], aparece: true}]},
    acciones: [{tick: 2, tipo: 'aparecer', entidad: 'e1'}, {tick: 6, tipo: 'herir', entidad: 'e1', danio: 1}],
  });
  const r = porArchivo(f, esc);
  assert.equal(r.codigo, 0, r.stderr);
  const props = r.traza.script.marcas.filter((m) => m.tipo === 'propiedad');
  assert.deepEqual(props.map((m) => [m.tick, m.valor, m.convertida]), [[2, 5, true], [6, 9, true]]);
  const vistas = r.traza.clientes[0].eventos.filter((e) => e.tipo === 'propiedad' && e.origen === 'script').map((e) => [e.t_s, e.valor]);
  assert.deepEqual(vistas, [[0.2, 5], [0.4, 9]]);
});

test('(b) latencia de propiedades 300 ms: el evento llega 0,2 s después y las marcas no cambian', () => {
  const f = fixture();
  const a = porArchivo(f, escenario(f));
  const b = porArchivo(f, escenario(f, {}, {supuestos: {latencia_propiedades_ms: 300}}));
  assert.equal(b.codigo, 0, b.stderr);
  assert.ok(Math.abs(evProp(b).t_s - evProp(a).t_s - 0.2) < 1e-9);
  assert.deepEqual(b.traza.script, a.traza.script);
});

test('(c) un escenario sin bloque script da la misma traza byte a byte que antes del Plan 3 (sin origen ni script)', () => {
  const f = fixture();
  const esc = {nombre: 'plano', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 30, variables: {'v.x': 1},
    eventos: [{tick: 2, tipo: 'propiedad', clave: 'prueba:modo', valor: 4}, {tick: 3, tipo: 'golpe'}, {tick: 5, tipo: 'sonido', id: 'prueba.oso.golpe'}]}};
  const r = porArchivo(f, esc);
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.script, undefined);
  assert.ok(!r.stdout.includes('"origen":"mano"'));
  assert.ok(!r.traza.servidor.eventos.some((e) => e.origen === 'script'));
  // El hash cambió solo por el texto del aviso de sonido (SIMC-N6, 5c): «sin archivo en el paquete, se omite del audio» pasó a «sin definición en sound_definitions».
  // Salida del commit cbd4f96 (último antes del Plan 3) para el mismo escenario y pack, generada en un worktree temporal de ese commit
  // (escenario en --escenarios, `--pack`, `--sin-png`). Incluye sin cambios `servidor.eventos[].origen` de las variables. Para regenerar el hash tras un
  // cambio legítimo del formato de la traza: ejecutar este escenario con `--sin-png` y calcular el sha256 de stdout.
  const hash = crypto.createHash('sha256').update(r.stdout).digest('hex');
  assert.equal(hash, HASH_PLAN2, `traza distinta de la del Plan 2: ${hash}`);
});
const HASH_PLAN2 = 'e7f1d61f3daf786c1586f2009829daf34c70ad4896ba332e92fa2c5dac728e3c';

test('(d) script y eventos a mano: orden estable (a igual tick, primero la mano) y `origen` en cada evento', () => {
  const f = fixture();
  const esc = escenario(f, {}, {eventos: [{tick: 0, tipo: 'propiedad', clave: 'prueba:modo', valor: 4}, {tick: 1, tipo: 'sonido', id: 'prueba.oso.golpe'}]});
  const r = porArchivo(f, esc);
  assert.equal(r.codigo, 0, r.stderr);
  const servidor = r.traza.servidor.eventos;
  assert.ok(servidor.length >= 5);
  for (const e of servidor) assert.ok(e.origen === 'escenario' || e.origen === 'script', JSON.stringify(e));
  for (const e of r.traza.clientes[0].eventos.filter((x) => x.tick_servidor !== undefined)) assert.ok(['escenario', 'script'].includes(e.origen), JSON.stringify(e));
  const t0 = servidor.filter((e) => e.tick === 0).map((e) => e.origen);
  assert.deepEqual(t0, ['escenario', ...t0.slice(1).map(() => 'script')], 'a igual tick, primero la mano');
  const t1 = servidor.filter((e) => e.tick === 1).map((e) => e.origen);
  assert.deepEqual(t1, ['escenario', 'script']);
  // el cliente ve ambos propiedad en el mismo instante, la de mano primero
  const props = r.traza.clientes[0].eventos.filter((e) => e.tipo === 'propiedad' && e.clave === 'prueba:modo');
  assert.deepEqual(props.map((e) => e.origen), ['escenario', 'script']);
});

test('(e) BP sin JavaScript compilado: código 2, errores sin rutas absolutas; validación torcida: código 1', () => {
  const f = fixture({'scripts/main.ts': 'export {};'}, {manifiesto: false});
  fs.writeFileSync(path.join(f.bp.dir, 'manifest.json'), JSON.stringify({format_version: 2, header: {name: 'x', uuid: '00000000-0000-4000-8000-0000000000aa', version: [1, 0, 0]},
    modules: [{type: 'script', language: 'javascript', uuid: '00000000-0000-4000-8000-0000000000ab', version: [1, 0, 0], entry: 'scripts/main.js'}]}));
  fs.rmSync(path.join(f.bp.dir, 'scripts/main.js'));
  fs.rmSync(path.join(f.bp.dir, 'scripts/efectos.js'));
  const r = porArchivo(f, escenario(f, {acciones: []}));
  assert.equal(r.codigo, 2, r.stderr);
  assert.ok(r.traza.errores.some((e) => /compila el addon/.test(e)), r.traza.errores.join('|'));
  assert.equal(r.traza.script.marcas.length, 0);
  sinAbsolutas(r, f.bp.dir, f.d);
  const g = fixture();
  const malas = {
    modulo: {acciones: [{tick: 0, tipo: 'llamada', modulo: '../fuera.js', funcion: 'f'}]},
    absoluto: {acciones: [{tick: 0, tipo: 'llamada', modulo: '/etc/passwd', funcion: 'f'}]},
    referencia: {acciones: [{tick: 0, tipo: 'llamada', modulo: 'efectos.js', funcion: 'sonar', args: [{$jugador: 'nadie'}]}]},
    hasta: {acciones: [{tick: 3, tipo: 'llamada', modulo: 'efectos.js', funcion: 'sonar', hasta_tick: 2}]},
    danio: {acciones: [{tick: 1, tipo: 'herir', entidad: 'e1', danio: -1}]},
  };
  for (const [nombre, extra] of Object.entries(malas)) {
    const m = porArchivo(g, escenario(g, extra));
    assert.equal(m.codigo, 1, `${nombre}: ${m.stderr}`);
    assert.equal(m.stdout, '', nombre);
    sinAbsolutas(m, g.bp.dir, g.d);
  }
});

test('(f) --escenario: funciones, dos exports o campo desconocido: error claro o aviso; nada se importa fuera del BP', () => {
  const f = fixture();
  const con = (contenido, nombre) => { const a = path.join(f.d, nombre); fs.writeFileSync(a, contenido); return correr(['--escenario', a, '--pack', f.pack, '--sin-png']); };
  const marca = path.join(f.d, 'efecto.txt');
  const efecto = `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(marca)}, 'ejecutado');\n`;
  const base = JSON.stringify(escenario(f));
  let r = con(`export default {...${base}, nombre: 'fn', extra() { return 1; }};\n`, 'fn.mjs');
  assert.equal(r.codigo, 1, r.stderr);
  assert.match(r.stderr, /solo datos/);
  r = con(`export default ${base};\nexport const otro = 1;\n`, 'dos.mjs');
  assert.equal(r.codigo, 1);
  assert.match(r.stderr, /único `export default`/);
  r = con(`export default ${JSON.stringify(escenario(f, {rarisimo: 1}))};\n`, 'raro.mjs');
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(r.traza.avisos.some((a) => /script\.rarisimo: campo desconocido/.test(a)));
  r = correr(['--escenario', path.join(f.d, 'no_existe.mjs'), '--pack', f.pack]);
  assert.equal(r.codigo, 1);
  // Comportamiento documentado: el código de nivel superior del archivo SÍ corre, en el proceso de la CLI (no es un sandbox).
  r = con(`${efecto}export default ${base};\n`, 'efecto.mjs');
  assert.equal(r.codigo, 0, r.stderr);
  assert.ok(fs.existsSync(marca), 'el código de nivel superior del archivo corre en el proceso de la CLI');
  sinAbsolutas(r, f.d);
});

test('(g) dos ejecuciones iguales dan la misma traza', () => {
  const f = fixture();
  const a = porArchivo(f, escenario(f));
  const b = porArchivo(f, escenario(f));
  assert.equal(a.stdout, b.stdout);
});

test('(h) {addon}: el origen se resuelve por el registro y el RP lleva a su BP hermano', () => {
  const f = fixture();
  const par = path.join(f.d, 'par');
  const UUID_RP = '11111111-1111-4111-8111-111111111111';
  const escribirJson = (rel, obj) => { fs.mkdirSync(path.dirname(path.join(par, rel)), {recursive: true}); fs.writeFileSync(path.join(par, rel), typeof obj === 'string' ? obj : JSON.stringify(obj)); };
  escribirJson('rp/manifest.json', {format_version: 2, header: {name: 'rp', uuid: UUID_RP, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: '22222222-2222-4222-8222-222222222222', version: [1, 0, 0]}]});
  escribirJson('bp/manifest.json', {format_version: 2, header: {name: 'bp', uuid: '33333333-3333-4333-8333-333333333333', version: [1, 0, 0]}, dependencies: [{uuid: UUID_RP, version: [1, 0, 0]}],
    modules: [{type: 'script', language: 'javascript', uuid: '44444444-4444-4444-8444-444444444444', version: [1, 0, 0], entry: 'scripts/main.js'}]});
  escribirJson('bp/scripts/main.js', '');
  escribirJson('bp/scripts/efectos.js', EFECTOS);
  const r = porArchivo(f, escenario(f, {origen: {addon: 'exp'}}), [], {WARLAND_SIM_RP_OVERRIDES: JSON.stringify({exp: path.join(par, 'rp')})});
  assert.equal(r.codigo, 0, r.stderr);
  assert.equal(r.traza.script.marcas.length, 3);
  const inexistente = porArchivo(f, escenario(f, {origen: {addon: 'no_existe'}}), []);
  assert.equal(inexistente.codigo, 2);
  assert.ok(inexistente.traza.errores.some((e) => /no_existe/.test(e)));
});

test('(i) seguridad: ejecutarAnimacion no acepta el origen del escenario sin confiarOrigen; con origen resuelto lo manda sobre el del escenario', async () => {
  const f = fixture();
  const fuentes = abrirFuentes({registro: false, packs: [f.pack], cliente: null});
  const esc = escenario(f, {origen: {pack: '/ruta/que/no/existe'}});
  esc.animacion.hastaTick = 20;
  await assert.rejects(ejecutarAnimacion({escenario: esc, fuentes, png: false}), (e) => e instanceof ErrorEscenario && /origen/.test(e.message));
  const {traza} = await ejecutarAnimacion({escenario: esc, fuentes, png: false, entornoScript: {origen: {pack: f.bp.dir}}});
  assert.deepEqual(traza.errores, []);
  assert.equal(traza.script.marcas.length, 3);
  const confiado = await ejecutarAnimacion({escenario: esc, fuentes, png: false, entornoScript: {confiarOrigen: true}});
  assert.ok(confiado.traza.errores.some((e) => /origen\.pack/.test(e)), 'con el origen del escenario (inexistente) falla como error de traza');
  assert.ok(!JSON.stringify(confiado.traza).includes('/ruta/que/no/existe'), 'el error no repite la ruta absoluta');
});

test('(j) pareceRuta y marcas con "/" legítimas: solo se limpian los textos que parecen rutas', async () => {
  for (const t of ['sonido/golpe', 'minecraft:a/b', '1/2 y 3/4', '/tp 0 0 0', 'hola / adiós']) assert.equal(pareceRuta(t), false, t);
  for (const t of ['Error en /home/x/y.js:3', 'file:///a/b', 'C:\\Users\\x\\y']) assert.equal(pareceRuta(t), true, t);
  const f = fixture({'scripts/main.js': `
    import {world} from '@minecraft/server';
    world.getAllPlayers()[0].playSound('prueba/sonido/largo');
    world.getAllPlayers()[0].playSound('algo con /home/persona/secreto/x.ogg');`});
  const r = await correrScript({script: {origen: {pack: f.bp.dir}, mundo: MUNDO, acciones: [], ticks: 5, observa: 'j1'}});
  const ids = r.marcas.filter((m) => m.tipo === 'sonido').map((m) => m.id);
  assert.equal(ids[0], 'prueba/sonido/largo');
  assert.ok(!ids[1].includes('persona'), ids[1]);
});

test('(k) validación de limite_ms y de los campos de entidades, jugadores y bloques: código 1', () => {
  const f = fixture();
  const mundoCon = (e, j, extra = {}) => ({jugadores: [{...MUNDO.jugadores[0], ...j}], entidades: [{...MUNDO.entidades[0], ...e}], ...extra});
  const casos = {
    limite_bajo: {limite_ms: 50},
    limite_alto: {limite_ms: 999999},
    limite_texto: {limite_ms: 'rapido'},
    rotacion: {mundo: mundoCon({rotacion: [1]})},
    rotacion_nan: {mundo: mundoCon({rotacion: ['a', 2]})},
    vida_entidad: {mundo: mundoCon({vida: -5})},
    vida_jugador: {mundo: mundoCon({}, {vida: 'mucha'})},
    bloques: {mundo: mundoCon({}, {}, {bloques: [{caja: [1, 2, 3], id: 'minecraft:stone'}]})},
    bloque_id: {mundo: mundoCon({}, {}, {bloques: [{caja: [0, 0, 0, 1, 1, 1]}]})},
    preparar: {preparar: [{modulo: '../x.js', funcion: 'f'}]},
    entrada: {entrada: '../main.js'},
  };
  for (const [nombre, extra] of Object.entries(casos)) {
    const r = porArchivo(f, escenario(f, extra));
    assert.equal(r.codigo, 1, `${nombre}: ${r.stderr}`);
    assert.equal(r.stdout, '', nombre);
  }
  const ok = porArchivo(f, escenario(f, {mundo: mundoCon({rotacion: [0, 90], vida: 10}, {vida: 20}, {bloques: [{caja: [0, 60, 0, 2, 62, 2], id: 'minecraft:stone'}]})}));
  assert.equal(ok.codigo, 0, ok.stderr);
});

test('(l) preparar corre tras startup/worldLoad y antes de las acciones; entrada alternativa; fallos del hijo son errores (código 2)', () => {
  const f = fixture({
    'scripts/main.js': `
      import {world, system} from '@minecraft/server';
      system.beforeEvents.startup.subscribe(() => { world.getAllPlayers()[0]?.playSound('prueba.oso.golpe'); });
      world.afterEvents.worldLoad.subscribe(() => { world.getAllPlayers()[0].playSound('prueba.oso.golpe'); });`,
    'scripts/preparar.js': `
      import {world} from '@minecraft/server';
      export function ir(p) { p.playSound('prueba.oso.golpe', {volume: 0.5}); }`,
    'scripts/alterno.js': `
      import {world} from '@minecraft/server';
      world.getAllPlayers()[0].playSound('prueba.oso.golpe', {volume: 0.25});`,
    'scripts/malo.js': 'throw new Error("no carga");',
    'scripts/muere.js': 'process.exit(3);',
    'scripts/bucle.js': 'for (;;) {}',
  });
  const prep = [{modulo: 'preparar.js', funcion: 'ir', args: [{$jugador: 'j1'}]}];
  let r = porArchivo(f, escenario(f, {acciones: LLAMADAS, preparar: prep}));
  assert.equal(r.codigo, 0, r.stderr);
  const sonidos = r.traza.script.marcas.filter((m) => m.tipo === 'sonido');
  // startup y worldLoad (volumen 1) al cargar, antes que preparar (0,5); después las acciones del tick 1
  assert.deepEqual(sonidos.map((m) => [m.tick, m.volumen]), [[0, 1], [0, 1], [0, 0.5], [1, 1]], JSON.stringify(sonidos));
  // entrada alternativa
  r = porArchivo(f, escenario(f, {entrada: 'alterno.js', acciones: []}));
  assert.equal(r.codigo, 0, r.stderr);
  assert.deepEqual(r.traza.script.marcas.filter((m) => m.tipo === 'sonido').map((m) => m.volumen), [0.25]);
  // preparar que falla
  r = porArchivo(f, escenario(f, {preparar: [{modulo: 'malo.js', funcion: 'f'}], acciones: []}));
  assert.equal(r.codigo, 2);
  assert.ok(r.traza.errores.some((e) => /preparar\[0\]/.test(e)), r.traza.errores.join('|'));
  // entrada que lanza al cargar
  r = porArchivo(f, escenario(f, {entrada: 'malo.js', acciones: []}));
  assert.equal(r.codigo, 2);
  assert.ok(r.traza.errores.some((e) => /no se pudo cargar el BP/.test(e)));
  // el hijo muere
  r = porArchivo(f, escenario(f, {entrada: 'muere.js', acciones: []}));
  assert.equal(r.codigo, 2, r.stderr);
  assert.ok(r.traza.errores.some((e) => /sin resultado/.test(e)), r.traza.errores.join('|'));
  // bucle infinito: el tiempo límite lo mata
  r = porArchivo(f, escenario(f, {entrada: 'bucle.js', acciones: [], limite_ms: 300}));
  assert.equal(r.codigo, 2, r.stderr);
  assert.ok(r.traza.errores.some((e) => /no terminó en 300 ms/.test(e)));
  sinAbsolutas(r, f.bp.dir, f.d);
});
