// Fragmento JSON UI del giro (animaciones uv encadenadas + control) y su comparación 1:1 con el atlas.
import { reducirBox } from './atlas.mjs';

const nombreValido = s => typeof s === 'string' && s !== '' && !/[\\/.]/.test(s);

export function crearFragmento({ espacio, prefijo, vistas, columnas, fotograma, duracion = 0.16 }) {
  for (const [n, v] of Object.entries({ espacio, prefijo })) {
    if (!nombreValido(v)) throw new Error(`${n} inválido (${JSON.stringify(v)}): no vacío, sin "/", "\\" ni "."`);
  }
  const animaciones = {};
  for (let i = 0; i < vistas; i++) {
    const uv = [(i % columnas) * fotograma, Math.floor(i / columnas) * fotograma];
    animaciones[`${prefijo}_${i}`] = {
      anim_type: 'uv', duration: duracion, from: uv, to: [...uv],
      next: `@${espacio}.${prefijo}_${(i + 1) % vistas}`,
    };
  }
  const control = { uv: `@${espacio}.${prefijo}_0`, uv_size: [fotograma, fotograma], keep_ratio: false, disable_anim_fast_forward: true };
  return { animaciones, control };
}

export function compararFragmento(fragmento, atlas, vistas, { fotograma, supermuestreo }) {
  const d = [], max = [0, 0, 0, 0], suma = [0, 0, 0, 0];
  let n = 0;
  const m = /^@([^.]+)\.([^.]+)_0$/.exec(fragmento.control?.uv ?? '');
  const [, espacio, prefijo] = m ?? [];
  if (!m || !nombreValido(espacio) || !nombreValido(prefijo)) {
    return { ok: false, discrepancias: [`control.uv inválido (${fragmento.control?.uv}): debería ser @<espacio>.<prefijo>_0`], diferencia: { max, media: suma } };
  }
  const c = fragmento.control;
  if (c.uv_size?.length !== 2 || c.uv_size[0] !== fotograma || c.uv_size[1] !== fotograma) d.push(`control.uv_size [${c.uv_size}] debería ser [${fotograma},${fotograma}]`);
  if (c.keep_ratio !== false) d.push(`control.keep_ratio (${c.keep_ratio}) debería ser false`);
  if (c.disable_anim_fast_forward !== true) d.push(`control.disable_anim_fast_forward (${c.disable_anim_fast_forward}) debería ser true`);
  for (const k of Object.keys(fragmento.animaciones ?? {})) {
    const i = k.startsWith(`${prefijo}_`) ? Number(k.slice(prefijo.length + 1)) : NaN;
    if (!(Number.isInteger(i) && i >= 0 && i < vistas.length && k === `${prefijo}_${i}`)) d.push(`animación sobrante ${k}`);
  }
  const lado = fotograma * supermuestreo;
  vistas.forEach((v, i) => {
    const nombre = `${prefijo}_${i}`, a = fragmento.animaciones?.[nombre];
    if (!a) return d.push(`falta la animación ${nombre}`);
    const esperado = `@${espacio}.${prefijo}_${(i + 1) % vistas.length}`;
    if (a.next !== esperado) d.push(`${nombre}.next es ${a.next} y debería ser ${esperado}`);
    if (a.anim_type !== 'uv') d.push(`${nombre}.anim_type es ${a.anim_type} y debería ser uv`);
    if (!(a.duration > 0)) d.push(`${nombre}.duration (${a.duration}) debe ser > 0`);
    const par = p => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger);
    if (!par(a.from) || !par(a.to)) return d.push(`${nombre}.from [${a.from}] y to [${a.to}] deben ser dos enteros`);
    const [x, y] = a.from;
    if (!Number.isInteger(x / fotograma) || !Number.isInteger(y / fotograma) || x < 0 || y < 0
      || x + fotograma > atlas.ancho || y + fotograma > atlas.alto) {
      return d.push(`${nombre}.from [${a.from}] no cae en una celda del atlas ${atlas.ancho}x${atlas.alto}`);
    }
    if (a.to[0] !== x || a.to[1] !== y) d.push(`${nombre}.to [${a.to}] difiere de from [${x},${y}]`);
    const esp = reducirBox(v, lado, lado, supermuestreo);
    let cmax = 0;
    for (let fy = 0; fy < fotograma; fy++) for (let fx = 0; fx < fotograma; fx++) {
      const o = ((y + fy) * atlas.ancho + x + fx) * 4, e = (fy * fotograma + fx) * 4;
      for (let c = 0; c < 4; c++) {
        const df = Math.abs(atlas.rgba[o + c] - esp[e + c]);
        if (df > max[c]) max[c] = df;
        if (df > cmax) cmax = df;
        suma[c] += df;
      }
      n++;
    }
    if (cmax > 0) d.push(`el cuadro ${i} (${nombre}) difiere del atlas en la celda [${x},${y}] (máx ${cmax})`);
  });
  return { ok: d.length === 0, discrepancias: d, diferencia: { max, media: suma.map(s => (n ? s / n : 0)) } };
}
