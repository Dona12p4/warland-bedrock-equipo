// npm run recorrido -- <archivo.json> [--escenario otro] [--escenarios dir]: reproduce y escribe la traza en stdout.
import '../node_registro.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {parsearRecorrido} from './formato.js';
import {fileURLToPath} from 'node:url';
import {sinRutas} from '../sin_rutas.mjs';

const REGISTRO = fileURLToPath(new URL('../node_registro.mjs', import.meta.url));
const CLI = fileURLToPath(import.meta.url);

const salir = (codigo, texto, destino = process.stdout) => destino.write(texto, () => process.exit(codigo));

try {
  let archivo; let escenario; let dir; let perfil; let repeticiones; let esRepeticion = false;
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--escenario') { escenario = args[++i]; if (!escenario || escenario.startsWith('--')) throw new Error('--escenario necesita un nombre'); }
    else if (args[i] === '--escenarios') { dir = args[++i]; if (!dir || dir.startsWith('--')) throw new Error('--escenarios necesita un directorio'); }
    else if (args[i] === '--perfil') { perfil = args[++i]; if (!perfil || perfil.startsWith('--')) throw new Error('--perfil necesita un archivo'); }
    else if (args[i] === '--repeticiones') { repeticiones = args[++i]; if (repeticiones === undefined) throw new Error('--repeticiones necesita un valor'); }
    else if (args[i] === '--_repeticion') esRepeticion = true;
    else if (args[i].startsWith('--')) throw new Error(`argumento desconocido: ${args[i]}`);
    else if (archivo === undefined) archivo = args[i];
    else throw new Error(`sobra el argumento: ${args[i]}`);
  }
  if (archivo === undefined) throw new Error('uso: npm run recorrido -- <archivo.json> [--escenario otro] [--escenarios dir]');
  const N = perfil !== undefined || repeticiones !== undefined ? (await import('../perfil/comun.mjs')).validarOpcionesPerfil({perfil, repeticiones, entrada: archivo}) : 1;
  if (esRepeticion) for (const m of ['log', 'info', 'debug']) console[m] = console.error; // stdout solo lleva el JSON
  let texto;
  try { texto = fs.readFileSync(archivo, 'utf8'); } catch { throw new Error('no se puede leer el archivo del recorrido'); }
  const r = parsearRecorrido(texto);
  if (!r.ok) throw new Error(r.error);
  const {recorrido} = r;
  const {ejecutarHeadless} = await import('../headless.mjs');
  const {overridesDelEntorno} = await import('../render/recursos.mjs');
  const {sim} = await import('../mc/nucleo.js');
  const {reproducirRecorrido, construirTraza} = await import('./reproducir.mjs');
  const overrides = overridesDelEntorno();
  const escenarioEjecutado = escenario ?? recorrido.escenario;
  let rep;
  const perfilador = perfil !== undefined || esRepeticion ? (await import('../perfil/perfilador.js')).crearPerfilador() : undefined;
  const traza = await ejecutarHeadless(escenarioEjecutado, {
    ...(perfilador ? {perfilador} : {}),
    ...(dir ? {dir: path.resolve(dir)} : {}), router: overrides ? {overrides} : {}, pantalla: recorrido.pantalla,
    pasos: async (api) => { rep = await reproducirRecorrido(recorrido, api, sim); },
  });
  const salida = construirTraza({recorrido, escenarioEjecutado, pasos: rep.pasos, huella: rep.huella, traza});
  const codigo = traza.errores.length || rep.pasos.some((p) => p.resultado.error) ? 2 : 0;
  if (!perfilador) { salir(codigo, salida); } else {
    const {entornoPerfil, relanzar} = await import('../perfil/comun.mjs');
    const {localizarCliente} = await import('../render/cliente_vanilla.mjs');
    const entorno = entornoPerfil({hermetico: false, vanilla: localizarCliente().disponible, preset: recorrido.pantalla.preset});
    if (esRepeticion) salir(0, `${JSON.stringify({traza: salida, perfil: {ejecucion: perfilador.resultado(), entorno}, codigo})}\n`);
    else {
      const {construirPerfil} = await import('../perfil/perfilador.js');
      const ejecuciones = [perfilador.resultado()]; const avisos = [];
      for (let k = 2; k <= N; k++) {
        const {valor, fallo} = relanzar(['--import', REGISTRO, CLI, archivo, '--_repeticion', ...(escenario ? ['--escenario', escenario] : []), ...(dir ? ['--escenarios', path.resolve(dir)] : [])]);
        if (fallo) avisos.push(`repetición ${k}: falló (${fallo})`);
        else {
          ejecuciones.push(valor.perfil.ejecucion);
          if (valor.traza !== salida) avisos.push(`repetición ${k}: la traza difiere de la repetición 1`);
        }
      }
      // La traza sale primero; si falla la escritura del perfil: mensaje sin rutas por stderr y salida 1.
      process.stdout.write(salida, () => {
        try {
          fs.mkdirSync(path.dirname(path.resolve(perfil)), {recursive: true});
          fs.writeFileSync(perfil, `${JSON.stringify(construirPerfil({entorno, ejecuciones, avisos}), null, 2)}\n`);
        } catch { salir(1, 'no se pudo escribir el archivo de perfil\n', process.stderr); return; }
        process.exit(codigo);
      });
    }
  }
} catch (e) {
  salir(1, `${sinRutas(e && e.message ? e.message : e, {generico: true})}\n`, process.stderr);
}
