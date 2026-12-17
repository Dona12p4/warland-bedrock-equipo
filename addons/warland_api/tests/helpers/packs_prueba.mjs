// Ayudantes de prueba para los lectores de packs: medios sintéticos y packs de carpeta construidos a mano.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pngDesdeRgba} from '../../tools/simulador/muestras/png.mjs';

// CRC de Ogg: polinomio 0x04c11db7, sin reflejar, valor inicial 0.
const TABLA = Array.from({length: 256}, (_, n) => {
  let r = n << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});
function crcOgg(b) {
  let c = 0;
  for (const v of b) c = ((c << 8) ^ TABLA[((c >>> 24) ^ v) & 255]) >>> 0;
  return c;
}

function paginaOgg({serie = 1, secuencia, granule, banderas = 0, cuerpo}) {
  const segs = [];
  let resto = cuerpo.length;
  while (resto >= 255) {
    segs.push(255);
    resto -= 255;
  }
  segs.push(resto);
  const p = Buffer.alloc(27 + segs.length + cuerpo.length);
  p.write('OggS', 0, 'ascii');
  p[5] = banderas;
  p.writeBigInt64LE(BigInt(granule), 6);
  p.writeUInt32LE(serie, 14);
  p.writeUInt32LE(secuencia, 18);
  p[26] = segs.length;
  segs.forEach((s, i) => (p[27 + i] = s));
  Buffer.from(cuerpo).copy(p, 27 + segs.length);
  p.writeUInt32LE(crcOgg(p), 22);
  return p;
}

function oggDe(ident, muestras, paginas) {
  const lista = [paginaOgg({secuencia: 0, granule: 0, banderas: 2, cuerpo: ident})];
  const n = Math.max(1, paginas - 1);
  for (let i = 1; i <= n; i++) {
    const g = i === n ? muestras : Math.floor((muestras * i) / n);
    lista.push(paginaOgg({secuencia: i, granule: g, banderas: i === n ? 4 : 0, cuerpo: Buffer.alloc(20, i)}));
  }
  return new Uint8Array(Buffer.concat(lista));
}

/** Ogg Vorbis sintético de `muestras` muestras a `tasa` Hz (páginas con CRC correcto). */
export function oggVorbis({tasa, muestras, paginas = 3}) {
  const ident = Buffer.alloc(30);
  ident[0] = 1;
  ident.write('vorbis', 1, 'ascii');
  ident[11] = 2; // canales
  ident.writeUInt32LE(tasa, 12);
  return oggDe(ident, muestras, paginas);
}

/** Ogg Opus sintético; `muestras` es el granule final (a 48 kHz, incluye `preskip`). */
export function oggOpus({preskip, muestras}) {
  const ident = Buffer.alloc(19);
  ident.write('OpusHead', 0, 'ascii');
  ident[8] = 1;
  ident[9] = 2;
  ident.writeUInt16LE(preskip, 10);
  ident.writeUInt32LE(48000, 12);
  return oggDe(ident, muestras, 3);
}

/** PNG RGBA de `ancho`×`alto`; `pixel(x, y)` devuelve [r, g, b, a]. */
export function pngConAlfa(ancho, alto, pixel) {
  const rgba = new Uint8Array(ancho * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) rgba.set(pixel(x, y), (y * ancho + x) * 4);
  return pngDesdeRgba(ancho, alto, rgba);
}

