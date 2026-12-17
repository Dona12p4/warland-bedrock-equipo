// Plan 3, Task 4: eventos del JSON de entidad del BP y entity.triggerEvent.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {sim} = await imp('tools/simulador/mc/nucleo.js');
const S = await imp('tools/simulador/mc/server.js');
const {world, registrarMundo, indexarEntidadesBp, configurarEntidadesBp} = S;

test.beforeEach(() => { sim.reiniciar(); });

const doc = (identifier, properties, events, extra = {}) => ({
  nombre: `${identifier}.json`,
  json: {'minecraft:entity': {description: {identifier, properties}, events, ...extra}},
});
const PROPS = {'x:p': {type: 'int', default: 1, range: [0, 10]}, 'x:q': {type: 'int', default: 0, range: [0, 10]}, 'x:f': {type: 'bool', default: false}};
const montar = (events, props = PROPS, avisos = [], semilla = 1) => {
  const defs = indexarEntidadesBp([doc('x:mob', props, events)], avisos);
  configurarEntidadesBp(defs, {semilla});
  const {entidades} = registrarMundo({entidades: [{id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0]}]});
  return {e: entidades.get('e1'), avisos};
};
const marcas = (tipo) => sim.marcas.filter((m) => m.tipo === tipo);
const avisosMarca = () => marcas('aviso').map((m) => m.texto);

test('set_property fija el valor, deja la marca y luego emite dataDrivenEntityTrigger', () => {
  const {e} = montar({'x:a': {set_property: {'x:p': 2}}});
  const orden = [];
  world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => orden.push(['evento', ev.eventId, sim.marcas.length]));
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:p'), 2);
  const m = marcas('propiedad');
  assert.equal(m.length, 1);
  assert.deepEqual({clave: m[0].clave, valor: m[0].valor, via: m[0].via, evento: m[0].evento, tick: m[0].tick},
    {clave: 'x:p', valor: 2, via: 'evento_bp', evento: 'x:a', tick: sim.reloj});
  assert.equal(marcas('evento')[0].origen, 'api');
  const n = sim.marcas.filter((x) => ['evento', 'propiedad'].includes(x.tipo)).length;
  assert.deepEqual(orden, [['evento', 'x:a', n]]); // el suscriptor ve las marcas ya hechas
});

test('set_property con Molang lee q.property y respeta el tipo', () => {
  const {e} = montar({'x:a': {set_property: {'x:p': 2}}, 'x:b': {set_property: {'x:q': "q.property('x:p') + 1", 'x:f': 'q.property(\'x:p\') > 1'}}});
  e.triggerEvent('x:a');
  e.triggerEvent('x:b');
  assert.equal(e.getProperty('x:q'), 3);
  assert.equal(e.getProperty('x:f'), true);
});

test('add y remove component_groups dejan marcas y cambian el estado', () => {
  const {e} = montar({'x:a': {add: {component_groups: ['g1']}, remove: {component_groups: ['g0']}}});
  e._grupos.add('g0');
  e.triggerEvent('x:a');
  const g = marcas('grupo_componentes');
  assert.equal(g.length, 2);
  assert.deepEqual(g.map((m) => [m.accion, m.grupos, m.evento]), [['quitar', ['g0'], 'x:a'], ['añadir', ['g1'], 'x:a']]);
  assert.deepEqual([...e._grupos], ['g1']);
});

test('sequence ejecuta en orden y encadena trigger; un ciclo se corta a profundidad 8', () => {
  const {e} = montar({
    'x:a': {sequence: [{set_property: {'x:p': 5}}, {trigger: 'x:b'}]},
    'x:b': {set_property: {'x:q': "q.property('x:p') + 1"}},
    'x:c': {trigger: 'x:d'}, 'x:d': {trigger: 'x:c'},
  });
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:q'), 6);
  assert.deepEqual(marcas('propiedad').map((m) => m.clave), ['x:p', 'x:q']);
  assert.deepEqual(marcas('evento').map((m) => [m.evento, m.origen]), [['x:a', 'api'], ['x:b', 'bp']]);
  e.triggerEvent('x:c'); // no lanza
  assert.equal(marcas('evento').filter((m) => m.origen === 'bp').length, 1 + 8);
  assert.ok(avisosMarca().some((t) => /profundidad 8/.test(t)));
});

