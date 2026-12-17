// Comprobación de referencias de entidades y attachables de los packs revisados (solo lectura).
// Cada referencia se resuelve con el conjunto de packs (y vanilla si lo hay); lo que no se resuelve es un error
// si no puede venir de vanilla (espacio de nombres propio, o hay cliente vanilla) y un aviso en caso contrario.

const EXT_AUDIO = ['.ogg', '.fsb', '.wav'];
const EXT_TEXTURA = /\.(png|tga|jpe?g)$/i;

export const SUPUESTO_REFERENCIAS = 'sin cliente vanilla, las referencias fuera de los espacios de nombres y carpetas propios de los packs revisados no se pueden verificar y salen como avisos; con cliente vanilla, todo lo que no está en los packs ni en vanilla es un error';

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const cadenas = (obj) => (esObjeto(obj) ? Object.values(obj).filter((v) => typeof v === 'string' && v) : []);
const minus = (s) => String(s).toLowerCase();

/** Espacio de nombres de un id según su tipo (`animation.<ns>.…`, `controller.animation.<ns>.…`, `geometry.<ns>…`, `<ns>:…`). */
function espacioDe(familia, id) {
  const s = minus(id);
  if (familia === 'identificador') {
    const i = s.indexOf(':');
    return i > 0 && s.slice(0, i) !== 'minecraft' ? s.slice(0, i) : undefined;
  }
  const partes = s.split('.');
  if (familia === 'geometria') return partes[0] === 'geometry' && partes.length >= 3 ? partes[1] : undefined;
  if (familia === 'animacion') return partes[0] === 'animation' && partes.length >= 3 ? partes[1] : undefined;
  if (familia === 'controlador') return partes[0] === 'controller' && partes[1] === 'animation' && partes.length >= 4 ? partes[2] : undefined;
  if (familia === 'render') return partes[0] === 'controller' && partes[1] === 'render' && partes.length >= 4 ? partes[2] : undefined;
  if (familia === 'sonido') return partes.length >= 3 ? `${partes[0]}.${partes[1]}` : undefined;
  return undefined;
}

const FAMILIA = {
  geometrias: 'geometria', animaciones: 'animacion', controladores: 'controlador', renderControllers: 'render',
  sonidos: 'sonido', entidades: 'identificador', attachables: 'identificador', particulas: 'identificador',
};

/** Espacios de nombres que definen los packs revisados, por familia de id. */
function espaciosDeNombres(revisados) {
  const ns = {};
  for (const indice of revisados) {
    for (const [categoria, familia] of Object.entries(FAMILIA)) {
      for (const e of indice[categoria].values()) {
        const n = espacioDe(familia, e.id);
        if (n) (ns[familia] ??= new Set()).add(n);
      }
    }
  }
  return ns;
}

function nombresDeHuesos(def) {
  return Array.isArray(def && def.bones) ? def.bones.map((b) => b && b.name).filter((n) => typeof n === 'string') : [];
}

/** Efectos de sonido (`effect`) de una animación: `sound_effects` por tiempo, con objeto o lista. */
function efectosDeSonido(def) {
  const salida = [];
  const se = def && def.sound_effects;
  const entradas = Array.isArray(se) ? se : esObjeto(se) ? Object.values(se) : [];
  for (const e of entradas) for (const x of Array.isArray(e) ? e : [e]) if (esObjeto(x) && typeof x.effect === 'string') salida.push(x.effect);
  return salida;
}

