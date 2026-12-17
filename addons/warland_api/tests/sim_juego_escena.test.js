// Calidad juego, Task 3: niebla, cielo, suelo, mancha de sombra y texturas vanilla en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const P = await imp('tools/simulador/dibujo/perfil_juego.js');
const {crearCamara, rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');
const E = await imp('tools/simulador/dibujo/escena_juego.js');
const {cargarTexturasJuego} = await imp('tools/simulador/render/texturas_juego.mjs');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const colector = () => {
  const avisos = []; const supuestos = [];
  return {avisos, supuestos, aviso: (m) => avisos.push(m), supuesto: (m) => supuestos.push(m)};
};
const magenta = {ancho: 1, alto: 1, rgba: new Uint8Array([255, 0, 255, 255])};
const grisSuelo = {ancho: 2, alto: 2, rgba: new Uint8Array([100, 100, 100, 255, 200, 200, 200, 255, 200, 200, 200, 255, 100, 100, 100, 255])};

/** Cubo de lado `lado` con el centro en `c` (seis caras con normal hacia fuera). */
function cubo(c, lado = 2) {
  const h = lado / 2;
  const [x, y, z] = c;
  const q = (n, a, b, d) => ({vertices: [a, b, d, [a[0] + d[0] - b[0], a[1] + d[1] - b[1], a[2] + d[2] - b[2]]], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], normal: n, material: 'entity_alphatest'});
  return [
    q([0, 1, 0], [x - h, y + h, z - h], [x + h, y + h, z - h], [x + h, y + h, z + h]),
    q([0, -1, 0], [x - h, y - h, z + h], [x + h, y - h, z + h], [x + h, y - h, z - h]),
    q([1, 0, 0], [x + h, y - h, z - h], [x + h, y - h, z + h], [x + h, y + h, z + h]),
    q([-1, 0, 0], [x - h, y - h, z + h], [x - h, y - h, z - h], [x - h, y + h, z - h]),
    q([0, 0, 1], [x + h, y - h, z + h], [x - h, y - h, z + h], [x - h, y + h, z + h]),
    q([0, 0, -1], [x - h, y - h, z - h], [x + h, y - h, z - h], [x + h, y + h, z - h]),
  ];
}
const mallaDe = (caras) => ({caras, textura: magenta, huesos: {}});
const unCubo = () => [mallaDe(cubo([0, 1, 0]))];
const camaraBaja = () => crearCamara({vista: 'tercera', yaw: 20, pitch: -35});
const rgbaEn = (img, x, y) => [...img.rgba.slice((y * img.ancho + x) * 4, (y * img.ancho + x) * 4 + 4)];
const suma = (c) => c[0] + c[1] + c[2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dibujar = (mallas, escena, camara, extra = {}, tam = 64) => rasterizar(mallas, camara, {ancho: tam, alto: tam, ...extra, escena}, colector());
const escenaDe = (mallas, extra = {}) => E.construirEscenaJuego({mallas, luz: 15, fondo: 'cielo', texturas: {suelo: grisSuelo, glint: null}, ...extra});

test('cielo: la fila superior mirando arriba es el cénit, junto al horizonte es el horizonte, y de noche es más oscuro', () => {
  const mallas = unCubo();
  const arriba = crearCamara({vista: 'tercera', yaw: 0, pitch: 70});
  const nivel = crearCamara({vista: 'tercera', yaw: 0, pitch: -15});
  const dia = escenaDe(mallas);
  const noche = escenaDe(mallas, {luz: 'noche'});
  const cenitDia = rgbaEn(dibujar(mallas, dia, arriba), 0, 0);
  const cenitNoche = rgbaEn(dibujar(mallas, noche, arriba), 0, 0);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(cenitDia[i] - P.PERFIL_JUEGO.CIELO.dia.cenit[i]) <= 3, `cénit ${cenitDia}`);
  assert.equal(cenitDia[3], 255);
  const horDia = rgbaEn(dibujar(mallas, dia, nivel), 0, 7);
  const horNoche = rgbaEn(dibujar(mallas, noche, nivel), 0, 7);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(horDia[i] - P.PERFIL_JUEGO.CIELO.dia.horizonte[i]) <= 4, `horizonte ${horDia}`);
  assert.ok(suma(cenitNoche) < suma(cenitDia));
  assert.ok(suma(horNoche) < suma(horDia));
  assert.ok(suma(cenitDia) < suma(horDia) || cenitDia[0] < horDia[0]); // el cénit del día es más azul y menos claro que el horizonte
});