test('randomize es ponderado, sembrado y reproducible; sin weight o vacío avisa', () => {
  const eventos = {'x:r': {randomize: [{weight: 1, set_property: {'x:p': 1}}, {weight: 3, set_property: {'x:p': 2}}]}};
  const tirar = (semilla) => {
    sim.reiniciar();
    const {e} = montar(eventos, PROPS, [], semilla);
    const salida = [];
    for (let i = 0; i < 400; i++) { e.triggerEvent('x:r'); salida.push(e.getProperty('x:p')); }
    return salida;
  };
  const a = tirar(7);
  assert.deepEqual(tirar(7), a);
  const frac = a.filter((v) => v === 1).length / 400;
  assert.ok(Math.abs(frac - 0.25) <= 0.08, `fracción ${frac}`);
  sim.reiniciar();
  const {e} = montar({'x:s': {randomize: [{set_property: {'x:p': 4}}]}, 'x:v': {randomize: []}});
  e.triggerEvent('x:s');
  e.triggerEvent('x:v');
  const av = avisosMarca();
  assert.ok(av.some((t) => /sin weight/.test(t)));
  assert.ok(av.some((t) => /randomize vacío/.test(t)));
});

test('filters y campos desconocidos avisan una vez y el evento sigue', () => {
  const {e} = montar({'x:a': {filters: {test: 'x'}, set_property: {'x:p': 9}, reset_target: {}}});
  e.triggerEvent('x:a');
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:p'), 9);
  const av = avisosMarca();
  assert.equal(av.filter((t) => /campo no soportado filters/.test(t)).length, 1);
  assert.equal(av.filter((t) => t === 'evento x:a: campo no soportado reset_target').length, 1);
});

test('evento inexistente lanza Error y deja aviso; entidad sin definición avisa sin lanzar', () => {
  const {e} = montar({'x:a': {}});
  assert.throws(() => e.triggerEvent('x:nada'), /event not found/);
  assert.ok(avisosMarca().some((t) => /evento inexistente x:nada/.test(t)));
  const {entidades} = registrarMundo({entidades: [{id: 'e2', tipo: 'x:otro', posicion: [0, 0, 0]}]});
  let visto = 0;
  world.afterEvents.dataDrivenEntityTrigger.subscribe(() => { visto++; });
  entidades.get('e2').triggerEvent('x:a');
  assert.ok(avisosMarca().includes('entidad sin definición de BP: x:otro'));
  assert.equal(visto, 1);
});

test('valores iniciales de description.properties y su sobrescritura desde el escenario', () => {
  const props = {...PROPS, 'x:m': {type: 'enum', values: ['a', 'b'], default: 'b'}, 'x:n': {type: 'enum', values: ['u', 'v']}, 'x:r': {type: 'float', range: [2, 3]}};
  const defs = indexarEntidadesBp([doc('x:mob', props, {})], []);
  configurarEntidadesBp(defs);
  const {entidades} = registrarMundo({entidades: [
    {id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0]},
    {id: 'e2', tipo: 'x:mob', posicion: [0, 0, 0], propiedades: {'x:p': 7}},
  ]});
  const e1 = entidades.get('e1');
  assert.deepEqual(['x:p', 'x:f', 'x:m', 'x:n', 'x:r'].map((k) => e1.getProperty(k)), [1, false, 'b', 'u', 2]);
  assert.equal(entidades.get('e2').getProperty('x:p'), 7);
});

test('enum literal, run_command y grupos iniciales', () => {
  const props = {'x:m': {type: 'enum', values: ['a', 'b'], default: 'a'}};
  const defs = indexarEntidadesBp([doc('x:mob', props, {
    'minecraft:entity_spawned': {add: {component_groups: ['gi']}},
    'x:a': {set_property: {'x:m': 'b'}, queue_command: {command: ['say uno', 'say dos']}},
  })], []);
  configurarEntidadesBp(defs);
  const {entidades} = registrarMundo({entidades: [{id: 'e1', tipo: 'x:mob', posicion: [0, 0, 0]}]});
  const e = entidades.get('e1');
  const ejecutados = [];
  e.runCommand = (c) => { ejecutados.push(c); return {successCount: 1}; };
  assert.deepEqual([...e._grupos], ['gi']);
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:m'), 'b');
  assert.deepEqual(ejecutados, ['say uno', 'say dos']);
});

test('indexar avisa de documentos sin identificador y de tipos no soportados', () => {
  const avisos = [];
  const mapa = indexarEntidadesBp([{nombre: 'a.json', json: {}}, doc('x:mob', {'x:z': {type: 'vector'}}, {})], avisos);
  assert.equal(mapa.size, 1);
  assert.equal(avisos.length, 2);
});

// --- Fix round 1 (Task 4) ---

