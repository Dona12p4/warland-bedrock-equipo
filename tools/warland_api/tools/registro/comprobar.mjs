// Compara lo deducido de cada RP (deducir.mjs) con registro/consumidores.json. Solo lectura.
import fs from 'node:fs';
import path from 'node:path';
import {deducirRp} from './deducir.mjs';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

function leerJson(archivo) {
  try { return JSON.parse(fs.readFileSync(archivo, 'utf8').replace(/^\uFEFF/, '')); } catch { return undefined; }
}

/** ¿Existe el control `ns.ctrl` como raíz de algún ui/*.json del RP, y su archivo está en _ui_defs.json? */
function comprobarControl(rpDir, control) {
  const [ns, ctrl] = control.split('.');
  const uiDir = path.join(rpDir, 'ui');
  let nombres = [];
  try { nombres = fs.readdirSync(uiDir).filter((f) => f.endsWith('.json')).sort(); } catch { /* sin ui/ */ }
  for (const nombre of nombres) {
    const doc = leerJson(path.join(uiDir, nombre));
    if (!isObj(doc) || doc.namespace !== ns) continue;
    if (!Object.keys(doc).some((k) => k !== 'namespace' && k.split('@', 1)[0] === ctrl)) continue;
    const defs = leerJson(path.join(uiDir, '_ui_defs.json'))?.ui_defs;
    if (!Array.isArray(defs) || !defs.includes(`ui/${nombre}`)) return {archivo: `ui/${nombre}`, enDefs: false};
    return {archivo: `ui/${nombre}`, enDefs: true};
  }
  return undefined;
}

/**
 * @returns {{errores: Array<object>, avisos: string[], deducido: Record<string, object[]>}}
 * Hallazgo.tipo: mezcla | pantalla_ajena | sin_registrar | control_inexistente | addon_ajeno | lectura | rp_ausente
 */
export function comprobarRegistro(registry, rps) {
  const errores = [];
  const avisos = [];
  const deducido = {};
  for (const c of registry.consumers) {
    const addonId = c.addonId;
    for (const i of c.interfaces) {
      if (i.design.kind === 'inline') avisos.push(`${addonId}/${i.interfaceId}: diseño inline, no se comprueba contra el RP`);
    }
    if (c.legacyFactory) avisos.push(`${addonId}: legacyFactory heredado, no se comprueba contra el RP`);
    const rpDir = rps[addonId];
    const r = deducirRp(addonId, rpDir);
    deducido[addonId] = r.archivos;
    avisos.push(...r.avisos);
    for (const e of r.errores) errores.push({tipo: 'lectura', addonId, mensaje: e});
    const hayNamespace = c.interfaces.some((i) => i.design.kind === 'namespace');
    let rpSinUi = false;
    try { rpSinUi = !fs.statSync(path.join(rpDir, 'ui')).isDirectory(); } catch { rpSinUi = true; }
    if (rpSinUi && hayNamespace) {
      errores.push({tipo: 'rp_ausente', addonId,
        mensaje: `${addonId}: no se pudo leer el RP ${c.rpPath} (falta su carpeta ui/); los RP de ../ se buscan bajo la raíz externa: defina WARLAND_EXTERNAL_ROOT (o --external-root) con la carpeta que contiene experiencias/, venue/ y servidor_pruebas_bedrock/`});
      continue;
    }
    for (const f of r.archivos) {
      const propias = [];
      for (const m of f.marcas) {
        if (m.addonId !== addonId) {
          errores.push({tipo: 'addon_ajeno', addonId, archivo: f.archivo, interfaceId: m.interfaceId,
            literal: `[WLUI1|${m.addonId}|${m.interfaceId}]`,
            mensaje: `${addonId}: ${f.archivo} lleva la marca [WLUI1|${m.addonId}|${m.interfaceId}] de otro addon (${m.addonId}); no se registra bajo ${addonId}`});
        } else propias.push(m);
      }
      const ids = [...new Set(propias.map((m) => m.interfaceId))];
      if (ids.length > 1) {
        errores.push({tipo: 'mezcla', addonId, archivo: f.archivo,
          mensaje: `${addonId}: ${f.archivo} mezcla las interfaces ${ids.join(', ')}; una pantalla por archivo (GUIA_CREADORES.md §5 bis)`});
      }
      for (const id of ids) {
        const entrada = c.interfaces.find((i) => i.interfaceId === id);
        if (!entrada) {
          errores.push({tipo: 'sin_registrar', addonId, archivo: f.archivo, interfaceId: id,
            literal: `[WLUI1|${addonId}|${id}]`,
            mensaje: `${addonId}: ${f.archivo} lleva la marca [WLUI1|${addonId}|${id}] sin entrada ${addonId}/${id} en registro/consumidores.json`});
        } else if (ids.length === 1) {
          const registrados = entrada.legacyTitlePrefixes ?? [];
          for (const p of f.prefijos) {
            if (registrados.length === 0) {
              avisos.push(`${addonId}: ${f.archivo} (interfaz ${id}) contiene el literal ${JSON.stringify(p)} y la interfaz no tiene legacyTitlePrefixes registrados; revise que no sea otra pantalla`);
            } else if (!registrados.some((r) => p.startsWith(r))) {
              errores.push({tipo: 'pantalla_ajena', addonId, archivo: f.archivo, interfaceId: id, literal: p,
                mensaje: `${addonId}: ${f.archivo} (interfaz ${id}) contiene el literal ${JSON.stringify(p)}, que no es un prefijo registrado de ${addonId}/${id}; separe esa pantalla en su propio archivo con su marca (GUIA_CREADORES.md §5 bis)`});
            }
          }
        }
      }
    }
    for (const i of c.interfaces) {
      if (i.design.kind !== 'namespace') continue;
      const hallado = comprobarControl(rpDir, i.design.control);
      if (!hallado) {
        errores.push({tipo: 'control_inexistente', addonId, interfaceId: i.interfaceId, literal: i.design.control,
          mensaje: `${addonId}/${i.interfaceId}: el control ${i.design.control} no aparece en ningún archivo de ui/ del RP`});
      } else if (!hallado.enDefs) {
        errores.push({tipo: 'control_inexistente', addonId, interfaceId: i.interfaceId, archivo: hallado.archivo, literal: i.design.control,
          mensaje: `${addonId}/${i.interfaceId}: ${hallado.archivo} (control ${i.design.control}) no está en ui/_ui_defs.json`});
      }
    }
  }
  return {errores, avisos, deducido};
}
