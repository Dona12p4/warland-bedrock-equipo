// Reproductor P2, Task 15: aceptación contra los addons reales (solo lectura; se omite con AVISO si faltan).
// Los escenarios se construyen aquí, en memoria, porque nombran ids de addons reales: nada de eso entra en `tools/simulador/`.
// Con WARLAND_ACEPTACION_SALIDA=<dir> los PNG se dejan allí (si no, en un directorio temporal que se borra).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hashArbol as hashDir} from './helpers/hash_arbol.mjs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete, bytesSonido} = await imp('tools/simulador/animacion/paquete.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {duracionOgg} = await imp('tools/simulador/packs/ogg.js');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');

const VENUE = rutaExterna('venue/addon/resource_packs');
const FPS = 1 / 60 + 1e-6;
const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);

function omitir(ruta, etiqueta) {
  if (fs.existsSync(ruta)) return false;
  console.warn(`AVISO: no existe ${etiqueta} bajo la raíz externa; se omite la prueba contra los addons reales`);
  return true;
}


const raices = [];
function salida(sub) {
  const base = process.env.WARLAND_ACEPTACION_SALIDA;
  const d = base ? path.join(base, sub) : fs.mkdtempSync(path.join(os.tmpdir(), 'anim-real-'));
  fs.mkdirSync(d, {recursive: true});
  if (!base) raices.push(d);
  return d;
}
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });

const hayCliente = () => localizarCliente().disponible;
const avisoSinCliente = () => console.warn('AVISO: sin cliente vanilla; se omite la comprobación de los PNG (solo se comprueba la traza)');
const leer = (dir, nombre) => fs.readFileSync(path.join(dir, nombre));
const muestras = (cliente, expr) => cliente.observaciones.find((o) => o.expr === expr).muestras;

test('Dagas: la fase del gesto no llega a su fin con el golpe de 6 ticks y sí con 7 (0,35 s del addon)', {skip: omitir(VENUE, 'venue/addon/resource_packs')}, async () => {
  const antes = hashDir(VENUE);
  const f = abrirFuentes({registro: false, packs: [VENUE]});
  const paquete = construirPaquete(f, 'warland_meteor:shadow_daggers');
  assert.ok(paquete.duracionesFijas.some((d) => d.valor === 0.35), `duracionesFijas: ${JSON.stringify(paquete.duracionesFijas)}`);

  // La traza se mide en primera persona (spec §11.1). Los PNG van en tercera: en primera la cámara está en la cabeza del rig
  // y las dagas de primera persona viven en el espacio de la vista del juego, fuera del encuadre (límite documentado).
  const escenario = (golpe, vista, capturas) => ({nombre: `dagas_${golpe}`, animacion: {
    criatura: {id: 'warland_meteor:shadow_daggers'}, vista,
    observar: ['v.venue_daggers_phase', 'v.attack_time'],
    eventos: [{tick: 0, tipo: 'equipar', objeto: 'warland_meteor:shadow_daggers'}, {tick: 10, tipo: 'golpe'}],
    hastaTick: 40, supuestos: {golpe_ticks: golpe}, ...(capturas ? {capturas} : {}),
  }});
  const png = hayCliente();
  const dir = salida('dagas');
  const correr = (golpe) => ejecutarAnimacion({escenario: escenario(golpe, 'primera'), fuentes: f, paquete, png: false});
  const dibujar = (golpe) => ejecutarAnimacion({escenario: escenario(golpe, 'tercera', [{tick: 0}, {tick: 13}, {tick: 16}]), fuentes: f, paquete, dirSalida: dir, png: true});

  const seis = (await correr(6)).traza;
  const siete = (await correr(7)).traza;
  const doce = (await correr(12)).traza;
  for (const t of [seis, siete, doce]) assert.deepEqual(t.errores, []);

  // fase del gesto frente al golpe supuesto: con 6 ticks el golpe acaba (attack_time = 1) con la fase en 6/7, con 7 llega a 1
  const maximo = (t, expr) => Math.max(...muestras(t.clientes[0], expr).map((m) => m[1]));
  assert.equal(maximo(seis, 'v.attack_time'), 1);
  assert.ok(maximo(seis, 'v.venue_daggers_phase') < 1, `fase máxima con 6 ticks: ${maximo(seis, 'v.venue_daggers_phase')}`);
  casi(maximo(seis, 'v.venue_daggers_phase'), 6 / 7, 0.02);
  assert.equal(maximo(siete, 'v.attack_time'), 1);
  assert.equal(maximo(siete, 'v.venue_daggers_phase'), 1);

  // la traza señala el supuesto contra el 0,35 fijo del addon
  const m6 = seis.resumen.margenes_corte.find((x) => x.contra === 'golpe');
  assert.ok(m6, JSON.stringify(seis.resumen.margenes_corte));
  assert.equal(m6.corte_s, 0.35);
  casi(m6.duracion_s, 0.3, 1e-6);
  casi(m6.margen_s, 0.05, 1e-6);
  assert.ok(!siete.resumen.margenes_corte.some((x) => x.contra === 'golpe'), 'con 7 ticks el golpe coincide con el 0,35 s del addon');

  if (!png) { avisoSinCliente(); assert.ok(seis.avisos.some((a) => a.includes('sin cliente vanilla')), seis.avisos.join('\n')); } else {
    for (const g of [6, 7, 12]) assert.deepEqual((await dibujar(g)).traza.errores, []);
    const nombre = (g, tick) => `dagas_${g}_principal_${tick}.png`;
    assert.notDeepEqual(leer(dir, nombre(6, 16)), leer(dir, nombre(7, 16)), 'la pose al final del golpe de 6 ticks difiere de la del de 7');
    assert.notDeepEqual(leer(dir, nombre(6, 13)), leer(dir, nombre(12, 13)), 'la pose a mitad de gesto cambia con el golpe');
    assert.notDeepEqual(leer(dir, nombre(6, 0)), leer(dir, nombre(6, 13)), 'el gesto mueve las dagas');
  }
  assert.equal(hashDir(VENUE), antes, 'el árbol de Venue no cambió');
});

