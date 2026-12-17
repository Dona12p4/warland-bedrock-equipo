import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { renderizarVista, DEFECTOS } = await import(pathToFileURL(path.resolve('tools/giro/render.mjs')).href);

const LADOS = ['north', 'south', 'east', 'west', 'up', 'down'];
const COLORES = [[100, 0, 0], [0, 100, 0], [0, 0, 100], [100, 100, 0], [100, 0, 100], [0, 100, 100]];
const MARCO = { cx: 8, cy: -4.56, escala: 1 };

function texturaCaras(colores = COLORES) {
  const rgba = new Uint8Array(6 * 4);
  colores.forEach((c, i) => rgba.set([...c, 255], i * 4));
  return { ancho: 6, alto: 1, rgba };
}
function cubo(extra = {}) {
  return {
    from: [0, 0, 0], to: [16, 16, 16],
    faces: Object.fromEntries(LADOS.map((l, i) => [l, { uv: [i, 0, i + 1, 1], texture: 0 }])),
    ...extra,
  };
}
const opaco = (buf, lado) => {
  const px = [];
  for (let i = 0; i < lado * lado; i++) if (buf[i * 4 + 3] === 255) px.push([i % lado, Math.floor(i / lado), buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]]);
  return px;
};
const colores = (buf, lado) => new Set(opaco(buf, lado).map(p => p.slice(2).join(',')));
const caja = (buf, lado) => {
  const p = opaco(buf, lado);
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const pixel = (buf, lado, x, y) => [...buf.slice((y * lado + x) * 4, (y * lado + x) * 4 + 3)].join(',');

test('defectos', () => {
  assert.equal(DEFECTOS.vistas, 32);
  assert.equal(DEFECTOS.pesos.up, 1.07);
});

test('caras visibles por azimut', () => {
  const modelo = { elements: [cubo()], ...texturaCaras() };
  const esperado = { 0: '0,89,0', [Math.PI / 2]: '93,93,0', [Math.PI]: '100,0,0', [3 * Math.PI / 2]: '0,0,83' };
  for (const [az, lateral] of Object.entries(esperado)) {
    const c = colores(renderizarVista(modelo, Number(az), MARCO, { lado: 32 }), 32);
    assert.deepEqual([...c].sort(), ['107,0,107', lateral].sort(), `azimut ${az}`);
    assert.ok(!c.has('0,69,69'));
  }
});

test('luz con tope', () => {
  const c1 = texturaCaras(COLORES.map((c, i) => (i === 4 ? [250, 0, 0] : c)));
  assert.ok(colores(renderizarVista({ elements: [cubo()], ...c1 }, 0, MARCO, { lado: 32 }), 32).has('255,0,0'));
  const c2 = texturaCaras(COLORES.map((c, i) => (i === 1 ? [100, 100, 100] : c)));
  assert.ok(colores(renderizarVista({ elements: [cubo()], ...c2 }, 0, MARCO, { lado: 32 }), 32).has('89,89,89'));
});

test('rotation de cara', () => {
  const rgba = new Uint8Array([200, 0, 0, 255, 0, 200, 0, 255, 0, 0, 200, 255, 200, 200, 0, 255]);
  const esperado = {
    0: ['214,0,0', '0,214,0', '0,0,214', '214,214,0'],
    90: ['0,0,214', '214,0,0', '214,214,0', '0,214,0'],
    180: ['214,214,0', '0,0,214', '0,214,0', '214,0,0'],
    270: ['0,214,0', '214,214,0', '214,0,0', '0,0,214'],
  };
  for (const [rot, cuartos] of Object.entries(esperado)) {
    const el = { from: [0, 0, 0], to: [16, 0, 16], faces: { up: { uv: [0, 0, 2, 2], texture: 0, rotation: Number(rot) } } };
    const buf = renderizarVista({ elements: [el], ancho: 2, alto: 2, rgba }, 0, { cx: 8, cy: 0, escala: 1 }, { lado: 64 });
    const [x0, y0, x1, y1] = caja(buf, 64);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const obt = [[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]].map(([x, y]) => {
      // cada cuarto se muestrea cerca de su esquina, desplazado hacia el centro de la caja
      const px = x < mx ? x + 2 : x - 2, py = y < my ? y + 1 : y - 1;
      return pixel(buf, 64, px, py);
    });
    assert.deepEqual(obt, cuartos, `rotation ${rot}`);
  }
});

test('rotacion de cubo en un eje', () => {
  const m = r => ({ elements: [cubo({ rotation: r, origin: [8, 8, 8] })], ...texturaCaras() });
  const c0 = caja(renderizarVista(m([0, 0, 0]), 0, MARCO, { lado: 64 }), 64);
  const c45 = caja(renderizarVista(m([0, 0, 45]), 0, MARCO, { lado: 64 }), 64);
  const c90 = caja(renderizarVista(m([0, 0, 90]), 0, MARCO, { lado: 64 }), 64);
  assert.notDeepEqual(c45, c0);
  assert.deepEqual(c90, c0);
});

test('alfa en el umbral', () => {
  for (const [alfa, pinta] of [[127, false], [128, true]]) {
    const el = { from: [0, 0, 0], to: [16, 0, 16], faces: { up: { uv: [0, 0, 1, 1], texture: 0 } } };
    const buf = renderizarVista({ elements: [el], ancho: 1, alto: 1, rgba: new Uint8Array([100, 100, 100, alfa]) }, 0, { cx: 8, cy: 0, escala: 1 }, { lado: 32 });
    assert.equal(opaco(buf, 32).length > 0, pinta, `alfa ${alfa}`);
    if (!pinta) assert.ok(buf.every((v, i) => i % 4 !== 3 || v === 0), 'alfa 0 donde no se pinta');
  }
});

test('zbuffer', () => {
  const cara = i => ({ north: { uv: [i, 0, i + 1, 1], texture: 0 }, south: { uv: [i, 0, i + 1, 1], texture: 0 } });
  const a = { from: [0, 0, 0], to: [16, 16, 16], faces: cara(0) };
  const b = { from: [0, 0, 8], to: [16, 16, 24], faces: cara(1) };
  const rgba = new Uint8Array([100, 0, 0, 255, 0, 100, 0, 255]);
  // azimut 0: gana b (más cerca) sin importar el orden; el centro del solape es de b
  const [r1, r2] = [[a, b], [b, a]].map(orden => renderizarVista({ elements: orden, ancho: 2, alto: 1, rgba }, 0, MARCO, { lado: 32 }));
  assert.deepEqual(r1, r2);
  assert.equal(pixel(r1, 32, 16, 18), '0,89,0');
});

test('cubo plano pinta su cara', () => {
  const el = { from: [0, 4, 0], to: [16, 4, 16], faces: { up: { uv: [0, 0, 1, 1], texture: 0 } } };
  const buf = renderizarVista({ elements: [el], ancho: 1, alto: 1, rgba: new Uint8Array([100, 100, 100, 255]) }, 0, MARCO, { lado: 32 });
  assert.ok(opaco(buf, 32).length > 0);
});

test('uv fuera de la textura no pinta', () => {
  const el = { from: [0, 0, 0], to: [16, 0, 16], faces: { up: { uv: [0, 0, 9, 9], texture: 0 } } };
  const rgba = new Uint8Array(2 * 2 * 4).fill(255);
  const buf = renderizarVista({ elements: [el], ancho: 2, alto: 2, rgba }, 0, { cx: 8, cy: 0, escala: 1 }, { lado: 32 });
  assert.ok(!opaco(buf, 32).some(p => p[2] === 0 && p[3] === 0 && p[4] === 0));
});

test('rgba de longitud incorrecta lanza', () => {
  assert.throws(() => renderizarVista({ elements: [], ancho: 2, alto: 2, rgba: new Uint8Array(3) }, 0, MARCO, { lado: 8 }), /rgba mide 3/);
});

test('empate exacto de profundidad: gana el ultimo', () => {
  const el = i => ({ from: [0, 0, 0], to: [16, 0, 16], faces: { up: { uv: [i, 0, i + 1, 1], texture: 0 } } });
  const rgba = new Uint8Array([100, 0, 0, 255, 0, 100, 0, 255]);
  const marco = { cx: 8, cy: 0, escala: 1 };
  const [a, b] = [[el(0), el(1)], [el(1), el(0)]].map(elements => renderizarVista({ elements, ancho: 2, alto: 1, rgba }, 0, marco, { lado: 32 }));
  const c = [...a.slice((16 * 32 + 16) * 4, (16 * 32 + 16) * 4 + 3)], d = [...b.slice((16 * 32 + 16) * 4, (16 * 32 + 16) * 4 + 3)];
  assert.notDeepEqual(c, d);
  assert.ok(c[1] > c[0] && d[0] > d[1], 'el ultimo elemento gana');
});
