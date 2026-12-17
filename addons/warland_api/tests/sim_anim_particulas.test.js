// Partículas, Plan B Task 3: paquete con definiciones y texturas, eventos de traza con localizador, marcas de scripts y servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete, conParticulas} = await imp('tools/simulador/animacion/paquete.mjs');
const {simular} = await imp('tools/simulador/animacion/linea_tiempo.js');
const {marcasAEventos, posicionObservadaDe} = await imp('tools/simulador/animacion/marcas_a_eventos.js');
const {crearInforme} = await imp('tools/simulador/revisor/informe.js');
const {crearServidor} = await imp('tools/simulador/servidor.mjs');
const {packCriatura, crearPack, pngConAlfa} = await imp('tests/helpers/packs_prueba.mjs');
const {paqueteMinimo} = await imp('tests/helpers/paquetes_animacion.mjs');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'anim-part-'));
const TEX = 'textures/particle/chispa';

/** Pack con un clip que dispara `chispa` (con localizador) y un controlador que dispara `humo`; `chispa` trae textura. */
function packConParticulas() {
  const dir = packCriatura(tmp(), {id: 'oso', addon: 'prueba'});
  const corto = 'prueba.oso';
  const ent = JSON.parse(fs.readFileSync(path.join(dir, 'entity/oso.entity.json'), 'utf8'));
  ent['minecraft:client_entity'].description.particle_effects = {chispa: 'prueba:chispa', humo: 'prueba:humo', fantasma: 'prueba:fantasma'};
  crearPack(dir, {
    'entity/oso.entity.json': ent,
    [`animations/oso.animation.json`]: {format_version: '1.8.0', animations: {[`animation.${corto}.mover`]: {loop: true, animation_length: 1, bones: {cuerpo: {rotation: [0, 10, 0]}}, particle_effects: {'0.25': {effect: 'chispa', locator: 'mano'}}}}},
    [`animation_controllers/oso.ac.json`]: {format_version: '1.10.0', animation_controllers: {[`controller.animation.${corto}`]: {initial_state: 'default', states: {default: {animations: ['mover'], particle_effects: [{effect: 'humo'}, {effect: 'fantasma'}], transitions: []}}}}},
    'particles/chispa.json': {format_version: '1.10.0', particle_effect: {description: {identifier: 'prueba:chispa', basic_render_parameters: {material: 'particles_alpha', texture: TEX}}, components: {}}},
    'particles/humo.json': {format_version: '1.10.0', particle_effect: {description: {identifier: 'prueba:humo', basic_render_parameters: {material: 'particles_blend', texture: 'textures/particle/ausente'}}, components: {}}},
    [`${TEX}.png`]: pngConAlfa(4, 2, () => [200, 100, 50, 255]),
  });
  return dir;
}

test('paquete: con particulas recoge definiciones, mapa corto→id y textura; sin la bandera es idéntico', () => {
  const f = abrirFuentes({registro: false, packs: [packConParticulas()]});
  const base = construirPaquete(f, 'prueba:oso');
  assert.deepEqual(construirPaquete(f, 'prueba:oso', {particulas: false}), base);
  assert.ok(!('particulas' in base) && !('efectosParticula' in base) && !('efectosParticula' in base.descripcion));
  const p = construirPaquete(f, 'prueba:oso', {particulas: true});
  assert.deepEqual(Object.keys(p.particulas).sort(), ['prueba:chispa', 'prueba:humo']);
  assert.equal(p.particulas['prueba:chispa'].description.identifier, 'prueba:chispa');
  assert.deepEqual(p.efectosParticula, {chispa: 'prueba:chispa', humo: 'prueba:humo', fantasma: 'prueba:fantasma'});
  assert.ok(!('efectosParticula' in p.descripcion));
  assert.deepEqual(p.texturas[TEX], {ancho: 4, alto: 2});
  assert.ok(!('textures/particle/ausente' in p.texturas));
  assert.ok(p.avisos.some((a) => a.includes('la partícula prueba:fantasma no se resuelve (si es vanilla, hace falta el cliente instalado)')));
});

