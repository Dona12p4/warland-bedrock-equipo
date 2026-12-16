// Anchos de avance de una fuente TrueType (isomorfo, sin DOM): solo `head`, `maxp`, `hhea`, `hmtx` y `cmap` (formatos 4 y 12).
const u16 = (v, o) => v.getUint16(o);
const u32 = (v, o) => v.getUint32(o);

/** @param {Uint8Array} bytes @returns {{unidadesEm: number, avance: (codigo: number) => number|undefined}} */
export function leerAnchosTtf(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) throw new Error('TTF no válido');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tablas = {};
  const n = u16(v, 4);
  for (let i = 0; i < n; i++) {
    const o = 12 + 16 * i;
    const tag = String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    tablas[tag] = {off: u32(v, o + 8), len: u32(v, o + 12)};
  }
  for (const t of ['head', 'hhea', 'hmtx', 'cmap']) if (!tablas[t]) throw new Error(`TTF sin tabla ${t}`);
  const unidadesEm = u16(v, tablas.head.off + 18);
  const nMetricas = u16(v, tablas.hhea.off + 34);
  const hm = tablas.hmtx.off;
  const cm = tablas.cmap.off;
  const nSub = u16(v, cm + 2);
  let sub;
  for (let i = 0; i < nSub; i++) {
    const pid = u16(v, cm + 4 + 8 * i);
    const eid = u16(v, cm + 6 + 8 * i);
    const off = cm + u32(v, cm + 8 + 8 * i);
    const fmt = u16(v, off);
    if ((fmt === 4 || fmt === 12) && ((pid === 3 && (eid === 1 || eid === 10)) || pid === 0) && (!sub || fmt === 12)) sub = {off, fmt};
  }
  if (!sub) throw new Error('TTF sin cmap Unicode (formato 4 o 12)');
  const glifo = (c) => {
    const o = sub.off;
    if (sub.fmt === 4) {
      const segs = u16(v, o + 6) / 2;
      const fin = o + 14;
      const ini = fin + segs * 2 + 2;
      const delta = ini + segs * 2;
      const rango = delta + segs * 2;
      for (let s = 0; s < segs; s++) {
        if (c > u16(v, fin + 2 * s)) continue;
        const i0 = u16(v, ini + 2 * s);
        if (c < i0) return 0;
        const ro = u16(v, rango + 2 * s);
        if (ro === 0) return (c + u16(v, delta + 2 * s)) & 0xffff;
        const g = u16(v, rango + 2 * s + ro + 2 * (c - i0));
        return g === 0 ? 0 : (g + u16(v, delta + 2 * s)) & 0xffff;
      }
      return 0;
    }
    const grupos = u32(v, o + 12);
    for (let g = 0; g < grupos; g++) {
      const b = o + 16 + 12 * g;
      if (c >= u32(v, b) && c <= u32(v, b + 4)) return u32(v, b + 8) + (c - u32(v, b));
    }
    return 0;
  };
  return {
    unidadesEm,
    avance(c) {
      const g = glifo(c);
      if (g === 0 && c !== 0) return undefined;
      return u16(v, hm + 4 * Math.min(g, nMetricas - 1));
    },
  };
}
