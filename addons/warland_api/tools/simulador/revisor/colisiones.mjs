// Colisiones entre packs activos de un mundo: misma ruta o mismo id en dos packs del conjunto (solo lectura).
// El orden de `conjunto.indices` es la prioridad (el primero gana). Un pack revisado que pierde es un error
// (su recurso no se ve en el juego); si gana sobre un pack de contexto es una sospecha; el contexto contra
// contexto no se informa. Genérico: no distingue packs por su nombre.

/** Archivos que el juego fusiona o que cada pack aporta sin ocultar el de otro: no colisionan por ruta. */
export const ARCHIVOS_FUSIONABLES = Object.freeze([
  'manifest.json', 'pack_icon.png', 'texts/**', 'sounds/sound_definitions.json', 'sounds.json', 'blocks.json',
  'biomes_client.json', 'contents.json', 'textures_list.json', 'textures/terrain_texture.json',
  'textures/item_texture.json', 'textures/flipbook_textures.json', 'ui/_ui_defs.json', 'ui/_global_variables.json',
]);

export const SUPUESTO_PRIORIDAD = 'la prioridad entre packs es el orden del conjunto (primero = mayor prioridad); un pack revisado que pierde una colisión es un error y uno que gana es una sospecha';
export const SUPUESTO_UI = 'los archivos ui/*.json del mismo nombre se fusionan en el juego, por eso su colisión es solo una sospecha y no un error';

const EXT_RUTA = /\.(png|tga|jpe?g|ogg|fsb|wav|json)$/i;
const EXT_TEXTURA = /\.(png|tga|jpe?g)$/i;
const CATEGORIAS_ID = ['entidades', 'attachables', 'geometrias', 'animaciones', 'controladores', 'renderControllers', 'particulas', 'materiales', 'sonidos'];

const FUSIONABLES = new Set(ARCHIVOS_FUSIONABLES.filter((a) => !a.endsWith('/**')));
const esFusionable = (clave) => FUSIONABLES.has(clave) || clave.startsWith('texts/');
const esUi = (clave) => clave.startsWith('ui/') && clave.endsWith('.json');

/** Clave de ruta: minúsculas y, para texturas, sin extensión (así `x.png` y `x.tga` chocan). */
function claveRuta(archivo) {
  const minus = archivo.replace(/\\/g, '/').toLowerCase();
  return minus.startsWith('textures/') ? minus.replace(EXT_TEXTURA, '') : minus;
}

/**
 * `grupos`: Map clave → [{indice, archivo, id}] en orden de prioridad (un elemento por pack).
 * Emite un hallazgo por pack revisado implicado (perdedor: error; ganador sobre contexto: sospecha).
 */
function informarGrupos(grupos, revisados, informe, {tipo, descripcion, siempreSospecha = false}) {
  for (const [, miembros] of grupos) {
    if (miembros.length < 2) continue;
    const [ganador, ...perdedores] = miembros;
    const nombres = (l) => l.map((m) => m.indice.fuente.nombre);
    const datos = {ganador: ganador.indice.fuente.nombre, perdedores: nombres(perdedores)};
    const emitir = (m, gravedad, mensaje) => informe.hallazgo({
      tipo, gravedad: siempreSospecha ? 'sospecha' : gravedad, pack: m.indice.fuente.nombre, archivo: m.archivo, id: m.id, mensaje, datos,
    });
    for (const p of perdedores) {
      if (!revisados.has(p.indice)) continue;
      emitir(p, 'error', `${descripcion} también está en ${datos.ganador}, que tiene prioridad: este recurso no se ve en el juego`);
    }
    if (revisados.has(ganador.indice)) {
      const contexto = perdedores.filter((p) => !revisados.has(p.indice));
      if (contexto.length) emitir(ganador, 'sospecha', `${descripcion} oculta el de ${nombres(contexto).join(', ')} (pack con menos prioridad)`);
    }
  }
}

function agrupar(indices, extraer) {
  const grupos = new Map();
  for (const indice of indices) {
    const vistos = new Set();
    for (const {clave, archivo, id} of extraer(indice)) {
      if (vistos.has(clave)) continue; // dentro de un mismo pack lo cubre `id_duplicado`
      vistos.add(clave);
      let l = grupos.get(clave);
      if (!l) grupos.set(clave, (l = []));
      l.push({indice, archivo, id});
    }
  }
  return grupos;
}

/** ¿Todos los archivos de un duplicado tienen exactamente los mismos bytes? */
function identicos(indice, d) {
  const [primero, ...resto] = d.archivos.map((a) => indice.fuente.leer(a));
  if (!primero) return false;
  return resto.every((b) => b && Buffer.compare(Buffer.from(primero), Buffer.from(b)) === 0);
}

/** Escribe en el informe las colisiones de ruta e id entre los packs del conjunto y los ids duplicados de los revisados. */
export function revisarColisiones(conjunto, revisados, informe) {
  const indices = conjunto.indices;
  const rev = new Set(revisados);
  if (indices.length > 1) informe.supuesto(SUPUESTO_PRIORIDAD);

  // Rutas
  const porRuta = agrupar(indices, function* (indice) {
    for (const archivo of indice.fuente.listar('')) {
      if (!EXT_RUTA.test(archivo)) continue;
      if (!archivo.replace(/\\/g, '/').includes('/')) continue; // archivos de la raíz del pack: no son recursos
      const clave = claveRuta(archivo);
      if (esFusionable(clave)) continue;
      yield {clave, archivo, id: archivo};
    }
  });
  const rutasUi = [...porRuta].filter(([clave, l]) => l.length > 1 && esUi(clave));
  if (rutasUi.some(([, l]) => l.some((m) => rev.has(m.indice)))) informe.supuesto(SUPUESTO_UI);
  informarGrupos(new Map([...porRuta].filter(([clave]) => !esUi(clave))), rev, informe, {tipo: 'colision_ruta', descripcion: 'esta ruta'});
  informarGrupos(new Map(rutasUi), rev, informe, {tipo: 'colision_ruta', descripcion: 'esta ruta (ui)', siempreSospecha: true});

  // Ids
  for (const categoria of CATEGORIAS_ID) {
    informarGrupos(agrupar(indices, function* (indice) {
      for (const [clave, d] of indice[categoria]) yield {clave, archivo: d.archivo, id: d.id};
    }), rev, informe, {tipo: 'colision_id', descripcion: `este id (${categoria})`});
  }
  informarGrupos(agrupar(indices, function* (indice) {
    for (const [clave, d] of indice.idsTextura) yield {clave: `${d.tabla}\0${clave}`, archivo: d.archivo, id: d.id};
  }), rev, informe, {tipo: 'colision_id', descripcion: 'esta clave de textura'});

  // Ids repetidos dentro de un mismo pack revisado
  for (const indice of revisados) {
    for (const d of indice.duplicados) {
      informe.hallazgo({
        tipo: 'id_duplicado', gravedad: identicos(indice, d) ? 'sospecha' : 'error', pack: indice.fuente.nombre, archivo: d.archivos[1] ?? d.archivos[0], id: d.id,
        mensaje: `${d.categoria}: el id está definido ${d.archivos.length} veces en el pack (${d.archivos.join(', ')})${identicos(indice, d) ? '; los archivos son idénticos' : ''}`,
        datos: {categoria: d.categoria, archivos: [...d.archivos]},
      });
    }
  }
}
