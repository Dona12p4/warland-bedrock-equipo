// Fuentes de pack de solo lectura: una carpeta de pack o el cliente vanilla (en memoria). Interfaz común `FuentePack`:
// {nombre, tipo, dir?, uuid?, version?, listar(dirRel), leer(rel), resolverNombre(rel), avisos}.
// Las rutas (`rel`) usan `/`, son relativas a la raíz del pack y nunca salen de ella.
import fs from 'node:fs';
import path from 'node:path';
import {parsearJsonBedrock} from './json_bedrock.js';
import {leerArchivoVanilla, existeArchivoVanilla, listarVanilla, avisosArchivosVanilla} from '../render/cliente_vanilla.mjs';

function normalizar(rel) {
  if (typeof rel !== 'string') return undefined;
  const limpia = rel.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  if (!limpia || limpia.split('/').includes('..')) return undefined;
  return limpia;
}

const dentro = (raiz, ruta) => ruta === raiz || ruta.startsWith(raiz + path.sep);

/** Pack de carpeta. `leer` prueba la ruta exacta y luego sin distinguir mayúsculas; `resolverNombre` dice cuál de las dos fue. */
export function abrirPackCarpeta(dir, {nombre} = {}) {
  const raiz = path.resolve(dir);
  let raizReal;
  try { raizReal = fs.realpathSync(raiz); } catch { raizReal = raiz; }
  const avisos = [];
  let cabecera;
  const archivoManifiesto = path.join(raiz, 'manifest.json');
  const etiqueta = nombre ?? path.basename(raiz);
  if (fs.existsSync(archivoManifiesto)) {
    try {
      const m = parsearJsonBedrock(fs.readFileSync(archivoManifiesto, 'utf8'), 'manifest.json');
      cabecera = m && m.header && typeof m.header === 'object' ? m.header : undefined;
      if (!cabecera) avisos.push(`${etiqueta}: manifest.json sin header`);
    } catch (e) { avisos.push(`${etiqueta}: ${e.message}`); }
  } else {
    avisos.push(`${etiqueta}: sin manifest.json`);
  }
  const fuente = {
    nombre: nombre || (cabecera && typeof cabecera.name === 'string' && cabecera.name) || path.basename(raiz),
    tipo: 'carpeta',
    dir: raiz,
    avisos,
  };
  if (cabecera && typeof cabecera.uuid === 'string') fuente.uuid = cabecera.uuid;
  if (cabecera && Array.isArray(cabecera.version)) fuente.version = cabecera.version;

  /** Ruta real dentro del pack (sigue enlaces solo si no salen de él). */
  const seguro = (ruta) => {
    try { return dentro(raizReal, fs.realpathSync(ruta)); } catch { return false; }
  };
  const esArchivo = (ruta) => {
    try { return fs.statSync(ruta).isFile() && seguro(ruta); } catch { return false; }
  };

  fuente.resolverNombre = (rel) => {
    const limpia = normalizar(rel);
    if (!limpia) return undefined;
    if (esArchivo(path.join(raiz, limpia))) return {nombre: limpia, exacto: true};
    let actual = raiz;
    const partes = [];
    for (const parte of limpia.split('/')) {
      let nombres;
      try { nombres = fs.readdirSync(actual); } catch { return undefined; }
      const minus = parte.toLowerCase();
      const n = nombres.includes(parte) ? parte : nombres.sort().find((x) => x.toLowerCase() === minus);
      if (!n) return undefined;
      actual = path.join(actual, n);
      partes.push(n);
    }
    return esArchivo(actual) ? {nombre: partes.join('/'), exacto: false} : undefined;
  };

  fuente.leer = (rel) => {
    const r = fuente.resolverNombre(rel);
    if (!r) return undefined;
    try { return new Uint8Array(fs.readFileSync(path.join(raiz, r.nombre))); } catch { return undefined; }
  };

  fuente.listar = (dirRel) => {
    const limpia = typeof dirRel === 'string' && dirRel === '' ? '' : normalizar(dirRel);
    if (limpia === undefined) return [];
    const salida = [];
    const visitados = new Set();
    const andar = (abs, rel) => {
      let real;
      try { real = fs.realpathSync(abs); } catch { return; }
      if (!dentro(raizReal, real) || visitados.has(real)) return;
      visitados.add(real);
      let entradas;
      try { entradas = fs.readdirSync(abs); } catch { return; }
      for (const n of entradas.sort()) {
        const a = path.join(abs, n);
        const r = rel ? `${rel}/${n}` : n;
        let st;
        try { st = fs.statSync(a); } catch { continue; }
        if (st.isDirectory()) andar(a, r);
        else if (st.isFile() && seguro(a)) salida.push(r);
      }
    };
    andar(limpia ? path.join(raiz, limpia) : raiz, limpia);
    return salida.sort();
  };
  return fuente;
}

/** El cliente vanilla como fuente (en memoria, nada se escribe). `undefined` si no hay cliente disponible. */
export function abrirVanilla(cliente) {
  if (!cliente || !cliente.disponible) return undefined;
  return {
    nombre: 'vanilla',
    tipo: 'vanilla',
    listar: (dirRel) => listarVanilla(cliente, dirRel),
    leer: (rel) => leerArchivoVanilla(cliente, rel),
    resolverNombre(rel) {
      return existeArchivoVanilla(cliente, rel) ? {nombre: normalizar(rel), exacto: true} : undefined;
    },
    get avisos() { return avisosArchivosVanilla(cliente); },
  };
}