test('paquete: sin referencias a partículas con la bandera no añade claves', () => {
  const f = abrirFuentes({registro: false, packs: [packCriatura(tmp(), {id: 'oso', addon: 'prueba'})]});
  assert.deepEqual(construirPaquete(f, 'prueba:oso', {particulas: true}), construirPaquete(f, 'prueba:oso'));
});

test('conParticulas: añade las que faltan sin tocar las presentes', () => {
  const f = abrirFuentes({registro: false, packs: [packConParticulas()]});
  const base = construirPaquete(f, 'prueba:oso');
  assert.equal(conParticulas(f, base, []), base);
  const p = conParticulas(f, base, ['prueba:chispa', 'prueba:nada']);
  assert.deepEqual(Object.keys(p.particulas), ['prueba:chispa']);
  assert.deepEqual(p.texturas[TEX], {ancho: 4, alto: 2});
  assert.ok(p.avisos.some((a) => a.includes('la partícula prueba:nada no se resuelve')));
  assert.ok(!('particulas' in base));
  const q = conParticulas(f, p, ['prueba:chispa', 'prueba:humo']);
  assert.deepEqual(Object.keys(q.particulas).sort(), ['prueba:chispa', 'prueba:humo']);
  assert.equal(q.particulas['prueba:chispa'], p.particulas['prueba:chispa']);
});

function paqueteClip() {
  return paqueteMinimo({
    descripcion: {...paqueteMinimo().descripcion, animaciones: {a: 'animation.prueba.a'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'a'}]}},
    animaciones: {'animation.prueba.a': {animation_length: 1, bones: {cuerpo: {rotation: [0, 10, 0]}}, particle_effects: {'0.25': {effect: 'chispa', locator: 'mano'}}}},
  });
}
const particulasDe = (T) => T.clientes[0].eventos.filter((e) => e.tipo === 'particula');

test('traza: con particulas el evento lleva localizador; sin la bandera es el de antes', () => {
  const a = simular({paquete: paqueteClip(), eventos: [], hastaTick: 30, avisos: crearInforme()});
  const b = simular({paquete: paqueteClip(), eventos: [], hastaTick: 30, avisos: crearInforme(), particulas: false});
  assert.deepEqual(b, a);
  assert.deepEqual(particulasDe(a).map((e) => Object.keys(e).sort()), [['id', 't_s', 'tipo']]);
  const c = simular({paquete: paqueteClip(), eventos: [], hastaTick: 30, avisos: crearInforme(), particulas: true});
  const [e] = particulasDe(c);
  assert.equal(particulasDe(c).length, 1);
  assert.ok(Math.abs(e.t_s - 0.25) < 0.07, 'cuantizado al fotograma');
  assert.deepEqual([e.id, e.localizador], ['chispa', 'mano']);
});

test('traza: evento particula manual con ubicacion no válida se rechaza', () => {
  assert.throws(() => simular({paquete: paqueteMinimo(), eventos: [{tick: 2, tipo: 'particula', id: 'x', ubicacion: [1, NaN, 3]}], hastaTick: 20, avisos: crearInforme(), particulas: true}), /ubicacion/);
});

test('traza: un evento de escenario "particula" con ubicacion llega al cliente', () => {
  const T = simular({paquete: paqueteMinimo(), eventos: [{tick: 2, tipo: 'particula', id: 'prueba:x', ubicacion: [1, 2, 3]}], hastaTick: 20, avisos: crearInforme(), particulas: true});
  const e = particulasDe(T)[0];
  assert.equal(e.id, 'prueba:x');
  assert.deepEqual(e.ubicacion, [1, 2, 3]);
});

const jug = [{id: 'j1', nombre: 'Ana', entra_tick: 0, dimension: 'overworld'}, {id: 'j2', nombre: 'Bea', entra_tick: 0, dimension: 'nether'}];
const marca = (extra) => ({tick: 3, orden: 0, tipo: 'particula', dimension: 'overworld', id: 'prueba:chispa', ubicacion: {x: 1, y: 2, z: 3}, ...extra});

