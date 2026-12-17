// Calidad juego, Task 2: módulo del perfil y luz de entidad con nivel de luz.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const P = await imp('tools/simulador/dibujo/perfil_juego.js');
const {crearCamara, rasterizar} = await imp('tools/simulador/dibujo/rasterizador.js');

const colector = () => {
  const avisos = []; const supuestos = [];
  return {avisos, supuestos, aviso: (m) => avisos.push(m), supuesto: (m) => supuestos.push(m)};
};
const blanca = {ancho: 1, alto: 1, rgba: new Uint8Array([255, 255, 255, 255])};
// Una cara cuadrada de lado 2 centrada en el origen con la normal dada (la cara mira hacia donde apunta la normal).
const cara = (normal, material = 'entity_alphatest') => {
  const [nx, ny, nz] = normal;
  const a = Math.abs(ny) === 1 ? [1, 0, 0] : [0, 1, 0];
  const b = Math.abs(ny) === 1 ? [0, 0, 1] : (Math.abs(nx) === 1 ? [0, 0, 1] : [1, 0, 0]);
  const v = (s, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
  return {vertices: [v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)], uv: [[0, 0], [1, 0], [1, 1], [0, 1]], normal, material};
};
const emisiva = {ancho: 1, alto: 1, rgba: new Uint8Array([255, 255, 255, 0])}; // alfa 0: píxel que brilla sin luz del mundo
const malla = (...caras) => ({caras, textura: blanca, huesos: []});
const camara = () => crearCamara({vista: 'tercera', yaw: 35, pitch: 25});
const maximo = (img) => { let m = 0; for (let i = 0; i < img.rgba.length; i += 4) if (img.rgba[i + 3] > 0) m = Math.max(m, img.rgba[i]); return m; };
const dibujar = (m, escena, av) => rasterizar(m, camara(), {ancho: 64, alto: 64, ...(escena ? {escena} : {})}, av ?? colector());
const NORMALES = {arriba: [0, 1, 0], abajo: [0, -1, 0], este: [1, 0, 0], oeste: [-1, 0, 0], norte: [0, 0, -1], sur: [0, 0, 1]};

test('brilloDeNivel: extremos, punto medio, estrictamente creciente', () => {
  assert.equal(P.brilloDeNivel(15), 1);
  assert.equal(P.brilloDeNivel(0), 0);
  assert.ok(Math.abs(P.brilloDeNivel(7.5) - 0.5 / (4 - 1.5)) < 1e-9);
  const v = Array.from({length: 16}, (_, i) => P.brilloDeNivel(i));
  for (let i = 1; i < 16; i++) assert.ok(v[i] > v[i - 1]);
  // La curva b/(4-3b) crece cada vez más deprisa (segunda diferencia positiva; el brief la llama cóncava, pero 0,2 en el punto medio la hace convexa).
  for (let i = 1; i < 15; i++) assert.ok(v[i + 1] - v[i] > v[i] - v[i - 1]);
  assert.ok(P.brilloDeNivel(7.5) < 0.5); // la curva b/(4-3b) con b = 0,5 queda por debajo de la recta
});

test('luz 15: la cara superior es más clara que una lateral y la inferior la más oscura', () => {
  const px = Object.fromEntries(Object.entries(NORMALES).map(([k, n]) => [k, maximo(dibujar(malla(cara(n)), {luz: 15}))]));
  assert.ok(px.arriba > px.este, `${px.arriba} > ${px.este}`);
  assert.ok(px.arriba > px.sur);
  for (const k of ['este', 'oeste', 'norte', 'sur']) assert.ok(px.abajo < px[k], `abajo ${px.abajo} < ${k} ${px[k]}`);
});

test('luz noche: nunca más clara que día y estrictamente más oscura en tres caras; el emisivo no cambia', () => {
  for (const n of [NORMALES.arriba, NORMALES.este, NORMALES.sur, NORMALES.abajo]) {
    const dia = maximo(dibujar(malla(cara(n)), {luz: 15}));
    const noche = maximo(dibujar(malla(cara(n)), {luz: P.PERFIL_JUEGO.NIVELES.noche}));
    assert.ok(noche <= dia);
  }
  for (const n of [NORMALES.arriba, NORMALES.este, NORMALES.sur]) {
    assert.ok(maximo(dibujar(malla(cara(n)), {luz: 4})) < maximo(dibujar(malla(cara(n)), {luz: 15})));
  }
  const emi = (luz) => maximo(dibujar({caras: [cara(NORMALES.este, 'entity_emissive')], textura: emisiva, huesos: []}, {luz})); // alfa 0 = todo máscara de brillo
  assert.equal(emi(4), emi(15));
  assert.equal(emi(0), emi(15));
  const m0 = maximo(dibujar(malla(cara(NORMALES.este)), {luz: 0})); // nivel 0: ya no es negro (mínimo de luz + opción Brillo), pero sí muy oscuro
  assert.ok(m0 > 0 && m0 < maximo(dibujar(malla(cara(NORMALES.este)), {luz: 4})));
});