/** Dos cubos separados a lo largo del eje de la cámara (uno a cada lado) y un píxel de cada uno. */
const TAM = 256;
function dosCubos(zoom) {
  const mallas = [mallaDe([...cubo([-3, 1, -4]), ...cubo([3, 1, 4])])];
  const camara = crearCamara({vista: 'tercera', yaw: 0, pitch: 0, zoom});
  const esc = escenaDe(mallas);
  const sinNiebla = {...esc, niebla: null, suelo: null, mancha: null, cielo: null};
  const solo = dibujar(mallas, sinNiebla, camara, {}, TAM);
  const elegir = (desde, hasta) => {
    const px = [];
    for (let y = 0; y < TAM; y++) for (let x = desde; x < hasta; x++) if (solo.rgba[(y * TAM + x) * 4 + 3]) px.push([x, y]);
    assert.ok(px.length > 20, 'el cubo se ve');
    const cx = px.reduce((s, p) => s + p[0], 0) / px.length; const cy = px.reduce((s, p) => s + p[1], 0) / px.length;
    return px.reduce((m, p) => (Math.hypot(p[0] - cx, p[1] - cy) < Math.hypot(m[0] - cx, m[1] - cy) ? p : m));
  };
  // la imagen se ve desde -Z: el cubo cercano (x = -3) queda a la derecha (derecha = -X)
  const pCerca = elegir(TAM / 2, TAM); const pLejos = elegir(0, TAM / 2);
  const lleno = dibujar(mallas, esc, camara, {}, TAM);
  return {mallas, esc, camara, pCerca, pLejos, lleno, color: (img, p) => rgbaEn(img, p[0], p[1]), solo};
}

test('niebla: el cubo lejano está más cerca del color de horizonte que el cercano, y a la distancia de fin de niebla o más es exactamente ese color', () => {
  const horizonte = P.colorCielo(15).horizonte;
  const a = dosCubos(0.3);
  const cerca = a.color(a.lleno, a.pCerca); const lejos = a.color(a.lleno, a.pLejos);
  const sin = a.color(a.solo, a.pCerca);
  assert.ok(dist(lejos, horizonte) < dist(cerca, horizonte), `lejos ${lejos} cerca ${cerca} horizonte ${horizonte}`);
  assert.ok(dist(cerca, horizonte) < dist(sin, horizonte), 'el cercano ya está algo teñido por la niebla');
  const b = dosCubos(0.15); // la cámara se aleja: los dos cubos pasan del fin de la niebla
  assert.deepEqual(b.color(b.lleno, b.pCerca).slice(0, 3), horizonte);
  assert.deepEqual(b.color(b.lleno, b.pLejos).slice(0, 3), horizonte);
});

test('mancha: su radio sale de la huella horizontal (mitad de la menor dimensión), no de la diagonal', () => {
  const esc = E.construirEscenaJuego({mallas: unCubo(), luz: 15});
  assert.equal(esc.mancha.radio, 1);
  const largo = E.construirEscenaJuego({mallas: [mallaDe(cubo([0, 1, 0], 2).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], v[1], v[2] * 10])})))], luz: 15});
  assert.ok(Math.abs(largo.mancha.radio - 1) < 1e-9, `criatura larga y estrecha: ${largo.mancha.radio}`);
  const plana = E.construirEscenaJuego({mallas: [mallaDe(cubo([0, 0, 0], 2).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], v[1], v[2] * 0.001])})))], luz: 15});
  assert.ok(plana.mancha.radio >= 0.05 * 1.4, 'mínimo de 0,05 radios');
});

