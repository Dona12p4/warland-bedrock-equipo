// Revisión estática de packs: abre los packs, construye el conjunto con prioridad y ejecuta las comprobaciones.
// Solo lectura: nada se escribe en los packs ni en la raíz externa.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {abrirPackCarpeta, abrirVanilla} from '../packs/fuentes.mjs';
import {indexarPack, crearConjunto} from '../packs/indice.mjs';
import {bpDelPack} from '../packs/mundo.mjs';
import {raizExterna} from '../rutas.mjs';
import {sinRutas} from '../sin_rutas.mjs';
import {localizarCliente} from '../render/cliente_vanilla.mjs';
import {crearInforme, rutaPresentable} from './informe.js';
import {revisarReferencias} from './referencias.mjs';
import {revisarTexturas} from './texturas.mjs';
import {revisarColisiones} from './colisiones.mjs';
import {revisarTiempos} from './tiempos.mjs';

export const COMPROBACIONES = ['referencias', 'texturas', 'colisiones', 'tiempos'];

const RAIZ_UI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const clave = (dir) => path.resolve(dir);

/**
 * Revisa `revisados` (`{dir, nombre?}`) con `contexto` como el resto de packs activos (en orden de prioridad).
 * `bps`: `{dirRp: dirBp}`; si falta, se busca el BP hermano del pack.
 */
export function revisar({revisados, contexto, bps = {}, mundo, cliente, comprobaciones = COMPROBACIONES, avisosPrevios = [], supuestosPrevios = []}) {
  const informe = crearInforme({raizUi: RAIZ_UI, raizExterna: raizExterna()});
  for (const a of avisosPrevios) informe.aviso(a);
  for (const s of supuestosPrevios) informe.supuesto(s);

  // Orden del conjunto: el contexto; un revisado ausente se pone delante (con aviso).
  const entradas = [];
  const vistos = new Set();
  const anadir = (e) => { const k = clave(e.dir); if (!vistos.has(k)) { vistos.add(k); entradas.push(e); } };
  const ctx = contexto && contexto.length ? contexto : undefined;
  const clavesCtx = new Set((ctx ?? []).map((e) => clave(e.dir)));
  if (ctx) {
    const fuera = revisados.filter((r) => !clavesCtx.has(clave(r.dir)));
    for (const r of fuera) informe.aviso(`${r.nombre ?? path.basename(clave(r.dir))}: el pack revisado no está en el contexto (mundo); se pone el primero del conjunto`);
    for (const r of fuera) anadir(r);
    for (const e of ctx) anadir(e);
  } else {
    for (const r of revisados) anadir(r);
  }

  const bpsPorDir = new Map(Object.entries(bps).map(([rp, bp]) => [clave(rp), bp]));
  const indices = entradas.map((e) => {
    const fuente = abrirPackCarpeta(e.dir, {nombre: e.nombre});
    const indice = indexarPack(fuente);
    for (const a of fuente.avisos) informe.aviso(a);
    for (const a of indice.avisos) informe.aviso(a);
    return indice;
  });
  const porDir = new Map(indices.map((i) => [clave(i.fuente.dir), i]));
  const indicesRev = [];
  for (const r of revisados) { const i = porDir.get(clave(r.dir)); if (i && !indicesRev.includes(i)) indicesRev.push(i); }

  const c = cliente ?? localizarCliente();
  const vanilla = abrirVanilla(c);
  if (!vanilla) informe.aviso(`sin cliente vanilla (${c && c.motivo ? c.motivo : 'no disponible'}): las referencias a recursos de vanilla no se pueden verificar`);
  const conjunto = crearConjunto(indices, {vanilla});

  const scriptsPorPack = new Map();
  const packsSalida = [];
  for (const i of indicesRev) {
    const nombre = i.fuente.nombre;
    const dirBp = bpsPorDir.get(clave(i.fuente.dir)) ?? bpDelPack(i.fuente.dir, i.fuente.uuid, {dirMundo: mundo});
    let bp;
    if (dirBp) {
      bp = abrirPackCarpeta(dirBp, {nombre: `${nombre} (BP)`});
      for (const a of bp.avisos) informe.aviso(a);
      scriptsPorPack.set(i, bp);
    } else {
      informe.aviso(`${nombre}: sin BP hermano: se omiten temporizadores y scripts`);
    }
    packsSalida.push({nombre, ruta: i.fuente.dir, uuid: i.fuente.uuid, version: i.fuente.version, bp: bp ? bp.dir : undefined});
  }

  const ejecutar = {
    referencias: () => revisarReferencias(conjunto, indicesRev, informe),
    texturas: () => revisarTexturas(conjunto, indicesRev, informe),
    colisiones: () => revisarColisiones(conjunto, indicesRev, informe),
    tiempos: () => revisarTiempos(conjunto, indicesRev, informe, {scriptsPorPack, referenciasActivas: comprobaciones.includes('referencias')}),
  };
  for (const nombre of COMPROBACIONES) {
    if (!comprobaciones.includes(nombre)) continue;
    try { ejecutar[nombre](); } catch (e) { informe.aviso(`comprobación ${nombre} interrumpida: ${e && e.message ? e.message : e}`); }
  }
  if (vanilla) for (const a of [...(vanilla.avisos ?? []), ...conjunto.avisosVanilla()]) informe.aviso(a);

  const resultado = informe.resultado(packsSalida);
  // ningún aviso ni mensaje lleva rutas absolutas (p. ej. el motivo de no hallar el cliente vanilla)
  const limpia = (t) => sinRutas(t, {generico: true});
  resultado.avisos = resultado.avisos.map(limpia);
  resultado.hallazgos = resultado.hallazgos.map((h) => ({...h, mensaje: limpia(h.mensaje)}));
  resultado.supuestos = resultado.supuestos.map(limpia);
  resultado.packs = resultado.packs.map((p) => ({...p, bp: p.bp ? rutaPresentable(p.bp, {raizUi: RAIZ_UI, raizExterna: raizExterna()}) : undefined}));
  return resultado;
}
