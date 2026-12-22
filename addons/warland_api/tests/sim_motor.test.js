import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (f) => import(pathToFileURL(path.resolve('tools/simulador/render', f)).href);
const {crearEntornoRender} = await imp('entorno.js');
const {renderizarRaiz, renderizarFormulario, rutaElegida, textosVisibles, cajasVisibles, TIPOS_SOPORTADOS, PROPIEDADES_SOPORTADAS} = await imp('motor.js');
const {METRICAS_PRUEBA} = await imp('fuente.js');

const fx = (n) => JSON.parse(fs.readFileSync(path.resolve('tests/fixtures/sim/motor', `${n}.json`), 'utf8'));
const TEXTURAS = {
  'textures/tiene': {url: '/t/tiene', ancho: 8, alto: 8},
  'textures/hover': {url: '/t/hover', ancho: 8, alto: 8},
  'textures/pressed': {url: '/t/pressed', ancho: 8, alto: 8},
  'textures/con_nine': {url: '/t/nine', ancho: 16, alto: 16, nineslice: {nineslice_size: 4, base_size: [16, 16]}},
  'textures/icono_ok': {url: '/t/ok', ancho: 8, alto: 8},
};
const entorno = (docs, texturas = TEXTURAS) => crearEntornoRender({documentos: docs.map(fx), texturas}, METRICAS_PRUEBA);
const botones = (...t) => ({titulo: 'Título', cuerpo: 'Cuerpo del menú', botones: t.map((texto) => (typeof texto === 'string' ? {texto} : texto))});
const pantalla = {w: 200, h: 200};
const raiz = (env, ref, form = botones(), extra = {}) => renderizarRaiz({
  catalogo: env.catalogo, ref, form, pantalla, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura, ...extra,
});
const formulario = (env, form, extra = {}) => renderizarFormulario({
  catalogo: env.catalogo, form, pantalla, medirTexto: env.medirTexto, tamanoTextura: env.tamanoTextura, ...extra,
});

test('constantes del contrato', () => {
  assert.deepEqual(TIPOS_SOPORTADOS, ['panel', 'image', 'label', 'button', 'stack_panel', 'collection_panel', 'factory', 'scroll_view', 'input_panel', 'scroll_track', 'scrollbar_box']);
  assert.equal(PROPIEDADES_SOPORTADAS.length, 46);
  assert.ok(PROPIEDADES_SOPORTADAS.includes('scroll_box_and_track_panel'));
});

test('label con #form_text muestra el cuerpo', () => {
  const e = raiz(entorno(['m']), 'm.etiqueta_cuerpo');
  assert.deepEqual(textosVisibles(e), ['Cuerpo del menú']);
});

test('view sobre #title_text controla #visible', () => {
  const env = entorno(['m']);
  assert.deepEqual(textosVisibles(raiz(env, 'm.solo_con_x', {...botones(), titulo: 'abcX'})), ['visible con X']);
  const sin = raiz(env, 'm.solo_con_x', {...botones(), titulo: 'abc'});
  assert.deepEqual(textosVisibles(sin), []);
  assert.deepEqual(sin.noSoportados, []);
});

test('factoría sobre la colección: un hijo por botón, textos e índices', () => {
  const e = raiz(entorno(['m']), 'm.lista', botones('Botón 0', 'Botón 1', 'Botón 2'));
  assert.deepEqual(e.botones.map((b) => b.indice), [0, 1, 2]);
  assert.deepEqual(e.raiz.hijos.map((h) => h.nodo.props.collection_index), [0, 1, 2]);
  assert.deepEqual(textosVisibles(e), ['Botón 0', 'Botón 1', 'Botón 2']);
  assert.equal(new Set(e.botones.map((b) => b.caja.id)).size, 3);
  assert.equal(e.sonidos[e.botones[1].caja.id], 'random.click');
});