test('suelo y mancha: hay suelo bajo los pies y la mancha oscurece solo dentro de su radio', () => {
  // mesa: una tabla ancha sobre una pata fina; la mancha (radio = media tabla) asoma bajo la tabla vista desde poco ángulo
  const mallas = [mallaDe([...cubo([0, 5, 0], 6).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], 5 + (v[1] - 5) / 6, v[2]])})), ...cubo([0, 2, 0], 1).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], 2 + (v[1] - 2) * 4, v[2]])}))])];
  const cam = crearCamara({vista: 'tercera', yaw: 20, pitch: -12});
  const esc = escenaDe(mallas);
  const completa = dibujar(mallas, esc, cam);
  const sinSuelo = dibujar(mallas, {...esc, suelo: null, mancha: null, niebla: null}, cam);
  const abajo = [32, 63];
  assert.notDeepEqual(rgbaEn(completa, ...abajo), rgbaEn(sinSuelo, ...abajo), 'el suelo cubre el cielo bajo los pies');
  const sinMancha = dibujar(mallas, {...esc, mancha: null}, cam);
  let distintos = 0;
  for (let i = 0; i < completa.rgba.length; i += 4) {
    const c = [...completa.rgba.slice(i, i + 3)]; const s = [...sinMancha.rgba.slice(i, i + 3)];
    if (suma(c) !== suma(s)) { distintos++; assert.ok(suma(c) < suma(s), 'la mancha solo oscurece'); }
  }
  assert.ok(distintos > 30, `hay mancha visible (${distintos} píxeles)`);
  assert.deepEqual(rgbaEn(completa, 0, 63), rgbaEn(sinMancha, 0, 63), 'lejos de la mancha no cambia nada');
  assert.deepEqual(rgbaEn(completa, 63, 40), rgbaEn(sinMancha, 63, 40));
});

test('el suelo no cambia el encuadre: la silueta de la entidad es la misma que con fondo transparente', () => {
  const mallas = unCubo();
  const cam = camaraBaja();
  const sola = dibujar(mallas, E.construirEscenaJuego({mallas, luz: 15, fondo: 'transparente'}), cam, {}, 96);
  const esc = escenaDe(mallas);
  const conSuelo = dibujar(mallas, esc, cam, {}, 96);
  // el cubo es magenta puro (g = 0); el cielo, el suelo y la mancha siempre tienen verde
  const solaSinMancha = dibujar(mallas, {...E.construirEscenaJuego({mallas, luz: 15, fondo: 'transparente'}), mancha: null}, cam, {}, 96);
  let n = 0;
  for (let i = 0; i < 96 * 96; i++) {
    const enSola = solaSinMancha.rgba[i * 4 + 3] > 0;
    const enSuelo = conSuelo.rgba[i * 4 + 1] === 0 && conSuelo.rgba[i * 4 + 3] === 255;
    assert.equal(enSuelo, enSola, `píxel ${i}`);
    if (enSola) n++;
  }
  assert.ok(n > 100);
  assert.ok(sola.rgba.length === conSuelo.rgba.length);
});

test('fondo: transparente deja a = 0 sin entidad ni mancha y un color plano los pinta', () => {
  const mallas = unCubo();
  const cam = camaraBaja();
  const escT = E.construirEscenaJuego({mallas, luz: 15, fondo: 'transparente'});
  assert.equal(escT.cielo, null); assert.equal(escT.suelo, null); assert.equal(escT.niebla, null);
  assert.ok(escT.mancha);
  const t = dibujar(mallas, escT, cam);
  assert.equal(rgbaEn(t, 0, 0)[3], 0);
  assert.equal(rgbaEn(t, 63, 0)[3], 0);
  assert.ok(t.rgba.some((_, i) => i % 4 === 3 && t.rgba[i] > 0));
  const plano = [10, 20, 30, 255];
  const escP = E.construirEscenaJuego({mallas, luz: 15, fondo: plano});
  const p = dibujar(mallas, escP, cam, {fondo: E.fondoDeJuego(plano)});
  assert.deepEqual(rgbaEn(p, 0, 0), plano);
  assert.deepEqual(rgbaEn(p, 63, 0), plano);
  assert.deepEqual(E.fondoDeJuego('cielo'), [0, 0, 0, 0]);
});

test('fondo mal formado: aviso y cielo', () => {
  for (const malo of [[1, 2, 3], 'rojo', [1, 2, 3, 400], [NaN, 0, 0, 255], 7]) {
    const av = colector();
    const esc = E.construirEscenaJuego({mallas: unCubo(), luz: 15, fondo: malo, avisos: av});
    assert.ok(esc.cielo && esc.suelo && esc.niebla);
    assert.ok(av.avisos.some((a) => /fondo .* no válido, se usa cielo/.test(a)), JSON.stringify(malo));
  }
});

