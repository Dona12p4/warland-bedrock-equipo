// CLI de registro automático de interfaces.
//   node tools/registro/cli.mjs [--registry <ruta>] [--rp <addonId>=<ruta>]... [--external-root <ruta>]
//       tabla de lo deducido de cada RP frente al registro (igual / nueva / cambia); sale con 1 si hay errores.
//   ... --escribir [--out <ruta>] [--allow-fixtures]
//       escribe el registro y regenera addon/resource_packs/ui/server_form.json (no escribe si hay errores).
//   ... --comprobar
//       solo comprueba; sale con 1 (mensajes en stderr) si el registro no concuerda con lo deducido de los RP.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadRegistry} from '../router/registry.mjs';
import {resolveRps, REGISTRY_PATH, SERVER_FORM_OUT} from '../router/cli.mjs';
import {buildServerForm, serializeServerForm} from '../router/generate.mjs';
import {raizExterna} from '../simulador/rutas.mjs';
import {comprobarRegistro} from './comprobar.mjs';
import {isSafeRelative} from '../router/registry.mjs';
import {proponerCambios, aplicarCambios, serializarRegistro} from './escribir.mjs';

function parseArgs(argv, env) {
  const opts = {comprobar: false, escribir: false, allowFixtures: false, out: undefined, registry: undefined, overrides: {}, externalRoot: raizExterna(env)};
  const value = (i, flag) => {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new Error(`${flag} necesita un valor`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--comprobar') opts.comprobar = true;
    else if (a === '--escribir') opts.escribir = true;
    else if (a === '--allow-fixtures') opts.allowFixtures = true;
    else if (a === '--out') opts.out = value(i++, a);
    else if (a === '--registry') opts.registry = value(i++, a);
    else if (a === '--external-root') opts.externalRoot = value(i++, a);
    else if (a === '--rp') {
      const v = value(i++, a);
      const eq = v.indexOf('=');
      if (eq <= 0 || eq === v.length - 1) throw new Error(`--rp espera <addonId>=<ruta>, recibió ${JSON.stringify(v)}`);
      opts.overrides[v.slice(0, eq)] = v.slice(eq + 1);
    } else throw new Error(`argumento desconocido: ${a}`);
  }
  return opts;
}

const rel = (cwd, p) => path.relative(cwd, p).split(path.sep).join('/');
const ETIQUETA = {igual: 'igual', nueva: 'nueva', cambia: 'cambia'};

function tabla(cambios) {
  const lineas = [];
  for (const addonId of [...new Set(cambios.map((c) => c.addonId))]) {
    lineas.push(addonId);
    for (const c of cambios.filter((x) => x.addonId === addonId)) {
      const d = c.despues;
      let detalle = c.nota ?? `${d.design.control}${d.legacyTitlePrefixes ? ` · prefijos: ${d.legacyTitlePrefixes.map((p) => JSON.stringify(p)).join(', ')}` : ''}`;
      if (c.estado === 'cambia') detalle += ` (antes: ${c.antes.design.control}${c.antes.legacyTitlePrefixes ? ` · prefijos: ${c.antes.legacyTitlePrefixes.map((p) => JSON.stringify(p)).join(', ')}` : ''})`;
      if (c.propuestos?.length) detalle += ` · prefijos propuestos (no se escriben): ${c.propuestos.map((p) => JSON.stringify(p)).join(', ')}`;
      lineas.push(`  ${c.interfaceId.padEnd(12)} ${ETIQUETA[c.estado].padEnd(6)} ${detalle}`);
    }
  }
  return lineas.join('\n');
}

/** @returns {number} código de salida */
export function main(argv, io = {}) {
  const cwd = io.cwd ?? process.cwd();
  try {
    const opts = parseArgs(argv, process.env);
    if (opts.comprobar && opts.escribir) throw new Error('--comprobar y --escribir no se combinan');
    const registryPath = path.resolve(cwd, opts.registry ?? REGISTRY_PATH);
    const cargado = loadRegistry(registryPath);
    // Un addon que solo existe en --rp se trata como consumidor provisional: sus marcas salen como interfaces nuevas.
    const externalRoot = path.resolve(cwd, opts.externalRoot);
    const registry = structuredClone(cargado);
    for (const [id, ruta] of Object.entries(opts.overrides)) {
      if (!registry.consumers.some((c) => c.addonId === id)) {
        registry.consumers.push({addonId: id, contractVersion: 1, rpPath: path.resolve(cwd, ruta), interfaces: []});
      }
    }
    const rps = resolveRps(registry, {cwd, externalRoot, overrides: opts.overrides});
    const {errores, avisos, deducido} = comprobarRegistro(registry, rps);
    if (opts.comprobar) {
      for (const a of avisos) process.stderr.write(`aviso: ${a}\n`);
      for (const e of errores) process.stderr.write(`error: ${e.mensaje}\n`);
      if (errores.length) return 1;
      process.stdout.write(`registro al día (${registry.consumers.length} addons comprobados)\n`);
      return 0;
    }
    const cambios = proponerCambios(registry, deducido);
    process.stdout.write(`${tabla(cambios)}\n`);
    for (const a of avisos) process.stderr.write(`aviso: ${a}\n`);
    for (const e of errores) process.stderr.write(`error: ${e.mensaje}\n`);
    if (!opts.escribir) return errores.length ? 1 : 0;
    // Lo que `sin_registrar` denuncia es justo lo que escribir arregla; cualquier otro error bloquea.
    const bloqueantes = errores.filter((e) => e.tipo !== 'sin_registrar');
    if (bloqueantes.length) {
      process.stderr.write(`error: no se escribe nada: ${bloqueantes.length} error(es) por corregir en los RP o en el registro\n`);
      return 1;
    }
    // Un addon que solo vino por --rp se escribe únicamente si recibe alguna interfaz, con una ruta que el registro admite.
    for (const c of cambios) {
      if (c.estado === 'igual' || cargado.consumers.some((x) => x.addonId === c.addonId)) continue;
      const abs = path.resolve(cwd, opts.overrides[c.addonId]);
      const dentro = rel(cwd, abs);
      const hermano = rel(externalRoot, abs);
      c.rpPath = isSafeRelative(dentro) ? dentro : isSafeRelative(hermano) ? `../${hermano}` : undefined;
      if (!c.rpPath) throw new Error(`${c.addonId}: la ruta del RP ${JSON.stringify(opts.overrides[c.addonId])} no se puede registrar: debe quedar dentro de warland_api/ o bajo la raíz externa (--external-root / WARLAND_EXTERNAL_ROOT); no se escribe nada`);
    }
    const sinCambio = errores.filter((e) => e.tipo === 'sin_registrar' && !cambios.some((c) => c.addonId === e.addonId && c.interfaceId === e.interfaceId && c.estado !== 'igual'));
    if (sinCambio.length) {
      for (const e of sinCambio) {
        const motivo = avisos.find((a) => a.includes(e.archivo) && a.includes('no se pudo deducir el control'));
        process.stderr.write(`error: no se escribe nada: ${e.addonId}/${e.interfaceId} (${e.archivo}) no se puede registrar solo: ${motivo ?? 'no se dedujo su control'}\n`);
      }
      return 1;
    }
    const nuevo = aplicarCambios(cargado, cambios);
    const out = path.resolve(cwd, opts.out ?? SERVER_FORM_OUT);
    const usesFixtures = Object.values(rps).some((p) => p.split(path.sep).join('/').includes('/tests/fixtures/'));
    const underAddon = out.split(path.sep).join('/').includes('/addon/');
    if (usesFixtures && (underAddon || registryPath === path.resolve(cwd, REGISTRY_PATH)) && !opts.allowFixtures) {
      throw new Error('se niega a escribir el registro o el enrutador reales con RP de tests/fixtures; use --allow-fixtures (o --registry y --out de prueba)');
    }
    const {serverForm} = buildServerForm(nuevo, rps, {outRp: path.dirname(path.dirname(out))});
    const escritos = [];
    const escribe = (ruta, datos) => {
      let actual;
      try { actual = fs.readFileSync(ruta); } catch { actual = undefined; }
      if (actual === undefined || !Buffer.from(actual).equals(Buffer.from(datos))) {
        fs.mkdirSync(path.dirname(ruta), {recursive: true});
        fs.writeFileSync(ruta, datos);
        escritos.push(rel(cwd, ruta));
      }
    };
    escribe(registryPath, serializarRegistro(nuevo));
    escribe(out, serializeServerForm(serverForm));
    process.stdout.write(escritos.length ? `escrito: ${escritos.join(', ')}\n` : 'sin cambios: registro y enrutador ya estaban al día\n');
    return 0;
  } catch (e) {
    process.stderr.write(`error: ${e.message}\n`);
    return 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