test('luzDeEntidad: no pasa de 1 y la normal hacia abajo es la mínima de las seis', () => {
  const v = Object.fromEntries(Object.entries(NORMALES).map(([k, n]) => [k, P.luzDeEntidad(n)]));
  for (const x of Object.values(v)) assert.ok(x <= 1 && x > 0);
  for (const k of Object.keys(v)) if (k !== 'abajo') assert.ok(v.abajo <= v[k]);
  assert.ok(v.abajo < v.arriba);
});

test('resolverNivel: nombres, enteros válidos y valores no válidos con aviso', () => {
  const av = colector();
  assert.equal(P.resolverNivel('noche', av), 4);
  assert.equal(P.resolverNivel('cueva', av), 2);
  assert.equal(P.resolverNivel(7, av), 7);
  assert.equal(P.resolverNivel(0, av), 0);
  assert.deepEqual(av.avisos, []);
  for (const malo of ['xyz', -3, NaN, 16, 2.5, null, undefined]) {
    const a = colector();
    assert.equal(P.resolverNivel(malo, a), 15);
    assert.equal(a.avisos.length, 1);
    assert.match(a.avisos[0], /^luz: .+ no válida, se usa dia$/);
  }
  assert.equal(P.resolverNivel('xyz'), 15); // sin avisos no revienta
});

test('un nivel no válido en la escena dibuja como día y avisa', () => {
  const av = colector();
  const img = dibujar(malla(cara(NORMALES.este)), {luz: 'xyz'}, av);
  assert.equal(maximo(img), maximo(dibujar(malla(cara(NORMALES.este)), {luz: 15})));
  assert.ok(av.avisos.some((a) => /luz: "xyz" no válida/.test(a)));
});

test('colorCielo: día más claro que noche, cueva plana, entradas inválidas caen en día', () => {
  const dia = P.colorCielo(15); const noche = P.colorCielo(0); const cueva = P.colorCielo('cueva');
  assert.deepEqual(dia.horizonte, [...P.PERFIL_JUEGO.CIELO.dia.horizonte]);
  assert.deepEqual(noche.cenit, [...P.PERFIL_JUEGO.CIELO.noche.cenit]);
  assert.deepEqual(cueva.horizonte, cueva.cenit);
  assert.ok(dia.horizonte[2] > noche.horizonte[2]);
  assert.ok(P.colorCielo(8).horizonte.every((c, i) => c >= noche.horizonte[i] && c <= dia.horizonte[i]));
});

test('los supuestos del perfil van a la traza y dicen sin calibrar mientras CALIBRADO sea false', () => {
  assert.equal(P.CALIBRADO, false);
  assert.ok(P.describirPerfil().some((s) => s.includes('sin calibrar')));
  const av = colector();
  dibujar(malla(cara(NORMALES.este)), {luz: 15}, av);
  for (const s of P.describirPerfil({})) assert.ok(av.supuestos.includes(s)); // {luz: 15} sin cielo, suelo, niebla ni mancha: no se describen
  assert.ok(av.supuestos.some((s) => s.includes('sin calibrar')));
  assert.ok(!av.supuestos.some((s) => s.startsWith('sombreado fijo por cara')));
  const basica = colector();
  dibujar(malla(cara(NORMALES.este)), null, basica);
  assert.ok(basica.supuestos.some((s) => s.startsWith('sombreado fijo por cara')));
  assert.ok(!basica.supuestos.some((s) => s.includes('perfil juego')));
});

test('TAM_JUEGO es 1024 (medido en la Task 1)', () => {
  assert.equal(P.PERFIL_JUEGO.TAM_JUEGO, 1024);
});

test('colorCielo: entradas no válidas caen en día con aviso (sin prototipo, NaN ni undefined)', () => {
  const dia = P.colorCielo(15);
  for (const malo of ['xyz', 'toString', undefined, null, NaN, -1, 16, -5, 2.5]) {
    const av = colector();
    const c = P.colorCielo(malo, av);
    assert.deepEqual(c, dia, String(malo));
    assert.ok(c.horizonte.every(Number.isFinite) && c.cenit.every(Number.isFinite));
    assert.equal(av.avisos.length, 1);
  }
  assert.doesNotThrow(() => P.colorCielo(undefined)); // sin avisos no revienta
  assert.deepEqual(P.colorCielo('noche'), P.colorCielo(4));
});