test('sin cliente: texturas null con los dos avisos, y el suelo es de color plano', () => {
  const t = cargarTexturasJuego({cliente: {disponible: false}});
  assert.equal(t.suelo, null); assert.equal(t.glint, null);
  assert.deepEqual(t.avisos, ['sin cliente vanilla: suelo de color plano', 'sin cliente vanilla: brillo de encantamiento de rayas sintéticas']);
  const mallas = unCubo();
  const esc = E.construirEscenaJuego({mallas, luz: 15, fondo: 'cielo', texturas: t});
  assert.equal(esc.suelo.textura, null);
  const img = dibujar(mallas, {...esc, mancha: null, niebla: null}, camaraBaja());
  assert.deepEqual(rgbaEn(img, 32, 63).slice(0, 3), [...P.PERFIL_JUEGO.SUELO.plano]);
  // con textura, el suelo es el gris multiplicado por el verde de llanura
  const conTex = dibujar(mallas, {...escenaDe(mallas), mancha: null, niebla: null}, camaraBaja());
  const px = rgbaEn(conTex, 32, 63);
  const verde = P.PERFIL_JUEGO.SUELO.verde_llanura;
  assert.ok(px[1] > px[0] && px[1] > px[2]);
  assert.ok([100, 200].some((g) => Math.abs(px[0] - Math.round((g * verde[0]) / 255)) <= 1));
});

test('entidad vacía o de radio 0: no lanza y avisa', () => {
  for (const mallas of [[], [mallaDe([])], [mallaDe([{...cubo([0, 0, 0], 0)[0]}])]]) {
    const av = colector();
    const esc = E.construirEscenaJuego({mallas, luz: 15, fondo: 'cielo', avisos: av});
    assert.ok(av.avisos.includes('escena juego: entidad vacía'));
    assert.equal(esc.suelo, null); assert.equal(esc.niebla, null); assert.equal(esc.mancha, null);
    assert.doesNotThrow(() => dibujar(mallas, esc, crearCamara()));
  }
  assert.doesNotThrow(() => E.construirEscenaJuego({}));
});

test('determinista: la misma entrada da el mismo rgba byte a byte', () => {
  const mallas = unCubo();
  const a = dibujar(mallas, escenaDe(mallas), camaraBaja());
  const b = dibujar(mallas, escenaDe(mallas), camaraBaja());
  assert.deepEqual(Buffer.from(a.rgba), Buffer.from(b.rgba));
});

test('los supuestos dicen niebla, suelo, verde de llanura fijo y mancha redonda', () => {
  const av = colector();
  const mallas = unCubo();
  rasterizar(mallas, camaraBaja(), {ancho: 32, alto: 32, escena: escenaDe(mallas)}, av);
  const todo = av.supuestos.join('\n');
  assert.match(todo, new RegExp(`niebla lineal de ${P.PERFIL_JUEGO.NIEBLA.inicio_radios} a ${P.PERFIL_JUEGO.NIEBLA.fin_radios} radios`));
  assert.match(todo, new RegExp(`suelo de ${P.PERFIL_JUEGO.SUELO.radios} radios`));
  assert.match(todo, /verde de llanura .* no es el del bioma/);
  assert.match(todo, /mancha redonda/);
  assert.match(todo, /sin calibrar/);
});

test('sin escena el rasterizador no cambia (ni suelo ni cielo)', () => {
  const mallas = unCubo();
  const img = rasterizar(mallas, camaraBaja(), {ancho: 32, alto: 32}, colector());
  assert.equal(rgbaEn(img, 0, 0)[3], 0);
});

test('cliente real: grass_top en memoria, de lado múltiplo de 16 (se omite sin cliente)', (t) => {
  const cliente = localizarCliente();
  if (!cliente.disponible) {
    console.warn(`AVISO: sin cliente vanilla (${cliente.motivo}); se omite la prueba de texturas reales`);
    t.skip('sin cliente vanilla');
    return;
  }
  const r = cargarTexturasJuego({cliente});
  assert.ok(r.suelo, `grass_top: ${r.avisos}`);
  assert.equal(r.suelo.ancho % 16, 0);
  assert.equal(r.suelo.alto % 16, 0);
  assert.ok(r.suelo.rgba.length >= r.suelo.ancho * r.suelo.alto * 4);
});

