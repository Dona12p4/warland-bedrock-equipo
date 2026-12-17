import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const load = (p) => import(pathToFileURL(path.resolve(p)).href);
const {validateSpec, UiSpecError, BLOCK_TYPES, BLOCK_VALIDATORS, SCHEMA_VERSION, Validator, checkStateButton, checkStyle, checkEnum} = await load('tools/ui/schema.mjs');
const {BLOCKS} = await load('tools/ui/blocks.mjs');

const completo = () => JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/ui/completo.ui.json'), 'utf8'));
const mutate = (fn) => { const d = completo(); fn(d); return d; };
const children = (d) => d.tree.children;
const tabs = (d) => children(d)[1];
const list = (d) => tabs(d).panels.lista;

/** Devuelve los errores de validar `doc`; falla si no lanza UiSpecError. */
function errorsOf(doc) {
  try {
    validateSpec(doc);
  } catch (e) {
    assert.ok(e instanceof UiSpecError, `se esperaba UiSpecError y llegó ${e}`);
    assert.ok(Array.isArray(e.errors) && e.errors.length > 0);
    return e.errors;
  }
  assert.fail('validateSpec no lanzó');
}
const hasError = (doc, pathText, re) => {
  const errs = errorsOf(doc);
  assert.ok(errs.some((e) => e.path === pathText && (re === undefined || re.test(e.message))),
    `no hay error en ${pathText}${re ? ` (${re})` : ''}; errores: ${JSON.stringify(errs, null, 1)}`);
};

const BASIC = ['page', 'group', 'header', 'buttonList', 'cardGrid', 'tabs', 'imageSlot', 'textBody', 'backBar'];

test('SCHEMA_VERSION 1 y BLOCK_TYPES contiene las nueve piezas básicas, cada tipo con validador y generador', () => {
  assert.equal(SCHEMA_VERSION, 1);
  for (const t of BASIC) assert.ok(BLOCK_TYPES.includes(t), `falta ${t}`);
  assert.equal(new Set(BLOCK_TYPES).size, BLOCK_TYPES.length);
  for (const t of BLOCK_TYPES) {
    assert.equal(typeof BLOCK_VALIDATORS[t], 'function', `validador de ${t}`);
    assert.equal(typeof BLOCKS[t], 'function', `generador de ${t}`);
  }
});

test('acepta la descripción completa de la fixture', () => {
  const spec = validateSpec(completo());
  assert.equal(spec.namespace, 'prueba_libro');
  const used = new Set();
  const walk = (b) => { used.add(b.type); (b.children ?? []).forEach(walk); Object.values(b.panels ?? {}).forEach(walk); };
  walk(spec.tree);
  assert.deepEqual([...used].sort(), [...BASIC].sort(), 'la fixture usa las nueve piezas básicas');
});

test('validateSpec no modifica la entrada', () => {
  const doc = completo();
  const before = JSON.stringify(doc);
  validateSpec(doc);
  assert.equal(JSON.stringify(doc), before);
});

test('rechaza namespace con mayúsculas o más de 48 caracteres', () => {
  hasError(mutate((d) => { d.namespace = 'Prueba'; }), 'namespace');
  hasError(mutate((d) => { d.namespace = 'a'.repeat(49); }), 'namespace');
  assert.doesNotThrow(() => validateSpec(mutate((d) => { d.namespace = 'a'.repeat(48); })));
});

test('rechaza namespaces reservados (server_form, common)', () => {
  hasError(mutate((d) => { d.namespace = 'server_form'; }), 'namespace', /reservado/);
  hasError(mutate((d) => { d.namespace = 'common'; }), 'namespace', /reservado/);
});

test('rechaza addonId/interfaceId inválidos y schemaVersion distinta de 1', () => {
  hasError(mutate((d) => { d.addonId = 'A|b'; }), 'addonId');
  hasError(mutate((d) => { d.interfaceId = 'x'.repeat(33); }), 'interfaceId');
  hasError(mutate((d) => { d.schemaVersion = 2; }), 'schemaVersion');
});

test('rechaza tipo de pieza desconocido (path tree.children[1].type)', () => {
  hasError(mutate((d) => { children(d)[1].type = 'carrusel'; }), 'tree.children[1].type', /desconocid/);
});

