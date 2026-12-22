// CLI del simulador: node tools/simulador/cli.mjs <escenario> [--headless] [--no-abrir] [--puerto N] [--escenarios <dir>]
import fs from 'node:fs';
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

function uso(disponibles, motivo) {
  const lineas = [];
  if (motivo) lineas.push(motivo);
  lineas.push('Uso: npm run simular -- <escenario> [--headless] [--no-abrir] [--puerto N] [--escenarios <dir>] [--mundo <dir>] [--pack <dir>]...');
  lineas.push('     npm run simular -- --nuevo <addon>/<interfaz> [--destino <dir>] [--escenarios <dir>] [--headless]');
  lineas.push('     npm run simular -- --relleno <addon>/<interfaz> [--escenarios <dir>] [--headless]');
  lineas.push('     npm run simular -- --listar [--escenarios <dir>]');
  lineas.push(`Escenarios disponibles: ${disponibles.length ? disponibles.join(', ') : '(ninguno)'}`);
  process.stderr.write(`${lineas.join('\n')}\n`);
}

function parsear(argv) {
  const opts = {nombre: undefined, headless: false, noAbrir: false, puerto: 0, mundo: undefined, packs: [], dir: undefined, nuevo: undefined, destino: undefined, relleno: undefined, listar: false};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--headless') opts.headless = true;
    else if (a === '--listar') opts.listar = true;
    else if (a === '--no-abrir') opts.noAbrir = true;
    else if (a === '--mundo') {
      opts.mundo = argv[++i];
      if (!opts.mundo || opts.mundo.startsWith('--')) throw new Error('--mundo necesita un directorio');
    } else if (a === '--pack') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--pack necesita un directorio');
      opts.packs.push(v);
    } else if (a === '--puerto') {
      const v = Number(argv[++i]);
      if (!Number.isInteger(v) || v < 0 || v > 65535) throw new Error('--puerto necesita un entero entre 0 y 65535');
      opts.puerto = v;
    } else if (a === '--nuevo') {
      opts.nuevo = argv[++i];
      if (!opts.nuevo || opts.nuevo.startsWith('--')) throw new Error('--nuevo necesita <addon>/<interfaz>');
    } else if (a === '--relleno') {
      opts.relleno = argv[++i];
      if (!opts.relleno || opts.relleno.startsWith('--')) throw new Error('--relleno necesita <addon>/<interfaz>');
    } else if (a === '--destino') {
      opts.destino = argv[++i];
      if (!opts.destino) throw new Error('--destino necesita un directorio');
    } else if (a === '--escenarios') {
      opts.dir = argv[++i];
      if (!opts.dir) throw new Error('--escenarios necesita un directorio');
    } else if (a.startsWith('--')) throw new Error(`argumento desconocido: ${a}`);
    else if (opts.nombre === undefined) opts.nombre = a;
    else throw new Error(`sobra el argumento: ${a}`);
  }
  if (opts.nuevo !== undefined && opts.nombre !== undefined) throw new Error('--nuevo no se combina con un <escenario>');
  if (opts.relleno !== undefined && (opts.nombre !== undefined || opts.nuevo !== undefined)) throw new Error('--relleno no se combina con un <escenario> ni con --nuevo');
  if (opts.listar && (opts.nombre !== undefined || opts.nuevo !== undefined || opts.relleno !== undefined || opts.headless || opts.noAbrir)) throw new Error('--listar no se combina con otros argumentos (salvo --escenarios)');
  const conFuentes = opts.mundo !== undefined || opts.packs.length > 0;
  if (conFuentes && (opts.nuevo !== undefined || opts.relleno !== undefined || opts.listar || opts.headless)) throw new Error('--mundo y --pack solo valen con <escenario> en el simulador de la página (no con --nuevo, --relleno, --listar ni --headless)');
  if (opts.destino !== undefined && opts.nuevo === undefined) throw new Error('--destino solo vale con --nuevo');
  return opts;
}

