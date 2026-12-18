// npm run regresion -- <carpeta> [--aprobar] [--pantallas grabada,movil] [--caso nombre] [--escenarios dir]
// Un caso es hermético si tiene registro.json. Solo escribe (con --aprobar) bajo <caso>/bueno/.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {compararCaso, generarInforme, codigoDeSalida, serializarLista} from './comparar.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {entornoDelHijo} from './entorno_hijo.mjs';

const salir = (codigo, texto, destino = process.stdout) => destino.write(texto, () => process.exit(codigo));
const PANTALLAS = ['grabada', 'movil'];
const RAIZ = fileURLToPath(new URL('../../..', import.meta.url)); // el hijo resuelve ./tools/... contra su cwd
const HIJO = fileURLToPath(new URL('./hijo.mjs', import.meta.url));
const REGISTRO = fileURLToPath(new URL('../node_registro.mjs', import.meta.url));
const USO = 'uso: npm run regresion -- <carpeta> [--aprobar] [--pantallas grabada,movil] [--caso nombre] [--escenarios dir]';

function leerBueno(dir) {
  if (!fs.existsSync(dir)) return null;
  const bueno = {traza: undefined, listas: {}};
  for (const f of fs.readdirSync(dir).sort()) {
    let v;
    try { v = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; } // JSON corrupto = archivo ausente: «bueno incompleto» (se regenera con --aprobar)
    if (f === 'traza.json') bueno.traza = v;
    else if (f.endsWith('.lista.json')) bueno.listas[f.slice(0, -'.lista.json'.length)] = v;
  }
  return bueno;
}

/** Regraba dir con lo producido; devuelve el número de archivos nuevos, cambiados o eliminados. */
function aprobar(dir, {traza, listas}) {
  const quiere = new Map([['traza.json', `${JSON.stringify(traza, null, 2)}\n`], ...Object.entries(listas).map(([k, l]) => [`${k}.lista.json`, serializarLista(l)])]);
  fs.mkdirSync(dir, {recursive: true});
  let cambios = 0;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.lista.json') && !quiere.has(f)) { fs.rmSync(path.join(dir, f)); cambios++; }
  for (const [f, t] of quiere) {
    const p = path.join(dir, f);
    if (fs.existsSync(p) && fs.readFileSync(p, 'utf8') === t) continue;
    fs.writeFileSync(p, t);
    cambios++;
  }
  return cambios;
}

