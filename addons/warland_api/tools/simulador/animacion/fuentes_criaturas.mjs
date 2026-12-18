// Fuentes de criaturas (solo lectura): RP del registro, packs activos de un mundo y carpetas `--pack`.
// Un solo `Conjunto` con los packs por prioridad (`--pack` > mundo > registro) y el cliente vanilla como último recurso.
// De cada pack solo se indexan al abrir las entidades y los attachables (con definición); el resto de categorías se indexa
// al pedir una criatura (`asegurarCategoria`).
import fs from 'node:fs';
import {abrirPackCarpeta, abrirVanilla} from '../packs/fuentes.mjs';
import {indexarPack, crearConjunto} from '../packs/indice.mjs';
import {packsDelMundo, packsDelRegistro} from '../packs/mundo.mjs';
import {localizarCliente} from '../render/cliente_vanilla.mjs';
import {rutaExterna} from '../rutas.mjs';
import {rpsDelEscenario} from '../render/recursos.mjs';
import {sinRutas} from '../sin_rutas.mjs';

const limpio = (t) => sinRutas(t, {generico: true});

export const MUNDO_PRUEBAS_REL = 'servidor_pruebas_bedrock/worlds/Warland Sports Pruebas';

/** Ruta del mundo de pruebas si existe bajo la raíz externa; si no, `undefined`. */
export function mundoPorDefecto() {
  const ruta = rutaExterna(MUNDO_PRUEBAS_REL);
  try { return fs.statSync(ruta).isDirectory() ? ruta : undefined; } catch { return undefined; }
}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const TIPOS = [['entidades', 'entidad'], ['attachables', 'attachable']];

/** Agrega un aviso sin repetirlo. */
export function avisar(f, texto) {
  if (!f.avisados.has(texto)) { f.avisados.add(texto); f.avisos.push(texto); }
}

/** Addon de una criatura: el espacio de nombres de su id o, sin él, el nombre del pack. */
export function addonDe(id, pack) {
  const i = id.indexOf(':');
  return i > 0 ? id.slice(0, i) : pack;
}

function realpath(dir) {
  try { return fs.realpathSync(dir); } catch { return dir; }
}

/**
 * @param {{registro?: boolean, mundo?: string, packs?: string[], router?: object, cliente?: object|null}} opciones
 * `cliente` por defecto se localiza; `null` = sin cliente vanilla.
 */
export function abrirFuentes({registro = true, mundo, packs = [], router = {}, cliente = localizarCliente()} = {}) {
  const avisos = [];
  const fuentes = [];
  const grupos = new Map(); // addon → packs
  const candidatos = []; // {dir, nombre, addon}
  for (const dir of packs) {
    fuentes.push({tipo: 'pack', nombre: limpio(dir)});
    candidatos.push({dir, nombre: undefined});
  }
  if (mundo) {
    fuentes.push({tipo: 'mundo', nombre: limpio(mundo)});
    const m = packsDelMundo(mundo);
    for (const a of m.avisos) avisos.push(limpio(`mundo ${limpio(mundo)}: ${a}`));
    for (const p of m.packs) candidatos.push({dir: p.dir, nombre: p.nombre});
  }
  if (registro) {
    fuentes.push({tipo: 'registro', nombre: 'registro'});
    try {
      for (const p of packsDelRegistro({router})) candidatos.push({dir: p.dir, nombre: p.nombre, addon: p.nombre});
    } catch (e) { avisos.push(limpio(`registro: no se pudo resolver los RP (${e.message})`)); }
  }

  const indices = [];
  const vistos = new Set();
  for (const c of candidatos) {
    const real = realpath(c.dir);
    if (vistos.has(real)) continue; // el mismo pack por dos fuentes: cuenta el de mayor prioridad
    vistos.add(real);
    if (!fs.existsSync(c.dir)) { avisos.push(`pack ${limpio(c.dir)}: no existe`); continue; }
    const fuente = abrirPackCarpeta(c.dir, c.nombre ? {nombre: c.nombre} : {});
    avisos.push(...fuente.avisos.map(limpio));
    const indice = indexarPack(fuente, {categorias: ['entidades', 'attachables']});
    avisos.push(...indice.avisos.map(limpio));
    for (const d of indice.duplicados) avisos.push(`${fuente.nombre}: ${d.categoria === 'entidades' ? 'entidad' : 'attachable'} ${d.id} repetido en ${d.archivos.join(', ')} (gana el primero)`);
    indices.push(indice);
    const addon = c.addon ?? fuente.nombre;
    if (!grupos.has(addon)) grupos.set(addon, []);
    grupos.get(addon).push(fuente.nombre);
  }

  const vanilla = cliente ? abrirVanilla(cliente) : undefined;
  const f = {
    conjunto: crearConjunto(indices, {vanilla}),
    indices,
    grupos: [...grupos].map(([addon, p]) => ({addon, packs: p})),
    avisos,
    fuentes,
    avisados: new Set(avisos),
    vanilla,
    cargadas: new Set(), // categorías ya indexadas
    criaturas: undefined, // Map `${tipo}\0${idMinus}` → {id, tipo, indice, archivo, def} (la de mayor prioridad)
    candidatas: [], // todas las definiciones, por prioridad (también las que pierden)
    rig: undefined,
    cacheDefs: new Map(),
    dirMundo: mundo, // para localizar el BP de cada RP (`bpDelPack`)
    cacheBp: new Map(), // dir del BP → {identificador en minúsculas → description.properties}
  };
  indexarCriaturas(f);
  return f;
}

