import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const {crearCatalogo, recogerProblemas, origenDeNodo} = await import(path.resolve('tools/simulador/render/catalogo.js'));
const {generateUi} = await import(path.resolve('tools/ui/generate.mjs'));
const {buildServerForm} = await import(path.resolve('tools/router/generate.mjs'));
const {loadRegistry} = await import(path.resolve('tools/router/registry.mjs'));
const {FIXTURE_RPS} = await import(path.resolve('tests/helpers/fixture_rps.mjs'));

const leer = (ruta) => JSON.parse(fs.readFileSync(path.resolve(ruta), 'utf8'));
const fx = (n) => leer(`tests/fixtures/sim/catalogo/${n}.json`);
const cat = (...docs) => crearCatalogo(docs.map(fx));

test('herencia: el derivado hereda size y sobrescribe texture', () => {
  const n = cat('comun', 'uso').resolver('uso.boton');
  assert.equal(n.tipo, 'image');
  assert.deepEqual(n.props.size, [20, 10]);
  assert.equal(n.props.texture, 'textures/boton');
  assert.deepEqual(n.problemas, []);
});

test('herencia en el mismo namespace y @ns.nombre equivale a ns.nombre', () => {
  const c = cat('comun', 'uso');
  assert.equal(c.resolver('uso.mismo_ns').props.texture, 'textures/boton');
  assert.equal(c.resolver('uso.mismo_ns').props.layer, 5);
  assert.deepEqual(c.resolver('@uso.boton'), c.resolver('uso.boton'));
});

test('controls del derivado sustituye a los de la base', () => {
  const c = cat('comun', 'uso');
  assert.deepEqual(c.resolver('comun.con_hijos').hijos.map((h) => h.nombre), ['viejo']);
  assert.deepEqual(c.resolver('uso.derivado').hijos.map((h) => h.nombre), ['nuevo']);
});

test('variables: por defecto, pasadas por el padre y sin valor', () => {
  const c = cat('comun', 'uso');
  assert.deepEqual(c.resolver('uso.sin_color').props.color, [1, 0, 0]);
  assert.equal(c.resolver('uso.sin_color').props.text, 'hola');
  assert.deepEqual(c.resolver('uso.con_color').props.color, [0, 1, 0]);
  assert.deepEqual(c.resolver('comun.con_color', {$color: [0, 0, 1], $texto: 'x'}).props.color, [0, 0, 1]);
  const sv = c.resolver('uso.sin_valor');
  assert.equal(sv.props.text, '$nada');
  assert.deepEqual(sv.problemas, ['variable sin valor: $nada']);
});

test('el padre pasa variables a los hijos', () => {
  const p = cat('comun', 'uso').resolver('uso.padre');
  assert.equal(p.hijos[0].props.text, 'desde padre');
  assert.deepEqual(p.hijos[0].props.color, [1, 0, 0]);
  assert.equal(p.hijos[1].tipo, 'no_soportado');
  assert.match(p.hijos[1].problemas[0], /referencia sin resolver: comun\.fantasma/);
});

test('variables con requires', () => {
  const c = cat('comun');
  assert.deepEqual(c.resolver('comun.movil_o_no', {$movil: true}).props.size, [10, 10]);
  assert.deepEqual(c.resolver('comun.movil_o_no', {}).props.size, [99, 99]);
  assert.deepEqual(crearCatalogo([fx('comun')], {variablesGlobales: {$movil: true}}).resolver('comun.movil_o_no').props.size, [10, 10]);
});

test('el documento posterior sustituye al anterior con el mismo ns.nombre', () => {
  const c = cat('reemplazo_a', 'reemplazo_b');
  assert.deepEqual(c.resolver('server_form.main_screen_content').props.size, [2, 2]);
  assert.deepEqual(c.namespaces(), ['server_form']);
  assert.deepEqual(c.definicion('server_form.main_screen_content').size, [2, 2]);
  assert.equal(c.definicion('server_form.nada'), undefined);
});

test('referencia inexistente y ciclo de herencia', () => {
  const c = cat('comun', 'uso');
  const h = c.resolver('uso.huerfano');
  assert.equal(h.tipo, 'no_soportado');
  assert.match(h.problemas[0], /referencia sin resolver: comun\.no_existe/);
  const ciclo = c.resolver('uso.ciclo_a');
  assert.equal(ciclo.tipo, 'no_soportado');
  assert.equal(ciclo.problemas[0], 'ciclo de herencia: uso.ciclo_a → uso.ciclo_b → uso.ciclo_a');
  assert.equal(c.resolver('uso.no_hay').tipo, 'no_soportado');
});

function resolverTodo(catalogo, refs) {
  return refs.flatMap((r) => recogerProblemas(catalogo.resolver(r)));
}

test('generateUi(completo) resuelve todos sus controles con 0 problemas', () => {
  const {doc} = generateUi(leer('tests/fixtures/ui/completo.ui.json'));
  const c = crearCatalogo([doc]);
  assert.deepEqual(resolverTodo(c, c.referencias()), []);
  assert.ok(c.referencias().length > 3);
});