test('la mancha no toca los píxeles de la entidad (ni los pies): se dibuja antes que ella', () => {
  const mallas = [mallaDe([...cubo([0, 5, 0], 6).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], 5 + (v[1] - 5) / 6, v[2]])})), ...cubo([0, 2, 0], 1).map((c) => ({...c, vertices: c.vertices.map((v) => [v[0], 2 + (v[1] - 2) * 4, v[2]])}))])];
  for (const cam of [crearCamara({vista: 'tercera', yaw: 20, pitch: -12}), crearCamara({vista: 'tercera', yaw: 50, pitch: -40}), crearCamara({vista: 'tercera', yaw: 0, pitch: -3})]) {
    const esc = escenaDe(mallas);
    const con = dibujar(mallas, esc, cam, {}, 128);
    const sin = dibujar(mallas, {...esc, mancha: null}, cam, {}, 128);
    let entidad = 0; let mancha = 0;
    for (let i = 0; i < 128 * 128; i++) {
      const esEntidad = sin.rgba[i * 4 + 1] === 0; // el cubo es magenta puro; cielo, suelo y mancha tienen verde
      if (esEntidad) { entidad++; assert.deepEqual([...con.rgba.slice(i * 4, i * 4 + 4)], [...sin.rgba.slice(i * 4, i * 4 + 4)], `píxel ${i}`); }
      else if (suma([...con.rgba.slice(i * 4, i * 4 + 3)]) !== suma([...sin.rgba.slice(i * 4, i * 4 + 3)])) mancha++;
    }
    assert.ok(entidad > 100);
    assert.ok(mancha > 0, 'la mancha se ve fuera de la entidad');
  }
});

test('el ojo entre los pies y el disco elevado de la mancha no la dibuja (una sola cara)', () => {
  const mallas = unCubo();
  const esc = escenaDe(mallas);
  const y = esc.suelo.y;
  const ojoDentro = y + esc.mancha.radio * 0.001; // por encima de los pies, por debajo del disco elevado
  assert.ok(ojoDentro < E.alturaDeMancha(esc.mancha) && ojoDentro > y);
  const cam = crearCamara({vista: 'mano', ojo: [6, ojoDentro, 6], adelante: [-1, 0, -1], arriba: [0, 1, 0]});
  const img = dibujar(mallas, esc, cam);
  const sinMancha = dibujar(mallas, {...esc, mancha: null}, cam);
  assert.deepEqual(Buffer.from(img.rgba), Buffer.from(sinMancha.rgba));
});

test('entidad vacía: los supuestos del perfil quedan en la traza igualmente', () => {
  const av = colector();
  const esc = E.construirEscenaJuego({mallas: [], luz: 15, fondo: 'cielo'});
  rasterizar([], crearCamara(), {ancho: 16, alto: 16, escena: esc}, av);
  assert.ok(av.supuestos.some((s) => s.includes('sin calibrar')));
  assert.ok(av.supuestos.some((s) => s.includes('cielo en degradado')));
  assert.ok(!av.supuestos.some((s) => /niebla|mancha/.test(s)));
});

// --- Hallazgos de la prueba ciega de dirección de arte (perfil juego) ---

/** Alfa de la textura de la mancha a lo largo de la fila central, del centro (índice 0) al borde. */
function alfaRadial(mancha) {
  const caras = E.carasDeMancha({mancha: {radio: 10, y: 0, centro: [0, 0], alfa: mancha}});
  const t = caras.textura;
  const fila = Math.floor(t.alto / 2);
  const centro = Math.floor(t.ancho / 2);
  return {t, fila: Array.from({length: t.ancho - centro}, (_, i) => t.rgba[(fila * t.ancho + centro + i) * 4 + 3])};
}

test('mancha: caída radial suave hasta 0 en el borde, sin aro duro, y centro con el alfa de la escena', () => {
  const {t, fila} = alfaRadial(0.3);
  assert.ok(t.ancho >= 32 && t.ancho === t.alto);
  assert.ok(Math.abs(fila[0] - 0.3 * 255) <= 2, `centro ${fila[0]}`);
  for (let i = 1; i < fila.length; i++) assert.ok(fila[i] <= fila[i - 1], `no decrece en ${i}: ${fila.join(',')}`);
  assert.ok(fila[fila.length - 1] <= 2, `el borde llega a 0: ${fila[fila.length - 1]}`);
  // sin saltos: ningún escalón entre texels vecinos pasa de una pequeña fracción del centro
  const saltoMax = Math.max(...fila.slice(1).map((v, i) => fila[i] - v));
  assert.ok(saltoMax <= 0.15 * fila[0], `salto máximo ${saltoMax} de ${fila[0]}`);
  // las esquinas de la textura (fuera del disco) son transparentes
  assert.equal(t.rgba[3], 0);
});