test('entity_spawned pasa por el intérprete: set_property, randomize, trigger, comandos y campos desconocidos', () => {
  const avisos = [];
  const {e} = montar({
    'minecraft:entity_spawned': {
      set_property: {'x:p': 4},
      add: {component_groups: ['g1']},
      randomize: [{weight: 1, add: {component_groups: ['g2']}}],
      trigger: 'x:b',
      queue_command: {command: ['say hola']},
      raro: 1,
    },
    'x:b': {set_property: {'x:q': 5}},
  }, PROPS, avisos);
  assert.equal(e.getProperty('x:p'), 4);
  assert.equal(e.getProperty('x:q'), 5);
  assert.deepEqual([...e._grupos].sort(), ['g1', 'g2']);
  const eventos = marcas('evento').map((m) => [m.evento, m.origen]);
  assert.deepEqual(eventos, [['minecraft:entity_spawned', 'bp'], ['x:b', 'bp']]);
  assert.ok(marcas('comando_no_simulado').some((m) => m.comando === 'say hola'));
  assert.ok(avisosMarca().some((t) => t.includes('campo no soportado raro')));
});

test('ejecutarSpawnBp / iniciarEntidadBp: lo que llama la acción aparecer; colocarEntidad lo hace al aparecer', () => {
  const defs = indexarEntidadesBp([doc('x:mob', PROPS, {'minecraft:entity_spawned': {set_property: {'x:p': 9}}})], []);
  configurarEntidadesBp(defs);
  const {entidades} = registrarMundo({entidades: [{id: 'n', tipo: 'x:mob', posicion: [0, 0, 0], aparece: true}]});
  const n = entidades.get('n');
  assert.equal(n.getProperty('x:p'), 1); // aún no ha nacido
  assert.equal(marcas('propiedad').length, 0);
  const vistos = [];
  world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => vistos.push(ev.eventId));
  S.colocarEntidad(n);
  assert.equal(n.getProperty('x:p'), 9);
  assert.deepEqual(vistos, ['minecraft:entity_spawned']);
  assert.equal(S.iniciarEntidadBp(n), undefined);
});

test('nombres heredados de Object.prototype no son eventos ni propiedades', () => {
  const avisos = [];
  const {e} = montar({'x:a': {trigger: 'constructor'}, 'x:b': {set_property: {toString: 1}}}, PROPS, avisos);
  e.triggerEvent('x:a');
  assert.ok(avisosMarca().some((t) => t.includes('trigger a un evento inexistente constructor')));
  assert.throws(() => e.triggerEvent('toString'), /event not found/);
  e.triggerEvent('x:b');
  assert.ok(avisosMarca().some((t) => t.includes('propiedad toString sin definición')));
});

test('int con Molang no finito avisa y usa 0', () => {
  const {e} = montar({'x:a': {set_property: {'x:p': 'math.sqrt(0 - 1)'}}});
  e.triggerEvent('x:a');
  assert.equal(e.getProperty('x:p'), 0);
  assert.ok(avisosMarca().some((t) => t.includes('no finito')));
});

test('weight suelto avisa; dentro de randomize no', () => {
  const {e} = montar({'x:a': {weight: 3, set_property: {'x:p': 2}}, 'x:b': {randomize: [{weight: 1, set_property: {'x:p': 3}}]}});
  e.triggerEvent('x:b');
  assert.deepEqual(avisosMarca().filter((t) => t.includes('weight')), []);
  e.triggerEvent('x:a');
  assert.equal(avisosMarca().filter((t) => t.includes('weight')).length, 1);
});

test('evento inexistente: aviso, sin marca evento y sin dataDrivenEntityTrigger', () => {
  const {e} = montar({'x:a': {}});
  const vistos = [];
  world.afterEvents.dataDrivenEntityTrigger.subscribe((ev) => vistos.push(ev.eventId));
  assert.throws(() => e.triggerEvent('x:nada'), /event not found/);
  assert.equal(marcas('evento').length, 0);
  assert.deepEqual(vistos, []);
  assert.ok(avisosMarca().some((t) => t.includes('evento inexistente x:nada')));
});

test('trigger a un evento que no existe: aviso y sin marca evento bp; trigger.target distinto de self avisa', () => {
  const {e} = montar({'x:a': {trigger: 'x:fantasma'}, 'x:b': {trigger: {event: 'x:c', target: 'other'}}, 'x:c': {set_property: {'x:q': 1}}});
  e.triggerEvent('x:a');
  assert.deepEqual(marcas('evento').map((m) => m.origen), ['api']);
  assert.ok(avisosMarca().some((t) => t.includes('evento inexistente x:fantasma')));
  e.triggerEvent('x:b');
  assert.ok(avisosMarca().some((t) => t.includes('campo no soportado trigger.target')));
  assert.equal(e.getProperty('x:q'), 1);
});

test('más de 32 comandos: se recorta a 32 con aviso', () => {
  const {e} = montar({'x:a': {queue_command: {command: Array.from({length: 40}, (_, i) => `say ${i}`)}}});
  const ejecutados = [];
  e.runCommand = (c) => { ejecutados.push(c); return {successCount: 1}; };
  e.triggerEvent('x:a');
  assert.equal(ejecutados.length, 32);
  assert.ok(avisosMarca().some((t) => t.includes('más de 32 comandos')));
});
