// Comprobación de deriva de las rutas inline: el RP fuente de cada consumidor inline (rpPath, repo) debe tener
// el mismo ui/server_form.json que el pack instalado en el servidor de pruebas; si no, el enrutador generado
// no refleja lo que el servidor ejecuta de verdad. Solo lectura.
//   checkInlineDrift(registry, externalRoot) → string[]
//   main(argv, io?)                          → código de salida
// `node tools/drift.mjs [--external-root <dir>]` (env WARLAND_EXTERNAL_ROOT; por defecto DEFAULT_EXTERNAL_ROOT).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadRegistry} from './router/registry.mjs';
import {resolveRps, DEFAULT_EXTERNAL_ROOT, REGISTRY_PATH} from './router/cli.mjs';

/** addonId inline → directorio del pack instalado en <raíz>/servidor_pruebas_bedrock/resource_packs/. */
export const INSTALLED_PACKS = {exp: 'warland_experiencias', venue: 'warland_venue'};
export const INSTALLED_REL = 'servidor_pruebas_bedrock/resource_packs';
const SERVER_FORM = 'ui/server_form.json';

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const hasInline = (c) => c.interfaces.some((i) => i.design.kind === 'inline');

export function checkInlineDrift(registry, externalRoot) {
  const errors = [];
  const rps = resolveRps(registry, {cwd: externalRoot, externalRoot});
  for (const c of registry.consumers) {
    if (!hasInline(c)) continue; // Cajero (fábrica heredada) ya apunta al pack instalado
    const dir = INSTALLED_PACKS[c.addonId];
    if (dir === undefined) { errors.push(`deriva: el consumidor inline '${c.addonId}' está sin pack instalado asignado en tools/drift.mjs (INSTALLED_PACKS)`); continue; }
    const src = path.join(rps[c.addonId], SERVER_FORM);
    const installed = path.join(externalRoot, INSTALLED_REL, dir, SERVER_FORM);
    const missing = [src, installed].filter((f) => !fs.existsSync(f));
    if (missing.length > 0) { errors.push(`deriva: '${c.addonId}': no se encuentra ${missing.join(' ni ')}`); continue; }
    const a = sha256(src);
    const b = sha256(installed);
    if (a !== b) errors.push(`deriva: '${c.addonId}': el server_form.json fuente difiere del pack instalado ${dir}\n  fuente    ${src}\n    sha256 ${a}\n  instalado ${installed}\n    sha256 ${b}\n  Actualice el pack instalado o la fuente antes de empaquetar.`);
  }
  return errors;
}

export function main(argv = [], io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const out = io.out ?? ((s) => process.stdout.write(s));
  const err = io.err ?? ((s) => process.stderr.write(s));
  let externalRoot = process.env.WARLAND_EXTERNAL_ROOT ?? DEFAULT_EXTERNAL_ROOT;
  const i = argv.indexOf('--external-root');
  if (i >= 0) externalRoot = argv[i + 1] ?? '';
  if (!externalRoot) { err('drift: --external-root necesita un valor\n'); return 1; }
  try {
    const registry = loadRegistry(path.resolve(cwd, REGISTRY_PATH));
    const errors = checkInlineDrift(registry, path.resolve(cwd, externalRoot));
    for (const e of errors) err(`${e}\n`);
    if (errors.length === 0) out('drift: las rutas inline coinciden con los packs instalados\n');
    return errors.length === 0 ? 0 : 1;
  } catch (e) {
    err(`drift: ${e.message}\n`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
