// Reproductor P1, Task 7: sospechas de tiempos (packs inventados; nada de addons reales).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {crearPack, oggVorbis, oggOpus} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirPackCarpeta} = await imp('tools/simulador/packs/fuentes.mjs');
const {indexarPack, crearConjunto} = await imp('tools/simulador/packs/indice.mjs');
const {nombrePorTick} = await imp('tools/simulador/revisor/envios.mjs');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {revisarTiempos, relacionados, cercana, CERCANIA, GOLPE_SUPUESTO} = await imp('tools/simulador/revisor/tiempos.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sim-rev-tie-'));
const manifiesto = {format_version: 2, header: {name: 'Pack tiempos', uuid: 'ffffffff-0000-4000-8000-000000000001', version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'ffffffff-0000-4000-8000-000000000002', version: [1, 0, 0]}]};

const MAIN = "import {system, world} from '@minecraft/server';\nfunction tickFase(e) { e.player.setPropertyOverrideForEntity(e.entity, 'prueba:fase', 2); }\nsystem.beforeEvents.x.subscribe((e) => { tickFase(e); });\n";

/** `limite`: constante de la comparación del tiempo; `sonido`: archivos de la definición; `main`: texto del script. */
function montar({pre = [], golpe = 'q.delta_time / 0.4', estados = {}, limite = '2.1', ogg = oggVorbis({tasa: 44100, muestras: 88200}), sonidoRuta = 'sounds/prueba/salida', ext = 'ogg', main = MAIN, extraBp = {}} = {}) {
  const rp = crearPack(tmp(), {
    'manifest.json': manifiesto,
    'entity/gigante.entity.json': {
      'minecraft:client_entity': {
        description: {
          identifier: 'prueba:gigante',
          animations: {ctrl: 'controller.animation.prueba.gigante', salida: 'animation.prueba.salida_gigante'},
          scripts: {
            pre_animation: [
              "v.fase_raw = q.property('prueba:fase');",
              'v.desde = v.ult == v.fase_raw ? v.desde : q.life_time;',
              `v.activa = q.life_time - v.desde < ${limite} ? v.fase_raw : 0;`,
              ...pre,
            ],
            animate: ['ctrl'],
          },
        },
      },
    },
    'attachables/cuchillas.attachable.json': {
      'minecraft:attachable': {
        description: {
          identifier: 'prueba:cuchillas',
          scripts: {pre_animation: [`v.f = (c.owning_entity->v.attack_time) > 0 ? math.min(1.0, v.f + ${golpe}) : 0;`]},
        },
      },
    },
    'animation_controllers/gigante.ac.json': {
      format_version: '1.10.0',
      animation_controllers: {
        'controller.animation.prueba.gigante': {
          initial_state: 'default',
          states: {default: {transitions: [{salida: 'v.activa == 2'}]}, salida: {animations: ['salida'], transitions: [{default: 'v.activa == 0'}]}, ...estados},
        },
      },
    },
    'animations/gigante.animation.json': {format_version: '1.8.0', animations: {'animation.prueba.salida_gigante': {animation_length: 2, loop: 'hold_on_last_frame'}}},
    'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {'prueba.salida_gigante': {sounds: [sonidoRuta]}}},
    [`${sonidoRuta}.${ext}`]: ogg,
  });
  const bp = crearPack(tmp(), {'scripts/main.js': main, ...extraBp});
  const indice = indexarPack(abrirPackCarpeta(rp));
  const conjunto = crearConjunto([indice]);
  return {indice, conjunto, bpFuente: abrirPackCarpeta(bp)};
}

function correr(m, conScripts = true) {
  const informe = crearInforme();
  revisarTiempos(m.conjunto, [m.indice], informe, {scriptsPorPack: conScripts ? new Map([[m.indice, m.bpFuente]]) : new Map()});
  return informe.resultado();
}
const tipos = (r, t) => r.hallazgos.filter((h) => h.tipo === t);