/** TGA de 32 bits de `ancho`×`alto`; `pixel(x, y)` devuelve [r, g, b, a] (y = 0 es la fila de arriba de la imagen). */
export function tgaConAlfa(ancho, alto, pixel, {rle = false, origenArriba = false} = {}) {
  const cab = Buffer.alloc(18);
  cab[2] = rle ? 10 : 2;
  cab.writeUInt16LE(ancho, 12);
  cab.writeUInt16LE(alto, 14);
  cab[16] = 32;
  cab[17] = 8 | (origenArriba ? 0x20 : 0);
  const filas = [];
  for (let k = 0; k < alto; k++) filas.push(origenArriba ? k : alto - 1 - k);
  const px = [];
  for (const y of filas) for (let x = 0; x < ancho; x++) { const [r, g, b, a] = pixel(x, y); px.push(Buffer.from([b, g, r, a])); }
  if (!rle) return new Uint8Array(Buffer.concat([cab, ...px]));
  // RLE: un paquete por píxel, repetido si el siguiente es igual (de a lo sumo 128).
  const out = [cab];
  for (let i = 0; i < px.length;) {
    let n = 1;
    while (i + n < px.length && n < 128 && px[i + n].equals(px[i])) n++;
    if (n > 1) out.push(Buffer.from([0x80 | (n - 1)]), px[i]);
    else out.push(Buffer.from([0]), px[i]);
    i += n;
  }
  return new Uint8Array(Buffer.concat(out));
}

/** Escribe `archivos` (ruta relativa → objeto JSON, texto o bytes) bajo `dir` y devuelve `dir`. */
export function crearPack(dir, archivos) {
  for (const [rel, contenido] of Object.entries(archivos)) {
    const destino = path.join(dir, rel);
    fs.mkdirSync(path.dirname(destino), {recursive: true});
    const esBytes = typeof contenido === 'string' || contenido instanceof Uint8Array;
    fs.writeFileSync(destino, esBytes ? contenido : JSON.stringify(contenido, null, 2));
  }
  return dir;
}

const UUID_ROTO = 'cccccccc-0000-4000-8000-000000000003';
const manifiestoRoto = {format_version: 2, header: {name: 'Pack roto', uuid: UUID_ROTO, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'cccccccc-0000-4000-8000-000000000004', version: [1, 0, 0]}]};

