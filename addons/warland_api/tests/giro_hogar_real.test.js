import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const { calcularMarcos } = await import(pathToFileURL(path.resolve('tools/giro/encuadre.mjs')).href);
const { renderizarVista } = await import(pathToFileURL(path.resolve('tools/giro/render.mjs')).href);
const { generarGiro } = await import(pathToFileURL(path.resolve('tools/giro/giro.mjs')).href);
const { decodificarPng } = await import(pathToFileURL(path.resolve('tools/simulador/packs/png_rgba.mjs')).href);

const TOLERANCIA = { bytesDistintos: 0 };
const TOLERANCIA_ATLAS = 2; // por canal, frente a Pillow
const PY = `import sys
from PIL import Image
L,F,C,V=384,192,8,32
d=sys.stdin.buffer.read()
a=Image.new('RGBA',(C*F,V//C*F))
for i in range(V):
    im=Image.frombytes('RGBA',(L,L),d[i*L*L*4:(i+1)*L*L*4]).resize((F,F),Image.Resampling.BOX)
    a.paste(im,(i%C*F,i//C*F))
sys.stdout.buffer.write(a.tobytes())`;
const hayPillow = spawnSync('python3', ['-I', '-c', 'import PIL']).status === 0;
const LADO = 384, VISTAS = 32, AZIMUT = -2.54;

test('modo hogar coincide vista a vista con hogar_render.cjs', t => {
  const raiz = process.env.WARLAND_EXTERNAL_ROOT;
  if (!raiz) return t.skip('falta WARLAND_EXTERNAL_ROOT: prueba contra Hogar omitida');
  const cjs = path.join(raiz, 'experiencias/addon/tools/hogar_render.cjs');
  const dir = path.join(raiz, 'experiencias/models_src/hogar/modelos');
  const nombres = ['basket', 'estante', 'parrilla', 'mecedora'];
  if (!fs.existsSync(cjs) || nombres.some(n => !fs.existsSync(path.join(dir, `${n}.bbmodel`)))) {
    return t.skip('faltan hogar_render.cjs o los modelos de Hogar bajo WARLAND_EXTERNAL_ROOT');
  }
  if (!hayPillow) t.diagnostic('AVISO: Pillow no disponible con python3 -I; se omite la comparación del atlas frente a Pillow en los 4 modelos');
  for (const nombre of nombres) {
    const bb = JSON.parse(fs.readFileSync(path.join(dir, `${nombre}.bbmodel`), 'utf8'));
    const png = decodificarPng(Buffer.from(bb.textures[0].source.split(',')[1], 'base64'));
    const entrada = JSON.stringify([{ elements: bb.elements, width: png.ancho, rgba: Buffer.from(png.rgba).toString('base64') }]);
    const r = spawnSync(process.execPath, [cjs, String(LADO)], { input: entrada, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(r.status, 0, String(r.stderr));
    const modelo = { elements: bb.elements, ancho: png.ancho, alto: png.alto, rgba: png.rgba };
    const { marcos } = calcularMarcos(bb.elements, { vistas: VISTAS, azimutInicial: AZIMUT, inclinacion: .43, margen: .84, lado: LADO, modo: 'hogar' });
    const bytes = LADO * LADO * 4;
    assert.equal(r.stdout.length, VISTAS * bytes, `${nombre}: la salida de Hogar no mide VISTAS × bytes por vista`);
    for (let i = 0; i < VISTAS; i++) {
      const ours = renderizarVista(modelo, AZIMUT + i * 2 * Math.PI / VISTAS, marcos[i], { lado: LADO });
      const ref = r.stdout.subarray(i * bytes, (i + 1) * bytes);
      let dif = 0;
      for (let p = 0; p < bytes; p++) if (ours[p] !== ref[p]) dif++;
      assert.ok(dif <= TOLERANCIA.bytesDistintos, `${nombre} vista ${i}: ${dif} bytes distintos`);
    }
    if (!hayPillow) continue;
    const g = generarGiro({ elements: bb.elements, textura: { ancho: png.ancho, alto: png.alto, rgba: png.rgba }, encuadre: 'hogar', fotograma: 192, supermuestreo: 2, vistas: VISTAS, columnas: 8 });
    const py = spawnSync('python3', ['-I', '-c', PY], { input: r.stdout, maxBuffer: 64 * 1024 * 1024 });
    assert.equal(py.status, 0, String(py.stderr));
    assert.equal(py.stdout.length, g.atlas.rgba.length);
    let max = 0;
    for (let p = 0; p < py.stdout.length; p++) max = Math.max(max, Math.abs(py.stdout[p] - g.atlas.rgba[p]));
    assert.ok(max <= TOLERANCIA_ATLAS, `${nombre}: atlas difiere ${max} por canal frente a Pillow`);
  }
});