test('marcas: spawnParticle pasa a evento con particulas, con los destinatarios del sonido de dimensión', () => {
  const r = marcasAEventos({marcas: [marca()], jugadores: jug, entidadObservada: 'e1'}, {observa: ['j1', 'j2'], particulas: true});
  assert.equal(r.eventos.length, 1);
  assert.deepEqual(r.eventos[0], {tick: 3, tipo: 'particula', id: 'prueba:chispa', ubicacion: [1, 2, 3], para: ['j1'], origen: 'script', marca: 0});
  const fuera = marcasAEventos({marcas: [marca({dimension: 'end'})], jugadores: jug, entidadObservada: 'e1'}, {observa: ['j1', 'j2'], particulas: true});
  assert.equal(fuera.eventos.length, 0);
  assert.match(fuera.marcasAnotadas[0].motivo, /dimensión/);
  const mala = marcasAEventos({marcas: [marca({ubicacion: {x: 1, y: NaN, z: 3}}), marca({orden: 1, ubicacion: undefined})], jugadores: jug, entidadObservada: 'e1'}, {observa: ['j1'], particulas: true});
  assert.equal(mala.eventos.length, 0);
  assert.ok(mala.marcasAnotadas.every((m) => m.motivo === 'ubicación de partícula no válida'));
});

test('marcas: sin la bandera sigue el motivo antiguo', () => {
  for (const opciones of [{observa: ['j1']}, {observa: ['j1'], particulas: false}]) {
    const r = marcasAEventos({marcas: [marca()], jugadores: jug, entidadObservada: 'e1'}, opciones);
    assert.equal(r.eventos.length, 0);
    assert.match(r.marcasAnotadas[0].motivo, /partículas/);
  }
});

test('posicionObservadaDe: observada explícita, la primera y sin posición', () => {
  const ent = (o) => ({mundo: {entidades: o}});
  assert.deepEqual(posicionObservadaDe(ent([{id: 'a', posicion: [0, 0, 0]}, {id: 'b', posicion: [1, 2, 3], observada: true}])), [1, 2, 3]);
  assert.deepEqual(posicionObservadaDe(ent([{id: 'a', posicion: [4, 5, 6]}, {id: 'b', posicion: [1, 2, 3]}])), [4, 5, 6]);
  assert.equal(posicionObservadaDe(ent([{id: 'a'}])), null);
  assert.equal(posicionObservadaDe(ent([{id: 'a', posicion: [1, NaN, 3]}])), null);
  assert.equal(posicionObservadaDe({}), null);
  assert.equal(posicionObservadaDe(undefined), null);
});

function pedir(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const t = [];
      res.on('data', (c) => t.push(c));
      res.on('end', () => resolve({status: res.statusCode, cuerpo: Buffer.concat(t)}));
    }).on('error', reject);
  });
}