test('cercana: umbrales exactos', () => {
  assert.equal(cercana(2, 2), false);
  assert.equal(cercana(2.0005, 2), false);
  assert.equal(cercana(2.1, 2), true);
  assert.equal(cercana(2.19, 2), true);
  assert.equal(cercana(2.21, 2), false);
  assert.equal(cercana(4.15, 4), true, 'caso del spec: coloso 4,15 contra 4,0');
  assert.equal(cercana(0.3, 0.52), false, 'ruido de duraciones cortas');
  assert.equal(cercana(0.8, 0.75), true);
  assert.equal(cercana(0.86, 0.75), false);
  assert.equal(cercana(110, 100), true); // 10 %
  assert.equal(cercana(111, 100), false);
  assert.equal(CERCANIA.absoluta, 0.1);
});

test('duracion_cercana: 2,1 s contra clip de 2 s y sonido por nombre', () => {
  const r = correr(montar());
  const d = tipos(r, 'duracion_cercana');
  assert.equal(d.length, 1);
  assert.equal(d[0].gravedad, 'sospecha');
  assert.equal(d[0].datos.valor, 2.1);
  assert.equal(d[0].datos.forma, 'comparacion');
  assert.equal(d[0].datos.query, 'q.life_time');
  assert.deepEqual(d[0].datos.clips[0], {id: 'animation.prueba.salida_gigante', longitud: 2});
  assert.equal(d[0].datos.sonidos[0].segundos, 2);
  assert.equal(d[0].datos.sonidos[0].por, 'nombre');
  assert.ok(r.supuestos.some((s) => /cercana/.test(s)));
  assert.ok(r.supuestos.some((s) => /último segmento/.test(s)));
});

test('duracion_cercana: igual o lejana no es sospecha', () => {
  assert.equal(tipos(correr(montar({limite: '2.0'})), 'duracion_cercana').length, 0);
  assert.equal(tipos(correr(montar({limite: '9'})), 'duracion_cercana').length, 0);
});

test('reenvio_mismo_valor: propiedad que decide un estado con animación sin bucle', () => {
  const r = correr(montar());
  const h = tipos(r, 'reenvio_mismo_valor');
  assert.equal(h.length, 1);
  assert.equal(h[0].datos.propiedad, 'prueba:fase');
  assert.equal(h[0].datos.estado, 'salida');
  assert.equal(h[0].datos.controlador, 'controller.animation.prueba.gigante');
  assert.equal(h[0].datos.animacion, 'animation.prueba.salida_gigante');
  assert.deepEqual(h[0].datos.scripts, ['scripts/main.js']);
  assert.match(h[0].mensaje, /no reinicia/);
});

test('reenvio_mismo_valor: animación en bucle no es sospecha; sin scripts del BP es aviso, no silencio', () => {
  const m = montar();
  const f = path.join(m.indice.fuente.dir, 'animations/gigante.animation.json');
  fs.writeFileSync(f, JSON.stringify({animations: {'animation.prueba.salida_gigante': {animation_length: 2, loop: true}}}));
  const m2 = {...m, indice: indexarPack(abrirPackCarpeta(m.indice.fuente.dir))};
  m2.conjunto = crearConjunto([m2.indice]);
  assert.equal(tipos(correr(m2), 'reenvio_mismo_valor').length, 0);
  const r = correr(montar(), false);
  assert.equal(tipos(r, 'reenvio_mismo_valor').length, 0); // sin BP no hay evidencia de quién envía
  assert.ok(r.avisos.some((a) => /scripts del BP/.test(a)));
});

test('golpe_fijo: delta_time / 0.4 con v.attack_time y supuesto del juego', () => {
  const r = correr(montar());
  const g = tipos(r, 'golpe_fijo');
  assert.equal(g.length, 1);
  assert.equal(g[0].id, 'prueba:cuchillas');
  assert.equal(g[0].datos.valor, 0.4);
  assert.equal(g[0].datos.supuestoJuego.segundos, GOLPE_SUPUESTO.segundos);
  assert.equal(g[0].datos.supuestoJuego.segundos, 0.3);
  assert.match(g[0].mensaje, /no declara/);
  assert.ok(r.supuestos.some((s) => /0\.3 s/.test(s)));
});