/** Pack de recursos inventado con una referencia rota de cada tipo (y una textura con otras mayúsculas). Devuelve `dir`. */
export function packReferenciasRotas(dir) {
  return crearPack(dir, {
    'manifest.json': manifiestoRoto,
    'entity/bicho.entity.json': {
      format_version: '1.10.0',
      'minecraft:client_entity': {
        description: {
          identifier: 'prueba:bicho',
          geometry: {default: 'geometry.prueba.falta', cuerpo: 'geometry.prueba.cuerpo'},
          textures: {default: 'textures/entity/prueba/nada', otra: 'textures/entity/prueba/Bicho'},
          materials: {default: 'entity_alphatest'},
          animations: {
            caminar: 'animation.prueba.caminar',
            falta: 'animation.prueba.falta',
            ctrl: 'controller.animation.prueba.falta',
            propio: 'controller.animation.prueba.propio',
          },
          render_controllers: ['controller.render.prueba.falta'],
          particle_effects: {chispa: 'prueba:chispa'},
          sound_effects: {a: 'prueba.sonido.falta', b: 'prueba.sonido.def'},
        },
      },
    },
    'models/entity/cuerpo.geo.json': {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.prueba.cuerpo', texture_width: 16, texture_height: 16}, bones: [{name: 'cuerpo'}]}]},
    'textures/entity/prueba/bicho.png': pngConAlfa(2, 2, () => [1, 2, 3, 255]),
    'animations/bicho.animation.json': {format_version: '1.8.0', animations: {'animation.prueba.caminar': {animation_length: 1, bones: {cuerpo: {}}, sound_effects: {'0.0': {effect: 'b'}}}, 'animation.prueba.mover': {bones: {cuerpo: {}, cola: {}}}}},
    'render_controllers/bicho.rc.json': {format_version: '1.8.0', render_controllers: {'controller.render.prueba.cuerpo': {geometry: 'Geometry.default'}}},
    'entity/otro.entity.json': {'minecraft:client_entity': {description: {identifier: 'prueba:otro', geometry: {default: 'geometry.prueba.cuerpo'}, animations: {mover: 'animation.prueba.mover'}}}},
    'animation_controllers/bicho.ac.json': {format_version: '1.10.0', animation_controllers: {'controller.animation.prueba.propio': {initial_state: 'default', states: {default: {animations: ['no_declarada'], transitions: [{estado_fantasma: 'query.is_alive'}]}}}}},
    'sounds/prueba/otro.ogg': 'no es audio',
    'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {'prueba.sonido.def': {sounds: ['sounds/prueba/falta']}}},
  });
}

/** Pack inventado sin referencias rotas. */
export function packSano(dir) {
  return crearPack(dir, {
    'manifest.json': {...manifiestoRoto, header: {...manifiestoRoto.header, name: 'Pack sano'}},
    'entity/ok.entity.json': {
      'minecraft:client_entity': {
        description: {
          identifier: 'prueba:ok',
          geometry: {default: 'geometry.prueba.ok'},
          textures: {default: 'textures/entity/prueba/ok'},
          animations: {mover: 'animation.prueba.mover'},
        },
      },
    },
    'models/entity/ok.geo.json': {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.prueba.ok', texture_width: 16, texture_height: 16}, bones: [{name: 'Cuerpo'}]}]},
    'textures/entity/prueba/ok.png': pngConAlfa(2, 2, () => [1, 2, 3, 255]),
    'animations/ok.animation.json': {animations: {'animation.prueba.mover': {bones: {cuerpo: {}}}}},
  });
}

const UUID_EQ = 'dddddddd-0000-4000-8000-000000000005';

/**
 * Pack inventado de estilo "equipo" (`team:`): referencias de estilo vanilla (`humanoid`), un controlador propio,
 * una textura propia en otra carpeta que sí existe y otra que falta, y una animación con hueso `cola` cuya geometría no se resuelve.
 */
export function packEquipo(dir) {
  return crearPack(dir, {
    'manifest.json': {format_version: 2, header: {name: 'Pack equipo', uuid: UUID_EQ, version: [1, 0, 0]}, modules: [{type: 'resources', uuid: 'dddddddd-0000-4000-8000-000000000006', version: [1, 0, 0]}]},
    'entity/lobo.entity.json': {
      'minecraft:client_entity': {
        description: {
          identifier: 'team:lobo',
          geometry: {default: 'geometry.humanoid.custom', propia: 'geometry.team.lobo'},
          textures: {default: 'textures/mobs/lobo/pelaje', rota: 'textures/mobs/lobo/falta'},
          animations: {base: 'controller.animation.humanoid.base', mover: 'animation.humanoid.walk', propio: 'controller.animation.team.lobo', cola: 'animation.team.cola'},
          render_controllers: ['controller.render.default'],
        },
      },
    },
    'entity/sin_geo.entity.json': {
      'minecraft:client_entity': {description: {identifier: 'team:sin_geo', geometry: {default: 'geometry.humanoid.custom'}, animations: {cola: 'animation.team.cola'}}},
    },
    'models/entity/otro.geo.json': {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: 'geometry.team.otro', texture_width: 16, texture_height: 16}, bones: [{name: 'cuerpo'}]}]},
    'textures/mobs/lobo/pelaje.png': pngConAlfa(2, 2, () => [1, 2, 3, 255]),
    'animation_controllers/lobo.ac.json': {animation_controllers: {'controller.animation.team.lobo': {initial_state: 'default', states: {default: {}}}}},
    'animations/cola.animation.json': {animations: {'animation.team.cola': {bones: {cola: {}}}}},
  });
}

/** Duración en segundos del `.ogg` de `packCriatura` (22050 muestras a 44100 Hz). */
export const DURACION_OGG_CRIATURA = 0.5;

