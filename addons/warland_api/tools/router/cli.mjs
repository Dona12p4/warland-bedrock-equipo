// CLI del enrutador: genera (o comprueba) addon/resource_packs/ui/server_form.json.
//
//   node tools/router/cli.mjs [--registry <ruta>] [--rp <addonId>=<ruta>]... [--out <ruta>]
//                             [--external-root <ruta>] [--check]
//   node tools/router/cli.mjs --budget              coste estimado por ruta (no escribe; tools/router/budget.mjs)
//   node tools/router/cli.mjs --explain "<título>"  qué ruta gana para ese título y por qué (no escribe ni lee RP)
//
// Con npm el flag necesita `--`: `npm run router -- --check` (sin él, npm se queda con --check).
//
// El server_form.json versionado copia controles de los RP externos (Experiencias, Venue, Cajero), que
// se resuelven contra --external-root / WARLAND_EXTERNAL_ROOT (solo lectura). `npm run router` y `--check`
// desnudos usan esos RP reales: es lo que usan `build` y `package`. La plantilla de warland_ui es la del
// propio addon (addon/resource_packs, generada con `npm run ui`); su server_form.json es la salida de este
// CLI y no cuenta como redefinición ajena (buildServerForm recibe outRp).
// Para pruebas hay copias congeladas de los otros tres RP: `npm run router:fixtures` (genera, exige
// --allow-fixtures) / `npm run router:check` (comprueba); NO producen el server_form.json que se empaqueta.
// Guardia: escribir (no --check) bajo addon/ con algún --rp dentro de tests/fixtures exige --allow-fixtures,
// para no empaquetar un server_form.json hecho con RP de prueba.
//
// Resolución de los RP (solo lectura; este CLI solo escribe `--out`):
//   - `--rp addonId=ruta` manda sobre todo lo demás (relativa a cwd).
//   - rpPath del registro que empieza por `../` es de un paquete hermano fuera de warland_ui: se resuelve
//     contra la raíz externa (`--external-root`, env WARLAND_EXTERNAL_ROOT o, por defecto, el directorio padre de warland_ui).
//   - cualquier otro rpPath es relativo a cwd.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadRegistry} from './registry.mjs';
import {DEFAULT_EXTERNAL_ROOT, raizExterna} from '../simulador/rutas.mjs';
import {buildServerForm, serializeServerForm} from './generate.mjs';
import {measureBudget, formatBudget} from './budget.mjs';
import {explainTitle, formatExplain} from './explain.mjs';

export {DEFAULT_EXTERNAL_ROOT};
export const SERVER_FORM_OUT = 'addon/resource_packs/ui/server_form.json';
export const REGISTRY_PATH = 'registro/consumidores.json';

/** Mapa addonId → directorio del RP (no comprueba existencia). */
export function resolveRps(registry, {cwd, externalRoot, overrides = {}}) {
  const rps = {};
  for (const c of registry.consumers) {
    if (overrides[c.addonId] !== undefined) {
      rps[c.addonId] = path.resolve(cwd, overrides[c.addonId]);
    } else if (c.rpPath.startsWith('../')) {
      rps[c.addonId] = path.resolve(externalRoot, c.rpPath.slice(3));
    } else {
      rps[c.addonId] = path.resolve(cwd, c.rpPath);
    }
  }
  return rps;
}

function parseArgs(argv, env) {
  const opts = {registry: undefined, out: undefined, check: false, budget: false, explain: undefined, allowFixtures: false, overrides: {}, externalRoot: raizExterna(env)};
  const value = (i, flag) => {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${flag} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') opts.check = true;
    else if (a === '--budget') opts.budget = true;
    else if (a === '--explain') {
      // El título puede estar vacío o empezar por '-'; solo se exige que exista.
      if (i + 1 >= argv.length) throw new Error('--explain necesita un título');
      opts.explain = argv[++i];
    }
    else if (a === '--probe-grid') opts.probeGrid = true;
    else if (a === '--allow-fixtures') opts.allowFixtures = true;
    else if (a === '--registry') opts.registry = value(i++, a);
    else if (a === '--out') opts.out = value(i++, a);
    else if (a === '--external-root') opts.externalRoot = value(i++, a);
    else if (a === '--rp') {
      const v = value(i++, a);
      const eq = v.indexOf('=');
      if (eq <= 0 || eq === v.length - 1) throw new Error(`--rp espera <addonId>=<ruta>, recibió ${JSON.stringify(v)}`);
      opts.overrides[v.slice(0, eq)] = v.slice(eq + 1);
    } else throw new Error(`argumento desconocido: ${a}`);
  }
  if ([opts.check, opts.budget, opts.explain !== undefined].filter(Boolean).length > 1) throw new Error('--check, --budget y --explain no se combinan');
  return opts;
}