test('describirPerfil: incluye todas las constantes usadas y solo lo que se dibuja', () => {
  const todo = P.describirPerfil({cielo: true, suelo: true, niebla: true, mancha: true, glint: true}).join('\n');
  const C = P.PERFIL_JUEGO;
  for (const v of [C.CIELO.dia.horizonte, C.CIELO.dia.cenit, C.CIELO.noche.horizonte, C.CIELO.noche.cenit, C.CIELO.cueva.horizonte, C.SUELO.verde_llanura, C.SUELO.plano, C.GLINT.tinte]) {
    assert.ok(todo.includes(`[${v.join(', ')}]`), `falta ${v}`);
  }
  const nada = P.describirPerfil({}).join('\n');
  for (const palabra of ['niebla', 'suelo', 'cielo', 'mancha', 'brillo de encantamiento']) assert.ok(!nada.includes(palabra), palabra);
  const soloMancha = P.describirPerfil({mancha: true}).join('\n');
  assert.match(soloMancha, /mancha redonda/);
  assert.ok(!/niebla|suelo|cielo/.test(soloMancha));
});

test('factorDeNivel: mínimo de luz y opción Brillo levantan la luz oscura sin pasar de 1', () => {
  const f = P.factorDeNivel;
  assert.equal(f(15), 1);
  assert.ok(f(0) > 0.03 && f(0) < 0.2, `nivel 0: ${f(0)}`);
  assert.ok(f(4) > P.brilloDeNivel(4));
  const v = Array.from({length: 16}, (_, i) => f(i));
  for (let i = 1; i < 16; i++) assert.ok(v[i] > v[i - 1]);
  assert.ok(P.describirPerfil().some((s) => /opción Brillo/.test(s)));
});

test('calibración con capturas: cielo exacto de día y de noche', () => {
  const C = P.PERFIL_JUEGO.CIELO;
  assert.deepEqual([...C.dia.cenit], [136, 174, 255]);
  assert.deepEqual([...C.dia.horizonte], [170, 209, 254]);
  assert.deepEqual([...C.noche.cenit], [3, 4, 6]);
  assert.deepEqual([...C.noche.horizonte], [10, 12, 22]);
  assert.deepEqual(P.colorCielo('dia').horizonte, [170, 209, 254]);
  assert.deepEqual(P.colorCielo('noche').cenit, [3, 4, 6]);
});

test('calibración con capturas: noche/día de una superficie iluminada ≈ 0,33 en R y G y 0,50 en B (±0,03)', () => {
  const dia = P.factorDeNivelRGB(P.PERFIL_JUEGO.NIVELES.dia);
  const noche = P.factorDeNivelRGB(P.PERFIL_JUEGO.NIVELES.noche);
  assert.deepEqual(dia, [1, 1, 1]);
  const objetivo = [0.33, 0.33, 0.5];
  for (let c = 0; c < 3; c++) assert.ok(Math.abs(noche[c] / dia[c] - objetivo[c]) <= 0.03, `canal ${c}: ${noche[c] / dia[c]}`);
  for (const n of [0, 2, 4, 8, 12, 15]) { // monótono por canal, en 0..1 y B ≥ R
    const f = P.factorDeNivelRGB(n);
    assert.ok(f.every((x) => x > 0 && x <= 1) && f[2] >= f[0], `nivel ${n}: ${f}`);
    if (n > 0) assert.ok(f.every((x, c) => x > P.factorDeNivelRGB(n - 1)[c]), `monótono ${n}`);
  }
  assert.equal(P.factorDeNivelRGB(4)[0], P.factorDeNivelRGB(4)[1]);
});

test('calibración: el rasterizador aplica el tinte nocturno (azul > rojo) pero no a los emisivos', () => {
  const rgb = (img) => { for (let i = 0; i < img.rgba.length; i += 4) if (img.rgba[i + 3] > 0) { const m = [img.rgba[i], img.rgba[i + 1], img.rgba[i + 2]]; if (m[0] || m[1] || m[2]) return m; } return [0, 0, 0]; };
  const d = rgb(dibujar(malla(cara(NORMALES.arriba)), {luz: 'dia'}));
  const n = rgb(dibujar(malla(cara(NORMALES.arriba)), {luz: 'noche'}));
  for (const [c, objetivo] of [[0, 0.33], [1, 0.33], [2, 0.5]]) assert.ok(Math.abs(n[c] / d[c] - objetivo) <= 0.04, `canal ${c}: ${n} / ${d}`);
  const e = rgb(dibujar({caras: [cara(NORMALES.arriba, 'entity_emissive')], textura: emisiva, huesos: []}, {luz: 'noche'}));
  assert.deepEqual(e, [255, 255, 255]);
});