test('server_form combinado de los RP de prueba + warland_ui resuelve con 0 problemas', () => {
  const registro = loadRegistry(path.resolve('registro/consumidores.json'));
  const {serverForm} = buildServerForm(registro, FIXTURE_RPS, {outRp: path.resolve('addon/resource_packs')});
  // Sustitutos escritos a mano de lo que los RP toman del cliente (sin material de Mojang); van primero.
  const docs = ['vanilla_minimo', 'vanilla_minimo_otros', 'vanilla_minimo_pocket', 'vanilla_minimo_form', 'vanilla_minimo_chest'].map(fx);
  for (const rp of Object.values(FIXTURE_RPS)) {
    const dir = path.join(rp, 'ui');
    for (const f of fs.readdirSync(dir).sort()) {
      if (!f.endsWith('.json') || f === '_ui_defs.json' || f === 'server_form.json') continue;
      docs.push(leer(path.join(dir, f)));
    }
  }
  docs.push(serverForm);
  // `$pocket_screen` es una variable global del cliente (Cajero la usa en `ignored`).
  const c = crearCatalogo(docs, {variablesGlobales: {$pocket_screen: false}});
  assert.ok(c.namespaces().includes('server_form'));
  const problemas = resolverTodo(c, c.referencias());
  assert.deepEqual(problemas, []);
});

test('reusar una base en un descendiente no es un ciclo', () => {
  const n = cat('embebidas').resolver('emb.anidado');
  assert.deepEqual(recogerProblemas(n), []);
  assert.equal(n.hijos[0].hijos[0].tipo, 'label');
});

test('un control que se contiene a sí mismo por definición sí es un ciclo', () => {
  const c = cat('embebidas');
  const directo = recogerProblemas(c.resolver('emb.contiene_se'));
  assert.equal(directo.length, 1);
  assert.match(directo[0], /ciclo de herencia: emb\.contiene_se → emb\.contiene_se/);
  const via = recogerProblemas(c.resolver('emb.contiene_via_otro'));
  assert.match(via.join('\n'), /ciclo de herencia: emb\.contiene_via_otro → emb\.otro → emb\.contiene_via_otro/);
});

test('variables incrustadas en expresiones, rutas y nombres de binding', () => {
  const n = cat('embebidas').resolver('emb.expr');
  assert.equal(n.props.ignored, '(not false)');
  assert.equal(n.props.texture, 'textures/ui/ficha-x');
  assert.equal(n.props.source, 'textures/ui/ficha/arte');
  assert.equal(n.props.bindings[0].binding_name, '#t_ficha');
  assert.deepEqual(n.problemas, []);
});

test('variable incrustada sin valor se informa y no confunde `$100`', () => {
  const n = cat('embebidas').resolver('emb.expr_falta');
  assert.equal(n.props.ignored, '(not $nadie)');
  assert.equal(n.props.precio, '$100');
  assert.deepEqual(n.problemas, ['variable sin valor: $nadie']);
});

test('@ns.$var y $var en nombres de control se resuelven tras sustituir', () => {
  const c = cat('embebidas');
  const n = c.resolver('emb.parametrizado');
  assert.equal(n.hijos[0].ref, 'emb.base_b');
  assert.equal(n.hijos[0].props.text, 'B');
  assert.equal(n.hijos[1].nombre, 'hijo_base_b');
  assert.deepEqual(recogerProblemas(n), []);
  const f = c.resolver('emb.parametrizado_falta');
  assert.equal(f.hijos[0].tipo, 'no_soportado');
  assert.deepEqual(f.hijos[0].problemas, ['variable sin valor: $ninguno']);
  assert.equal(c.resolver('emb.def_param').props.text, 'A');
});

const {localizarCliente, cargarUiVanilla} = await import(path.resolve('tools/simulador/render/cliente_vanilla.mjs'));
const clienteVanilla = localizarCliente();
if (!clienteVanilla.disponible) console.log(`AVISO: sin cliente vanilla (${clienteVanilla.motivo}); se omite la prueba del catálogo con el JSON UI real`);

test('JSON UI vanilla real: sin ciclos falsos (solo recuentos)', {skip: !clienteVanilla.disponible && 'AVISO: sin cliente vanilla'}, () => {
  const ui = cargarUiVanilla(clienteVanilla);
  const c = crearCatalogo(ui.documentos, {variablesGlobales: ui.variablesGlobales});
  const cuentas = {ciclo: 0, variable: 0, ref: 0, otros: 0};
  const ciclos = [];
  // Muestra (1 de cada 20): resolver las 6000 definiciones tarda más de un minuto.
  for (const r of c.referencias().filter((_, i) => i % 20 === 0)) {
    for (const p of recogerProblemas(c.resolver(r))) {
      if (/ciclo de herencia/.test(p)) { cuentas.ciclo++; ciclos.push(p); }
      else if (/variable sin valor/.test(p)) cuentas.variable++;
      else if (/referencia sin resolver/.test(p)) cuentas.ref++;
      else cuentas.otros++;
    }
  }
  console.log(`vanilla ${ui.version}: ${c.referencias().length} definiciones; problemas ${JSON.stringify(cuentas)}`);
  // Único caso real conocido: una definición cuya base es ella misma sin versión anterior (`x@ns.x`).
  const verdaderos = ciclos.filter((p) => !/ciclo de herencia: (\S+) → \1$/.test(p));
  assert.equal(verdaderos.length, 0);
});