async function main(argv) {
  await import('./node_registro.mjs');
  const {listarEscenarios} = await import('./escenario.mjs');
  let opts;
  try { opts = parsear(argv); } catch (e) { uso(listarEscenarios(), e.message); return 1; }
  let dir = opts.dir ? path.resolve(opts.dir) : undefined;
  if (opts.nuevo !== undefined) {
    try {
      const {crearMenuNuevo} = await import('./nuevo.mjs');
      const {overridesDelEntorno} = await import('./render/recursos.mjs');
      const r = crearMenuNuevo({objetivo: opts.nuevo, destino: opts.destino, dirEscenarios: opts.dir, overrides: overridesDelEntorno() ?? {}});
      // Por stderr: stdout queda limpio para la traza JSON de --headless.
      process.stderr.write(`Menú nuevo "${r.nombre}" creado:\n${r.archivos.map((f) => `  ${f}`).join('\n')}\n`);
      opts.nombre = r.nombre;
      dir = path.dirname(r.escenario);
    } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  }
  if (opts.listar) {
    try {
      const {catalogo} = await import('./catalogo_escenarios.mjs');
      process.stdout.write(`${JSON.stringify(await catalogo(dir ? {dir} : {}), null, 2)}\n`);
      return 0;
    } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  }
  if (opts.relleno !== undefined) {
    try {
      const partes = opts.relleno.split('/');
      if (partes.length !== 2) throw new Error(`--relleno espera <addon>/<interfaz> (recibido ${JSON.stringify(opts.relleno)})`);
      const {crearEscenarioRelleno} = await import('./relleno.mjs');
      const {overridesDelEntorno} = await import('./render/recursos.mjs');
      const r = crearEscenarioRelleno({addonId: partes[0], interfaceId: partes[1], dirEscenarios: opts.dir, overrides: overridesDelEntorno() ?? {}});
      process.stderr.write(`Escenario de relleno "${r.nombre}" creado:\n  ${r.escenario}\n`);
      opts.nombre = r.nombre;
      dir = path.dirname(r.escenario);
    } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  }
  const disponibles = listarEscenarios(dir ? {dir} : {});
  if (!opts.nombre) { uso(disponibles); return 1; }
  if (!disponibles.includes(opts.nombre)) { uso(disponibles, `Escenario "${opts.nombre}" no existe.`); return 1; }

  if (opts.headless) {
    const r = spawnSync(process.execPath, ['--import', new URL('./node_registro.mjs', import.meta.url).href, path.join(AQUI, 'headless.mjs'), ...(dir ? ['--escenarios', dir] : []), opts.nombre], {stdio: 'inherit'});
    return r.status ?? 1;
  }
  const {crearLanzador} = await import('./lanzador.mjs');
  let animacion;
  if (opts.mundo !== undefined || opts.packs.length) {
    const dirs = [...opts.packs, ...(opts.mundo !== undefined ? [opts.mundo] : [])].map((d) => path.resolve(d));
    const falta = dirs.find((d) => { try { return !fs.statSync(d).isDirectory(); } catch { return true; } });
    if (falta) { process.stderr.write(`no existe el directorio: ${path.basename(falta)}\n`); return 1; }
    animacion = {...(opts.mundo !== undefined ? {mundo: path.resolve(opts.mundo)} : {}), packs: opts.packs.map((d) => path.resolve(d))};
  }
  let lanzador;
  try { lanzador = await crearLanzador({nombre: opts.nombre, dir, puerto: opts.puerto, animacion}); } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  process.stdout.write(`Simulador de "${opts.nombre}" en ${lanzador.url}\n(Ctrl+C para salir)\n`);
  if (!opts.noAbrir) {
    try {
      const hijo = spawn('xdg-open', [lanzador.url], {stdio: 'ignore', detached: true});
      hijo.on('error', () => {}); // sin xdg-open: basta con la URL impresa
      hijo.unref();
    } catch { /* sin xdg-open */ }
  }
  process.on('SIGINT', () => { lanzador.cerrar().then(() => process.exit(0), () => process.exit(1)); });
  return undefined;
}

const codigo = await main(process.argv.slice(2));
if (codigo !== undefined) process.exit(codigo);