test('temporizador_cercano: 42 ticks contra 2 s; 40 ticks no', () => {
  const con = (n) => `system.runTimeout(() => world.playSound('prueba.salida_gigante'), ${n});\n`;
  const r = correr(montar({main: MAIN + con(42)}));
  const t = tipos(r, 'temporizador_cercano');
  assert.equal(t.length, 1);
  assert.equal(t[0].archivo, 'scripts/main.js');
  assert.equal(t[0].datos.segundos, 2.1);
  assert.equal(tipos(correr(montar({main: MAIN + con(40)})), 'temporizador_cercano').length, 0);
});

test('temporizadores no resueltos, anidados e intervalos salen como avisos y supuesto', () => {
  const main = MAIN + "system.runTimeout(() => { system.runTimeout(() => world.playSound('prueba.salida_gigante'), 42); }, variable);\nsystem.runInterval(() => {}, 20);\n";
  const r = correr(montar({main}));
  assert.equal(tipos(r, 'temporizador_cercano').length, 0);
  assert.ok(r.avisos.some((a) => /no resuelto/.test(a) && /scripts\/main\.js/.test(a)));
  assert.ok(r.avisos.some((a) => /runInterval/.test(a)));
  assert.ok(r.supuestos.some((s) => /runInterval/.test(s)));
});

test('Opus truncado o .fsb: aviso con el archivo y el clip sigue sin sonidos', () => {
  for (const [opts, archivo] of [[{ogg: new Uint8Array(oggOpus({preskip: 312, muestras: 96312}).subarray(0, 40))}, 'salida.ogg'], [{ext: 'fsb', ogg: new Uint8Array(8)}, 'salida.fsb']]) {
    const r = correr(montar(opts));
    assert.ok(r.avisos.some((a) => a.includes(archivo)), r.avisos.join('\n'));
    const d = tipos(r, 'duracion_cercana');
    assert.equal(d.length, 1);
    assert.equal(d[0].datos.clips.length, 1);
    assert.deepEqual(d[0].datos.sonidos, []);
  }
});

test('Opus válido: duración correcta y rutas del informe no son absolutas', () => {
  const m = montar({ogg: oggOpus({preskip: 312, muestras: 96312})}); // 2 s
  const rel = relacionados(m.indice.entidades.get('prueba:gigante'), m.conjunto);
  assert.equal(rel.sonidos[0].segundos, 2);
  const r = correr(m);
  for (const h of r.hallazgos) assert.ok(!path.isAbsolute(h.archivo), h.archivo);
});

test('reenvio_mismo_valor: un hallazgo por propiedad y controlador con todos sus estados; ids exactos', () => {
  const estados = {salida2: {animations: ['salida']}};
  const m = montar({estados, main: "x.setProperty('prueba:fase_otra', 1);\n", pre: ["v.k = q.property('prueba:fase');"]});
  const ctl = path.join(m.indice.fuente.dir, 'animation_controllers/gigante.ac.json');
  const j = JSON.parse(fs.readFileSync(ctl, 'utf8'));
  j.animation_controllers['controller.animation.prueba.gigante'].states.default.transitions.push({salida2: 'v.activa == 3'});
  fs.writeFileSync(ctl, JSON.stringify(j));
  const m2 = {...m, indice: indexarPack(abrirPackCarpeta(m.indice.fuente.dir))};
  m2.conjunto = crearConjunto([m2.indice]);
  assert.equal(tipos(correr(m2), 'reenvio_mismo_valor').length, 0); // 'prueba:fase_otra' no es 'prueba:fase': ningún script la envía
  const m3 = montar({estados});
  const ctl3 = path.join(m3.indice.fuente.dir, 'animation_controllers/gigante.ac.json');
  const j3 = JSON.parse(fs.readFileSync(ctl3, 'utf8'));
  j3.animation_controllers['controller.animation.prueba.gigante'].states.default.transitions.push({salida2: 'v.activa == 3'});
  fs.writeFileSync(ctl3, JSON.stringify(j3));
  const m4 = {...m3, indice: indexarPack(abrirPackCarpeta(m3.indice.fuente.dir))};
  m4.conjunto = crearConjunto([m4.indice]);
  const h = tipos(correr(m4), 'reenvio_mismo_valor');
  assert.equal(h.length, 1);
  assert.deepEqual(h[0].datos.estados, ['salida', 'salida2']);
  assert.ok(h[0].datos.scripts.length > 0);
});