/** Fuentes del menú: los RP del escenario (`cliente` ya resuelto: `null` o un cliente disponible). */
export function abrirFuentesDeEscenario({escenario, router, cliente}) {
  return abrirFuentes({registro: false, packs: Object.values(rpsDelEscenario({escenario, router}).rps).filter(Boolean), router, cliente});
}

function indexarCriaturas(f) {
  f.criaturas = new Map();
  for (const indice of f.indices) {
    for (const [categoria, tipo] of TIPOS) {
      for (const [clave, e] of indice[categoria]) {
        const k = `${tipo}\0${clave}`;
        const previa = f.criaturas.get(k);
        f.candidatas.push({id: e.id, tipo, indice, archivo: e.archivo, def: e.def});
        if (previa) {
          avisar(f, `${tipo} ${e.id} repetido: gana ${previa.indice.fuente.nombre}, se ignora ${indice.fuente.nombre} (${e.archivo})`);
        } else {
          f.criaturas.set(k, {id: e.id, tipo, indice, archivo: e.archivo, def: e.def});
        }
      }
    }
  }
}

/** Indexa una categoría de todos los packs (solo `{id, archivo}`); las definiciones se piden con `definicionDe`. */
export function asegurarCategoria(f, categoria) {
  if (f.cargadas.has(categoria)) return;
  f.cargadas.add(categoria);
  for (const indice of f.indices) {
    const nuevo = indexarPack(indice.fuente, {categorias: [categoria], conDef: false});
    indice[categoria] = nuevo[categoria];
    if (categoria === 'texturas') { indice.flipbooks = nuevo.flipbooks; indice.idsTextura = nuevo.idsTextura; }
    for (const a of nuevo.avisos) avisar(f, a);
    indice.duplicados.push(...nuevo.duplicados);
  }
}

/** Definición de una entrada resuelta (los packs la guardan sin `def`: se relee su archivo, con una caché pequeña). */
export function definicionDe(f, categoria, entrada) {
  if (!entrada) return undefined;
  if (entrada.def !== undefined) return entrada.def;
  const clave = `${categoria}\0${entrada.indice.fuente.nombre}\0${entrada.archivo}`;
  let mapa = f.cacheDefs.get(clave);
  if (!mapa) {
    const fuente = Object.create(entrada.indice.fuente);
    fuente.listar = () => [entrada.archivo];
    const i = indexarPack(fuente, {categorias: [categoria]});
    for (const a of i.avisos) avisar(f, a);
    mapa = i[categoria];
    if (f.cacheDefs.size >= 16) f.cacheDefs.delete(f.cacheDefs.keys().next().value);
    f.cacheDefs.set(clave, mapa);
  }
  const e = mapa.get(entrada.id.toLowerCase());
  return e && e.def;
}

/** Id de geometría de la descripción de una criatura (`default` o la primera), sin la herencia `:padre`. */
export function geometriaPrincipal(desc) {
  const g = esObjeto(desc && desc.geometry) ? desc.geometry : {};
  const id = typeof g.default === 'string' ? g.default : Object.values(g).find((v) => typeof v === 'string');
  return id ? id.split(':')[0] : undefined;
}

/**
 * Criaturas agrupadas por addon (espacio de nombres del id o nombre del pack) y ordenadas por id.
 * Una sin geometría resoluble sale sin `geometria` y con aviso.
 */
export function listarCriaturas(f) {
  asegurarCategoria(f, 'geometrias');
  const porAddon = new Map();
  for (const c of f.criaturas.values()) {
    const pack = c.indice.fuente.nombre;
    const desc = esObjeto(c.def) && esObjeto(c.def.description) ? c.def.description : {};
    const item = {id: c.id, tipo: c.tipo, pack};
    const gid = geometriaPrincipal(desc);
    if (gid && f.conjunto.resolver('geometrias', gid)) item.geometria = gid;
    else avisar(f, `${pack}: ${c.tipo} ${c.id}: ${gid ? `la geometría ${gid} no se resuelve` : 'sin geometría'}; se lista sin geometría`);
    const addon = addonDe(c.id, pack);
    if (!porAddon.has(addon)) porAddon.set(addon, []);
    porAddon.get(addon).push(item);
  }
  return [...porAddon]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([addon, criaturas]) => ({addon, criaturas: criaturas.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : x.tipo < y.tipo ? -1 : x.tipo > y.tipo ? 1 : 0))}));
}
