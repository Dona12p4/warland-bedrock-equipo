// CLI del generador de piezas JSON UI.
//
//   node tools/ui/cli.mjs [--spec <archivo.ui.json|.mjs> --rp <dir>] [--registry <ruta>]
//                         [--check] [--check-textures] [--allow-missing-specs]
//
// Con npm el flag necesita `--`: `npm run ui -- --check`.
//
// - Con --spec: genera esa descripción en `<rp>/ui/<ns>.json` (--rp obligatorio). Un `.mjs` debe hacer
//   `export default <descripción>` (permite construirla con JS).
// - Sin --spec: recorre el registro (por defecto registro/consumidores.json) y genera cada interfaz
//   `namespace` que declare `uiSpec` (ruta relativa a warland_api/) en el RP de su consumidor. En este
//   modo la descripción debe coincidir con el registro (addonId, interfaceId, namespace del control y
//   control `root`), y el rpPath debe ser relativo a warland_api/ y sin `..`: nunca escribe en otro addon.
// - Siempre añade `ui/<ns>.json` a `<rp>/ui/_ui_defs.json` si falta, sin tocar las demás entradas.
// - --check: no escribe; sale con 1 si el archivo o la entrada de _ui_defs no están al día.
// - Imprime SIEMPRE la lista de texturas referenciadas; --check-textures sale con 1 si alguna no
//   existe como `<rp>/<textura>.png` o `.tga` (las rutas ya empiezan por `textures/`).
// - Todas las descripciones se validan antes de escribir nada: un error en una impide escribir todas.
// - --allow-missing-specs: un uiSpec del registro que aún no existe es un aviso, no un error (para
//   registros en construcción; `build` ya no lo usa: un uiSpec ausente rompe la compilación).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {loadRegistry, isSafeRelative} from '../router/registry.mjs';
import {generateUi, serializeUi, mergeUiDefs} from './generate.mjs';
import {UiSpecError} from './schema.mjs';

export const REGISTRY_PATH = 'registro/consumidores.json';
const UI_DEFS = 'ui/_ui_defs.json';
const require = createRequire(import.meta.url);

function parseArgs(argv) {
  const opts = {spec: undefined, rp: undefined, registry: undefined, check: false, checkTextures: false, allowMissing: false};
  const value = (i, flag) => {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${flag} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if (a === '--check-textures') opts.checkTextures = true;
    else if (a === '--allow-missing-specs') opts.allowMissing = true;
    else if (a === '--spec') opts.spec = value(i++, a);
    else if (a === '--rp') opts.rp = value(i++, a);
    else if (a === '--registry') opts.registry = value(i++, a);
    else throw new Error(`argumento desconocido: ${a}`);
  }
  if (opts.spec !== undefined && opts.rp === undefined) throw new Error('--spec necesita --rp <dir> (RP del consumidor donde escribir)');
  if (opts.spec === undefined && opts.rp !== undefined) throw new Error('--rp solo es válido junto con --spec');
  if (opts.spec !== undefined && opts.registry !== undefined) throw new Error('--registry no se combina con --spec');
  return opts;
}

/** Trabajos a generar: [{label, specPath, rp, expect?}]. */
function collectJobs(opts, cwd, problems) {
  if (opts.spec !== undefined) {
    return [{label: opts.spec, specPath: path.resolve(cwd, opts.spec), rp: path.resolve(cwd, opts.rp)}];
  }
  const registry = loadRegistry(path.resolve(cwd, opts.registry ?? REGISTRY_PATH));
  const jobs = [];
  for (const c of registry.consumers) {
    for (const it of c.interfaces) {
      if (it.design.kind !== 'namespace' || it.design.uiSpec === undefined) continue;
      const label = `${c.addonId}/${it.interfaceId}`;
      if (!isSafeRelative(c.rpPath)) {
        problems.push(`${label}: rpPath ${JSON.stringify(c.rpPath)} debe ser relativo a warland_api/ y sin '..'; el generador nunca escribe en el RP de otro addon (use --spec y --rp a mano)`);
        continue;
      }
      const [namespace, control] = it.design.control.split('.');
      jobs.push({
        label, specPath: path.resolve(cwd, it.design.uiSpec), rp: path.resolve(cwd, c.rpPath),
        expect: {addonId: c.addonId, interfaceId: it.interfaceId, namespace, control},
      });
    }
  }
  return jobs;
}