test('servidor: particulas= en criatura y textura; posicion_observada en la lista de escenarios', async () => {
  const pack = packConParticulas();
  const dirEsc = tmp();
  const escribir = (n, o) => fs.writeFileSync(path.join(dirEsc, `${n}.mjs`), `export default ${JSON.stringify(o)};\n`);
  escribir('conpos', {nombre: 'conpos', animacion: {criatura: {id: 'prueba:oso'}, script: {origen: {pack}, mundo: {jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 0, 0]}], entidades: [{id: 'e1', tipo: 'prueba:oso', posicion: [1, 64, 1], observada: true}]}, acciones: [], ticks: 5, observa: 'j1'}}});
  const srv = await crearServidor({escenario: {nombre: 'p', descripcion: '', jugador: {nombre: 'P'}}, puerto: 0, animacion: {packs: [pack], registro: false, cliente: null, escenarios: dirEsc}});
  try {
    const base = `${srv.url}/api/animacion`;
    const vacio = JSON.parse((await pedir(`${base}/criatura?id=prueba:oso&particulas=`)).cuerpo);
    assert.deepEqual(Object.keys(vacio.particulas).sort(), ['prueba:chispa', 'prueba:humo']);
    assert.ok(vacio.efectosParticula.chispa);
    assert.equal((await pedir(`${base}/textura?id=prueba:oso&ruta=${encodeURIComponent(TEX)}&particulas=`)).status, 200);
    const sin = JSON.parse((await pedir(`${base}/criatura?id=prueba:oso`)).cuerpo);
    assert.ok(!('particulas' in sin));
    const con = JSON.parse((await pedir(`${base}/criatura?id=prueba:oso&particulas=${encodeURIComponent('prueba:chispa')}`)).cuerpo);
    assert.deepEqual(Object.keys(con.particulas).sort(), ['prueba:chispa', 'prueba:humo']);
    assert.ok(con.texturas[TEX]);
    const q = (extra, ruta = TEX) => pedir(`${base}/textura?id=prueba:oso&ruta=${encodeURIComponent(ruta)}${extra}`);
    const ok = await q(`&particulas=${encodeURIComponent('prueba:chispa')}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.cuerpo.subarray(1, 4).toString('latin1'), 'PNG');
    assert.equal((await q('')).status, 404);
    assert.equal((await q(`&particulas=${encodeURIComponent('prueba:chispa')}`, 'textures/entity/ajena')).status, 404);
    const lista = JSON.parse((await pedir(`${base}/escenarios`)).cuerpo);
    const esc = lista.escenarios;
    assert.deepEqual(lista.avisos, []);
    assert.deepEqual(esc.find((e) => e.nombre === 'conpos').script.posicion_observada, [1, 64, 1]);
  } finally { await srv.cerrar(); }
});

// ---- Task 4: consumidores (CLI, vídeo, página) ----
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {generarVideo} = await imp('tools/simulador/animacion/video.mjs');
const {ejecutarFfmpeg} = await imp('tools/simulador/animacion/ffmpeg.mjs');
const {omitirSinFfmpeg} = await imp('tests/helpers/medios_prueba.mjs');
const {crearBpPrueba} = await imp('tests/helpers/bp_prueba.mjs');
const {decodificarImagen} = await imp('tools/simulador/packs/imagen.mjs');
const {crearControlAnimaciones} = await imp('tools/simulador/web/animaciones_modelo.js');

const limpiezas = [];
test.after(() => { for (const f of limpiezas) f(); });
const dirTmp = () => { const d = tmp(); limpiezas.push(() => fs.rmSync(d, {recursive: true, force: true})); return d; };
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

/** Definición que dibuja de verdad: 8 cuadros rojos de una esfera de radio 0.5, vida 1,5 s. */
const DEF_VISIBLE = (extra = {}) => ({
  format_version: '1.10.0',
  particle_effect: {description: {identifier: 'prueba:chispa', basic_render_parameters: {material: 'particles_blend', texture: TEX}}, components: {
    'minecraft:emitter_rate_instant': {num_particles: 8},
    'minecraft:emitter_lifetime_once': {active_time: 1},
    'minecraft:emitter_shape_sphere': {radius: 0.5},
    'minecraft:particle_lifetime_expression': {max_lifetime: 1.5},
    'minecraft:particle_appearance_billboard': {size: [0.5, 0.5], facing_camera_mode: 'lookat_xyz', uv: {texture_width: 4, texture_height: 2, uv: [0, 0], uv_size: [4, 2]}},
    'minecraft:particle_appearance_tinting': {color: [1, 0, 0, 1]},
    ...extra,
  }},
});

/** Pack con un clip que dispara `chispa` a los 0 s (sin bucle); `conEfecto: false` lo quita del clip. */
function packVisible({conEfecto = true, def = DEF_VISIBLE()} = {}) {
  const dir = packCriatura(dirTmp(), {id: 'oso', addon: 'prueba'});
  const ent = JSON.parse(fs.readFileSync(path.join(dir, 'entity/oso.entity.json'), 'utf8'));
  ent['minecraft:client_entity'].description.particle_effects = {chispa: 'prueba:chispa'};
  crearPack(dir, {
    'entity/oso.entity.json': ent,
    'animations/oso.animation.json': {format_version: '1.8.0', animations: {'animation.prueba.oso.mover': {loop: false, animation_length: 0.1, bones: {cuerpo: {rotation: [0, 10, 0]}}, ...(conEfecto ? {particle_effects: {'0.0': {effect: 'chispa'}}} : {})}}},
    'particles/chispa.json': def,
    [`${TEX}.png`]: pngConAlfa(4, 2, () => [255, 255, 255, 255]),
  });
  return dir;
}
const fuentesDe = (...packs) => abrirFuentes({registro: false, cliente: null, packs});
const esc = (extra = {}) => ({nombre: 'p', animacion: {criatura: {id: 'prueba:oso'}, hastaTick: 20, capturas: [{tick: 10}], ...extra}});
async function png(f, extra, o = {}) {
  const dir = dirTmp();
  const r = await ejecutarAnimacion({escenario: esc(extra), fuentes: f, dirSalida: dir, tam: 64, ...o});
  return {...r, bytes: fs.readFileSync(r.archivos[0])};
}

test('(a) PNG: con juego se dibuja la partícula; basica no cambia; determinista; otra semilla da otro PNG', async () => {
  const con = fuentesDe(packVisible());
  const sin = fuentesDe(packVisible({conEfecto: false}));
  const j = await png(con, {calidad: 'juego'});
  const jSin = await png(sin, {calidad: 'juego'});
  assert.notEqual(sha(j.bytes), sha(jSin.bytes), 'la partícula cambia el PNG de juego');
  assert.equal(sha((await png(con, {calidad: 'juego'})).bytes), sha(j.bytes), 'determinista');
  assert.notEqual(sha((await png(con, {calidad: 'juego', supuestos: {semilla_random: 5}})).bytes), sha(j.bytes), 'otra semilla, otro PNG');
  assert.equal(sha((await png(con, {calidad: 'basica'})).bytes), sha((await png(sin, {calidad: 'basica'})).bytes), 'basica no dibuja partículas');
  assert.ok(j.traza.supuestosAplicados.some((s) => s.includes('partículas (tamaño, material, luz)')), 'supuesto sin calibrar de partículas');
  // el llamador pasa un paquete ya construido sin partículas (como --criatura): juego lo reconstruye con ellas
  const construido = construirPaquete(con, 'prueba:oso');
  assert.equal(sha((await png(con, {calidad: 'juego'}, {paquete: construido})).bytes), sha(j.bytes));
});

test('(b) un script con spawnParticle dibuja la partícula (textura por conParticulas); sin posición observada ancla al origen con aviso', async () => {
  const bp = crearBpPrueba({'scripts/main.js': '', 'scripts/efectos.js': "import {world} from '@minecraft/server';\nexport function chispa() { world.getDimension('overworld').spawnParticle('prueba:chispa', {x: 1, y: 64, z: 1}); }\n"});
  limpiezas.push(() => bp.limpiar());
  const f = fuentesDe(packVisible({conEfecto: false}));
  const script = (entidades) => ({origen: {pack: bp.dir}, ticks: 20, observa: 'j1', mundo: {jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]}], entidades},
    acciones: [{tick: 2, tipo: 'llamada', modulo: 'efectos.js', funcion: 'chispa', args: []}]});
  const ent = [{id: 'e1', tipo: 'prueba:oso', posicion: [0, 64, 0], observada: true}];
  const sinScript = await png(f, {calidad: 'juego', capturas: [{tick: 10}]});
  const conS = await png(f, {calidad: 'juego', script: script(ent), capturas: [{tick: 10}]}, {entornoScript: {confiarOrigen: true}});
  assert.deepEqual(conS.traza.errores, []);
  assert.equal(conS.traza.clientes[0].eventos.filter((e) => e.tipo === 'particula').length, 1);
  assert.notEqual(sha(conS.bytes), sha(sinScript.bytes), 'se dibuja la partícula del script');
  assert.ok(!conS.traza.avisos.some((a) => /sin definición|no se resuelve|sin textura/.test(a)), conS.traza.avisos.join('|'));
  // sin script no hay entidad observada: un evento manual con ubicacion ancla al origen con aviso
  const sinPos = await png(f, {calidad: 'juego', eventos: [{tick: 2, tipo: 'particula', id: 'prueba:chispa', ubicacion: [1, 64, 1]}]});
  assert.ok(sinPos.traza.avisos.some((a) => /sin posición de la entidad observada; se ancla al origen/.test(a)), sinPos.traza.avisos.join('|'));
  assert.notEqual(sha(sinPos.bytes), sha(sinScript.bytes), 'se dibuja en el origen');
});

const omitir = omitirSinFfmpeg();
const luz = {calidad: 'juego', luz: 'dia', fondo: 'cielo'};
async function fotoMp4(mp4, k, dir) {
  const p = path.join(dir, `f${k}.png`);
  const r = await ejecutarFfmpeg(['-v', 'error', '-y', '-i', mp4, '-vf', `select=eq(n\\,${k})`, '-frames:v', '1', p]);
  assert.equal(r.codigo, 0, r.stderr);
  return decodificarImagen(new Uint8Array(fs.readFileSync(p)), 'f.png');
}
const difMedia = (a, b) => { let s = 0; let n = 0; for (let i = 0; i < a.rgba.length; i += 4) for (let c = 0; c < 3; c++) { s += Math.abs(a.rgba[i + c] - b.rgba[i + c]); n++; } return s / n; };
async function videoDe(f, bucles = 1) {
  const escenario = esc({calidad: 'juego', hastaTick: 60, supuestos: {fps: 10}});
  const {traza} = await ejecutarAnimacion({escenario, fuentes: f, png: false, tam: 64, conservarFotogramas: true});
  const dir = dirTmp();
  const salida = path.join(dir, 'v.mp4');
  const r = await generarVideo({traza, escenario, fuentes: f, salida, fps: 10, tam: 64, calidad: luz, bucles});
  return {...r, dir, salida};
}

test('(c) vídeo: la partícula cambia los fotogramas de su vida y no los de fuera; con bucles 2 el segundo bucle repite el primero', {skip: omitir || false}, async () => {
  const con = await videoDe(fuentesDe(packVisible()), 2);
  const sin = await videoDe(fuentesDe(packVisible({conEfecto: false})), 1);
  const F = (v, k) => fotoMp4(v.salida, k, v.dir);
  assert.ok(difMedia(await F(con, 5), await F(sin, 5)) > 20, 'dentro de la vida (0,5 s)');
  assert.ok(difMedia(await F(con, 25), await F(sin, 25)) < 3, 'fuera de la vida (2,5 s; solo queda el ruido del códec)');
  const base = 30; // 3 s a 10 fps
  assert.ok(difMedia(await F(con, 5), await F(con, base + 5)) < 1, 'el segundo bucle repite el primero');
  assert.ok(con.meta.supuestos.some((s) => /partículas: con bucles/.test(s)));
  assert.ok(con.meta.supuestos.some((s) => s.includes('partículas (tamaño, material, luz)')));
  const roto = await videoDe(fuentesDe(packVisible({def: {format_version: '1.10.0', particle_effect: {description: {identifier: 'prueba:chispa'}, components: {'minecraft:particle_motion_collision': {enabled: true}}}}})));
  assert.ok(roto.meta.avisos.some((a) => /partícula/.test(a)), roto.meta.avisos.join('|'));
});

// ---- página ----
const PET_IMG = (ancho, alto, v = 200) => ({ancho, alto, rgba: Uint8Array.from({length: ancho * alto * 4}, (_, i) => (i % 4 === 3 ? 255 : v))});
/** Control de página con un paquete sintético: partículas en `/criatura?...&particulas=` y texturas en `/textura`. */
async function pagina({def = DEF_VISIBLE(), texturaPendiente = false, escenario, resultado, evento = true, avisosServidor = []} = {}) {
  const llamadas = [];
  const imagenes = [];
  const base = paqueteMinimo({
    descripcion: {...paqueteMinimo().descripcion, animaciones: {a: 'animation.prueba.a'}, scripts: {initialize: [], pre_animation: [], animate: [{nombre: 'a'}]}},
    animaciones: {'animation.prueba.a': {animation_length: 1, loop: true, bones: {cuerpo: {rotation: [0, 10, 0]}}}},
  });
  const peticion = async (ruta) => {
    llamadas.push(ruta);
    if (ruta.startsWith('/api/animacion/criaturas')) return {estado: 200, cuerpo: {fuentes: [], grupos: [], avisos: []}};
    if (ruta.startsWith('/api/animacion/escenarios')) return {estado: 200, cuerpo: {escenarios: escenario ? [escenario] : [], origenes: [{id: 'pack:0', nombre: 'bp'}]}};
    if (ruta.startsWith('/api/animacion/script')) return {estado: 200, cuerpo: resultado};
    if (ruta.startsWith('/api/animacion/criatura?')) {
      if (!ruta.includes('particulas=')) return {estado: 200, cuerpo: base};
      return {estado: 200, cuerpo: {...base, particulas: {'prueba:chispa': def}, texturas: {...base.texturas, [TEX]: {ancho: 4, alto: 2}}, efectosParticula: {}, avisos: avisosServidor}};
    }
    return {estado: 404, cuerpo: {}};
  };
  let liberar;
  const compuerta = new Promise((r) => { liberar = r; });
  const leerImagen = async (url) => {
    imagenes.push(url);
    if (url.includes('/textura') && url.includes(encodeURIComponent(TEX))) { if (texturaPendiente) await compuerta; return PET_IMG(4, 2, 60); }
    if (url.startsWith('/vanilla/')) throw new Error('404');
    return PET_IMG(16, 16);
  };
  const c = crearControlAnimaciones({peticion, leerImagen, avisos: {aviso() {}, error() {}}});
  await c.cargarLista();
  await c.cargarCriatura('prueba:criatura', 'P');
  if (escenario) await c.aplicarEscenario((c.escenarios())[0]);
  c.fijarOpciones({hastaTick: 40});
  if (evento) c.disparar({tick: 2, tipo: 'particula', id: 'prueba:chispa', ubicacion: [1, 2, 3]});
  return {c, llamadas, imagenes, liberar};
}
const asentar = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 10)); };
const avisoDe = (c, re) => c.avisosVisibles().find((a) => re.test(a));
const igual = (a, b) => Buffer.compare(Buffer.from(a.rgba), Buffer.from(b.rgba)) === 0;

test('(d) página: en juego siempre envía particulas=, dibuja cuadros, el aviso de campo persiste y reaparece, basica no cambia y retroceder da lo mismo', async () => {
  const {c, llamadas, imagenes} = await pagina({def: DEF_VISIBLE({'minecraft:particle_motion_collision': {enabled: true}})});
  c.dibujar(0.5, {calidad: 'basica'});
  await asentar();
  const basica = c.dibujar(0.5, {calidad: 'basica'});
  assert.ok(!llamadas.some((r) => r.includes('particulas=')), 'basica no envía particulas=');
  const primera = c.dibujar(0.5, {calidad: 'juego'});
  await asentar();
  assert.ok(llamadas.some((r) => /\/criatura\?.*&particulas=prueba%3Achispa/.test(r)), llamadas.join('|'));
  c.dibujar(0.5, {calidad: 'juego'}); // pide la textura de la partícula
  await asentar();
  assert.ok(imagenes.some((u) => u.includes('/textura') && u.includes('&particulas=')), 'las texturas piden con particulas=');
  const a = c.dibujar(0.5, {calidad: 'juego'});
  assert.equal(a.pendientes, 0);
  assert.ok(!igual(a, primera), 'al llegar la definición aparecen los cuadros');
  const sin = await pagina({evento: false});
  sin.c.dibujar(0.5, {calidad: 'juego'}); await asentar(); sin.c.dibujar(0.5, {calidad: 'juego'}); await asentar();
  assert.ok(!igual(a, sin.c.dibujar(0.5, {calidad: 'juego'})), 'con y sin evento de partícula la imagen difiere');
  const aviso = avisoDe(c, /collision.*no soportado/);
  assert.ok(aviso, c.avisosVisibles().join('|'));
  c.dibujar(0.7, {calidad: 'juego'});
  assert.ok(c.avisosVisibles().includes(aviso), 'sigue tras otro dibujar');
  c.dibujar(0.5, {calidad: 'basica'});
  assert.ok(!c.avisosVisibles().includes(aviso));
  c.dibujar(0.5, {calidad: 'juego'});
  assert.ok(c.avisosVisibles().includes(aviso), 'reaparece tras juego → basica → juego');
  assert.ok(igual(c.dibujar(0.5, {calidad: 'basica'}), basica), 'basica da el mismo rgba que antes');
  const x = c.dibujar(1.2, {calidad: 'juego'}); c.dibujar(0.5, {calidad: 'juego'});
  assert.ok(igual(x, c.dibujar(1.2, {calidad: 'juego'})), 'dibujar 1,2 → 0,5 → 1,2 da lo mismo');
});

test('(d) página: textura de partícula pendiente = cuadro blanco sin guardar el aviso; al llegar se usa; se pide una vez', async () => {
  const {c, imagenes, liberar} = await pagina({texturaPendiente: true});
  c.dibujar(0.5, {calidad: 'juego'});
  await asentar();
  const durante = c.dibujar(0.5, {calidad: 'juego'});
  assert.ok(durante.pendientes > 0, 'la textura está pendiente');
  assert.ok(!avisoDe(c, /sin textura/), 'sin aviso mientras llega');
  liberar();
  await asentar();
  const despues = c.dibujar(0.5, {calidad: 'juego'});
  assert.equal(despues.pendientes, 0);
  assert.ok(!igual(despues, durante), 'con la textura el cuadro cambia');
  assert.ok(!avisoDe(c, /sin textura/));
  for (let i = 0; i < 4; i++) c.dibujar(0.5, {calidad: 'juego'});
  assert.equal(imagenes.filter((u) => u.includes('/textura') && u.includes(encodeURIComponent(TEX))).length, 1);
});

test('(d) página: spawnParticle se ancla a posicion_observada y con null al origen con aviso', async () => {
  const marcas = [{tick: 4, orden: 0, tipo: 'particula', dimension: 'overworld', id: 'prueba:chispa', ubicacion: {x: 1, y: 2, z: 3}}];
  const resultado = {ticks: 40, jugadores: [{id: 'j1', nombre: 'Ana', entra_tick: 0, dimension: 'overworld'}], entidadObservada: 'e1', avisos: [], errores: [], recortado: false, supuestos: [], marcas};
  const escenario = (pos) => ({nombre: 's', conScript: true, origen: 'pack:0', script: {observa: ['j1'], ticks: 40, posicion_observada: pos}, animacion: {criatura: {id: 'prueba:criatura'}}});
  const imagen = async (pos) => {
    const {c} = await pagina({escenario: escenario(pos), resultado, evento: false});
    c.dibujar(0.5, {calidad: 'juego'}); await asentar(); await asentar();
    c.dibujar(0.5, {calidad: 'juego'}); await asentar();
    return {c, img: c.dibujar(0.5, {calidad: 'juego'})};
  };
  const nula = await imagen(null);
  assert.ok(avisoDe(nula.c, /sin posición de la entidad observada; se ancla al origen/), nula.c.avisosVisibles().join('|'));
  const igualAlOrigen = await imagen([1, 2, 3]); // ubicacion - observada = 0: el origen
  const lejos = await imagen([0, 0, 0]); // ubicacion [1,2,3] → modelo [-16, 32, 48]
  assert.ok(igual(nula.img, igualAlOrigen.img), 'observada en la ubicación = origen = sin posición');
  assert.ok(!igual(lejos.img, nula.img), 'con la entidad en el origen el cuadro queda desplazado');
  assert.ok(!avisoDe(lejos.c, /sin posición de la entidad observada/));
});

test('(d) página: los avisos del servidor sobre partículas solo se ven en juego', async () => {
  const {c} = await pagina({avisosServidor: ['aviso de partícula del servidor']});
  c.dibujar(0.5, {calidad: 'basica'}); await asentar();
  assert.ok(!avisoDe(c, /del servidor/));
  c.dibujar(0.5, {calidad: 'juego'}); await asentar();
  assert.ok(avisoDe(c, /del servidor/), 'juego los muestra');
  c.dibujar(0.5, {calidad: 'basica'});
  assert.ok(!avisoDe(c, /del servidor/), 'basica los quita');
  c.dibujar(0.5, {calidad: 'juego'});
  assert.ok(avisoDe(c, /del servidor/), 'juego los vuelve a mostrar');
});