test('valores menores de 0,2 s no se comparan; un hallazgo por temporizador aunque haya clip y sonido', () => {
  assert.equal(tipos(correr(montar({limite: '0.15'})), 'duracion_cercana').length, 0);
  const main = MAIN + "system.runTimeout(() => world.playSound('prueba.salida_gigante'), 4);\n";
  const r0 = correr(montar({main}));
  assert.equal(tipos(r0, 'temporizador_cercano').length, 0);
  assert.ok(r0.supuestos.some((x) => /0\.2 s/.test(x)));
  const main2 = MAIN + "system.runTimeout(() => { world.playSound('prueba.salida_gigante'); play('animation.prueba.salida_gigante'); }, 42);\n";
  const t = tipos(correr(montar({main: main2})), 'temporizador_cercano');
  assert.equal(t.length, 1);
  assert.equal(t[0].datos.objetivo.tipo, 'clip');
  assert.equal(t[0].datos.otros.length, 1);
});

test('variantes reales de Molang: desplazamiento, división, resta y golpe con v.attack_time', () => {
  for (const pre of ['v.z = q.life_time > v.desde + 2.1;', 'v.z = q.anim_time / 2.1;', 'v.z = math.clamp(q.anim_time - 2.1, 0, 1);']) {
    const d = tipos(correr(montar({limite: '9', pre: [pre]})), 'duracion_cercana');
    assert.equal(d.length, 1, pre);
    assert.equal(d[0].datos.valor, 2.1);
  }
  const g = tipos(correr(montar({golpe: 'v.attack_time / 0.4'})), 'golpe_fijo');
  assert.equal(g.length, 1);
  assert.equal(g[0].datos.valor, 0.4);
});

test('avisos: Molang no analizable, .wav y temporizadores parciales', () => {
  const r1 = correr(montar({pre: ['v.z = q.life_time # 2;']}));
  assert.ok(r1.avisos.some((a) => /Molang no analizable/.test(a) && /gigante\.entity\.json/.test(a)));
  const r2 = correr(montar({ext: 'wav', ogg: new Uint8Array(8)}));
  assert.ok(r2.avisos.some((a) => a.includes('salida.wav') && /no analizable/.test(a)));
  const main = MAIN + "system.runTimeout(() => { system.runTimeout(() => world.playSound('prueba.salida_gigante'), 42); }, variable);\n";
  const r3 = correr(montar({main}));
  assert.ok(r3.avisos.some((a) => /anidados/.test(a) && /cota/.test(a)));
});

test('reenvio_mismo_valor: solo con evidencia fuerte (clave exacta, valor constante, contexto repetido, sin guarda de la misma propiedad)', () => {
  const con = (cuerpo) => tipos(correr(montar({main: `import {system} from '@minecraft/server';\n${cuerpo}\n`})), 'reenvio_mismo_valor').length;
  const P = "'prueba:fase'";
  // hay hallazgo
  assert.equal(con(`function tickA(e) { e.setProperty(${P}, 2); }`), 1, 'literal repetido (por nombre de tick)');
  assert.equal(con(`system.runInterval(() => { world.getAllPlayers()[0].setProperty(${P}, 2); }, 20);`), 1, 'dentro de runInterval');
  assert.equal(con(`function f(e) { e.setProperty(${P}, 2); }\nsystem.runInterval(() => f(x), 20);`), 1, 'función llamada desde runInterval');
  assert.equal(con(`const FASE = ${P};\nfunction tickA(e, c) { const v = c ? 1 : 2; e.setProperty(FASE, v); }`), 1, 'clave constante y valor ternario literal');
  assert.equal(con(`function tickA(e) { if (e.getProperty('prueba:otra') !== 1) { } e.setProperty(${P}, 2); }`), 1, 'una guarda de otra propiedad no suprime');
  assert.equal(con(`function tickA(e, n) { if (n !== 3) e.setProperty(${P}, 2); }`), 1, 'una condición ajena no suprime');
  // no hay hallazgo
  assert.equal(con(`function tickA(e) { if (e.getProperty(${P}) !== 2) e.setProperty(${P}, 2); }`), 0, 'guarda de la misma propiedad');
  assert.equal(con(`const FASE = ${P};\nfunction tickA(e) { if (e.getProperty(FASE) === 2) return; e.setProperty(FASE, 2); }`), 0, 'guarda con la constante');
  assert.equal(con(`function tickA(e, v) { e.setProperty(${P}, v); }`), 0, 'valor variable');
  assert.equal(con(`function tickA(e, k) { e.setProperty(k, 2); }`), 0, 'clave variable');
  assert.equal(con(`function unaVez(e) { e.setProperty(${P}, 2); }`), 0, 'un solo disparo, sin contexto repetido');
  assert.equal(con(`function tickA(e) { e.setProperty('prueba:otra', 2); }`), 0, 'otra propiedad');
});

