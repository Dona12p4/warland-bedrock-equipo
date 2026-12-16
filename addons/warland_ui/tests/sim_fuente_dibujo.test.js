import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const raizWeb = path.resolve('tools/simulador/web');
const {cargarMetricas} = await import(pathToFileURL(path.resolve('tools/simulador/render/fuente.js')).href);
const {instruccionesDibujo, avisosDeEscena, avisoFuente, crearAnimador} = await import(pathToFileURL(path.join(raizWeb, 'dibujo_modelo.js')).href);

const carpeta = path.join(raizWeb, 'fuente');
const metricas = cargarMetricas(JSON.parse(fs.readFileSync(path.join(carpeta, 'metricas.json'), 'utf8')));

test('la fuente: archivo, licencia y FUENTE.md coherentes con metricas.json', () => {
  const md = fs.readFileSync(path.join(carpeta, 'FUENTE.md'), 'utf8');
  if (metricas.sustituta) {
    assert.match(md, /fuente sustituta/);
    return;
  }
  const archivos = fs.readdirSync(carpeta);
  assert.ok(archivos.some((f) => /\.(ttf|otf|woff2)$/i.test(f)), 'falta el archivo de la fuente');
  const lic = archivos.filter((f) => /^(LICENSE|OFL)\.txt$/i.test(f));
  assert.ok(lic.length > 0, 'falta la licencia');
  assert.ok(lic.some((f) => /SIL Open Font License|CC0/.test(fs.readFileSync(path.join(carpeta, f), 'utf8'))));
  assert.match(md, /https:\/\//);
  assert.equal(avisoFuente(metricas), undefined);
});

test('modo sustituto: avisoFuente', () => {
  assert.equal(avisoFuente({...metricas, sustituta: true}), 'fuente sustituta');
});

let n = 0;
const caja = (tipo, props = {}, extra = {}) => ({
  id: `c${n++}`, nombre: `n${n}`, tipo, x: 10, y: 20, w: 16, h: 16, capa: 0, recorta: false, visible: true,
  nodo: {props}, hijos: [], datos: {}, ...extra,
});
const escena = (...hijos) => ({raiz: caja('panel', {}, {hijos, w: 200, h: 200, x: 0, y: 0}), botones: [], avisos: [], sonidos: {}});
const TEX = {'textures/a': {w: 64, h: 16}, 'textures/b': {w: 16, h: 16}};
const op = (extra = {}) => ({
  escala: 3, metricas, urlTextura: (r) => (TEX[r] ? `/t/${r}` : undefined), tamanoTextura: (r) => TEX[r], ...extra,
});
const una = (c, extra) => instruccionesDibujo(escena(c), op(extra)).find((i) => i.nombre === c.nombre);

test('nineslice asimétrico: orden t r b l y border-width escalado', () => {
  const i = una(caja('image', {texture: 'textures/b', nineslice_size: [1, 2, 3, 4]}));
  assert.match(i.estilo['border-image'], /2 3 4 1 fill/);
  assert.equal(i.estilo['border-width'], '6px 9px 12px 3px');
  assert.equal(i.estilo.left, '30px');
  assert.equal(i.estilo.width, '48px');
});

test('nineslice con color usa mask-border y tinte; con uv parcial avisa', () => {
  const i = una(caja('image', {texture: 'textures/b', nineslice_size: 4, color: [1, 0, 0]}));
  assert.equal(i.estilo['background-color'], 'rgb(255, 0, 0)');
  assert.match(i.estilo['mask-border'], /4 4 4 4 fill \/ 12px/);
  assert.equal(i.estilo['border-image'], undefined);
  const j = una(caja('image', {texture: 'textures/a', nineslice_size: 4, uv: [16, 0], uv_size: [16, 16]}));
  assert.match(j.aviso, /uv con nineslice/);
});

test('uv y uv_size relativos al tamaño de la textura', () => {
  const i = una(caja('image', {texture: 'textures/a', uv: [16, 0], uv_size: [16, 16]}));
  assert.equal(i.estilo['background-size'], '400% 100%');
  assert.equal(i.estilo['background-position'], '33.3333% 0%');
  const j = una(caja('image', {texture: 'textures/b', uv: [0, 0], uv_size: [16, 16]}));
  assert.equal(j.estilo['background-position'], '0% 0%');
});

test('textura simple: 100% 100%, contain según keep_ratio, pixelated salvo bilinear', () => {
  const a = una(caja('image', {texture: 'textures/b', keep_ratio: false}));
  assert.equal(a.estilo['background-size'], '100% 100%');
  assert.equal(a.estilo['image-rendering'], 'pixelated');
  assert.match(a.estilo['background-image'], /\/t\/textures\/b/);
  const b = una(caja('image', {texture: 'textures/b'}));
  assert.equal(b.estilo['background-size'], 'contain');
  const c = una(caja('image', {texture: 'textures/b', bilinear: true}));
  assert.equal(c.estilo['image-rendering'], undefined);
});

test('clipRatio (de la animación) se convierte en clip-path', () => {
  const c = caja('image', {texture: 'textures/b', clip_direction: 'left'});
  const i = instruccionesDibujo(escena(c), op({estados: {[c.id]: {clipRatio: 0.5, clipDireccion: 'left'}}}))[0];
  assert.equal(i.estilo['clip-path'], 'inset(0 0 0 50%)');
});

test('animación SUSTITUYE alpha y offset (no los combina); size y uv también', () => {
  const c = caja('image', {texture: 'textures/a', alpha: 0.5, offset: [4, 2], uv: [0, 0], uv_size: [16, 16]}, {x: 14, y: 22});
  const i = instruccionesDibujo(escena(c), op({estados: {[c.id]: {alpha: 0.8, offset: [1, 1], size: [8, 8], uv: [48, 0]}}}))[0];
  assert.equal(i.estilo.opacity, '0.8');
  assert.equal(i.estilo.left, '33px');  // 14 - 4 + 1
  assert.equal(i.estilo.top, '63px');   // 22 - 2 + 1
  assert.equal(i.estilo.width, '24px');
  assert.equal(i.estilo['background-position'], '100% 0%');
  const j = instruccionesDibujo(escena(c), op())[0];
  assert.equal(j.estilo.opacity, '0.5');
  assert.equal(j.estilo.left, '42px');
});

test('alpha del padre sin propagate_alpha no llega al hijo', () => {
  const h = caja('image', {texture: 'textures/b', alpha: 0.5});
  const p = caja('panel', {alpha: 0.5}, {hijos: [h]});
  assert.equal(instruccionesDibujo(escena(p), op())[0].estilo.opacity, '0.5');
  const h2 = caja('image', {texture: 'textures/b'});
  const p2 = caja('panel', {}, {hijos: [h2]});
  assert.equal(instruccionesDibujo(escena(p2), op({estados: {[p2.id]: {alpha: 0.4}}}))[0].estilo.opacity, undefined);
});

test('con propagate_alpha el alpha del padre se multiplica (aunque no dibuje) y se anima', () => {
  const h = caja('image', {texture: 'textures/b', alpha: 0.5});
  const p = caja('panel', {alpha: 0.5, propagate_alpha: true}, {hijos: [h]});
  assert.equal(instruccionesDibujo(escena(p), op())[0].estilo.opacity, '0.25');
  const a = instruccionesDibujo(escena(p), op({estados: {[p.id]: {alpha: 0.2}}}))[0];
  assert.equal(a.estilo.opacity, '0.1');
  const h2 = caja('image', {texture: 'textures/b'});
  const p2 = caja('panel', {propagate_alpha: true}, {hijos: [h2]});
  assert.equal(instruccionesDibujo(escena(p2), op({estados: {[p2.id]: {alpha: 0.4}}}))[0].estilo.opacity, '0.4');
});

test('offset animado del padre mueve al hijo (y a su recorte)', () => {
  const h = caja('image', {texture: 'textures/b'}, {x: 10, y: 0});
  const p = caja('panel', {offset: [2, 0]}, {x: 12, y: 0, hijos: [h]});
  const i = instruccionesDibujo(escena(p), op({estados: {[p.id]: {offset: [7, 3]}}}))[0];
  assert.equal(i.estilo.left, '45px');  // (10 + 5) * 3
  assert.equal(i.estilo.top, '9px');    // (0 + 3) * 3
  const q = caja('panel', {}, {recorta: true, x: 0, y: 0, w: 20, h: 20, hijos: [caja('image', {texture: 'textures/b'}, {x: 0, y: 0})]});
  const r = instruccionesDibujo(escena(q), op({estados: {[q.id]: {offset: [8, 0]}}}));
  assert.deepEqual(r[0].recorte, {left: 24, top: 0, width: 60, height: 60});
});

test('recorte: hijo medio fuera de un ancestro que recorta; anidados se intersecan; fuera del todo se omite', () => {
  // padre recorta x 0..20 (px 0..60); hijo en x 10..26 (px 30..78): sobra por la derecha 18px
  const hijo = caja('image', {texture: 'textures/b'}, {x: 10, y: 0});
  const p = caja('panel', {clips_children: true}, {recorta: true, x: 0, y: 0, w: 20, h: 20, hijos: [hijo]});
  const r = instruccionesDibujo(escena(p), op());
  assert.equal(r.length, 1);
  assert.equal(r[0].estilo['clip-path'], 'inset(0 18px 0 0)');
  assert.deepEqual(r[0].recorte, {left: 0, top: 0, width: 60, height: 60});
  // anidado: segundo recorte x 4..12 (px 12..36) dentro del primero
  const h2 = caja('image', {texture: 'textures/b'}, {x: 8, y: 0});
  const p2 = caja('panel', {}, {recorta: true, x: 4, y: 0, w: 8, h: 20, hijos: [h2]});
  const p1 = caja('panel', {}, {recorta: true, x: 0, y: 0, w: 20, h: 20, hijos: [p2]});
  const r2 = instruccionesDibujo(escena(p1), op());
  assert.deepEqual(r2[0].recorte, {left: 12, top: 0, width: 24, height: 60});
  assert.equal(r2[0].estilo['clip-path'], 'inset(0 36px 0 0)');
  // totalmente fuera
  const fuera = caja('image', {texture: 'textures/b'}, {x: 30, y: 0});
  const p3 = caja('panel', {}, {recorta: true, x: 0, y: 0, w: 20, h: 20, hijos: [fuera]});
  assert.equal(instruccionesDibujo(escena(p3), op()).length, 0);
  // combina con clipRatio: gana el mayor por lado (50% de 48px = 24px > 18px)
  const e = instruccionesDibujo(escena(p), op({estados: {[hijo.id]: {clipRatio: 0.5, clipDireccion: 'right'}}}));
  assert.equal(e[0].estilo['clip-path'], 'inset(0 50% 0 0)');
});

test('color de imagen: tinte con background-color y mask-image', () => {
  const i = una(caja('image', {texture: 'textures/b', color: [1, 0, 0.5]}));
  assert.equal(i.estilo['background-color'], 'rgb(255, 0, 128)');
  assert.match(i.estilo['mask-image'], /\/t\/textures\/b/);
  assert.equal(i.estilo['background-image'], undefined);
});

test('etiqueta: segmentos, fuente, tamaño, alineación y sombra', () => {
  const l = caja('label', {text: '§cHola', font_scale_factor: 2, text_alignment: 'center', shadow: true});
  const i = una(l);
  assert.deepEqual(i.segmentos, [{texto: 'Hola', color: '#FF5555'}]);
  assert.ok(i.estilo['font-family'].includes(metricas.familia));
  assert.equal(i.estilo['font-size'], `${metricas.altoLinea * 2 * 3}px`);
  assert.equal(i.estilo['text-align'], 'center');
  assert.equal(i.estilo['white-space'], 'pre');
  assert.equal(i.estilo.overflow, 'hidden');
  assert.ok(i.estilo['text-shadow']);
  assert.equal(una(caja('label', {text: 'x'})).estilo['text-shadow'], undefined);
});

test('orden por capa y luego por árbol; ocultas fuera; recorta -> overflow hidden', () => {
  const a = caja('image', {texture: 'textures/b'}, {capa: 5});
  const b = caja('image', {texture: 'textures/b'}, {capa: 1});
  const c = caja('image', {texture: 'textures/b'}, {capa: 1});
  const oculta = caja('image', {texture: 'textures/b'}, {visible: false});
  const p = caja('panel', {clips_children: true}, {recorta: true, hijos: [c]});
  const r = instruccionesDibujo(escena(a, b, p, oculta), op());
  assert.deepEqual(r.map((i) => i.nombre), [b.nombre, c.nombre, a.nombre]);
  const capas = r.map((i) => Number(i.estilo['z-index']));
  assert.deepEqual(capas, [...capas].sort((x, y) => x - y));
  assert.ok(!r.some((i) => i.nombre === oculta.nombre));
  assert.equal(r.find((i) => i.nombre === p.nombre), undefined, 'un panel que recorta sin visuales no emite div');
});

test('textura ausente y caja no soportada llevan aviso', () => {
  const s = caja('image', {texture: 'textures/no_esta'}, {datos: {sustituto: true}});
  const i = una(s);
  assert.equal(i.aviso, 'textura no disponible: textures/no_esta');
  assert.ok(i.estilo['background-color']);
  assert.ok(i.estilo.border);
  const u = caja('panel', {}, {datos: {noSoportado: 'tipo "raro" no soportado'}});
  const j = una(u);
  assert.equal(j.aviso, 'tipo "raro" no soportado');
  assert.match(j.estilo.border, /dashed/);
});

test('botón: indice y estados con las texturas hover y pressed', () => {
  const def = caja('image', {texture: 'textures/b'}, {datos: {estado: 'default'}});
  const hov = caja('image', {texture: 'textures/a'}, {datos: {estado: 'hover'}, visible: false});
  const pre = caja('panel', {}, {datos: {estado: 'pressed'}, visible: false, hijos: [caja('image', {texture: 'textures/b'})]});
  const b = caja('button', {}, {hijos: [def, hov, pre]});
  const e = escena(b);
  e.botones = [{nombre: b.nombre, indice: 3, caja: b}];
  const r = instruccionesDibujo(e, op());
  const ib = r.find((i) => i.nombre === b.nombre);
  assert.deepEqual(ib.boton, {indice: 3});
  assert.match(ib.estados.hover['background-image'], /\/t\/textures\/a/);
  assert.match(ib.estados.pressed['background-image'], /\/t\/textures\/b/);
  assert.equal(r.length, 2, 'las cajas de estado ocultas no se dibujan');
});

test('avisosDeEscena expone Escena.avisos', () => {
  const e = escena();
  e.avisos = ['uno', 'dos'];
  assert.deepEqual(avisosDeEscena(e), ['uno', 'dos']);
});

test('botón: id de instrucción, sonido y destino de los estados (la imagen por defecto)', () => {
  const def = caja('image', {texture: 'textures/b'}, {datos: {estado: 'default'}});
  const hov = caja('image', {texture: 'textures/a'}, {datos: {estado: 'hover'}, visible: false});
  const b = caja('button', {}, {hijos: [def, hov]});
  const e = escena(b);
  e.botones = [{nombre: b.nombre, indice: 1, caja: b}];
  const r = instruccionesDibujo(e, op({sonidos: {[b.id]: 'random.click'}}));
  const ib = r.find((i) => i.nombre === b.nombre);
  assert.deepEqual(ib.boton, {indice: 1, sonido: 'random.click'});
  assert.equal(ib.id, b.id);
  assert.equal(ib.destinoEstados, def.id);
  assert.ok(r.some((i) => i.id === def.id));
});

test('crearAnimador: estadosEn(ms) da el estado animado por caja y omite cajas ocultas', async () => {
  const cat = {
    definicion: () => true,
    resolver: () => ({tipo: 'anim', props: {anim_type: 'alpha', from: 0, to: 1, duration: 1}}),
  };
  const a = caja('image', {texture: 'textures/b'}, {datos: {anims: ['t.a']}});
  const oculta = caja('image', {texture: 'textures/b'}, {datos: {anims: ['t.a']}, visible: false});
  const an = crearAnimador(escena(a, oculta), cat);
  assert.equal(an.hayAnimaciones, true);
  const est = an.estadosEn(500);
  assert.ok(Math.abs(est[a.id].alpha - 0.5) < 1e-9);
  assert.equal(est[oculta.id], undefined);
  assert.equal(crearAnimador(escena(caja('panel')), cat).hayAnimaciones, false);
});
