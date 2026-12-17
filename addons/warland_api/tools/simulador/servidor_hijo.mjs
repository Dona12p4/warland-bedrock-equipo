// Proceso hijo del lanzador: carga un escenario y sirve el `crearServidor` de siempre en un puerto libre.
// Uso: node --import tools/simulador/node_registro.mjs tools/simulador/servidor_hijo.mjs [--escenarios <dir>] <nombre>
// Escribe una sola línea `LISTO <url>` por stdout y termina cuando se cierra su stdin (sin huérfanos) o con SIGTERM.
import path from 'node:path';

const args = process.argv.slice(2);
let dir;
let nombre;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--escenarios') dir = path.resolve(args[++i] ?? '');
  else nombre = args[i];
}

let srv;
const salir = (codigo) => {
  const fin = () => process.exit(codigo);
  if (srv) srv.cerrar().then(fin, fin); else fin();
};
process.on('SIGTERM', () => salir(0));
process.stdin.on('end', () => salir(0));
process.stdin.on('close', () => salir(0));
process.stdin.resume();

try {
  const {cargarEscenario} = await import('./escenario.mjs');
  const {crearServidor} = await import('./servidor.mjs');
  const escenario = await cargarEscenario(nombre, dir ? {dir} : {});
  srv = await crearServidor({escenario, puerto: 0, ...(dir ? {raices: {escenarios: dir}} : {})});
  process.stdout.write(`LISTO ${srv.url}\n`);
} catch (e) {
  process.stderr.write(`${e && e.message ? e.message : String(e)}\n`);
  process.exit(1);
}