test('estados del botón: solo default es visible', () => {
  const e = raiz(entorno(['m']), 'm.lista', botones('uno'));
  const b = e.botones[0].caja;
  assert.deepEqual(b.hijos.map((h) => [h.nombre, h.visible, h.datos.estado]), [['d', true, 'default'], ['h', false, 'hover'], ['p', false, 'pressed']]);
  assert.ok(!cajasVisibles(e).some((c) => c.nombre === 'h'));
});

test('binding_name_override pone el icono; icono vacío no cuenta como ausente', () => {
  const env = entorno(['m']);
  const e = raiz(env, 'm.lista', botones('a', {texto: 'b', icono: 'textures/icono_ok'}));
  const iconos = cajasVisibles(e).filter((c) => c.nombre === 'icono');
  assert.deepEqual(iconos.map((c) => c.nodo.props.texture), ['', 'textures/icono_ok']);
  assert.deepEqual(e.texturasAusentes, []);
  const malo = raiz(env, 'm.lista', botones({texto: 'c', icono: 'textures/no_existe'}));
  assert.deepEqual(malo.texturasAusentes, ['textures/no_existe']);
  const sust = cajasVisibles(malo).find((c) => c.nombre === 'icono');
  assert.equal(sust.datos.sustituto, true);
});

test('alDesconocida se llama una vez por textura desconocida', () => {
  const vistas = [];
  raiz(entorno(['m']), 'm.lista', botones({texto: 'a', icono: 'textures/x'}, {texto: 'b', icono: 'textures/x'}), {alDesconocida: (r) => vistas.push(r)});
  assert.deepEqual(vistas, ['textures/x']);
});