try {
  let carpeta; let pantallas = PANTALLAS; let caso; let escenarios; let modoAprobar = false; let perfil; let repeticiones;
  const args = process.argv.slice(2);
  const valor = (i, n) => { const v = args[i]; if (!v || v.startsWith('--')) throw new Error(`${n} necesita un valor`); return v; };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--aprobar') modoAprobar = true;
    else if (args[i] === '--perfil') perfil = path.resolve(valor(++i, '--perfil'));
    else if (args[i] === '--repeticiones') { repeticiones = args[++i]; if (repeticiones === undefined) throw new Error('--repeticiones necesita un valor'); }
    else if (args[i] === '--pantallas') pantallas = valor(++i, '--pantallas').split(',');
    else if (args[i] === '--caso') caso = valor(++i, '--caso');
    else if (args[i] === '--escenarios') escenarios = path.resolve(valor(++i, '--escenarios'));
    else if (args[i].startsWith('--')) throw new Error(`argumento desconocido: ${args[i]}\n${USO}`);
    else if (carpeta === undefined) carpeta = args[i];
    else throw new Error(`sobra el argumento: ${args[i]}`);
  }
  if (carpeta === undefined) throw new Error(USO);
  const perfilado = perfil !== undefined || repeticiones !== undefined ? await import('../perfil/comun.mjs') : null;
  const {construirPerfil} = perfilado ? await import('../perfil/perfilador.js') : {};
  const N = perfilado ? perfilado.validarOpcionesPerfil({perfil, repeticiones, aprobar: modoAprobar}) : 1;
  const malas = pantallas.filter((p) => !PANTALLAS.includes(p));
  if (malas.length) throw new Error(`pantalla desconocida: ${malas[0]} (grabada, movil)`);
  pantallas = PANTALLAS.filter((p) => pantallas.includes(p));
  if (!fs.existsSync(carpeta) || !fs.statSync(carpeta).isDirectory()) throw new Error('no existe la carpeta indicada');
  carpeta = path.resolve(carpeta);
  let casos = fs.readdirSync(carpeta, {withFileTypes: true}).filter((e) => e.isDirectory() && fs.existsSync(path.join(carpeta, e.name, 'recorrido.json'))).map((e) => e.name).sort();
  if (!casos.length) throw new Error('la carpeta no tiene casos (subcarpetas con recorrido.json)');
  if (caso !== undefined) { if (!casos.includes(caso)) throw new Error(`caso desconocido: ${caso}`); casos = [caso]; }

  if (perfil !== undefined) process.stderr.write(`perfil: ${N} repeticiones × ${casos.length} casos × ${pantallas.length} pantallas = ${N * casos.length * pantallas.length} ejecuciones\n`);
  const producidos = [];
  for (const c of casos) {
    const dirCaso = path.join(carpeta, c);
    const hermetico = fs.existsSync(path.join(dirCaso, 'registro.json'));
    const env = entornoDelHijo(process.env, hermetico);
    for (const p of pantallas) {
      const r = spawnSync(process.execPath, ['--import', REGISTRO, HIJO, dirCaso, '--pantalla', p, ...(escenarios ? ['--escenarios', escenarios] : []), ...(perfil !== undefined ? ['--perfil'] : [])],
        {encoding: 'utf8', env, cwd: RAIZ, maxBuffer: 64 * 1024 * 1024, timeout: 120000});
      if (r.status !== 0) throw new Error(`${c}: ${(r.stderr || r.error?.message || 'el hijo falló').trim()}`);
      let salida;
      try { salida = JSON.parse(r.stdout); } catch { throw new Error(`${c}: salida del hijo inválida`); }
      if (perfil !== undefined) {
        const {perfil: p1, ...actual} = salida;
        const ejecuciones = [p1.ejecucion]; const avisos = [];
        for (let k = 2; k <= N; k++) {
          const {valor, fallo} = perfilado.relanzar(['--import', REGISTRO, HIJO, dirCaso, '--pantalla', p, ...(escenarios ? ['--escenarios', escenarios] : []), '--perfil'], {env, cwd: RAIZ});
          if (fallo) { avisos.push(`repetición ${k}: falló (${fallo})`); continue; }
          ejecuciones.push(valor.perfil.ejecucion);
          if (JSON.stringify({traza: valor.traza, listas: valor.listas}) !== JSON.stringify(actual)) avisos.push(`repetición ${k}: la traza difiere de la repetición 1`);
        }
        try { // cada perfil se escribe al terminar su caso/pantalla; un fallo avisa y sigue (el código de salida no cambia)
          fs.mkdirSync(perfil, {recursive: true});
          const destino = path.join(perfil, `${c}.${p}.perfil.json`);
          if (fs.lstatSync(destino, {throwIfNoEntry: false})?.isSymbolicLink()) process.stderr.write(`perfil no escrito: ${c}.${p}.perfil.json es un enlace\n`);
          else fs.writeFileSync(destino, `${JSON.stringify(construirPerfil({entorno: p1.entorno, ejecuciones, avisos}), null, 2)}\n`);
        } catch { process.stderr.write(`perfil no escrito: ${c}.${p}.perfil.json\n`); }
        producidos.push({caso: c, pantalla: p, dir: path.join(dirCaso, 'bueno', p), actual});
      } else producidos.push({caso: c, pantalla: p, dir: path.join(dirCaso, 'bueno', p), actual: salida});
    }
  }

  if (modoAprobar) {
    const lineas = producidos.map((x) => { const n = aprobar(x.dir, x.actual); return `${x.caso} · ${x.pantalla} · ${n ? `aprobado (${n} cambios)` : 'sin cambios'}`; });
    salir(0, `${lineas.join('\n')}\n`);
  } else {
    const resultados = producidos.map((x) => compararCaso({caso: x.caso, pantalla: x.pantalla, bueno: leerBueno(x.dir), actual: x.actual}));
    salir(codigoDeSalida(resultados), `${generarInforme(resultados)}\n`);
  }
} catch (e) {
  salir(1, `${sinRutas(e && e.message ? e.message : e, {generico: true})}\n`, process.stderr);
}
