// CLI del revisor: node tools/simulador/revisor/cli.mjs [--pack <dir>]... [--mundo <dir>] [--bp <dir>] [--solo <lista>] [--json]
import fs from 'node:fs';
import path from 'node:path';
import {revisar, COMPROBACIONES} from './revisar.mjs';
import {codigoSalida, textoLegible} from './informe.js';
import {packsDelMundo, packsDelRegistro, SUPUESTO_ORDEN_MUNDO} from '../packs/mundo.mjs';

function uso(motivo) {
  const l = [];
  if (motivo) l.push(motivo);
  l.push('Uso: npm run revisar -- [--pack <dir>]... [--mundo <dir>] [--bp <dir>] [--solo <lista>] [--json]');
  l.push(`  --solo: lista separada por comas de ${COMPROBACIONES.join(', ')}`);
  l.push('  --bp solo vale con un único --pack. Sin --pack ni --mundo se revisan los RP del registro.');
  process.stderr.write(`${l.join('\n')}\n`);
}

function parsear(argv) {
  const o = {packs: [], mundo: undefined, bp: undefined, solo: undefined, json: false};
  const valor = (i, nombre) => {
    const v = argv[i];
    if (!v || v.startsWith('--')) throw new Error(`${nombre} necesita un valor`);
    return v;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--pack') o.packs.push(valor(++i, '--pack'));
    else if (a === '--mundo') {
      if (o.mundo !== undefined) throw new Error('--mundo solo puede darse una vez');
      o.mundo = valor(++i, '--mundo');
    } else if (a === '--bp') {
      if (o.bp !== undefined) throw new Error('--bp solo puede darse una vez');
      o.bp = valor(++i, '--bp');
    } else if (a === '--solo') {
      o.solo = valor(++i, '--solo').split(',').map((s) => s.trim()).filter(Boolean);
      const mal = o.solo.filter((s) => !COMPROBACIONES.includes(s));
      if (mal.length || !o.solo.length) throw new Error(`--solo: comprobación desconocida: ${mal.join(', ') || '(vacía)'}`);
    } else throw new Error(a.startsWith('--') ? `argumento desconocido: ${a}` : `sobra el argumento: ${a}`);
  }
  if (o.bp !== undefined && o.packs.length !== 1) throw new Error('--bp solo vale con un único --pack');
  return o;
}

const esDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };

function main(argv) {
  let o;
  try { o = parsear(argv); } catch (e) { uso(e.message); return 1; }
  for (const d of [...o.packs, o.mundo, o.bp].filter((x) => x !== undefined)) {
    if (!esDir(d)) { uso(`no existe el directorio: ${path.basename(path.resolve(d))}`); return 1; }
  }
  const avisosPrevios = [];
  const supuestosPrevios = [];
  let contexto;
  let delMundo = [];
  if (o.mundo !== undefined) {
    const m = packsDelMundo(path.resolve(o.mundo));
    avisosPrevios.push(...m.avisos);
    supuestosPrevios.push(SUPUESTO_ORDEN_MUNDO);
    delMundo = m.packs.map((p) => ({dir: p.dir, nombre: p.nombre}));
    contexto = delMundo;
  }
  let revisados;
  if (o.packs.length) revisados = o.packs.map((p) => ({dir: path.resolve(p)}));
  else if (o.mundo !== undefined) revisados = delMundo;
  else {
    let reg;
    try { reg = packsDelRegistro(); } catch (e) { uso(`registro: ${e.message}`); return 1; }
    revisados = [];
    for (const p of reg) {
      if (esDir(p.dir)) revisados.push(p);
      else avisosPrevios.push(`${p.nombre}: el directorio del RP del registro no existe; se omite`);
    }
  }
  if (!revisados.length) { uso('no hay ningún pack que revisar'); return 1; }
  const bps = o.bp !== undefined ? {[path.resolve(o.packs[0])]: path.resolve(o.bp)} : {};
  let r;
  try {
    r = revisar({revisados, contexto, bps, mundo: o.mundo !== undefined ? path.resolve(o.mundo) : undefined, comprobaciones: o.solo ?? COMPROBACIONES, avisosPrevios, supuestosPrevios});
  } catch (e) { uso(`error al revisar: ${e.message}`); return 1; }
  process.stdout.write(`${o.json ? JSON.stringify(r, null, 2) : textoLegible(r)}\n`);
  return codigoSalida(r);
}

process.exitCode = main(process.argv.slice(2));