test('no soportados, expresión inválida, propiedades ignoradas e ignored', () => {
  const e = raiz(entorno(['m']), 'm.inestable');
  const grid = e.noSoportados.find((n) => n.nombre === 'rejilla');
  assert.equal(grid.tipo, 'grid');
  assert.match(grid.motivo, /grid/);
  assert.ok(textosVisibles(e).includes('hermano'));
  const expr = e.noSoportados.find((n) => n.nombre === 'mala_expr');
  assert.match(expr.motivo, /\(#a \? 1\)/);
  assert.ok(e.noSoportados.some((n) => n.nombre === 'sin_ref' && /referencia sin resolver: m\.no_existe/.test(n.motivo)));
  assert.deepEqual(e.propiedadesIgnoradas, [{nombre: 'rara', propiedad: 'foo'}]);
  assert.ok(!textosVisibles(e).includes('no debe verse'));
  assert.deepEqual(e.texturasAusentes, ['textures/no_existe']);
  const caja = cajasVisibles(e).find((c) => c.nombre === 'rejilla');
  assert.match(caja.datos.noSoportado, /grid/);
});

test('un nodo oculto de forma estática no cuenta en nada', () => {
  const e = raiz(entorno(['m']), 'm.inestable');
  assert.ok(!e.noSoportados.some((n) => n.nombre === 'rara2'));
  assert.ok(!e.propiedadesIgnoradas.some((n) => n.nombre === 'rara2'));
  assert.ok(!e.texturasAusentes.includes('textures/otra_no_existe'));
});

test('el mismo botón bajo dos hermanos tiene ids distintos', () => {
  const e = raiz(entorno(['m']), 'm.con_hermanos', botones('a', 'b'));
  assert.equal(e.botones.length, 2);
  assert.notEqual(e.botones[0].caja.id, e.botones[1].caja.id);
  assert.deepEqual(e.botones.map((b) => b.indice), [0, 1]);
});

test('nineslice conocido se toma por defecto salvo que el control lo declare', () => {
  const env = entorno(['m']);
  assert.equal(raiz(env, 'm.nine').raiz.nodo.props.nineslice_size, 4);
  assert.equal(raiz(env, 'm.nine_propio').raiz.nodo.props.nineslice_size, 9);
});

function rutas(titulo) {
  const env = entorno(['server_form']);
  return formulario(env, {...botones(), titulo});
}

test('renderizarFormulario: la ruta sale del título y la rama oculta no aporta problemas', () => {
  const a = rutas('xxAxx');
  assert.equal(a.ruta, 'ruta_a');
  assert.ok(textosVisibles(a).includes('xxAxx'));
  assert.deepEqual(a.noSoportados, []);
  assert.deepEqual(a.texturasAusentes, []);
  assert.equal(rutaElegida(a), 'ruta_a');
  const b = rutas('..B..');
  assert.equal(b.ruta, 'ruta_b');
  assert.deepEqual(b.texturasAusentes, ['textures/ruta_b_inexistente']);
  assert.ok(b.noSoportados.some((n) => n.nombre === 'fantasma'));
});

test('sonda aparte, dos rutas visibles y ninguna', () => {
  const s = rutas('A SONDA');
  assert.equal(s.ruta, 'ruta_a');
  const dos = rutas('AB');
  assert.equal(dos.ruta, undefined);
  assert.ok(dos.avisos.some((a) => a.includes('ruta_a') && a.includes('ruta_b')));
  const ninguna = rutas('zzz');
  assert.equal(ninguna.ruta, undefined);
  assert.ok(ninguna.avisos.some((a) => /ninguna ruta/.test(a)));
});

test('dimensión no soportada: se avisa y se marca sin romper el dibujo', () => {
  const env = crearEntornoRender({documentos: [{namespace: 'd', x: {type: 'panel', size: ['10em', 5], controls: [{l: {type: 'label', text: 'ok', size: [10, 10]}}]}}], texturas: {}}, METRICAS_PRUEBA);
  const e = raiz(env, 'd.x');
  assert.ok(e.avisos.some((a) => /dimensión no soportada: 10em/.test(a)));
  assert.ok(!e.noSoportados.some((n) => /10em/.test(n.motivo)));
  assert.match(e.raiz.datos.noSoportado, /10em/);
  assert.deepEqual(textosVisibles(e), ['ok']);
});

test('ruta elegida equivale a explainTitle con el server_form combinado de los RP de prueba', async () => {
  const {buildServerForm, PROBE_TOKEN} = await import(pathToFileURL(path.resolve('tools/router/generate.mjs')).href);
  const {loadRegistry} = await import(pathToFileURL(path.resolve('tools/router/registry.mjs')).href);
  const {explainTitle} = await import(pathToFileURL(path.resolve('tools/router/explain.mjs')).href);
  const {FIXTURE_RPS} = await import(pathToFileURL(path.resolve('tests/helpers/fixture_rps.mjs')).href);
  const {variablesPlataforma} = await imp('pantalla.js');
  const registro = loadRegistry(path.resolve('registro/consumidores.json'));
  const {serverForm} = buildServerForm(registro, FIXTURE_RPS, {outRp: path.resolve('addon/resource_packs')});
  const docs = ['vanilla_minimo', 'vanilla_minimo_otros', 'vanilla_minimo_pocket', 'vanilla_minimo_form', 'vanilla_minimo_chest'].map(fx2);
  for (const rp of Object.values(FIXTURE_RPS)) {
    const dir = path.join(rp, 'ui');
    for (const f of fs.readdirSync(dir).sort()) {
      if (f.endsWith('.json') && f !== '_ui_defs.json' && f !== 'server_form.json') docs.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
    }
  }
  docs.push(serverForm);
  const env = crearEntornoRender({documentos: docs, variablesGlobales: variablesPlataforma('pc-1080p'), texturas: {}}, METRICAS_PRUEBA);
  const titulos = ['', 'sin marca', 'Libro', `x ${PROBE_TOKEN} y`, ...explainTitle(registro, '').literals.map((l) => l.text), ...registro.consumers.flatMap((c) => c.interfaces.map((i) => `${i.interfaceId}`))];
  const literales = new Set();
  for (const t of titulos) for (const l of explainTitle(registro, t).literals) literales.add(l.text);
  const vistas = new Set();
  for (const t of [...titulos, ...[...literales].flatMap((l) => [l, `pre ${l} post`]), [...literales].slice(0, 2).join('')]) {
    const esperado = explainTitle(registro, t).winners;
    const e = formulario(env, {titulo: t, cuerpo: 'c', botones: [{texto: 'b'}]});
    vistas.add(e.ruta);
    if (esperado.length === 1) assert.equal(e.ruta, esperado[0], `título ${JSON.stringify(t)}`);
    else assert.equal(e.ruta, undefined, `título ${JSON.stringify(t)}`);
  }
  assert.ok(vistas.size >= 3, `rutas distintas vistas: ${[...vistas]}`);
});


function fx2(n) { return fx(`../catalogo/${n}`); }

test('un binding a #visible manda sobre visible estático', () => {
  const env = entorno(['m']);
  const si = raiz(env, 'm.override', botones('ok'));
  assert.deepEqual(si.botones.map((b) => b.indice), [0]);
  assert.deepEqual(textosVisibles(si), ['ok']);
  const no = raiz(env, 'm.override', botones('no'));
  assert.deepEqual(no.botones, []);
  assert.deepEqual(textosVisibles(no), []);
  assert.deepEqual(no.texturasAusentes, []);
});

test("visible estático oculto por binding: no cuenta nada; 'false' no es verdadero", () => {
  const e = raiz(entorno(['m']), 'm.override_oculto');
  assert.deepEqual(e.noSoportados, []);
  assert.deepEqual(e.texturasAusentes, []);
  assert.equal(cajasVisibles(e).some((c) => c.nombre === 'x'), false);
});

test('factorías mal configuradas avisan en vez de quedar vacías', () => {
  const env = entorno(['m']);
  assert.ok(raiz(env, 'm.factoria_sin_long').avisos.some((a) => /sin control_ids\.long_form/.test(a)));
  assert.ok(raiz(env, 'm.factoria_sin_coleccion').avisos.some((a) => /sin collection_name/.test(a)));
  assert.ok(raiz(env, 'm.factoria_otra').avisos.some((a) => /colección "otra" desconocida/.test(a)));
});

test('la factoría instancia todos los control_ids por elemento', () => {
  const e = raiz(entorno(['m']), 'm.factoria_doble', botones('a', 'b'));
  assert.deepEqual(e.raiz.hijos.map((h) => [h.nombre, h.nodo.props.collection_index]), [['nine', 0], ['nine_propio', 0], ['nine', 1], ['nine_propio', 1]]);
});

test('dimensión no soportada: un aviso con contador, sin duplicar en noSoportados ni ocultos', () => {
  const env = entorno(['m']);
  const e = raiz(env, 'm.lista_dim', botones('a', 'b', 'c'));
  assert.deepEqual(e.avisos.filter((a) => /10em/.test(a)), ['dim_mala: dimensión no soportada: 10em (×3)']);
  assert.deepEqual(e.noSoportados, []);
  const b = raiz(env, 'm.lista_dim_boton', botones('a'));
  assert.ok(!b.avisos.some((a) => /7em/.test(a)));
});

test('binding con destino #texture (binding_name_override) fija la textura del control sin texture literal', () => {
  const doc = {namespace: 'q', fila: {type: 'panel', size: [50, 10], collection_name: 'form_buttons', collection_index: 0, controls: [
    {icono: {type: 'image', size: [8, 8], bindings: [{binding_name: '#form_button_texture', binding_name_override: '#texture', binding_type: 'collection', binding_collection_name: 'form_buttons'}]}},
  ]}};
  const env = crearEntornoRender({documentos: [doc], texturas: TEXTURAS}, METRICAS_PRUEBA);
  const e = raiz(env, 'q.fila', botones({texto: 'a', icono: 'textures/icono_ok'}));
  const ic = cajasVisibles(e).find((c) => c.nombre === 'icono');
  assert.equal(ic.nodo.props.texture, 'textures/icono_ok');
  const vacio = raiz(env, 'q.fila', botones('b'));
  assert.ok(!cajasVisibles(vacio).find((c) => c.nombre === 'icono').nodo.props.texture);
});

// --- Revisión final F2: contenedores de entrada, `ignored` como expresión, stack_panel `default`, offsets animados ---
const caja = (e, nombre) => cajasVisibles(e).find((c) => c.nombre === nombre);

test('input_panel es un contenedor: sus hijos se dibujan y no se marca no soportado', () => {
  assert.ok(TIPOS_SOPORTADOS.includes('input_panel'));
  const e = raiz(entorno(['sc']), 'sc.entrada');
  assert.deepEqual(textosVisibles(e), ['hola']);
  assert.deepEqual(e.noSoportados, []);
});

test('ignored como expresión: solo se dibuja una de las dos entradas (ratón/táctil)', () => {
  const e = raiz(entorno(['sc']), 'sc.dos_entradas');
  assert.deepEqual(textosVisibles(e), ['hola']);
  assert.equal(cajasVisibles(e).filter((c) => c.tipo === 'input_panel').length, 1);
  assert.deepEqual(e.noSoportados, []);
});

test('ignored "(not false)" ignora y "(not true)" no; el ignorado no se resuelve ni se cuenta', () => {
  const e = raiz(entorno(['sc']), 'sc.ignorado_not_false');
  assert.deepEqual(cajasVisibles(e).filter((c) => c.tipo === 'label').map((c) => c.nombre), ['b']);
});

test('ignored con variable sin valor o expresión rota: no se ignora y se marca no soportado', () => {
  const e = raiz(entorno(['sc']), 'sc.ignorado_roto');
  assert.equal(e.noSoportados.length, 2);
  assert.ok(e.noSoportados.some((n) => /sin_valor/.test(n.motivo)));
  assert.ok(e.noSoportados.some((n) => /expresión no soportada/.test(n.motivo)));
});

test('visible como expresión de texto ya sustituida se evalúa', () => {
  const e = raiz(entorno(['sc']), 'sc.visible_expresion');
  assert.deepEqual(cajasVisibles(e).filter((c) => c.tipo === 'label').map((c) => c.nombre), ['b']);
});

test('tipo desconocido: se marca pero sus hijos se dibujan igual', () => {
  const e = raiz(entorno(['sc']), 'sc.tipo_desconocido');
  assert.deepEqual(textosVisibles(e), ['hola']);
  assert.equal(e.noSoportados.length, 1);
  assert.match(e.noSoportados[0].motivo, /carousel_label/);
});

test('stack_panel horizontal `default` mide la suma de sus hijos: el visor `fill` recibe el resto', () => {
  const e = raiz(entorno(['sc']), 'sc.visor_con_barra');
  assert.equal(caja(e, 'barra').w, 5);
  assert.equal(caja(e, 'visor').w, 195);
  assert.equal(caja(e, 'cuerpo').w, 195);
});

test('offset/size con @animación: valor base = `from` (siguiendo `next`), sin aviso ni noSoportado', () => {
  const e = raiz(entorno(['sc']), 'sc.hoja');
  const mov = caja(e, 'mov');
  assert.equal(mov.x - caja(e, 'hoja').x, 30);
  assert.equal(mov.y - caja(e, 'hoja').y, 6);
  assert.equal(mov.datos.offsetBase[0], 30);
  assert.equal(mov.datos.noSoportado, undefined);
  const cre = caja(e, 'cre');
  assert.deepEqual([cre.w, cre.h], [12, 8]);
  assert.equal(cre.datos.noSoportado, undefined);
  assert.ok(!e.avisos.some((a) => /mov|cre/.test(a) && /dimensión|offset/.test(a)));
});

test('una @referencia de offset rota sigue avisando (solo en avisos)', () => {
  const e = raiz(entorno(['sc']), 'sc.hoja');
  assert.ok(e.avisos.some((a) => /rota:.*no_existe/.test(a)));
  assert.equal(caja(e, 'rota').datos.noSoportado, undefined);
});

test('offset @animación: la posición inicial es `from` y el dibujo anima sin sumar la base dos veces', async () => {
  const {instruccionesDibujo, crearAnimador} = await import(pathToFileURL(path.resolve('tools/simulador/web/dibujo_modelo.js')).href);
  const env = entorno(['sc']);
  const e = raiz(env, 'sc.hoja');
  const x0 = caja(e, 'hoja').x;
  const an = crearAnimador(e, env.catalogo);
  const izquierda = (ms) => {
    const ins = instruccionesDibujo(e, {escala: 1, urlTextura: () => '/t', tamanoTextura: env.tamanoTextura, estados: an.estadosEn(ms), metricas: {altoLinea: 8, familia: 'x'}});
    return Number.parseFloat(ins.find((i) => i.nombre === 'mov').estilo.left);
  };
  assert.ok(Math.abs(izquierda(0) - (x0 + 30)) < 1e-6);
  assert.ok(Math.abs(izquierda(1500) - (x0 + 25)) < 1e-6);
  assert.ok(Math.abs(izquierda(5000) - (x0 + 20)) < 1e-6);
});

test('maqueta de plantilla de scroll (sin cliente): un solo input_panel, contenido dibujado con ancho', () => {
  const e = raiz(entorno(['sc']), 'sc.scroll_maqueta');
  assert.equal(cajasVisibles(e).filter((c) => c.tipo === 'input_panel').length, 1);
  assert.deepEqual(textosVisibles(e), ['hola']);
  assert.deepEqual(e.noSoportados, []);
  assert.ok(caja(e, 'texto').w > 0);
  assert.equal(caja(e, 'visor').w, 95);
});

function listaConImagen({fuente = 'imagen', resolver = true, indice, expresion = "(not (#texture = ''))", adicional = []} = {}) {
  const doc = fx('m');
  doc.entrada_boton = {
    type: 'panel', size: [32, 32],
    bindings: [
      {binding_type: 'view', resolve_sibling_scope: resolver, source_control_name: fuente, source_property_name: expresion, target_property_name: '#visible'},
      ...adicional,
    ],
    controls: [{imagen: {
      type: 'image', size: [20, 20], ...(indice === undefined ? {} : {collection_index: indice}),
      bindings: [{binding_type: 'collection', binding_collection_name: 'form_buttons', binding_name: '#form_button_texture', binding_name_override: '#texture'}],
    }}],
  };
  const env = crearEntornoRender({documentos: [doc], texturas: TEXTURAS}, METRICAS_PRUEBA);
  const form = botones('a', {texto: 'b', icono: 'textures/icono_ok'}, 'c', {texto: 'd', icono: 'textures/tiene'});
  return cajasVisibles(raiz(env, 'm.lista', form)).filter((c) => c.nombre === 'imagen').map((c) => c.nodo.props.texture);
}

test('la columna del icono solo se reserva en las filas con textura', () => {
  assert.deepEqual(listaConImagen(), ['textures/icono_ok', 'textures/tiene']);
});

test('la dependencia del panel usa el índice explícito de la imagen', () => {
  assert.deepEqual(listaConImagen({indice: 1}), Array(4).fill('textures/icono_ok'));
  assert.deepEqual(listaConImagen({indice: 0}), []);
});

test('un nombre distinto o una vista sin alcance no toman el icono de un hijo', () => {
  assert.deepEqual(listaConImagen({fuente: 'otra'}), []);
  assert.deepEqual(listaConImagen({resolver: false}), []);
});

test('la textura del hijo sigue confinada a la expresión que la pide', () => {
  const adicional = [{binding_type: 'view', source_property_name: "(#texture = '')", target_property_name: '#visible'}];
  assert.deepEqual(listaConImagen({adicional}), [undefined, 'textures/icono_ok', undefined, 'textures/tiene']);
});
