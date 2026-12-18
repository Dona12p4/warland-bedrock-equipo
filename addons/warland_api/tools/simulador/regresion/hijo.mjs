// hijo.mjs <carpeta-caso> --pantalla grabada|movil [--escenarios dir]: reproduce un caso en una pantalla y emite un único JSON {traza, listas}.
import '../node_registro.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {parsearRecorrido} from '../recorrido/formato.js';
import {sinRutas} from '../sin_rutas.mjs';

const salir = (codigo, texto, destino = process.stdout) => destino.write(texto, () => process.exit(codigo));

try {
  let carpeta; let pantalla; let dirEsc; let perfil = false;
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--pantalla') pantalla = args[++i];
    else if (args[i] === '--escenarios') { dirEsc = args[++i]; if (!dirEsc || dirEsc.startsWith('--')) throw new Error('--escenarios necesita un directorio'); }
    else if (args[i] === '--perfil') perfil = true;
    else if (args[i].startsWith('--')) throw new Error(`argumento desconocido: ${args[i]}`);
    else if (carpeta === undefined) carpeta = args[i];
    else throw new Error(`sobra el argumento: ${args[i]}`);
  }
  if (carpeta === undefined || !['grabada', 'movil'].includes(pantalla)) throw new Error('uso: hijo.mjs <carpeta-caso> --pantalla grabada|movil [--escenarios dir]');
  if (perfil) for (const m of ['log', 'info', 'debug']) console[m] = console.error;
  carpeta = path.resolve(carpeta);
  let texto;
  try { texto = fs.readFileSync(path.join(carpeta, 'recorrido.json'), 'utf8'); } catch { throw new Error('no se pudo leer recorrido.json'); }
  const r = parsearRecorrido(texto);
  if (!r.ok) throw new Error(r.error);
  const {recorrido} = r;
  const {ejecutarHeadless} = await import('../headless.mjs');
  const {overridesDelEntorno} = await import('../render/recursos.mjs');
  const {localizarCliente} = await import('../render/cliente_vanilla.mjs');
  const {sim} = await import('../mc/nucleo.js');
  const {reproducirRecorrido, construirTraza} = await import('../recorrido/reproducir.mjs');

  const archivoRegistro = path.join(carpeta, 'registro.json');
  const hermetico = fs.existsSync(archivoRegistro); // con registro propio el caso es hermético
  const overrides = hermetico ? null : overridesDelEntorno();
  const router = hermetico ? {registro: archivoRegistro, cwd: carpeta} : overrides ? {overrides} : {};
  const dirCaso = path.join(carpeta, 'escenarios');
  const dir = fs.existsSync(dirCaso) ? dirCaso : dirEsc ? path.resolve(dirEsc) : undefined;
  const ejecutada = pantalla === 'grabada' ? recorrido.pantalla : {preset: 'movil-horizontal', escalaGui: 3};
  let entorno = {hermetico: true, vanilla: false};
  if (!hermetico) { const c = localizarCliente(); entorno = {hermetico: false, vanilla: c.disponible, ...(c.disponible ? {version: c.version} : {})}; }
  let rep;
  const perfilador = perfil ? (await import('../perfil/perfilador.js')).crearPerfilador() : undefined;
  const traza = await ejecutarHeadless(recorrido.escenario, {
    ...(dir ? {dir} : {}), router, hermetico, pantalla: ejecutada, ...(perfilador ? {perfilador} : {}),
    pasos: async (api) => { rep = await reproducirRecorrido(recorrido, api, sim, {modo: pantalla === 'grabada' ? 'coordenadas' : 'objetivo', capturarLista: true}); },
  });
  const salida = construirTraza({recorrido: {...recorrido, pantalla: ejecutada}, escenarioEjecutado: recorrido.escenario, pasos: rep.pasos, huella: rep.huella, traza, entorno, errores: rep.errores});
  const extra = perfilador ? {perfil: {ejecucion: perfilador.resultado(), entorno: (await import('../perfil/comun.mjs')).entornoPerfil({...entorno, preset: ejecutada.preset})}} : {};
  salir(0, JSON.stringify({traza: JSON.parse(salida), listas: rep.listas, ...extra}));
} catch (e) {
  salir(1, `${sinRutas(e && e.message ? e.message : e, {generico: true})}\n`, process.stderr);
}
