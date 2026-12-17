// Verificador de Warland API. Exporta (Task 8 importa compareSdkCopy de aquí):
//   checkRouterOwnership(registry, rps) → string[]   un RP gestionado `namespace` no define server_form.json
//   checkUiDefs(rpDir)                  → string[]   cada archivo de ui/_ui_defs.json existe
//   checkManifestVersions(root)         → string[]   manifiestos BP/RP == package.json
//   SDK_FILES, compareSdkCopy(srcDir, copyDir) → string[]   archivos de la SDK que divergen en una copia de consumidor
//   buildReleaseManifest(root)          → {version, files}
//   checkReleaseManifest(root)          → string[]
//   main(argv, io?)                     → número (código de salida)
// `node tools/verify.mjs [--write]` valida; crea release_manifest.json si falta; --write lo reescribe.
// Importar este módulo no tiene efectos secundarios (el CLI está tras un guard).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadRegistry} from './router/registry.mjs';
import {resolveRps, DEFAULT_EXTERNAL_ROOT} from './router/cli.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKS = ['addon/behavior_packs', 'addon/resource_packs'];
const RELEASE = 'release_manifest.json';
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/** Consumidores gestionados puramente por namespace (sin inline ni legacyFactory). */
const isNamespaceManaged = (c) => c.legacyFactory === undefined && c.interfaces.length > 0 && c.interfaces.every((i) => i.design.kind === 'namespace');

export function checkRouterOwnership(registry, rps) {
  const errors = [];
  for (const c of registry.consumers) {
    // warland_ui es el dueño del enrutador y sí define server_form.json; inline y Cajero se leen, no se escriben.
    if (c.addonId === 'warland_ui' || !isNamespaceManaged(c)) continue;
    const rp = rps[c.addonId];
    if (rp !== undefined && fs.existsSync(path.join(rp, 'ui/server_form.json'))) {
      errors.push(`${c.addonId}: un consumidor namespace no puede definir ui/server_form.json (${rp}); Warland API es su único dueño`);
    }
  }
  return errors;
}

export function checkUiDefs(rpDir) {
  const file = path.join(rpDir, 'ui/_ui_defs.json');
  let defs;
  try { defs = readJson(file).ui_defs; } catch (e) { return [`no se pudo leer ${file}: ${e.message}`]; }
  if (!Array.isArray(defs)) return [`${file}: ui_defs debe ser una lista`];
  return defs.filter((f) => !fs.existsSync(path.join(rpDir, f))).map((f) => `${file}: ${f} no existe`);
}

export function checkManifestVersions(root) {
  const errors = [];
  const version = readJson(path.join(root, 'package.json')).version;
  const want = typeof version === 'string' ? version.split('.').map(Number) : [];
  for (const pack of PACKS) {
    const file = path.join(root, pack, 'manifest.json');
    let m;
    try { m = readJson(file); } catch (e) { errors.push(`no se pudo leer ${file}: ${e.message}`); continue; }
    const found = [['header', m.header?.version], ...(m.modules ?? []).map((x, i) => [`modules[${i}]`, x.version])];
    for (const [where, v] of found) {
      if (JSON.stringify(v) !== JSON.stringify(want)) errors.push(`${pack}/manifest.json ${where}.version ${JSON.stringify(v)} != package.json ${version}`);
    }
  }
  return errors;
}

/** Archivos de la SDK que un consumidor copia. */
export const SDK_FILES = ['protocol.ts', 'runtime.ts', 'bedrock.ts', 'tokens.ts', 'VERSION'];

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** Nombres de SDK_FILES cuyo SHA-256 en copyDir difiere de srcDir (o que faltan en la copia). */
export function compareSdkCopy(srcDir, copyDir) {
  return SDK_FILES.filter((f) => {
    const copy = path.join(copyDir, f);
    return !fs.existsSync(copy) || sha256(copy) !== sha256(path.join(srcDir, f));
  });
}

function listFiles(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => (e.isDirectory() ? listFiles(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

export function buildReleaseManifest(root) {
  const files = {};
  for (const pack of PACKS) {
    const dir = path.join(root, pack);
    if (!fs.existsSync(dir)) continue;
    for (const f of listFiles(dir).sort()) {
      if (/\.test\.[cm]?[jt]s$/.test(f) || /\.(map|tsbuildinfo)$/.test(f)) continue;
      files[path.relative(root, f).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    }
  }
  return {version: readJson(path.join(root, 'package.json')).version, files};
}

export function checkReleaseManifest(root) {
  const file = path.join(root, RELEASE);
  let saved;
  try { saved = readJson(file); } catch (e) { return [`no se pudo leer ${file}: ${e.message}`]; }
  const now = buildReleaseManifest(root);
  const errors = [];
  if (saved.version !== now.version) errors.push(`${RELEASE}: versión ${saved.version} != ${now.version}`);
  for (const k of new Set([...Object.keys(saved.files ?? {}), ...Object.keys(now.files)])) {
    if (saved.files?.[k] !== now.files[k]) errors.push(`${RELEASE}: ${k} ${saved.files?.[k] === undefined ? 'nuevo' : now.files[k] === undefined ? 'eliminado' : 'cambió'}`);
  }
  return errors;
}

export function main(argv = [], io = {}) {
  const root = io.root ?? ROOT;
  const errors = [];
  try {
    const registry = loadRegistry(path.join(root, 'registro/consumidores.json'));
    const rps = resolveRps(registry, {cwd: root, externalRoot: process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT});
    errors.push(...checkRouterOwnership(registry, rps));
    errors.push(...checkUiDefs(rps.warland_ui ?? path.join(root, 'addon/resource_packs')));
    errors.push(...checkManifestVersions(root));
    const file = path.join(root, RELEASE);
    if (argv.includes('--write') || !fs.existsSync(file)) {
      if (errors.length === 0) {
        fs.writeFileSync(file, `${JSON.stringify(buildReleaseManifest(root), null, 2)}\n`);
        process.stdout.write(`escrito ${file}\n`);
      }
    } else errors.push(...checkReleaseManifest(root));
  } catch (e) {
    errors.push(e.message);
  }
  for (const e of errors) process.stderr.write(`verify: ${e}\n`);
  if (errors.length === 0) process.stdout.write('verify: correcto\n');
  return errors.length === 0 ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
