// Reproductor P3, Task 8: inventario de humo. Carga cada BP con JavaScript del servidor de pruebas (solo lectura, descubiertos
// por glob), emite startup y worldLoad y lista lo que el simulador no tiene. Los huecos de API no hacen fallar la prueba.
// Con WARLAND_INVENTARIO_SALIDA=<dir> el inventario también se escribe allí (fuera del repositorio).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {hashArbol} from './helpers/hash_arbol.mjs';

// El nombre de usuario real de quien ejecuta las pruebas, para comprobar que no se cuela en el inventario.
const USUARIO = os.userInfo().username;
const contieneUsuario = (t) => USUARIO.length >= 3 && t.includes(USUARIO);

const imp = (r) => import(pathToFileURL(path.resolve(r)).href);
const {rutaExterna} = await imp('tools/simulador/rutas.mjs');
const {correrScript} = await imp('tools/simulador/animacion/corredor_scripts.mjs');

const RAIZ = process.env.WARLAND_EXTERNAL_ROOT ? rutaExterna('servidor_pruebas_bedrock/behavior_packs') : '';
const hay = RAIZ && fs.existsSync(RAIZ);
if (!hay) console.warn('AVISO: sin WARLAND_EXTERNAL_ROOT válida (servidor_pruebas_bedrock/behavior_packs); se omite el inventario de humo');