test('avisos repetitivos: un aviso por pack y tipo con recuento y archivos', () => {
  const main = MAIN + 'system.runInterval(() => {}, 20);\nsystem.runInterval(() => {}, 40);\n';
  const r = correr(montar({main, extraBp: {'scripts/otro.js': "system.runInterval(() => {}, 5);\n"}}));
  const g = r.avisosAgrupados.filter((x) => x.tipo === 'runinterval_no_analizado');
  assert.equal(g.length, 1);
  assert.ok(g[0].cuenta >= 2);
  assert.equal(r.avisos.filter((a) => /runInterval/.test(a)).length, 1);
});

test('nombrePorTick: por palabras, no por subcadena', () => {
  for (const n of ['onTick', 'tick', 'tickX', 'tickColossusExit', 'update', 'onUpdate', 'gameLoop', 'update_loop', 'mainLoop', 'frame']) assert.equal(nombrePorTick(n), true, n);
  for (const n of ['updateScoreboardOnce', 'Updater', 'unloop', 'loopback', 'frameworkInit', 'tickInit', 'setupLoop', 'ticket', 'sticky', 'handleHit']) assert.equal(nombrePorTick(n), false, n);
});

test('reenvio_mismo_valor: una función de un solo disparo con nombre parecido a tick no cuenta como contexto repetido', () => {
  const con = (cuerpo) => tipos(correr(montar({main: `import {system} from '@minecraft/server';\n${cuerpo}\n`})), 'reenvio_mismo_valor').length;
  assert.equal(con("function updateScoreboardOnce(e) { e.setProperty('prueba:fase', 2); }"), 0);
  assert.equal(con("function Updater(e) { e.setProperty('prueba:fase', 2); }"), 0);
  assert.equal(con("function loopback(e) { e.setProperty('prueba:fase', 2); }"), 0);
  assert.equal(con("function gameLoop(e) { e.setProperty('prueba:fase', 2); }"), 1);
  assert.equal(con("function onTick(e) { e.setProperty('prueba:fase', 2); }"), 1);
});

const reglaAudio = /no se encuentra el archivo sounds\/prueba\/salida/;

test('audio ausente: sin la comprobación `referencias` sale como aviso; con ella lo informa `referencias`', () => {
  const m = montar({ext: 'xyz'});
  const sin = crearInforme();
  revisarTiempos(m.conjunto, [m.indice], sin, {scriptsPorPack: new Map(), referenciasActivas: false});
  assert.ok(sin.resultado().avisos.some((a) => reglaAudio.test(a)), 'nunca se silencia');
  const con = correr(montar({ext: 'xyz'}), false);
  assert.ok(!con.avisos.some((a) => reglaAudio.test(a)), 'con referencias el error audio_ausente lo da esa comprobación');
});

test('revisar --solo tiempos con un .ogg ausente da el aviso; con referencias, el error audio_ausente', async () => {
  const {revisar} = await imp('tools/simulador/revisor/revisar.mjs');
  const dir = montar({ext: 'xyz'}).indice.fuente.dir;
  const solo = revisar({revisados: [{dir}], comprobaciones: ['tiempos']});
  assert.ok(solo.avisos.some((a) => reglaAudio.test(a)), JSON.stringify(solo.avisos));
  const todo = revisar({revisados: [{dir}], comprobaciones: ['referencias', 'tiempos']});
  assert.ok(todo.hallazgos.some((h) => h.tipo === 'audio_ausente'));
  assert.ok(!todo.avisos.some((a) => reglaAudio.test(a)));
});