function uuidDe(texto) {
  const h = crypto.createHash('sha1').update(texto).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Pack inventado con una entidad (`<addon>:<id>`), un attachable (`<addon>:<id>_arma`), una geometría, una animación con
 * sonido, un controlador, un render controller, una textura PNG de 2×2 (y otra TGA de 4×2 con `tga`) y un `.ogg` de
 * `DURACION_OGG_CRIATURA` s. `sinGeometria` quita la geometría de la entidad; `sinOgg` omite el archivo de audio.
 */
export function packCriatura(dir, {id, addon, sinGeometria = false, sinOgg = false, tga = false} = {}) {
  const ns = `${addon}:${id}`;
  const corto = `${addon}.${id}`;
  const archivos = {
    'manifest.json': {format_version: 2, header: {name: `Pack ${corto}`, uuid: uuidDe(`h${corto}`), version: [1, 0, 0]}, modules: [{type: 'resources', uuid: uuidDe(`m${corto}`), version: [1, 0, 0]}]},
    [`entity/${id}.entity.json`]: {
      format_version: '1.10.0',
      'minecraft:client_entity': {
        description: {
          identifier: ns,
          ...(sinGeometria ? {} : {geometry: {default: `geometry.${corto}`}}),
          textures: {default: `textures/entity/${addon}/${id}`, ...(tga ? {tga: `textures/entity/${addon}/${id}_tga`} : {})},
          materials: {default: 'entity_alphatest'},
          animations: {mover: `animation.${corto}.mover`, ctrl: `controller.animation.${corto}`},
          scripts: {pre_animation: ['v.fase = v.attack_time / 0.35;'], animate: ['ctrl']},
          render_controllers: [`controller.render.${corto}`],
          sound_effects: {golpe: `${corto}.golpe`},
          properties: {'prueba:modo': {type: 'int', default: 3}},
        },
      },
    },
    [`attachables/${id}_arma.attachable.json`]: {
      format_version: '1.10.0',
      'minecraft:attachable': {
        description: {
          identifier: `${ns}_arma`,
          geometry: {default: `geometry.${corto}`},
          textures: {default: `textures/entity/${addon}/${id}`},
          materials: {default: 'entity_alphatest'},
          render_controllers: [`controller.render.${corto}`],
        },
      },
    },
    [`models/entity/${id}.geo.json`]: {format_version: '1.12.0', 'minecraft:geometry': [{description: {identifier: `geometry.${corto}`, texture_width: 16, texture_height: 16}, bones: [{name: 'cuerpo', pivot: [0, 0, 0], cubes: [{origin: [-1, 0, -1], size: [2, 2, 2], uv: [0, 0]}]}]}]},
    [`animations/${id}.animation.json`]: {format_version: '1.8.0', animations: {[`animation.${corto}.mover`]: {loop: true, animation_length: 1, bones: {cuerpo: {rotation: [0, 10, 0]}}, sound_effects: {'0.0': {effect: 'golpe'}}}}},
    [`animation_controllers/${id}.ac.json`]: {format_version: '1.10.0', animation_controllers: {[`controller.animation.${corto}`]: {initial_state: 'default', states: {default: {animations: ['mover'], transitions: []}}}}},
    [`render_controllers/${id}.rc.json`]: {format_version: '1.8.0', render_controllers: {[`controller.render.${corto}`]: {geometry: 'Geometry.default', materials: [{'*': 'Material.default'}], textures: ['Texture.default']}}},
    [`textures/entity/${addon}/${id}.png`]: pngConAlfa(2, 2, () => [10, 20, 30, 255]),
    'sounds/sound_definitions.json': {format_version: '1.14.0', sound_definitions: {[`${corto}.golpe`]: {sounds: [`sounds/${addon}/${id}/golpe`]}}},
  };
  if (!sinOgg) archivos[`sounds/${addon}/${id}/golpe.ogg`] = oggVorbis({tasa: 44100, muestras: 22050});
  if (tga) archivos[`textures/entity/${addon}/${id}_tga.tga`] = tgaConAlfa(4, 2, (x, y) => [x * 50, y * 100, 7, 255]);
  return crearPack(dir, archivos);
}