// Procedencia fuera de banda (WeakMap): no entra en nodos, escenas ni JSON.
const docA = {
  namespace: 'ns',
  raiz: {type: 'panel'},
  'boton_base@ns.raiz': {},
  'boton_comprar@ns.boton_base': {},
  padre: {type: 'panel', controls: [{'hijo@ns.boton_base': {}}, {sinbase: {type: 'panel'}}]},
  'a@ns.b': {},
  'b@ns.a': {},
  'roto@ns.no_existe': {},
};

test('procedencia: archivo y cadena @ref de la definición a la base más lejana', () => {
  const c = crearCatalogo([docA], {origenes: ['rp:ui/a.json']});
  assert.deepEqual(origenDeNodo(c.resolver('ns.boton_comprar')), {archivo: 'rp:ui/a.json', cadena: ['ns.boton_comprar', 'ns.boton_base', 'ns.raiz']});
});

test('procedencia: control en línea usa el archivo del padre y su base; sin base, cadena vacía', () => {
  const c = crearCatalogo([docA], {origenes: ['rp:ui/a.json']});
  const [hijo, sinbase] = c.resolver('ns.padre').hijos;
  assert.deepEqual(origenDeNodo(hijo), {archivo: 'rp:ui/a.json', cadena: ['ns.boton_base', 'ns.raiz']});
  assert.deepEqual(origenDeNodo(sinbase), {archivo: 'rp:ui/a.json', cadena: []});
});

test('procedencia: ciclo y @ref roto dejan problemas y origen vacío sin lanzar', () => {
  const c = crearCatalogo([docA], {origenes: ['rp:ui/a.json']});
  for (const ref of ['ns.a', 'ns.roto']) {
    const n = c.resolver(ref);
    assert.ok(n.problemas.length > 0, ref);
    assert.deepEqual(origenDeNodo(n), {archivo: undefined, cadena: []}, ref);
  }
});

test('procedencia: sin origenes resuelve igual y archivo queda sin definir', () => {
  const c = crearCatalogo([docA]);
  assert.deepEqual(origenDeNodo(c.resolver('ns.boton_comprar')), {archivo: undefined, cadena: ['ns.boton_comprar', 'ns.boton_base', 'ns.raiz']});
  assert.deepEqual(c.resolver('ns.boton_comprar'), crearCatalogo([docA], {origenes: ['rp:ui/a.json']}).resolver('ns.boton_comprar'));
});

test('procedencia: x@ns.x aparece dos veces en la cadena', () => {
  const c = crearCatalogo([{namespace: 'ns', x: {type: 'panel'}}, {namespace: 'ns', 'x@ns.x': {}}], {origenes: ['rp:ui/1.json', 'rp:ui/2.json']});
  assert.deepEqual(origenDeNodo(c.resolver('ns.x')), {archivo: 'rp:ui/2.json', cadena: ['ns.x', 'ns.x']});
});

test('procedenciaDe: ignoradas por caja, ref y problemas; los ocultos no tienen', async () => {
  const {escenaDe} = await import(path.resolve('tests/helpers/escena_scroll.mjs'));
  const {procedenciaDe} = await import(path.resolve('tools/simulador/render/motor.js'));
  const e = escenaDe({ref: 'scroll_fixture.demo', edita: (d) => {
    d.demo = {type: 'panel', controls: [{x: {type: 'panel', p1: 1}}, {x: {type: 'panel', p2: 2}}, {o: {type: 'panel', visible: false}}, {'h@scroll_fixture.fila': {}}, {t: {type: 'sin_tipo_raro'}}, {'f@scroll_fixture.fila': {}}]};
  }, origenes: ['exp:ui/scroll_fixture.json']});
  const [x1, x2, oculto, h, t, f] = e.raiz.hijos;
  assert.equal(procedenciaDe(h).archivo, 'exp:ui/scroll_fixture.json');
  assert.equal(procedenciaDe(f).archivo, 'exp:ui/scroll_fixture.json');
  assert.deepEqual(procedenciaDe(f).cadena, ['scroll_fixture.fila']);
  assert.deepEqual(procedenciaDe(x1).ignoradas, ['p1']);
  assert.deepEqual(procedenciaDe(x2).ignoradas, ['p2']);
  assert.equal(procedenciaDe(oculto), undefined);
  assert.equal(procedenciaDe(h).ref, 'scroll_fixture.fila');
  assert.deepEqual(procedenciaDe(h).cadena, ['scroll_fixture.fila']);
  assert.deepEqual(procedenciaDe(h).problemas, []);
  assert.deepEqual(procedenciaDe(t).ignoradas, []);
  assert.equal(procedenciaDe({nodo: {}}), undefined);
});
