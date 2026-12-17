import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { calcularMarcos } = await import(pathToFileURL(path.resolve('tools/giro/encuadre.mjs')).href);
const { renderizarVista } = await import(pathToFileURL(path.resolve('tools/giro/render.mjs')).href);

const LADOS = ['north', 'south', 'east', 'west', 'up', 'down'];
const cubo = (texture = 0, extra = {}) => ({
  from: [0, 0, 0], to: [16, 16, 16],
  faces: Object.fromEntries(LADOS.map((l, i) => [l, { uv: [i, 0, i + 1, 1], texture }])), ...extra,
});
const base = { vistas: 32, azimutInicial: -2.54, inclinacion: .43, margen: .84, lado: 384 };
const cerca = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, `${a} != ${b}`);

test('hogar: marcos por vista', () => {
  const { marcos } = calcularMarcos([cubo()], { ...base, modo: 'hogar' });
  cerca(marcos[0].cx, -11.1231321530074); cerca(marcos[0].cy, -8.889167960306107);
  cerca(marcos[1].cx, -11.312818389283372); cerca(marcos[1].cy, -7.938976210844382);
  for (const m of marcos) cerca(m.escala, 12.536814545395208);
});

test('estable: pivote por defecto', () => {
  const h = calcularMarcos([cubo()], { ...base, modo: 'hogar' });
  const e = calcularMarcos([cubo()], base);
  for (const i of [0, 1]) { cerca(e.marcos[i].cx, h.marcos[i].cx); cerca(e.marcos[i].cy, h.marcos[i].cy); }
  cerca(e.escalaEstable, 12.536441559029061);
  cerca(e.escalaEstable / e.escalaHogar, 0.9999702487131163, 1e-12);
});

test('estable descentrado: caja dentro del margen', () => {
  const lado = 64;
  const modelo = { elements: [cubo()], ancho: 6, alto: 1, rgba: new Uint8Array(24).fill(200) };
  const { marcos } = calcularMarcos(modelo.elements, { ...base, lado, pivote: [0, 0] });
  assert.equal(new Set(marcos.map(m => m.escala)).size, 1);
  // true si la caja opaca queda a >= 1 px de los cuatro bordes (el raster recorta, así que tocar borde = posible recorte)
  const adentro = (m, i) => {
    const buf = renderizarVista(modelo, base.azimutInicial + i * 2 * Math.PI / 32, m, { lado });
    let x0 = lado, x1 = -1, y0 = lado, y1 = -1;
    for (let p = 0; p < lado * lado; p++) if (buf[p * 4 + 3]) {
      x0 = Math.min(x0, p % lado); x1 = Math.max(x1, p % lado);
      y0 = Math.min(y0, Math.floor(p / lado)); y1 = Math.max(y1, Math.floor(p / lado));
    }
    return x1 >= x0 && y1 >= y0 && x0 > 0 && y0 > 0 && x1 < lado - 1 && y1 < lado - 1;
  };
  marcos.forEach((m, i) => assert.ok(adentro(m, i), `vista ${i}`));
  // control negativo: con el centro del marco desplazado 10 unidades alguna vista toca el borde
  assert.ok(marcos.some((m, i) => !adentro({ ...m, cx: m.cx + 10 }, i)), 'el marco erróneo debería tocar un borde');
});

test('extension cero lanza error claro', () => {
  assert.throws(() => calcularMarcos([cubo(0, { to: [0, 0, 0] })], base), /extensi[oó]n/);
});

test('vacio', () => {
  for (const els of [[], [cubo(false)]]) {
    const r = calcularMarcos(els, base);
    assert.equal(r.vacio, true);
    assert.equal(r.escalaEstable, null);
    assert.equal(r.escalaHogar, null);
    assert.equal(r.marcos.length, 32);
    assert.ok(r.marcos.every(m => m.escala === 0 && !Number.isNaN(m.cx) && !Number.isNaN(m.cy)));
  }
});
