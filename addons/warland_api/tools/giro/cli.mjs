// CLI del generador de giro: node tools/giro/cli.mjs <config.giro.json>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinRutas } from '../simulador/sin_rutas.mjs';
import { decodificarPng } from '../simulador/packs/png_rgba.mjs';
import { generarGiro } from './giro.mjs';
import { DEFECTOS, renderizarVista } from './render.mjs';
import { calcularMarcos } from './encuadre.mjs';
import { leerBbmodel } from './bbmodel.mjs';
import { resolverSalida } from './rutas.mjs';

// archivo: ruta del config, o '-' para leerlo de stdin (entonces las rutas relativas cuelgan del cwd).
export function ejecutarConfig(archivo) {
  const dirCfg = archivo === '-' ? process.cwd() : path.dirname(path.resolve(archivo));
  const cfg = JSON.parse(fs.readFileSync(archivo === '-' ? 0 : archivo, 'utf8'));
  const raiz = path.resolve(dirCfg, cfg.raiz ?? '.');
  const comunes = {};
  for (const k of ['vistas', 'columnas', 'fotograma', 'supermuestreo', 'margen', 'encuadre', 'pivote', 'espacio', 'prefijo']) if (cfg[k] !== undefined) comunes[k] = cfg[k];
  if (!Array.isArray(cfg.variantes)) throw new Error('variantes debe ser una lista');
  const vistos = new Set();
  const trabajos = cfg.variantes.map((v) => { // todo en memoria antes de escribir: una variante fallida no deja nada
    if (!v || typeof v !== 'object') throw new Error('variante inválida: debe ser un objeto');
    if ((typeof v.modelo === 'string' && v.modelo !== '') === (v.elements !== undefined)) throw new Error(`variante ${v.id ?? '?'}: indica exactamente uno de "modelo" o "elements"`);
    if (v.quitar_cubos !== undefined && !Array.isArray(v.quitar_cubos)) throw new Error(`${v.id}: quitar_cubos debe ser una lista de prefijos`);
    const s = resolverSalida(raiz, cfg.salida ?? '.', v.id, { fija: !!cfg.fija });
    for (const f of [s.png, s.fija, s.fragmento]) if (f) {
      if (vistos.has(f)) throw new Error(`${v.id}: la salida ${path.basename(f)} choca con la de otra variante`);
      vistos.add(f);
    }
    let elements, textura, avisos = [];
    if (v.elements !== undefined) {
      if (!Array.isArray(v.elements)) throw new Error(`${v.id}: elements debe ser una lista`);
      const t = v.textura;
      if (!t || !Number.isInteger(t.ancho) || t.ancho < 1 || typeof t.rgba_base64 !== 'string') throw new Error(`${v.id}: textura debe ser {ancho, rgba_base64} con ancho entero ≥ 1`);
      const rgba = Buffer.from(t.rgba_base64, 'base64');
      if (rgba.length === 0 || rgba.length % (t.ancho * 4) !== 0) throw new Error(`${v.id}: rgba mide ${rgba.length} bytes y no es múltiplo de ancho·4 (${t.ancho * 4})`);
      elements = v.elements; textura = { ancho: t.ancho, alto: rgba.length / 4 / t.ancho, rgba };
    } else {
      const m = leerBbmodel(path.resolve(dirCfg, v.modelo), { quitar_cubos: v.quitar_cubos });
      elements = m.elements; avisos = m.avisos;
      textura = v.textura ? decodificarPng(fs.readFileSync(path.resolve(dirCfg, v.textura))) : m.textura;
      if (!textura) throw new Error(`${v.id}: el modelo no trae textura incrustada y no se indicó "textura"`);
      if (textura.ancho !== m.ancho || textura.alto !== m.alto) throw new Error(`${v.id}: la textura mide ${textura.ancho}x${textura.alto} y resolution del modelo ${m.ancho}x${m.alto}`);
    }
    const r = generarGiro({ ...comunes, elements, textura, fija: !!cfg.fija, ...(v.azimut_inicial !== undefined && { azimutInicial: v.azimut_inicial }) });
    r.informe.limitaciones.push(...avisos);
    return { id: v.id, s, r };
  });
  const informes = [];
  for (const { id, s, r } of trabajos) {
    fs.mkdirSync(path.dirname(s.png), { recursive: true });
    fs.writeFileSync(s.png, r.atlasPng);
    if (s.fija) fs.writeFileSync(s.fija, r.fijaPng);
    if (r.fragmento) fs.writeFileSync(s.fragmento, JSON.stringify(r.fragmento, null, 2) + '\n');
    informes.push({ id, ...r.informe, ...(r.comparacion && { comparacion: r.comparacion }) });
  }
  return informes;
}

function validarLado(lado) {
  if (!Number.isInteger(lado) || lado < 1 || lado > 1024) throw new Error(`render de ${lado} px por lado fuera de rango: debe ser un entero entre 1 y el límite de 1024`);
}

// Modo stdin, espejo de hogar_render.cjs: array de {elements, width, rgba(base64), angle?}; por variante escribe 32 vistas RGBA crudas.
export async function ejecutarStdin(lado, texto) {
  validarLado(lado);
  let entrada;
  try { entrada = JSON.parse(texto); } catch { throw new Error('stdin no es JSON válido'); }
  if (!Array.isArray(entrada)) throw new Error('stdin debe ser una lista de variantes');
  const salidas = entrada.map((v, n) => {
    if (!v || !Array.isArray(v.elements)) throw new Error(`variante ${n}: falta "elements" (lista)`);
    if (!Number.isInteger(v.width) || v.width < 1 || typeof v.rgba !== 'string') throw new Error(`variante ${n}: faltan "width" entero ≥ 1 o "rgba" en base64`);
    const rgba = Buffer.from(v.rgba, 'base64');
    if (rgba.length === 0 || rgba.length % (v.width * 4) !== 0) throw new Error(`variante ${n}: rgba mide ${rgba.length} bytes y no es múltiplo de width·4 (${v.width * 4})`);
    const modelo = { elements: v.elements, ancho: v.width, alto: rgba.length / 4 / v.width, rgba };
    if (v.angle !== undefined && !Number.isFinite(v.angle)) throw new Error(`variante ${n}: angle debe ser un número finito`);
    const azimutInicial = v.angle ?? -2.54, vistas = DEFECTOS.vistas;
    const { marcos, vacio } = calcularMarcos(v.elements, { vistas, azimutInicial, lado, modo: 'hogar' });
    return marcos.map((marco, i) => vacio ? Buffer.alloc(lado * lado * 4)
      : Buffer.from(renderizarVista(modelo, azimutInicial + i * 2 * Math.PI / vistas, marco, { lado })));
  });
  for (const cuadros of salidas) for (const c of cuadros) {
    if (!process.stdout.write(c)) await new Promise((ok) => process.stdout.once('drain', ok));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw new Error('Uso: npm run giro -- <config.giro.json | ->');
    if (/^\d+$/.test(process.argv[2])) {
      const lado = Number(process.argv[2]);
      validarLado(lado);
      await ejecutarStdin(lado, fs.readFileSync(0, 'utf8'));
    } else process.stdout.write(JSON.stringify(ejecutarConfig(process.argv[2]), null, 2) + '\n');
  } catch (e) { process.stderr.write(`${sinRutas(e.message, { generico: true })}\n`); process.exitCode = 1; }
}