const LIMITE_PAQUETE_MS = 20_000;
const LIMITE_TOTAL_MS = 5 * 60_000;
const LIMITE_RSS_MB = 400;
const RUTA_O_USUARIO = /(^|[\s"'(]|file:\/\/)\/(home|var|tmp|Users|root|usr|etc|opt|run|mnt)\//i;

const tieneScript = (dir) => {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    return (m.modules ?? []).some((x) => x?.type === 'script');
  } catch { return false; }
};

/** Pico de RSS (MB) de los hijos del corredor mientras dura `promesa`, leído de /proc (VmHWM). Aproximado: muestrea cada 20 ms. */
async function conPicoRss(promesa) {
  let pico = 0;
  const muestrear = () => {
    let pids = [];
    try { pids = fs.readdirSync('/proc').filter((n) => /^\d+$/.test(n)); } catch { return; }
    for (const pid of pids) {
      try {
        if (!fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('script_hijo.mjs')) continue;
        const m = /VmHWM:\s+(\d+) kB/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'));
        if (m) pico = Math.max(pico, Number(m[1]) / 1024);
      } catch { /* el proceso terminó */ }
    }
  };
  const t = setInterval(muestrear, 20);
  try { return {valor: await promesa, pico_rss_mb: 0, leer: () => pico}; } finally { clearInterval(t); }
}

const claveAviso = (a) => a.replace(/\s*\(×\d+(, en [^)]*)?\)\s*$/, '').trim();
const cuentaAviso = (a) => Number(/\(×(\d+)/.exec(a)?.[1] ?? 1);

test('inventario de humo de los BP del servidor de pruebas', {skip: !hay, timeout: LIMITE_TOTAL_MS + 60_000}, async () => {
  const antes = hashArbol(RAIZ);
  const paquetes = fs.readdirSync(RAIZ, {withFileTypes: true})
    .filter((e) => e.isDirectory() && /_BP$/.test(e.name) && tieneScript(path.join(RAIZ, e.name)))
    .map((e) => e.name).sort();
  assert.ok(paquetes.length > 0, 'no se encontró ningún BP con script');

  const inicio = Date.now();
  const inventario = [];
  for (const nombre of paquetes) {
    assert.ok(Date.now() - inicio < LIMITE_TOTAL_MS, 'se pasó la cota total de 5 minutos');
    const t0 = Date.now();
    const script = {
      origen: {pack: path.join(RAIZ, nombre)},
      mundo: {jugadores: [{id: 'j1', nombre: 'Jugador', posicion: [0, 64, 0]}],
        entidades: [{id: 'e0', tipo: 'x:vacio', posicion: [0, 64, 0], observada: true, aparece: true}]}, // marcador que nunca aparece: el bloque exige una observada
      acciones: [], ticks: 5, observa: 'j1',
    };
    let r;
    const seguimiento = conPicoRss(correrScript({script, limite_ms: LIMITE_PAQUETE_MS}));
    try { r = (await seguimiento).valor; } catch (e) { assert.fail(`${nombre}: el corredor lanzó en lugar de devolver un resultado: ${e.message}`); }
    const pico = (await seguimiento).leer();
    assert.ok(r && Array.isArray(r.errores) && Array.isArray(r.avisos), `${nombre}: sin ResultadoScript`);
    const comandos = r.marcas.filter((m) => m.tipo === 'comando_no_simulado');
    inventario.push({
      pack: nombre, cargo: r.errores.length === 0, errores: r.errores,
      avisos: r.avisos.filter((a) => !/^(Date\.now|Math\.random)/.test(a)),
      comandos_no_simulados: comandos.map((m) => `${m.comando.split(/\s+/)[0]}: ${m.motivo}`),
      marcas: r.marcas.length, pico_rss_mb: Math.round(pico), ms: Date.now() - t0,
    });
  }

  assert.equal(hashArbol(RAIZ), antes, 'el árbol de los behavior packs del servidor cambió');
  for (const p of inventario) {
    assert.ok(p.pico_rss_mb <= LIMITE_RSS_MB, `${p.pack}: pico de RSS ${p.pico_rss_mb} MB > ${LIMITE_RSS_MB}`);
    const texto = JSON.stringify(p);
    assert.ok(!RUTA_O_USUARIO.test(texto.replace(/\\\//g, '/')) && !contieneUsuario(texto) && !/\/home\//.test(texto), `${p.pack}: el inventario contiene una ruta absoluta o un usuario`);
  }

  // Agregado: API o comando -> nº de paquetes que lo tocan.
  const porApi = new Map();
  for (const p of inventario) {
    const vistos = new Set();
    for (const a of p.avisos) {
      const k = claveAviso(a);
      if (vistos.has(k)) continue;
      vistos.add(k);
      const f = porApi.get(k) ?? {paquetes: 0, llamadas: 0};
      f.paquetes++; f.llamadas += cuentaAviso(a); porApi.set(k, f);
    }
    for (const e of p.errores) { // un `import` con nombre ausente solo revela el primero de cada paquete
      const m = /does not provide an export named '([^']+)'/.exec(e);
      if (!m) continue;
      const f = porApi.get(`export ausente: ${m[1]}`) ?? {paquetes: 0, llamadas: 0};
      f.paquetes++; porApi.set(`export ausente: ${m[1]}`, f);
    }
    for (const c of new Set(p.comandos_no_simulados)) {
      if (p.avisos.some((a) => a.startsWith(`comando no simulado: ${c.split(':')[0]}`))) continue; // ya contado como aviso
      const k = `comando ${c}`;
      const f = porApi.get(k) ?? {paquetes: 0, llamadas: 0};
      f.paquetes++; porApi.set(k, f);
    }
  }
  const top = [...porApi.entries()].sort((a, b) => b[1].paquetes - a[1].paquetes || b[1].llamadas - a[1].llamadas || (a[0] < b[0] ? -1 : 1));
  const salida = {paquetes: inventario.length, cargan: inventario.filter((p) => p.cargo).length, inventario,
    agregado: top.map(([api, f]) => ({api, paquetes: f.paquetes, llamadas: f.llamadas}))};
  const json = JSON.stringify(salida, null, 2);
  assert.ok(!RUTA_O_USUARIO.test(json) && !contieneUsuario(json), 'el inventario agregado contiene una ruta o un usuario');
  console.log(json);
  console.log(`Resumen: ${salida.paquetes} paquetes, ${salida.cargan} cargan. Top 15 no simulado:\n` +
    top.slice(0, 15).map(([api, f]) => `  ${f.paquetes} paq. ×${f.llamadas}  ${api}`).join('\n'));
  if (process.env.WARLAND_INVENTARIO_SALIDA) {
    fs.mkdirSync(process.env.WARLAND_INVENTARIO_SALIDA, {recursive: true});
    fs.writeFileSync(path.join(process.env.WARLAND_INVENTARIO_SALIDA, 'inventario.json'), json);
  }
});
