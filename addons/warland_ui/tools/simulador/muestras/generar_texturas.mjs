// Regenera las texturas del RP de muestra: node tools/simulador/muestras/generar_texturas.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pngSolido} from './png.mjs';

const DESTINO = path.join(path.dirname(fileURLToPath(import.meta.url)), 'rp/textures/muestra');
// La fila y el botón de volver llevan el tamaño exacto de su caja: el generador no da nineslice a los estados de botón.
const BORDE = (rgba) => ({grosor: 1, rgba});
const TEXTURAS = {
  fondo: [16, 16, [236, 230, 214, 255], BORDE([90, 70, 40, 255])],
  fila_reposo: [220, 20, [200, 200, 200, 255], BORDE([90, 90, 90, 255])],
  fila_foco: [220, 20, [255, 236, 160, 255], BORDE([160, 120, 20, 255])],
  fila_pulsada: [220, 20, [190, 160, 70, 255], BORDE([90, 60, 10, 255])],
  volver_reposo: [60, 24, [200, 120, 110, 255], BORDE([100, 40, 30, 255])],
  volver_foco: [60, 24, [235, 150, 140, 255], BORDE([140, 50, 40, 255])],
  volver_pulsado: [60, 24, [160, 80, 70, 255], BORDE([70, 20, 10, 255])],
};
fs.mkdirSync(DESTINO, {recursive: true});
for (const [nombre, [w, h, rgba, borde]] of Object.entries(TEXTURAS)) fs.writeFileSync(path.join(DESTINO, `${nombre}.png`), pngSolido(w, h, rgba, borde));
