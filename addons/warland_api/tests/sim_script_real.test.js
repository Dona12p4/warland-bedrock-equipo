// Reproductor P3, Task 14: aceptación con scripts reales (solo lectura; se omite con AVISO si falta la raíz externa).
// Los escenarios se construyen aquí, en memoria, porque nombran ids de addons reales: nada de eso entra en `tools/simulador/`.
// Con WARLAND_ACEPTACION_SALIDA=<dir> las trazas JSON y los PNG se dejan allí (si no, los PNG van a un directorio temporal que se borra).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {hashArbol as hashDir} from './helpers/hash_arbol.mjs';

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const {abrirFuentes} = await imp('tools/simulador/animacion/fuentes_criaturas.mjs');
const {construirPaquete, bytesSonido} = await imp('tools/simulador/animacion/paquete.mjs');
const {ejecutarAnimacion} = await imp('tools/simulador/animacion/ejecutar.mjs');
const {duracionOgg} = await imp('tools/simulador/packs/ogg.js');
const {localizarCliente} = await imp('tools/simulador/render/cliente_vanilla.mjs');
const {REVEAL, RESET, escenarioColoso} = await imp('tests/helpers/escenario_coloso.mjs');

const VENUE_RP = rutaExterna('venue/addon/resource_packs');
const VENUE_BP = rutaExterna('venue/addon/behavior_packs');
const SERVIDOR = rutaExterna('servidor_pruebas_bedrock');
const RAS_BP = `${SERVIDOR}/behavior_packs/WARLAND_Rastreador_BP`;
const RAS_RP = `${SERVIDOR}/resource_packs/WARLAND_Rastreador_RP`;
const FPS = 1 / 60 + 1e-6;
const casi = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} no está a ±${tol} de ${b}`);

function omitir(ruta, etiqueta) {
  if (fs.existsSync(ruta)) return false;
  console.warn(`AVISO: no existe ${etiqueta} bajo la raíz externa; se omite la prueba con scripts reales`);
  return true;
}

const raices = [];
function salida(sub) {
  const base = process.env.WARLAND_ACEPTACION_SALIDA;
  const d = base ? path.join(base, sub) : fs.mkdtempSync(path.join(os.tmpdir(), 'script-real-'));
  fs.mkdirSync(d, {recursive: true});
  if (!base) raices.push(d);
  return d;
}
test.after(() => { for (const d of raices) fs.rmSync(d, {recursive: true, force: true}); });
const guardar = (sub, nombre, traza) => {
  if (process.env.WARLAND_ACEPTACION_SALIDA) fs.writeFileSync(path.join(salida(sub), nombre), JSON.stringify(traza, null, 1));
};
const hayCliente = () => localizarCliente().disponible;
const marcasDe = (traza, tipo, jugador) => traza.script.marcas.filter((m) => m.tipo === tipo && (jugador === undefined || m.jugador === jugador));
const cliente = (traza, nombre) => traza.clientes.find((c) => c.nombre === nombre);

// ---------------------------------------------------------------------------------------------------------------------
// Venue (spec §11.2) con `ColossusExit.js` SIN MODIFICAR.
//
// Camino usado: LLAMADA DIRECTA (alternativa documentada), no el flujo real. El flujo real (`scriptevent` de operador →
// `startColossus` → combate hasta `beginEnd`) se probó y no llega a la animación sin APIs que no son de animación: se para
// primero en `Player.playerPermissionLevel`/`commandPermissionLevel` (comprobación de operador; test de abajo) y, ya
// concedido eso, `startColossus` busca un sitio con `Dimension.getTopmostBlock` (550 llamadas en 30 ticks) y `heightRange`,
// coloca y limpia bloques, usa `tickingAreaManager`, el bucle de combate necesita salud/daño/`getViewDirection`, y los
// 13 módulos del addon que cargan con `main.js` exigen `Player.getComponent('minecraft:equippable')` (≈ 250 lecturas por
// tick de arranque) y `Player.selectedSlotIndex`/`bag.getSlot` (errores del script, no solo avisos). La llamada llama a lo
// mismo que `beginEnd` y el `runInterval` de Colossi.js (`beginColossusExit` una vez y `tickColossusExit` cada tick), con
// la entrada acotada a `bedrock/ColossusExit.js` para no cargar el resto del addon.
// ---------------------------------------------------------------------------------------------------------------------
test('Venue: el flujo real (scriptevent de operador) se detiene en la comprobación de operador del script, sin marcas de animación', {skip: omitir(VENUE_BP, 'venue/addon/behavior_packs')}, async () => {
  const antes = hashDir(path.dirname(VENUE_BP));
  const f = abrirFuentes({registro: false, packs: [VENUE_RP]});
  const esc = {nombre: 'coloso_flujo_real', animacion: {
    criatura: {id: 'warland_meteor:geode_colossus'}, hastaTick: 30,
    script: {
      origen: {pack: VENUE_BP},
      mundo: {jugadores: [{id: 'j1', nombre: 'Op', posicion: [0, 64, 0]}], entidades: [{id: 'c1', tipo: 'warland_meteor:geode_colossus', posicion: [0, 64, 10], observada: true, aparece: false}]},
      acciones: [{tick: 2, tipo: 'scriptevent', id: 'warland:spawn_geode_exceptional', mensaje: '', jugador: 'j1'}],
      ticks: 30, observa: 'j1', limite_ms: 60000,
    },
  }};
  const {traza} = await ejecutarAnimacion({escenario: esc, fuentes: f, png: false, entornoScript: {confiarOrigen: true}});
  assert.ok(marcasDe(traza, 'scriptevent').length === 1, 'el scriptevent se entregó al módulo de colosos');
  assert.equal(marcasDe(traza, 'propiedad_override').length, 0, 'no se llegó a ninguna animación');
  assert.equal(marcasDe(traza, 'camara').length, 0);
  assert.ok(traza.avisos.some((a) => a.includes('Player.playerPermissionLevel')), `avisos: ${traza.avisos.slice(0, 8).join(' | ')}`);
  assert.ok(traza.avisos.some((a) => a.includes('Player.getComponent(minecraft:equippable)')), 'el resto del addon pide más API que no es de animación');
  assert.equal(hashDir(path.dirname(VENUE_BP)), antes, 'el árbol de Venue no cambió');
});

test('Venue: ColossusExit sin modificar, marcas reales, desfases por latencia, corte de 4,15 s y espectador tardío', {skip: omitir(VENUE_BP, 'venue/addon/behavior_packs') || omitir(VENUE_RP, 'venue/addon/resource_packs'), timeout: 240_000}, async () => {
  const antes = hashDir(path.dirname(VENUE_BP));
  const f = abrirFuentes({registro: false, packs: [VENUE_RP]});
  const paquete = construirPaquete(f, 'warland_meteor:geode_colossus');
  assert.ok(paquete.duracionesFijas.some((d) => d.valor === 4.15), `duracionesFijas: ${JSON.stringify(paquete.duracionesFijas)}`);
  const clip = Object.keys(paquete.animaciones).find((id) => /(^|\.)exit_[a-z_]*colossus$/i.test(id));
  assert.ok(clip, `animación de salida entre ${Object.keys(paquete.animaciones).join(', ')}`);
  const segmento = clip.slice(clip.lastIndexOf('.') + 1).toLowerCase();
  const definiciones = JSON.parse(fs.readFileSync(path.join(VENUE_RP, 'sounds/sound_definitions.json'), 'utf8')).sound_definitions;
  const idSonido = Object.keys(definiciones).find((k) => k.slice(k.lastIndexOf('.') + 1).toLowerCase() === segmento);
  assert.ok(idSonido, `sonido '${segmento}' en sound_definitions`);
  casi(duracionOgg(bytesSonido(f, idSonido, 0)).segundos, 4, 0.02, 'duración real del .ogg');

  const png = hayCliente();
  const dir = salida('coloso_real');
  if (!png) console.warn('AVISO: sin cliente vanilla; se omite la comprobación de los PNG (solo se comprueba la traza)');

  for (const latencia of [100, 200, 300]) {
    const L = latencia / 1000;
    const conPng = png && latencia !== 200;
    const cuando = [L + 4.15 - 0.1, L + 4.15, L + 4.15 + 0.1];
    const run = (manual, extra) => ejecutarAnimacion({escenario: escenarioColoso({latencia, manual, nombre: `coloso_real_${manual ? 'tarde_' : ''}${latencia}`, ...extra}), fuentes: f, paquete, dirSalida: dir, png: !!extra?.capturas, entornoScript: {confiarOrigen: true}});

    // --- A. marcas reales sin línea a mano ---
    const {traza} = await run(false, conPng ? {capturas: cuando.map((t_s) => ({cliente: 'j1', t_s}))} : undefined);
    guardar('trazas', `coloso_real_${latencia}.json`, traza);
    assert.deepEqual(traza.errores, [], `latencia ${latencia}`);
    assert.ok(traza.avisos.some((a) => a.startsWith('no simulado:')), 'lo que no se simula está en avisos');

    // marcas de j1: override de la propiedad de revelado, cámara en el mismo tick y sonido un tick después (system.run del script)
    const ov = marcasDe(traza, 'propiedad_override', 'j1');
    assert.equal(ov.length, 1);
    assert.equal(ov[0].clave, REVEAL); assert.equal(ov[0].valor, 2); assert.equal(ov[0].tick, 0); assert.equal(ov[0].convertida, true);
    const cam0 = marcasDe(traza, 'camara', 'j1').filter((m) => m.accion === 'set');
    assert.equal(cam0[0].tick, ov[0].tick, 'la cámara arranca en el mismo tick que el override');
    assert.ok(cam0.length > 5, 'el script actualiza la cámara cada 2 ticks');
    const son = marcasDe(traza, 'sonido', 'j1');
    assert.equal(son.length, 1);
    assert.equal(son[0].id, idSonido); assert.equal(son[0].tick, ov[0].tick + 1, 'el sonido se programa un tick después del override');

    // Desfase: el sonido sale UN TICK DESPUÉS del override y la propiedad tarda `latencia` en llegar al cliente, así que el
    // sonido se oye `latencia - 0,05 s` ANTES de la animación (la línea escrita a mano del Plan 2 sale a `latencia`, con el sonido a t=0).
    // Esto es lo que hace el script real; no se fuerza a igualar.
    const d1 = traza.resumen.desfases.find((x) => x.cliente === 'j1' && x.animacion === clip);
    assert.ok(d1, JSON.stringify(traza.resumen.desfases));
    casi(d1.desfase_s, L - 0.05, FPS, `desfase sonido/animación con ${latencia} ms`);
    // cámara contra animación: la cámara no pasa por la latencia de propiedades
    const j1 = cliente(traza, 'j1');
    const pista = j1.pistas.find((p) => p.tipo === 'animacion' && p.id === clip);
    casi(pista.desde_s, L, FPS, 'inicio de la animación en j1');
    const camara = j1.eventos.find((e) => e.tipo === 'camara');
    casi(camara.t_s, 0, FPS, 'la cámara llega sin latencia de propiedades');
    casi(pista.desde_s - camara.t_s, L, FPS, 'desfase cámara/animación');

    // corte de 4,15 s contra el final del clip (4,0 s) y del sonido (4,0 s)
    const corte = traza.resumen.cortes.find((x) => x.cliente === 'j1' && x.tipo === 'estado' && x.pista === 'exit');
    assert.ok(corte, JSON.stringify(traza.resumen.cortes));
    casi(corte.hasta_s - pista.desde_s, 4.15, 2 * FPS, 'salida del estado');
    const mc = traza.resumen.margenes_corte.find((x) => x.cliente === 'j1' && x.contra === 'clip' && x.id === clip);
    assert.ok(mc, JSON.stringify(traza.resumen.margenes_corte));
    assert.equal(mc.corte_s, 4.15); assert.equal(mc.duracion_s, 4); casi(mc.margen_s, 0.15, 1e-6);
    casi(mc.fin_s - pista.desde_s, 4, FPS);
    const ms = traza.resumen.margenes_corte.find((x) => x.cliente === 'j1' && x.contra === 'sonido' && x.id === idSonido);
    assert.ok(ms, 'el fin real del .ogg también queda 0,15 s antes del corte');
    casi(ms.margen_s, 0.15, 0.02);

    // j2 entra en el tick 8 (dentro de los 16 ticks de reintento): el script le abre su propia escena completa
    const ov2 = marcasDe(traza, 'propiedad_override', 'j2');
    assert.equal(ov2.length, 1); assert.equal(ov2[0].tick, 8);
    assert.equal(marcasDe(traza, 'sonido', 'j2')[0].tick, 9);
    const j2 = cliente(traza, 'j2');
    const pista2 = j2.pistas.find((p) => p.tipo === 'animacion' && p.id === clip);
    casi(pista2.desde_s, 8 / 20 + L, FPS, 'la animación de j2 arranca a su tick + latencia');
    casi(pista2.hasta_s - pista2.desde_s, 4.15, 2 * FPS, 'j2 ve la animación entera');
    const d2 = traza.resumen.desfases.find((x) => x.cliente === 'j2' && x.animacion === clip);
    casi(d2.desfase_s, L - 0.05, FPS, 'mismo desfase en j2');

    // Hallazgo: el espectador que entra después de los 16 ticks NO recibe ninguna marca del script (el override es por jugador).
    assert.equal(traza.script.marcas.filter((m) => m.jugador === 'tarde' && ['propiedad_override', 'sonido', 'camara'].includes(m.tipo)).length, 0);
    assert.equal(cliente(traza, 'tarde').pistas.some((p) => p.tipo === 'animacion' && p.id === clip), false, 'sin línea a mano, el tardío no ve la salida');

    // --- B. espectador tardío "a medias": marcas reales + línea a mano (propiedad global y cámara reenviada) ---
    const t2 = (await run(true)).traza;
    guardar('trazas', `coloso_real_tarde_${latencia}.json`, t2);
    assert.deepEqual(t2.errores, [], `latencia ${latencia} (tardío)`);
    const tarde = cliente(t2, 'tarde');
    const pt = tarde.pistas.find((p) => p.tipo === 'animacion' && p.id === clip);
    assert.ok(pt, 'el tardío reproduce la salida con la propiedad global');
    casi(pt.desde_s, 2.0, FPS, 'inicio del tardío (su tick de entrada)');
    const camT = tarde.eventos.find((e) => e.tipo === 'camara');
    casi(camT.t_s, 2.0, FPS); casi(pt.desde_s, camT.t_s, FPS, 'animación y cámara reenviada arrancan juntas');
    const ct = t2.resumen.cortes.find((x) => x.cliente === 'tarde' && x.pista === clip);
    assert.ok(ct, JSON.stringify(t2.resumen.cortes));
    casi(ct.hasta_s, RESET / 20 + L, FPS, 'corte del tardío por el reinicio de la propiedad');
    assert.ok(pt.hasta_s - pt.desde_s < 4 - 0.5 && pt.hasta_s - pt.desde_s > 0.5, `el tardío ve ${pt.hasta_s - pt.desde_s} s de un clip de 4,0 s`);
    casi(pt.hasta_s - pt.desde_s, RESET / 20 + L - 2.0, 2 * FPS, 'animación cortada a mitad');
    // la línea a mano no estropea a los observadores del script
    casi(cliente(t2, 'j1').pistas.find((p) => p.tipo === 'animacion' && p.id === clip).desde_s, L, FPS, 'j1 sigue a `latencia` tras su marca real');
  }
  assert.equal(hashDir(path.dirname(VENUE_BP)), antes, 'el árbol de Venue no cambió');
});

// ---------------------------------------------------------------------------------------------------------------------
// Mob del equipo: Rastreador. `entityHurt` → `setProperty('warland:hurt', true)` y `system.runTimeout(…, 11)` → false.
// ---------------------------------------------------------------------------------------------------------------------
test('Rastreador (equipo): herir en el tick 20 pone warland:hurt a true y lo quita a los 11 ticks; la animación de herido sigue al cliente con latencia', {skip: omitir(RAS_BP, 'servidor_pruebas_bedrock/behavior_packs/WARLAND_Rastreador_BP') || omitir(RAS_RP, 'servidor_pruebas_bedrock/resource_packs/WARLAND_Rastreador_RP'), timeout: 120_000}, async () => {
  const antesBp = hashDir(RAS_BP), antesRp = hashDir(RAS_RP);
  const f = abrirFuentes({registro: false, packs: [RAS_RP]});
  const escenario = (latencia, capturas) => ({nombre: `rastreador_${latencia}`, animacion: {
    criatura: {id: 'warland:rastreador_prototype'},
    supuestos: {latencia_propiedades_ms: latencia}, ...(capturas ? {capturas} : {}),
    script: {
      origen: {pack: RAS_BP},
      mundo: {jugadores: [{id: 'j1', nombre: 'Ana', posicion: [0, 64, 0]}],
        entidades: [{id: 'r1', tipo: 'warland:rastreador_prototype', posicion: [3, 64, 0], observada: true, aparece: true}]},
      acciones: [{tick: 0, tipo: 'aparecer', entidad: 'r1'}, {tick: 20, tipo: 'herir', entidad: 'r1', danio: 2, atacante: {$jugador: 'j1'}}],
      ticks: 80, observa: 'j1', limite_ms: 30000,
    },
  }});
  const png = hayCliente();
  const dir = salida('rastreador');
  const instantes = [];
  for (const latencia of [100, 200, 300]) {
    const L = latencia / 1000;
    const conPng = png && latencia === 200;
    const {traza} = await ejecutarAnimacion({escenario: escenario(latencia, conPng ? [{t_s: 0.5}, {t_s: 1 + L + 0.2}, {t_s: 2.5}] : undefined), fuentes: f, dirSalida: dir, png: conPng, entornoScript: {confiarOrigen: true}});
    guardar('trazas', `rastreador_${latencia}.json`, traza);
    assert.deepEqual(traza.errores, [], `latencia ${latencia}`);
    const props = marcasDe(traza, 'propiedad').filter((m) => m.clave === 'warland:hurt');
    assert.deepEqual(props.map((m) => [m.tick, m.valor]), [[20, true], [31, false]]);
    assert.ok(props.every((m) => m.convertida === true));
    // la suscripción real y el evento de entidad del BP: grupos de componentes de `entity_spawned` y `enable_retaliation`
    assert.ok(traza.script.marcas.some((m) => m.tipo === 'evento' && m.evento === 'warland:enable_retaliation'), 'triggerEvent del script');
    assert.ok(traza.script.marcas.some((m) => m.tipo === 'grupo_componentes' && (m.grupos ?? []).includes('warland:retaliation')), 'el evento del JSON de entidad añadió su grupo');

    // cliente: la propiedad llega a 20 ticks + latencia, el controlador entra en `hurt` y vuelve a idle a 31 ticks + latencia
    const cl = cliente(traza, 'j1');
    const evs = cl.eventos.filter((e) => e.tipo === 'propiedad' && e.clave === 'warland:hurt');
    assert.equal(evs.length, 2);
    casi(evs[0].t_s, 20 / 20 + L, FPS); assert.equal(evs[0].valor, true);
    casi(evs[1].t_s, 31 / 20 + L, FPS); assert.equal(evs[1].valor, false);
    const hurt = cl.pistas.find((p) => p.tipo === 'estado' && p.id === 'hurt');
    assert.ok(hurt, `el controlador sí liga un estado 'hurt' a la propiedad; pistas: ${cl.pistas.map((p) => p.id).join(', ')}`);
    casi(hurt.desde_s, 20 / 20 + L, FPS, 'estado hurt a 20 ticks + latencia');
    const anim = cl.pistas.find((p) => p.tipo === 'animacion' && /\.hurt$/.test(p.id));
    assert.ok(anim, 'animación de herido');
    casi(anim.desde_s, 20 / 20 + L, FPS);
    casi(anim.hasta_s, 31 / 20 + L, FPS, 'la pista se corta cuando llega el false');
    instantes.push({marcas: props.map((m) => m.tick), desde: anim.desde_s, hasta: anim.hasta_s, latencia});
    if (conPng) assert.equal(cl.png.length, 3);
  }
  // el cambio de latencia mueve el cliente y no las marcas
  assert.ok(instantes.every((i) => JSON.stringify(i.marcas) === '[20,31]'));
  casi(instantes[2].desde - instantes[0].desde, 0.2, FPS);
  casi(instantes[2].hasta - instantes[0].hasta, 0.2, FPS);
  if (!png) console.warn('AVISO: sin cliente vanilla; se omite la comprobación de los PNG (solo se comprueba la traza)');
  assert.equal(hashDir(RAS_BP), antesBp, 'el BP del Rastreador no cambió');
  assert.equal(hashDir(RAS_RP), antesRp, 'el RP del Rastreador no cambió');
});