const RESET = 100; // fin de la secuencia en el servidor (5,0 s): llega después del corte de 4,15 s del principal

test('Coloso: el sonido se desfasa con la latencia, el estado sale a +4,15 s y el espectador tardío ve la animación cortada a mitad contra la cámara reiniciada', {skip: omitir(VENUE, 'venue/addon/resource_packs')}, async () => {
  const antes = hashDir(VENUE);
  const f = abrirFuentes({registro: false, packs: [VENUE]});
  const paquete = construirPaquete(f, 'warland_meteor:geode_colossus');
  assert.ok(paquete.duracionesFijas.some((d) => d.valor === 4.15), `duracionesFijas: ${JSON.stringify(paquete.duracionesFijas)}`);

  // El sonido de salida no cuelga de ningún `sound_effects`: se descubre por el nombre de la animación de salida (último segmento).
  const clip = Object.keys(paquete.animaciones).find((id) => /(^|\.)exit_[a-z_]*colossus$/i.test(id));
  assert.ok(clip, `animación de salida entre ${Object.keys(paquete.animaciones).join(', ')}`);
  const segmento = clip.slice(clip.lastIndexOf('.') + 1).toLowerCase();
  const definiciones = JSON.parse(fs.readFileSync(path.join(VENUE, 'sounds/sound_definitions.json'), 'utf8')).sound_definitions;
  const id = Object.keys(definiciones).find((k) => k.slice(k.lastIndexOf('.') + 1).toLowerCase() === segmento);
  assert.ok(id, `sonido '${segmento}' en sound_definitions`);
  const duracion = duracionOgg(bytesSonido(f, id, 0)).segundos;
  casi(duracion, 4, 0.02, 'duración real del .ogg');

  const escenario = (latencia, capturas) => ({nombre: `coloso_${latencia}`, animacion: {
    criatura: {id: 'warland_meteor:geode_colossus'},
    eventos: [{tick: 0, tipo: 'propiedad', clave: 'warland_venue:reveal', valor: 2}, {tick: 0, tipo: 'sonido', id}, {tick: 0, tipo: 'camara', plano: 'salida'}, {tick: 40, tipo: 'camara', plano: 'salida'}, {tick: RESET, tipo: 'propiedad', clave: 'warland_venue:reveal', valor: 0}],
    hastaTick: 140, observar: ['v.reveal_active', 'q.life_time'],
    clientes: [{nombre: 'principal'}, {nombre: 'tarde', entra_tick: 40}],
    supuestos: {latencia_propiedades_ms: latencia}, ...(capturas ? {capturas} : {}),
  }});
  const png = hayCliente();
  const dir = salida('coloso');

  for (const latencia of [100, 200, 300]) {
    const L = latencia / 1000;
    const conPng = png && latencia !== 200;
    const cuando = [L + 4.15 - 0.1, L + 4.15, L + 4.15 + 0.1];
    const {traza} = await ejecutarAnimacion({escenario: escenario(latencia, conPng ? cuando.map((t_s) => ({cliente: 'principal', t_s})) : undefined), fuentes: f, paquete, dirSalida: dir, png: conPng});
    assert.deepEqual(traza.errores, [], `latencia ${latencia}`);

    // desfase sonido -> pista de la animación de salida: la latencia de la propiedad
    const d = traza.resumen.desfases.find((x) => x.cliente === 'principal' && x.animacion === clip);
    assert.ok(d, JSON.stringify(traza.resumen.desfases));
    casi(d.desfase_s, L, FPS, `desfase con ${latencia} ms`);

    // el estado del controlador sale 4,15 s después del inicio de la animación; el clip dura 4,0 s
    const principal = traza.clientes.find((c) => c.nombre === 'principal');
    const pista = principal.pistas.find((p) => p.tipo === 'animacion' && p.id === clip);
    casi(pista.desde_s, L, FPS, 'inicio de la animación');
    const corte = traza.resumen.cortes.find((x) => x.cliente === 'principal' && x.tipo === 'estado' && x.pista === 'exit');
    assert.ok(corte, JSON.stringify(traza.resumen.cortes));
    casi(corte.hasta_s - pista.desde_s, 4.15, 2 * FPS, 'salida del estado');
    const clipMargen = traza.resumen.margenes_corte.find((x) => x.cliente === 'principal' && x.contra === 'clip' && x.id === clip);
    assert.ok(clipMargen, JSON.stringify(traza.resumen.margenes_corte));
    assert.equal(clipMargen.corte_s, 4.15);
    assert.equal(clipMargen.duracion_s, 4);
    casi(clipMargen.margen_s, 0.15, 1e-6);
    casi(clipMargen.fin_s - pista.desde_s, 4, FPS);
    const sonMargen = traza.resumen.margenes_corte.find((x) => x.cliente === 'principal' && x.contra === 'sonido' && x.id === id);
    assert.ok(sonMargen, 'el fin real del .ogg también queda 0,15 s antes del corte');
    casi(sonMargen.margen_s, 0.15, 0.02);

    // espectador tardío: su animación, la propiedad vigente y la cámara reenviada arrancan juntas en t = 2,0
    const tarde = traza.clientes.find((c) => c.nombre === 'tarde');
    const pistaTarde = tarde.pistas.find((p) => p.tipo === 'animacion' && p.id === clip);
    assert.ok(pistaTarde, 'el tardío también reproduce la salida');
    casi(pistaTarde.desde_s, 2.0, FPS, 'inicio del tardío');
    const camara = tarde.eventos.find((e) => e.tipo === 'camara');
    casi(camara.t_s, 2.0, FPS);
    assert.equal(tarde.eventos.filter((e) => e.tipo === 'camara').length, 1, 'solo la cámara posterior a su entrada');
    assert.ok(muestras(tarde, 'q.life_time')[0][1] < 2 * FPS, 'q.life_time se reinicia al entrar');
    casi(pistaTarde.desde_s, camara.t_s, FPS, 'animación y cámara juntas');

    // el reinicio de la propiedad al final de la secuencia (5,0 s en el servidor) corta al tardío a mitad de su animación,
    // cuando la cámara reenviada ya arrancó de cero: no llega al final de su clip (2,0 + 4,0 s)
    const corteTarde = traza.resumen.cortes.find((x) => x.cliente === 'tarde' && x.pista === clip);
    assert.ok(corteTarde, JSON.stringify(traza.resumen.cortes));
    casi(corteTarde.hasta_s, RESET / 20 + L, FPS, 'corte del tardío por el reinicio de la propiedad');
    casi(pistaTarde.hasta_s, corteTarde.hasta_s, FPS);
    assert.ok(pistaTarde.hasta_s < pistaTarde.desde_s + 4 - 0.5, 'el tardío ve la animación cortada antes de su final');
    assert.ok(pistaTarde.hasta_s - pistaTarde.desde_s > 0.5, 'el tardío llegó a ver parte de la animación (a medias)');
    assert.ok(tarde.pistas.some((p) => p.tipo === 'estado' && p.id === 'idle' && Math.abs(p.desde_s - corteTarde.hasta_s) <= FPS), 'tras el corte vuelve a idle');

    if (conPng) {
      assert.equal(principal.png.length, 3);
      const [antesDelCorte, enElCorte, despues] = principal.png.map((n) => leer(dir, n));
      assert.notDeepEqual(antesDelCorte, despues, 'la pose antes y después del corte difiere');
      assert.ok(enElCorte.length > 0);
    }
  }
  if (!png) { avisoSinCliente(); }
  assert.equal(hashDir(VENUE), antes, 'el árbol de Venue no cambió');
});