test('describirPerfil separa lo calibrado con capturas de lo que sigue sin calibrar', () => {
  assert.equal(P.CALIBRADO, false); // el perfil entero aún no está calibrado
  assert.ok(P.CALIBRADOS.includes('cielo') && P.CALIBRADOS.includes('luz de nivel noche'));
  const todo = P.describirPerfil({cielo: true, suelo: true, niebla: true, mancha: true, glint: true}).join('\n');
  assert.match(todo, /calibrado con capturas \(3 mobs\): cielo, luz de nivel noche/);
  assert.match(todo, /sin calibrar: .*tinte del suelo.*brillo de encantamiento/);
  assert.match(todo, /sin calibrar: .*curva de luz entre niveles \(LUZ_MINIMA, BRILLO_OPCION\)/, 'la curva entre noche y día no está calibrada: solo lo están sus dos extremos');
});

// entity_emissive: el alfa de la textura es una máscara de brillo por píxel (255 = iluminado con normalidad, menos = brilla)
const texMascara = {ancho: 3, alto: 1, rgba: new Uint8Array([200, 200, 200, 255, 200, 200, 200, 128, 200, 200, 200, 0])};
const caraMascara = (material) => ({...cara(NORMALES.arriba, material), uv: [[0, 0], [3, 0], [3, 1], [0, 1]]});
const rojos = (img) => { const s = new Set(); for (let i = 0; i < img.rgba.length; i += 4) if (img.rgba[i + 3] > 0) s.add(img.rgba[i]); return s; };
function esperadoMascara(luz, alfa255) {
  const l = P.luzDeEntidad(NORMALES.arriba) * P.factorDeNivelRGB(luz)[0];
  const a = alfa255 / 255;
  return Math.round(200 * (l * a + (1 - a)));
}

test('entity_emissive en juego: el alfa de la textura es una máscara por píxel; de noche la parte iluminada se oscurece y la enmascarada no', () => {
  const m = {caras: [caraMascara('entity_emissive')], textura: texMascara, huesos: []};
  const noche = rojos(dibujar(m, {luz: 'noche'}));
  const dia = rojos(dibujar(m, {luz: 'dia'}));
  const N = P.PERFIL_JUEGO.NIVELES;
  assert.ok(noche.has(esperadoMascara(N.noche, 255)), `iluminado de noche ${[...noche]}`);
  assert.ok(noche.has(esperadoMascara(N.noche, 128)), `mitad de noche ${[...noche]}`);
  assert.ok(noche.has(200), `enmascarado (alfa 0) sin cambio ${[...noche]}`);
  assert.ok(dia.has(esperadoMascara(N.dia, 255)) && dia.has(200));
  assert.ok(esperadoMascara(N.noche, 255) < 200 * 0.5, 'el iluminado de noche queda muy por debajo del brillo del enmascarado');
  assert.ok(esperadoMascara(N.noche, 255) < esperadoMascara(N.dia, 255), 'y por debajo de su propio brillo de día');
  // sin alfa 0 no hay recorte: el material opaco dibuja los tres texels
  assert.equal(noche.size, 3, `${[...noche]}`);
});

test('entity_emissive_alpha en juego: se recorta el alfa bajo el umbral y la máscara se aplica a lo que queda', () => {
  const m = {caras: [caraMascara('entity_emissive_alpha')], textura: texMascara, huesos: []};
  const noche = rojos(dibujar(m, {luz: 'noche'}));
  const N = P.PERFIL_JUEGO.NIVELES;
  assert.ok(noche.has(esperadoMascara(N.noche, 255)), `${[...noche]}`);
  assert.ok(noche.has(esperadoMascara(N.noche, 128)), `${[...noche]}`);
  assert.ok(!noche.has(200), 'el alfa 0 se recorta: no se dibuja el texel enmascarado');
  assert.equal(noche.size, 2);
});

test('entity_emissive en la calidad básica no cambia: sigue siendo brillo pleno con cualquier alfa', () => {
  const m = {caras: [caraMascara('entity_emissive')], textura: texMascara, huesos: []};
  assert.deepEqual([...rojos(dibujar(m))], [200]);
});