test('rechaza pieza sin size', () => {
  hasError(mutate((d) => { delete children(d)[0].size; }), 'tree.children[0].size', /obligatori/);
});

test('rechaza campos desconocidos (erratas de estilo no pasan en silencio)', () => {
  hasError(mutate((d) => { children(d)[0].font.colour = [1, 1, 1]; }), 'tree.children[0].font.colour', /desconocido/);
});

test('rechaza buttonList sin texturas de fila (default/hover/pressed)', () => {
  hasError(mutate((d) => { delete list(d).row.textures.hover; }), 'tree.children[1].panels.lista.row.textures.hover');
  hasError(mutate((d) => { delete list(d).row.textures; }), 'tree.children[1].panels.lista.row.textures');
});

test('rechaza page sin background', () => {
  hasError(mutate((d) => { delete d.tree.background; }), 'tree.background', /obligatori/);
});

test('rechaza header sin font.color (no hay estilo por defecto)', () => {
  hasError(mutate((d) => { delete children(d)[0].font.color; }), 'tree.children[0].font.color', /obligatori/);
});

test('rechaza label o icon ausentes (deben ser objeto o null explícito)', () => {
  hasError(mutate((d) => { delete list(d).row.icon; }), 'tree.children[1].panels.lista.row.icon');
});

test('rechaza fondo de solo color: JSON UI necesita una textura y el generador no aporta ninguna', () => {
  hasError(mutate((d) => { d.tree.background = {color: [1, 0, 0]}; }), 'tree.background.texture', /textura/);
});

test('rechaza texturas que no empiezan por textures/, con extensión o con ..', () => {
  hasError(mutate((d) => { d.tree.background.texture = 'prueba/papel'; }), 'tree.background.texture');
  hasError(mutate((d) => { d.tree.background.texture = 'textures/prueba/papel.png'; }), 'tree.background.texture');
  hasError(mutate((d) => { d.tree.background.texture = 'textures/../papel'; }), 'tree.background.texture');
});

test('rechaza colores fuera de [0,1] o con longitud distinta de 3/4', () => {
  hasError(mutate((d) => { children(d)[0].font.color = [2, 0, 0]; }), 'tree.children[0].font.color');
  hasError(mutate((d) => { children(d)[0].font.color = [0, 0]; }), 'tree.children[0].font.color');
});

test('rechaza anim que no existe en spec.animations', () => {
  hasError(mutate((d) => { d.tree.anim = 'no_existe'; }), 'tree.anim', /no existe/);
  hasError(mutate((d) => { children(d)[2].anim = ['latido_a', 'fantasma']; }), 'tree.children[2].anim[1]', /no existe/);
});

test('rechaza animación con next a un nombre inexistente o con ciclo no declarado', () => {
  hasError(mutate((d) => { d.animations.giro_vuelta.next = 'nada'; }), 'animations.giro_vuelta.next', /no existe/);
  hasError(mutate((d) => { delete d.animations.latido_a.cycle; }), 'animations.latido_a', /ciclo/);
  hasError(mutate((d) => { d.animations.giro_vuelta.anim_type = 'girar'; }), 'animations.giro_vuelta.anim_type');
  hasError(mutate((d) => { d.animations.giro_vuelta.easing = '@common.x'; }), 'animations.giro_vuelta.easing', /@/);
});

test('rechaza dos ids repetidos', () => {
  hasError(mutate((d) => { children(d)[3].id = 'sello'; }), 'tree.children[3].id', /repetido/);
});

test('rechaza pestaña con panel para un id inexistente y pestañas con token repetido', () => {
  hasError(mutate((d) => { tabs(d).panels.fantasma = {type: 'group', size: [1, 1], children: []}; }), 'tree.children[1].panels.fantasma', /no existe/);
  hasError(mutate((d) => { tabs(d).tabs[1].token = '[tab:lista]'; }), 'tree.children[1].tabs[1].token', /repetido/);
  hasError(mutate((d) => { tabs(d).tabs[1].token = '[tab:lista]x'; }), 'tree.children[1].tabs[1].token', /contiene/);
  hasError(mutate((d) => { tabs(d).tabs[1].buttonIndex = 0; }), 'tree.children[1].tabs[1].buttonIndex', /repetido/);
});

