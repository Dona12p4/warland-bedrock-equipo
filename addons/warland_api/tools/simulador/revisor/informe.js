// Informe común del revisor: hallazgos (error/sospecha), avisos (lo que no se pudo comprobar) y supuestos.
// Isomorfo salvo `rutaPresentable`, que solo se usa en Node. Las rutas del informe nunca son absolutas.

const GRAVEDADES = ['error', 'sospecha'];

/** Ruta apta para el informe: relativa a `warland_api/`, `<raíz externa>/…` o, si no, solo el nombre del archivo. */
export function rutaPresentable(ruta, {raizUi, raizExterna} = {}) {
  if (typeof ruta !== 'string' || !ruta) return ruta;
  const norm = (r) => String(r).replace(/\\/g, '/').replace(/\/+$/, '');
  const r = norm(ruta);
  if (!r.startsWith('/') && !/^[A-Za-z]:\//.test(r)) return r;
  const dentro = (raiz) => raiz && (r === raiz || r.startsWith(raiz + '/'));
  const ui = raizUi && norm(raizUi);
  const ext = raizExterna && norm(raizExterna);
  if (dentro(ui)) return r === ui ? '.' : r.slice(ui.length + 1);
  if (dentro(ext)) return r === ext ? '<raíz externa>' : `<raíz externa>/${r.slice(ext.length + 1)}`;
  return r.slice(r.lastIndexOf('/') + 1);
}

const MAX_ARCHIVOS_AVISO = 5;

function textoGrupo(g) {
  const lista = [...g.archivos];
  const vista = lista.slice(0, MAX_ARCHIVOS_AVISO).join(', ');
  const resto = lista.length > MAX_ARCHIVOS_AVISO ? `, y ${lista.length - MAX_ARCHIVOS_AVISO} más` : '';
  return `${g.pack}: ${g.cuenta} ${g.descripcion}${lista.length ? ` (${vista}${resto})` : ''}`;
}

/** Crea un informe vacío; las comprobaciones escriben con `hallazgo`, `aviso` y `supuesto`. */
export function crearInforme({raizUi, raizExterna} = {}) {
  const hallazgos = [];
  const avisos = new Set();
  const supuestos = new Set();
  const grupos = new Map(); // tipo + pack → aviso agrupado
  return {
    hallazgo(h) {
      if (!h || typeof h.tipo !== 'string' || !GRAVEDADES.includes(h.gravedad) || typeof h.pack !== 'string' || typeof h.mensaje !== 'string') {
        throw new Error(`hallazgo inválido: ${JSON.stringify(h)}`);
      }
      hallazgos.push(h);
    },
    aviso(texto) { avisos.add(String(texto)); },
    /** Aviso repetitivo: un solo aviso por (tipo, pack) con el recuento y los archivos (`cuenta` elementos en `archivo`). */
    avisoAgrupado({tipo, pack, descripcion, archivo, cuenta = 1}) {
      const k = `${tipo}\0${pack}`;
      let g = grupos.get(k);
      if (!g) grupos.set(k, (g = {tipo, pack, descripcion, cuenta: 0, archivos: new Set()}));
      g.cuenta += cuenta;
      if (archivo !== undefined) g.archivos.add(archivo);
    },
    supuesto(texto) { supuestos.add(String(texto)); },
    resultado(packs = []) {
      const porTipo = {};
      for (const h of hallazgos) porTipo[h.tipo] = (porTipo[h.tipo] ?? 0) + 1;
      return {
        packs: packs.map((p) => ({...p, ruta: rutaPresentable(p.ruta, {raizUi, raizExterna})})),
        hallazgos: [...hallazgos],
        avisos: [...avisos, ...[...grupos.values()].map(textoGrupo)],
        avisosAgrupados: [...grupos.values()].map((g) => ({tipo: g.tipo, pack: g.pack, cuenta: g.cuenta, archivos: [...g.archivos]})),
        supuestos: [...supuestos],
        resumen: {
          errores: hallazgos.filter((h) => h.gravedad === 'error').length,
          sospechas: hallazgos.filter((h) => h.gravedad === 'sospecha').length,
          porTipo,
        },
      };
    },
  };
}

/** 2 si hay al menos un hallazgo (error o sospecha); los avisos no cuentan. */
export function codigoSalida(r) {
  return r.hallazgos.length > 0 ? 2 : 0;
}

/** Resumen legible: hallazgos por pack y gravedad, avisos, supuestos y la línea final. */
export function textoLegible(r) {
  const lineas = [];
  const packs = [...new Set(r.hallazgos.map((h) => h.pack))];
  for (const pack of packs) {
    for (const g of GRAVEDADES) {
      for (const h of r.hallazgos.filter((x) => x.pack === pack && x.gravedad === g)) {
        lineas.push(`[${g}] ${[pack, h.archivo, h.id].filter((x) => x !== undefined && x !== '').join(' ')}: ${h.mensaje}`);
      }
    }
  }
  if (r.avisos.length) lineas.push('', 'Avisos:', ...r.avisos.map((a) => `  - ${a}`));
  if (r.supuestos.length) lineas.push('', 'Supuestos:', ...r.supuestos.map((a) => `  - ${a}`));
  lineas.push('', `Resumen: ${r.resumen.errores} errores, ${r.resumen.sospechas} sospechas`);
  return lineas.join('\n');
}