/** 0.2.2: `inline` está obsoleto; un aviso por entrada con el comando para migrarla. */
export function inlineWarnings(registry) {
  return registry.consumers.flatMap((c) => c.interfaces.filter((i) => i.design.kind === 'inline').map((i) =>
    `aviso: ${c.addonId}/${i.interfaceId} usa design.kind 'inline' (obsoleto: cada cambio de su diseño exige regenerar Warland API). Migre con: npm run extraer -- --addon ${c.addonId} --interfaz ${i.interfaceId} --out <dir>`));
}

/** @returns {number} código de salida */
export function main(argv, io = {}) {
  const cwd = io.cwd ?? process.cwd();
  const read = io.read ?? ((p) => fs.readFileSync(p));
  const write = io.write ?? ((p, data) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, data); });
  try {
    const opts = parseArgs(argv, process.env);
    const registry = loadRegistry(path.resolve(cwd, opts.registry ?? REGISTRY_PATH));
    if (opts.explain !== undefined) {
      process.stdout.write(formatExplain(explainTitle(registry, opts.explain)));
      return 0;
    }
    for (const w of inlineWarnings(registry)) process.stderr.write(`${w}\n`);
    const rps = resolveRps(registry, {cwd, externalRoot: path.resolve(cwd, opts.externalRoot), overrides: opts.overrides});
    const out = path.resolve(cwd, opts.out ?? SERVER_FORM_OUT);
    // RP que contiene la salida (<rp>/ui/server_form.json): su propio server_form.json no es ajeno.
    const {serverForm, onceBindings} = buildServerForm(registry, rps, {outRp: path.dirname(path.dirname(out)), probeGrid: opts.probeGrid === true});
    if (opts.budget) {
      process.stdout.write(formatBudget(measureBudget(registry, rps, serverForm)));
      process.stdout.write(`binding_condition "once" añadido en copias inline: ${Object.entries(onceBindings).map(([k, v]) => `${k} ${v}`).join(', ') || 'ninguna'}\n`);
      return 0;
    }
    const bytes = serializeServerForm(serverForm);
    const usesFixtures = Object.values(rps).some((p) => p.split(path.sep).join('/').includes('/tests/fixtures/'));
    const underAddon = out.split(path.sep).join('/').includes('/addon/');
    if (!opts.check && usesFixtures && underAddon && !opts.allowFixtures) {
      throw new Error('se niega a escribir bajo addon/ con RP de tests/fixtures; use --allow-fixtures (npm run router:fixtures)');
    }
    if (opts.check) {
      let current;
      try { current = read(out); } catch { current = undefined; }
      if (current === undefined || !Buffer.from(current).equals(bytes)) {
        const roots = Object.entries(rps).map(([id, p]) => `  ${id}: ${p}`).join('\n');
        process.stderr.write(`${out} está desactualizado o ausente: ejecute node tools/router/cli.mjs (con los mismos --rp)\nRP usados:\n${roots}\n`);
        return 1;
      }
      process.stdout.write(`${out} al día\n`);
      return 0;
    }
    write(out, bytes);
    process.stdout.write(`escrito ${out}\n`);
    return 0;
  } catch (e) {
    process.stderr.write(`error: ${e.message}\n`);
    if (/ENOENT|no se pudo leer/.test(e.message)) process.stderr.write('pista: los RP de ../ se buscan bajo la raíz externa; defina WARLAND_EXTERNAL_ROOT (o --external-root) con la carpeta que contiene experiencias/, venue/ y servidor_pruebas_bedrock/\n');
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