export function revisarReferencias(conjunto, revisados, informe) {
  informe.supuesto(SUPUESTO_REFERENCIAS);
  const enRevisados = new Set(revisados);
  const espacios = espaciosDeNombres(revisados);
  const vistos = new Set();
  const usoAnimaciones = new Map(); // clave → {anim, huesos: Set}

  const archivosPropios = []; // rutas en minúsculas de textures/ y sounds/ de los packs revisados
  for (const indice of revisados) {
    for (const d of ['textures', 'sounds']) for (const f of indice.fuente.listar(d)) archivosPropios.push(minus(f));
  }
  const carpetaPropia = (ruta) => {
    const partes = minus(ruta).replace(/\\/g, '/').split('/');
    const n = partes[0] === 'textures' ? 3 : partes[0] === 'sounds' ? 2 : 0;
    if (!n || partes.length <= n) return false;
    const prefijo = partes.slice(0, n).join('/') + '/';
    return archivosPropios.some((f) => f.startsWith(prefijo));
  };
  const esPropio = (familia, id) => {
    if (familia === 'ruta') return carpetaPropia(id);
    const n = espacioDe(familia, id);
    return Boolean(n && espacios[familia] && espacios[familia].has(n));
  };

  /** Escribe un hallazgo una sola vez por (tipo, pack, archivo, id, entidad). */
  const hallazgo = (h) => {
    const clave = `${h.tipo}\0${h.pack}\0${h.archivo}\0${h.id}\0${h.datos && h.datos.entidad}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    informe.hallazgo(h);
  };

  let ultimoFueError = false;
  const ausente = (tipo, nombreTipo, id, ctx, familia, categoria) => {
    ultimoFueError = false;
    const vanillaFiable = conjunto.hayVanilla && !(categoria && conjunto.vanillaVacia(categoria));
    if (conjunto.hayVanilla && !vanillaFiable && !esPropio(familia, id)) {
      informe.aviso(`el índice vanilla de ${categoria} está vacío o no se pudo leer: no se verifica ${nombreTipo} ${id} (${ctx.pack}: ${ctx.archivo})`);
    } else if (vanillaFiable || esPropio(familia, id)) {
      ultimoFueError = true;
      hallazgo({tipo, gravedad: 'error', pack: ctx.pack, archivo: ctx.archivo, id, mensaje: `${nombreTipo} ${id} no existe en ningún pack${vanillaFiable ? ' ni en vanilla' : ''}`, datos: {entidad: ctx.entidad}});
    } else {
      informe.aviso(`sin cliente vanilla: no se verifica ${nombreTipo} ${id} (${ctx.pack}: ${ctx.archivo})`);
    }
  };

  const otrasMayusculas = (tipo, nombreTipo, id, real, ctx) => {
    hallazgo({tipo: 'mayusculas_distintas', gravedad: 'sospecha', pack: ctx.pack, archivo: ctx.archivo, id, mensaje: `${nombreTipo} ${id} solo existe como ${real} (el juego distingue mayúsculas en Linux y Android)`, datos: {entidad: ctx.entidad, referenciaDe: tipo}});
  };

  /** Resuelve un id de `categoria`; `undefined` si falta (ya informado). */
  const ref = (tipo, nombreTipo, categoria, id, ctx) => {
    if (typeof id !== 'string' || !id) return undefined;
    const r = conjunto.resolver(categoria, id);
    if (!r) { ausente(tipo, nombreTipo, id, ctx, FAMILIA[categoria], categoria); return undefined; }
    if (r.id !== id) otrasMayusculas(tipo, nombreTipo, id, r.id, ctx);
    return r;
  };

  const refTextura = (ruta, ctx) => {
    if (typeof ruta !== 'string' || !ruta) return;
    const limpia = ruta.replace(/\\/g, '/').replace(EXT_TEXTURA, '');
    const t = conjunto.textura(ruta);
    if (!t) { ausente('textura_ausente', 'textura', ruta, ctx, 'ruta', 'texturas'); return; }
    const real = t.archivo.replace(EXT_TEXTURA, '');
    if (real !== limpia) otrasMayusculas('textura_ausente', 'textura', ruta, real, ctx);
  };

  const revisarAudio = (def, ctx) => {
    const lista = Array.isArray(def.sounds) ? def.sounds : [];
    for (const s of lista) {
      const nombre = typeof s === 'string' ? s : esObjeto(s) && typeof s.name === 'string' ? s.name : undefined;
      if (!nombre) continue;
      const candidatos = EXT_AUDIO.some((x) => minus(nombre).endsWith(x)) ? [nombre] : EXT_AUDIO.map((x) => nombre + x);
      let hallado;
      for (const c of candidatos) { hallado = conjunto.buscarArchivo(c); if (hallado) break; }
      if (!hallado) { ausente('audio_ausente', 'audio', nombre, ctx, 'ruta'); continue; }
      if (!hallado.exacto) otrasMayusculas('audio_ausente', 'audio', nombre, hallado.nombre, ctx);
    }
  };

  const revisarDefSonido = (r) => {
    if (!r || !enRevisados.has(r.indice) || !r.def) return;
    const clave = `audio\0${minus(r.id)}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    revisarAudio(r.def, {pack: r.indice.fuente.nombre, archivo: r.archivo, entidad: r.id});
  };

  const refSonido = (id, ctx) => revisarDefSonido(ref('sonido_ausente', 'sonido', 'sonidos', id, ctx));

  const estadosRevisados = new Set();
  const revisarControlador = (c, animacionesEntidad, ctx) => {
    const def = c.def;
    if (!esObjeto(def)) return;
    const estados = esObjeto(def.states) ? def.states : {};
    const nombres = new Set(Object.keys(estados).map(minus));
    const cctx = {pack: c.indice.fuente.nombre, archivo: c.archivo, entidad: c.id};
    const estadoAusente = (nombre, donde) => {
      if (nombres.has(minus(nombre))) return;
      hallazgo({tipo: 'estado_ausente', gravedad: 'error', pack: cctx.pack, archivo: cctx.archivo, id: `${c.id}/${nombre}`, mensaje: `el controlador ${c.id} ${donde} el estado ${nombre}, que no existe`, datos: {entidad: c.id}});
    };
    if (!estadosRevisados.has(minus(c.id))) {
      estadosRevisados.add(minus(c.id));
      estadoAusente(typeof def.initial_state === 'string' ? def.initial_state : 'default', 'arranca en');
      for (const [nombre, estado] of Object.entries(estados)) {
        for (const t of esObjeto(estado) && Array.isArray(estado.transitions) ? estado.transitions : []) {
          if (esObjeto(t)) for (const destino of Object.keys(t)) estadoAusente(destino, `pasa desde ${nombre} a`);
        }
      }
    }
    for (const [nombre, estado] of Object.entries(estados)) {
      for (const a of esObjeto(estado) && Array.isArray(estado.animations) ? estado.animations : []) {
        const corto = typeof a === 'string' ? a : esObjeto(a) ? Object.keys(a)[0] : undefined;
        if (!corto || animacionesEntidad.has(minus(corto))) continue;
        hallazgo({tipo: 'animacion_de_estado_ausente', gravedad: 'error', pack: cctx.pack, archivo: cctx.archivo, id: `${c.id}/${nombre}/${corto}`, mensaje: `el estado ${nombre} de ${c.id} anima ${corto}, que ${ctx.entidad} no declara en description.animations`, datos: {entidad: ctx.entidad}});
      }
    }
  };

  const revisarEntidad = (indice, e) => {
    const def = e.def;
    const d = esObjeto(def) && esObjeto(def.description) ? def.description : undefined;
    if (!d) return;
    const ctx = {pack: indice.fuente.nombre, archivo: e.archivo, entidad: e.id};

    const huesos = new Set();
    let dudosa; // 'aviso' (geometría no verificable) o 'error' (ya informada como error)
    const geoms = cadenas(d.geometry);
    if (!geoms.length) dudosa = 'aviso';
    for (const g of geoms) {
      const r = ref('geometria_ausente', 'geometría', 'geometrias', g, ctx);
      if (!r) { if (dudosa !== 'aviso') dudosa = ultimoFueError ? 'error' : 'aviso'; continue; }
      const bs = nombresDeHuesos(r.def);
      if (!bs.length) dudosa = 'aviso';
      for (const b of bs) huesos.add(minus(b));
    }
    for (const t of cadenas(d.textures)) refTextura(t, ctx);
    for (const m of cadenas(d.materials)) ref('material_ausente', 'material', 'materiales', m, ctx);
    for (const p of cadenas(d.particle_effects)) ref('particula_ausente', 'partícula', 'particulas', p, ctx);
    const rcs = Array.isArray(d.render_controllers) ? d.render_controllers : [];
    for (const rc of rcs) {
      for (const id of typeof rc === 'string' ? [rc] : esObjeto(rc) ? Object.keys(rc) : []) ref('render_controller_ausente', 'render controller', 'renderControllers', id, ctx);
    }

    const sonidosEntidad = new Map(Object.entries(esObjeto(d.sound_effects) ? d.sound_effects : {}).filter(([, v]) => typeof v === 'string').map(([k, v]) => [minus(k), v]));
    for (const id of sonidosEntidad.values()) refSonido(id, ctx);

    const animaciones = esObjeto(d.animations) ? d.animations : {};
    const cortos = new Set(Object.keys(animaciones).map(minus));
    for (const id of cadenas(animaciones)) {
      if (minus(id).startsWith('controller.animation.')) {
        const c = ref('controlador_ausente', 'controlador', 'controladores', id, ctx);
        if (c && enRevisados.has(c.indice)) revisarControlador(c, cortos, ctx);
        continue;
      }
      const a = ref('animacion_ausente', 'animación', 'animaciones', id, ctx);
      if (!a || !enRevisados.has(a.indice)) continue;
      const clave = minus(a.id);
      let uso = usoAnimaciones.get(clave);
      if (!uso) usoAnimaciones.set(clave, (uso = {anim: a, huesos: new Set(), dudosa: undefined}));
      if (dudosa === 'aviso' || (dudosa && !uso.dudosa)) uso.dudosa = dudosa;
      for (const h of huesos) uso.huesos.add(h);
      for (const efecto of efectosDeSonido(a.def)) refSonido(sonidosEntidad.get(minus(efecto)) ?? efecto, ctx);
    }
  };

  for (const indice of revisados) {
    for (const categoria of ['entidades', 'attachables']) for (const e of indice[categoria].values()) revisarEntidad(indice, e);
  }

  // Toda definición de sonido de los packs revisados (la reproduzca una entidad o un script): su audio debe existir.
  // La definición que gana es la que cuenta; una tapada por otro pack la informa la comprobación de colisiones.
  for (const indice of revisados) {
    for (const e of indice.sonidos.values()) revisarDefSonido(conjunto.resolver('sonidos', e.id));
  }

  for (const {anim, huesos, dudosa} of usoAnimaciones.values()) {
    const propios = esObjeto(anim.def && anim.def.bones) ? Object.keys(anim.def.bones) : [];
    if (!propios.length) continue;
    if (dudosa === 'error') continue;
    if (dudosa === 'aviso' || !huesos.size) { informe.aviso(`huesos no verificables: ${anim.id} (${anim.indice.fuente.nombre}: ${anim.archivo}) depende de una geometría sin resolver o sin huesos legibles`); continue; }
    for (const b of propios) {
      if (huesos.has(minus(b))) continue;
      hallazgo({tipo: 'hueso_ausente', gravedad: 'error', pack: anim.indice.fuente.nombre, archivo: anim.archivo, id: `${anim.id}/${b}`, mensaje: `la animación ${anim.id} anima el hueso ${b}, que no está en ninguna geometría de las entidades que la usan`, datos: {hueso: b}});
    }
  }
}
