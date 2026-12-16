// CLI del simulador: node tools/simulador/cli.mjs <escenario> [--headless] [--no-abrir] [--puerto N] [--escenarios <dir>]
import path from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

function uso(disponibles, motivo) {
  const lineas = [];
  if (motivo) lineas.push(motivo);
  lineas.push('Uso: npm run simular -- <escenario> [--headless] [--no-abrir] [--puerto N] [--escenarios <dir>]');
  lineas.push('     npm run simular -- --nuevo <addon>/<interfaz> [--destino <dir>] [--escenarios <dir>] [--headless]');
  lineas.push(`Escenarios disponibles: ${disponibles.length ? disponibles.join(', ') : '(ninguno)'}`);
  process.stderr.write(`${lineas.join('\n')}\n`);
}

function parsear(argv) {
  const opts = {nombre: undefined, headless: false, noAbrir: false, puerto: 0, dir: undefined, nuevo: undefined, destino: undefined};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--headless') opts.headless = true;
    else if (a === '--no-abrir') opts.noAbrir = true;
    else if (a === '--puerto') {
      const v = Number(argv[++i]);
      if (!Number.isInteger(v) || v < 0 || v > 65535) throw new Error('--puerto necesita un entero entre 0 y 65535');
      opts.puerto = v;
    } else if (a === '--nuevo') {
      opts.nuevo = argv[++i];
      if (!opts.nuevo || opts.nuevo.startsWith('--')) throw new Error('--nuevo necesita <addon>/<interfaz>');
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
  if (opts.destino !== undefined && opts.nuevo === undefined) throw new Error('--destino solo vale con --nuevo');
  return opts;
}

async function main(argv) {
  await import('./node_registro.mjs');
  const {cargarEscenario, listarEscenarios} = await import('./escenario.mjs');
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
  const disponibles = listarEscenarios(dir ? {dir} : {});
  if (!opts.nombre) { uso(disponibles); return 1; }
  if (!disponibles.includes(opts.nombre)) { uso(disponibles, `Escenario "${opts.nombre}" no existe.`); return 1; }

  if (opts.headless) {
    const r = spawnSync(process.execPath, ['--import', path.join(AQUI, 'node_registro.mjs'), path.join(AQUI, 'headless.mjs'), ...(dir ? ['--escenarios', dir] : []), opts.nombre], {stdio: 'inherit'});
    return r.status ?? 1;
  }
  let escenario;
  try { escenario = await cargarEscenario(opts.nombre, dir ? {dir} : {}); } catch (e) { process.stderr.write(`${e.message}\n`); return 1; }
  const {crearServidor} = await import('./servidor.mjs');
  const srv = await crearServidor({escenario, puerto: opts.puerto});
  process.stdout.write(`Simulador de "${escenario.nombre}" en ${srv.url}\n(Ctrl+C para salir)\n`);
  if (!opts.noAbrir) {
    try {
      const hijo = spawn('xdg-open', [srv.url], {stdio: 'ignore', detached: true});
      hijo.on('error', () => {}); // sin xdg-open: basta con la URL impresa
      hijo.unref();
    } catch { /* sin xdg-open */ }
  }
  process.on('SIGINT', () => { srv.cerrar().then(() => process.exit(0)); });
  return undefined;
}

const codigo = await main(process.argv.slice(2));
if (codigo !== undefined) process.exit(codigo);