test('rechaza paginación incoherente', () => {
  hasError(mutate((d) => { list(d).pageTokenTemplate = '[pag]'; }), 'tree.children[1].panels.lista.pageTokenTemplate', /\{n\}/);
  hasError(mutate((d) => { delete list(d).pages; }), 'tree.children[1].panels.lista.pages');
  hasError(mutate((d) => { delete list(d).pageTokenTemplate; }), 'tree.children[1].panels.lista.pages');
  hasError(mutate((d) => { list(d).pageTokenTemplate = 'p{n}'; list(d).pages = 12; }), 'tree.children[1].panels.lista.pageTokenTemplate', /contiene/);
});

test('rechaza tokens con comilla simple (romperían la expresión de binding)', () => {
  hasError(mutate((d) => { children(d)[2].visibleWhenTitleHas = "[it's]"; }), 'tree.children[2].visibleWhenTitleHas', /comilla/);
});

test('rechaza índices de botón repetidos dentro de backBar', () => {
  const d = mutate((x) => { children(x)[4].children[1].buttons[1].buttonIndex = 17; });
  hasError(d, 'tree.children[4].children[1].buttons[1].buttonIndex', /repetido/);
});

test('imageSlot button_icon exige buttonIndex; fixed no lo admite', () => {
  hasError(mutate((d) => { delete children(d)[3].buttonIndex; }), 'tree.children[3].buttonIndex');
  hasError(mutate((d) => { children(d)[2].buttonIndex = 3; }), 'tree.children[2].buttonIndex');
});

test('agrega todos los errores en una sola excepción con sus paths (≥3 errores en una descripción rota)', () => {
  const d = mutate((x) => {
    x.namespace = 'MAL';
    delete x.tree.background;
    children(x)[0].font.color = 'rojo';
    children(x)[1].type = 'nada';
    children(x)[2].anim = 'fantasma';
  });
  const errs = errorsOf(d);
  const paths = errs.map((e) => e.path);
  for (const p of ['namespace', 'tree.background', 'tree.children[0].font.color', 'tree.children[1].type', 'tree.children[2].anim']) {
    assert.ok(paths.includes(p), `falta ${p} en ${paths.join(', ')}`);
  }
  let message = '';
  try { validateSpec(d); } catch (e) { message = e.message; }
  for (const p of paths) assert.ok(message.includes(p), `el mensaje incluye ${p}`);
});

test('mensajes en español', () => {
  const errs = errorsOf(mutate((x) => { delete x.tree.background; children(x)[1].type = 'nada'; x.namespace = 'X'; }));
  for (const e of errs) {
    assert.match(e.message, /obligatori|desconocid|debe|inválid|no existe|repetid/, e.message);
    assert.doesNotMatch(e.message, /\b(required|unknown|must|invalid)\b/i, e.message);
  }
});

test('rechaza documentos que no son objeto', () => {
  assert.throws(() => validateSpec(null), UiSpecError);
  assert.throws(() => validateSpec([]), UiSpecError);
});

test('checkStateButton devuelve false si falla cualquier campo y true si todos pasan', () => {
  const check = checkStateButton([['role', checkEnum(['back', 'close'])]]);
  const good = {buttonIndex: 1, role: 'back', label: null, textures: {default: 'textures/a/b', hover: 'textures/a/c', pressed: 'textures/a/d'}};
  const ok = new Validator();
  assert.equal(check(ok, good, 'x'), true);
  assert.deepEqual(ok.errors, []);
  for (const bad of [{...good, buttonIndex: -1}, {...good, role: 'salir'}, {...good, label: undefined}, {...good, textures: {default: 'textures/a/b'}}]) {
    const v = new Validator();
    assert.equal(check(v, bad, 'x'), false, JSON.stringify(bad));
    assert.ok(v.errors.length > 0);
  }
});

test('checkStyle: un opcional ausente no falla; keepRatio debe ser booleano', () => {
  const v = new Validator();
  assert.equal(checkStyle(v, {texture: 'textures/a/b'}, 's'), true);
  assert.equal(checkStyle(v, {texture: 'textures/a/b', keepRatio: true}, 's'), true);
  assert.deepEqual(v.errors, []);
  hasError(mutate((d) => { d.tree.background.keepRatio = 'si'; }), 'tree.background.keepRatio', /true o false/);
  hasError(mutate((d) => { children(d)[2].keepRatio = 1; }), 'tree.children[2].keepRatio', /true o false/);
});