function loadSpec(file, read) {
  if (file.endsWith('.mjs')) {
    const mod = require(file);
    if (mod.default === undefined) throw new Error(`${file} no tiene export default`);
    return mod.default;
  }
  try {
    return JSON.parse(Buffer.from(read(file)).toString('utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error(`${file} no es JSON válido: ${e.message}`);
  }
}

function mismatch(spec, expect) {
  const out = [];
  if (spec.addonId !== expect.addonId) out.push(`addonId ${JSON.stringify(spec.addonId)} no coincide con el registro (${expect.addonId})`);
  if (spec.interfaceId !== expect.interfaceId) out.push(`interfaceId ${JSON.stringify(spec.interfaceId)} no coincide con el registro (${expect.interfaceId})`);
  if (spec.namespace !== expect.namespace) out.push(`namespace ${JSON.stringify(spec.namespace)} no coincide con el control del registro (${expect.namespace}.${expect.control})`);
  if (expect.control !== 'root') out.push(`el control del registro debe ser <namespace>.root (el generador produce root), no ${JSON.stringify(expect.control)}`);
  return out;
}

const readOrUndefined = (read, exists, p) => (exists(p) ? Buffer.from(read(p)) : undefined);

/** @returns {number} código de salida */
export function main(argv, io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const read = io.read ?? ((p) => fs.readFileSync(p));
  const exists = io.exists ?? ((p) => fs.existsSync(p));
  const write = io.write ?? ((p, data) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, data); });
  const out = (s) => process.stdout.write(s);
  const err = (s) => process.stderr.write(s);
  try {
    const opts = parseArgs(argv);
    const problems = [];
    const jobs = collectJobs(opts, cwd, problems);

    // Fase 1: validar y generar todo, sin escribir.
    const results = [];
    for (const job of jobs) {
      if (!exists(job.specPath)) {
        if (opts.allowMissing && job.expect) err(`aviso: ${job.label}: ${job.specPath} no existe todavía; se omite\n`);
        else problems.push(`${job.label}: no existe la descripción ${job.specPath}`);
        continue;
      }
      let result;
      try {
        const spec = loadSpec(job.specPath, read);
        result = generateUi(spec);
        if (job.expect) {
          const bad = mismatch(spec, job.expect);
          if (bad.length > 0) { problems.push(...bad.map((m) => `${job.label}: ${m}`)); continue; }
        }
      } catch (e) {
        if (e instanceof UiSpecError) problems.push(`${job.label} (${job.specPath}): ${e.message}`);
        else problems.push(`${job.label}: ${e.message}`);
        continue;
      }
      const file = path.resolve(job.rp, result.path);
      if (path.relative(job.rp, file).startsWith('..')) { problems.push(`${job.label}: la salida ${file} queda fuera del RP`); continue; }
      const defsFile = path.join(job.rp, UI_DEFS);
      let defs;
      let merged;
      try {
        const defsBytes = readOrUndefined(read, exists, defsFile);
        defs = defsBytes === undefined ? undefined : JSON.parse(defsBytes.toString('utf8').replace(/^\uFEFF/, ''));
        merged = mergeUiDefs(defs, result.uiDefsEntry);
      } catch (e) {
        problems.push(`${job.label}: ${defsFile} inválido: ${e.message}`);
        continue;
      }
      results.push({job, result, file, bytes: serializeUi(result.doc), defsFile, defs, merged});
    }
    if (problems.length > 0) {
      err(`error: no se escribió nada.\n${problems.map((p) => `- ${p}`).join('\n')}\n`);
      return 1;
    }

    // Fase 2: informar texturas, comprobar o escribir.
    let failed = false;
    for (const {job, result, file, bytes, defsFile, defs, merged} of results) {
      out(`${job.label}: ${result.textures.length} texturas referenciadas${result.textures.length ? ':' : ''}\n${result.textures.map((t) => `  ${t}\n`).join('')}`);
      if (opts.checkTextures) {
        const missing = result.textures.filter((t) => !exists(path.join(job.rp, `${t}.png`)) && !exists(path.join(job.rp, `${t}.tga`)));
        if (missing.length > 0) {
          err(`${job.label}: faltan texturas en ${job.rp} (.png o .tga):\n${missing.map((t) => `  ${t}\n`).join('')}`);
          failed = true;
        }
      }
      if (opts.check) {
        let stale = false;
        const current = readOrUndefined(read, exists, file);
        if (current === undefined || !current.equals(bytes)) {
          err(`${file} está desactualizado o ausente: ejecute npm run ui\n`);
          stale = true;
        }
        if (merged !== defs) {
          err(`${defsFile} no incluye ${result.uiDefsEntry}: ejecute npm run ui\n`);
          stale = true;
        }
        if (stale) failed = true;
        else out(`${file} al día\n`);
        continue;
      }
      write(file, bytes);
      if (merged !== defs) write(defsFile, Buffer.from(`${JSON.stringify(merged, null, 2)}\n`, 'utf8'));
      out(`escrito ${file}\n`);
    }
    return failed ? 1 : 0;
  } catch (e) {
    err(`error: ${e.message}\n`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
