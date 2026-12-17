// BP de juguete en un directorio temporal: manifest.json (módulo `script`) y scripts/main.js.
// El contenido de los scripts lo escribe cada prueba.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function crearBpPrueba(archivos = {}, {manifiesto = true} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-prueba-'));
  const scripts = path.join(dir, 'scripts');
  fs.mkdirSync(scripts, {recursive: true});
  if (manifiesto) {
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
      format_version: 2,
      header: {name: 'bp_prueba', description: 'BP de juguete', uuid: '00000000-0000-4000-8000-000000000001', version: [1, 0, 0], min_engine_version: [1, 21, 0]},
      modules: [
        {type: 'data', uuid: '00000000-0000-4000-8000-000000000002', version: [1, 0, 0]},
        {type: 'script', language: 'javascript', uuid: '00000000-0000-4000-8000-000000000003', version: [1, 0, 0], entry: 'scripts/main.js'},
      ],
    }, null, 2));
  }
  for (const [ruta, contenido] of Object.entries(archivos)) {
    const destino = path.resolve(dir, ruta);
    if (destino !== dir && !destino.startsWith(dir + path.sep)) throw new Error('ruta fuera del BP: ' + ruta);
    fs.mkdirSync(path.dirname(destino), {recursive: true});
    fs.writeFileSync(destino, contenido);
  }
  return {dir, scripts, limpiar() { fs.rmSync(dir, {recursive: true, force: true}); }};
}