test('mancha: el alfa de la escena baja con la luz (casi invisible de noche) y el de día es menor que el valor original de 0,4', () => {
  const dia = E.construirEscenaJuego({mallas: unCubo(), luz: 'dia'}).mancha.alfa;
  const noche = E.construirEscenaJuego({mallas: unCubo(), luz: 'noche'}).mancha.alfa;
  const cueva = E.construirEscenaJuego({mallas: unCubo(), luz: 'cueva'}).mancha.alfa;
  assert.equal(dia, P.PERFIL_JUEGO.MANCHA.alfa);
  assert.ok(dia < 0.4 && dia > 0.1, `${dia}`);
  assert.ok(Math.abs(noche - dia * P.brilloDeNivel(P.PERFIL_JUEGO.NIVELES.noche)) < 1e-9, `${noche}`);
  assert.ok(noche < 0.1 * dia, `de noche ${noche} frente a ${dia} de día`);
  assert.ok(cueva < noche && cueva >= 0);
});

/** Para cada bloque del suelo, el uv normalizado de su esquina mínima (x, z más bajos): identifica la rotación (0,0), (1,0), (1,1) o (0,1). */
function rotacionesDelSuelo(escena) {
  const g = E.carasDeSuelo(escena);
  const L = 16;
  const por = new Map();
  for (const cara of g.caras) {
    const c = [Math.floor(Math.min(...cara.vertices.map((q) => q[0])) / L + 1e-9), Math.floor(Math.min(...cara.vertices.map((q) => q[2])) / L + 1e-9)];
    cara.vertices.forEach((v, i) => {
      if (Math.abs(v[0] - c[0] * L) < 1e-9 && Math.abs(v[2] - c[1] * L) < 1e-9) por.set(`${c}`, [Math.round(cara.uv[i][0] / g.textura.ancho), Math.round(cara.uv[i][1] / g.textura.alto)]);
    });
  }
  return por;
}

test('suelo: cada bloque gira la textura un múltiplo de 90° determinista (hash de x, z) y se rompe la cuadrícula', () => {
  const mallas = [mallaDe(cubo([0, 8, 0], 24))]; // radio de la entidad ~21: suelo de ~250 unidades de radio, muchos bloques
  const a = escenaDe(mallas);
  const rot = rotacionesDelSuelo(a);
  assert.ok(rot.size > 100, `${rot.size} bloques con esquina completa`);
  const cuenta = new Map();
  for (const uv of rot.values()) cuenta.set(`${uv}`, (cuenta.get(`${uv}`) ?? 0) + 1);
  assert.equal(cuenta.size, 4, `las cuatro rotaciones aparecen: ${[...cuenta]}`);
  for (const n of cuenta.values()) assert.ok(n / rot.size > 0.1, `reparto ${[...cuenta]}`);
  // determinista
  assert.deepEqual(E.carasDeSuelo(a).caras, E.carasDeSuelo(escenaDe(mallas)).caras);
  // la rotación depende solo del bloque: el mismo bloque da la misma rotación aunque cambie el tamaño del disco
  const b = rotacionesDelSuelo(escenaDe([mallaDe(cubo([0, 8, 0], 36))]));
  let comparados = 0;
  for (const [k, uv] of rot) if (b.has(k)) { assert.deepEqual(b.get(k), uv, `bloque ${k}`); comparados++; }
  assert.ok(comparados > 50);
  // el disco sigue siendo un disco: ningún vértice más allá del radio
  const g = E.carasDeSuelo(a);
  for (const cara of g.caras) for (const v of cara.vertices) assert.ok(Math.hypot(v[0] - a.suelo.centro[0], v[2] - a.suelo.centro[1]) <= a.suelo.radio + 1e-6);
});

test('suelo: con una entidad enorme el número de caras queda acotado', () => {
  const g = E.carasDeSuelo(escenaDe([mallaDe(cubo([0, 8, 0], 4000))]));
  assert.ok(g.caras.length < 20000, `${g.caras.length} caras`);
});

test('niebla: empieza más lejos que la del spec (4→8) para que no haya pared lechosa pegada al mob', () => {
  const N = P.PERFIL_JUEGO.NIEBLA;
  assert.ok(N.inicio_radios >= 6 && N.fin_radios >= 12 && N.fin_radios > N.inicio_radios, JSON.stringify(N));
});
