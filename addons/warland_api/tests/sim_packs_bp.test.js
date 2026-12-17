// Task 14 (arreglo): propiedades por defecto de una entidad desde su BP (RP hermano, mundo y sin BP). Todo inventado en directorios temporales.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const {packCriatura} = await imp('tests/helpers/packs_prueba.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete} = await imp('tools/simulador/animacion/paquete.mjs');

const creados = [];
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); creados.push(d); return d; };
test.after(() => { for (const d of creados) fs.rmSync(d, {recursive: true, force: true}); });
const uuidBp = 'bbbbbbbb-0000-4000-8000-000000000042';

/** RP de `packCriatura` cuyo entity usa q.property('bpprueba:gesto') sin declararla. */
function rpConGesto(dir) {
  const rp = packCriatura(dir, {id: 'oso', addon: 'bpprueba'});
  const f = path.join(rp, 'entity/oso.entity.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  j['minecraft:client_entity'].description.scripts.pre_animation = ["v.x = q.property('bpprueba:gesto');"];
  fs.writeFileSync(f, JSON.stringify(j));
  return {rp, uuid: JSON.parse(fs.readFileSync(path.join(rp, 'manifest.json'), 'utf8')).header.uuid};
}
function escribirBp(dir, rpUuid, {conEntidad = true} = {}) {
  fs.mkdirSync(path.join(dir, 'entities'), {recursive: true});
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({format_version: 2, header: {name: 'BP', uuid: uuidBp, version: [1, 0, 0]}, modules: [{type: 'data', uuid: 'cccccccc-0000-4000-8000-000000000001', version: [1, 0, 0]}], dependencies: [{uuid: rpUuid, version: [1, 0, 0]}]}));
  const ent = {format_version: '1.21.0', 'minecraft:entity': {description: {identifier: conEntidad ? 'bpprueba:oso' : 'bpprueba:otro', properties: {'bpprueba:gesto': {type: 'int', range: [0, 8], default: 3, client_sync: true}}}, components: {}}};
  fs.writeFileSync(path.join(dir, 'entities/oso.json'), JSON.stringify(ent));
}

test('--pack: el BP hermano aporta las propiedades por defecto (tipo, rango, client_sync)', () => {
  const raiz = tmp();
  const {rp, uuid} = rpConGesto(path.join(raiz, 'RP'));
  escribirBp(path.join(raiz, 'BP'), uuid);
  const f = abrirFuentes({registro: false, cliente: null, packs: [rp]});
  const p = construirPaquete(f, 'bpprueba:oso');
  assert.deepEqual(p.descripcion.propiedades['bpprueba:gesto'], {tipo: 'int', defecto: 3, rango: [0, 8], client_sync: true});
  assert.ok(p.descripcion.propiedades['prueba:modo'], 'las del RP se conservan');
  assert.ok(!p.avisos.some((a) => /BP/.test(a)), p.avisos.join('|'));
});

test('--mundo: el BP se halla por world_behavior_packs/servidor', () => {
  const raiz = tmp();
  const mundo = path.join(raiz, 'worlds', 'W');
  fs.mkdirSync(mundo, {recursive: true});
  const {rp, uuid} = rpConGesto(path.join(raiz, 'resource_packs', 'RP'));
  fs.writeFileSync(path.join(mundo, 'world_resource_packs.json'), JSON.stringify([{pack_id: uuid, version: [1, 0, 0]}]));
  escribirBp(path.join(raiz, 'behavior_packs', 'BP'), uuid);
  void rp;
  const f = abrirFuentes({registro: false, cliente: null, mundo});
  const p = construirPaquete(f, 'bpprueba:oso');
  assert.equal(p.descripcion.propiedades['bpprueba:gesto']?.defecto, 3, p.avisos.join('|'));
});

test('sin BP, o con un BP que no define la entidad: aviso claro y sin propiedades inventadas', () => {
  const a = rpConGesto(path.join(tmp(), 'RP'));
  const p1 = construirPaquete(abrirFuentes({registro: false, cliente: null, packs: [a.rp]}), 'bpprueba:oso');
  assert.ok(!('bpprueba:gesto' in p1.descripcion.propiedades));
  assert.ok(p1.avisos.some((x) => /sin BP asociado/.test(x)), p1.avisos.join('|'));
  const raiz = tmp();
  const b = rpConGesto(path.join(raiz, 'RP'));
  escribirBp(path.join(raiz, 'BP'), b.uuid, {conEntidad: false});
  const p2 = construirPaquete(abrirFuentes({registro: false, cliente: null, packs: [b.rp]}), 'bpprueba:oso');
  assert.ok(p2.avisos.some((x) => /el BP no define esta entidad/.test(x)), p2.avisos.join('|'));
});
