// `npm run simular -- --nuevo <addon>/<interfaz>`: crea un menú nuevo (descripción del generador, script con la SDK,
// RP con texturas propias y UI generada, y escenario). Solo Node. Nunca escribe en un RP registrado ni en un addon ajeno.
import fs from 'node:fs';
import path from 'node:path';
import {ID_PATTERN} from '../common/ids.mjs';
import {NAMESPACE_PATTERN, RESERVED_NAMESPACES} from '../ui/schema.mjs';
import {generateUi} from '../ui/generate.mjs';
import {main as generarUi} from '../ui/cli.mjs';
import {loadRegistry} from '../router/registry.mjs';
import {REGISTRY_PATH} from '../router/cli.mjs';
import {rutaExterna} from './rutas.mjs';
import {pngSolido} from './muestras/png.mjs';
import {destinoPermitido} from './render/recursos.mjs';

export const DESTINO_POR_DEFECTO = 'tools/simulador/nuevos';
export const ESCENARIOS_POR_DEFECTO = 'tools/simulador/escenarios';

const borde = (rgba) => ({grosor: 1, rgba});
// La fila y el botón de volver llevan el tamaño exacto de su caja (el generador no da nineslice a los estados de botón).
const TEXTURAS = {
  fondo: [16, 16, [236, 230, 214, 255], borde([90, 70, 40, 255])],
  fila_reposo: [220, 20, [200, 200, 200, 255], borde([90, 90, 90, 255])],
  fila_foco: [220, 20, [255, 236, 160, 255], borde([160, 120, 20, 255])],
  fila_pulsada: [220, 20, [190, 160, 70, 255], borde([90, 60, 10, 255])],
  volver_reposo: [60, 24, [200, 120, 110, 255], borde([100, 40, 30, 255])],
  volver_foco: [60, 24, [235, 150, 140, 255], borde([140, 50, 40, 255])],
  volver_pulsado: [60, 24, [160, 80, 70, 255], borde([70, 20, 10, 255])],
};

/** Descripción del generador del menú nuevo (misma forma que muestras/menu_muestra.ui.json). */
export function plantillaDiseno(addon, interfaz) {
  const ns = `${addon}_${interfaz}`;
  const t = (n) => `textures/${ns}/${n}`;
  return {
    schemaVersion: 1,
    namespace: ns,
    addonId: addon,
    interfaceId: interfaz,
    tree: {
      type: 'page',
      id: 'hoja',
      size: [240, 180],
      background: {texture: t('fondo'), nineSlice: [4, 4, 4, 4]},
      children: [
        {type: 'header', id: 'titulo', size: [220, 14], offset: [10, 8], anchor: 'top_left', font: {color: [0.2, 0.2, 0.2], scale: 1, align: 'center'}},
        {
          type: 'buttonList', id: 'indice', size: [220, 20], offset: [10, 28], anchor: 'top_left', firstIndex: 0, pageSize: 1, rowHeight: 20,
          row: {
            textures: {default: t('fila_reposo'), hover: t('fila_foco'), pressed: t('fila_pulsada')},
            label: {color: [0.1, 0.1, 0.1], scale: 0.9, inset: 6},
            icon: null,
          },
        },
        {
          type: 'backBar', id: 'salida', size: [240, 30], anchor: 'bottom_middle',
          buttons: [{
            role: 'back', buttonIndex: 1, size: [60, 24], offset: [5, 3],
            textures: {default: t('volver_reposo'), hover: t('volver_foco'), pressed: t('volver_pulsado')},
            label: {color: [0.1, 0.1, 0.1], scale: 0.9, inset: 6},
            icon: null,
          }],
        },
      ],
    },
  };
}

function textoScript(interfaz) {
  const i = JSON.stringify(interfaz);
  return `// Script del menú nuevo (SDK de Warland API). Páginas: \`inicio\` (0 "Ver detalle", 1 "Cerrar") y \`detalle\` (0 "Información", 1 "Volver").
// Cada botón visible del diseño necesita su texto: el generador oculta los botones fijos sin etiqueta.
// El índice de VOLVER debe coincidir con el buttonIndex del backBar del .ui.json.
import {ActionFormData} from '@minecraft/server-ui';

export const VOLVER = Object.freeze({indice: 1, texto: 'Volver'});

/** Registra el addon y las páginas (llámalo desde \`arranque\` del escenario, nunca desde \`abrir\`). */
export function registrar(ui, alError = (e) => { throw e; }) {
  ui.register([${i}]);
  ui.page(${i}, 'inicio', () => new ActionFormData()
    .title(ui.title(${i}, 'Menú nuevo'))
    .body('Bienvenido.')
    .button('Ver detalle')
    .button('Cerrar'));
  ui.page(${i}, 'detalle', () => new ActionFormData()
    .title(ui.title(${i}, 'Detalle'))
    .body('Página de detalle.')
    .button('Información')
    .button(VOLVER.texto));
  ui.onSelect(${i}, 'inicio', (player, seleccion) => {
    if (seleccion === 0) ui.push(player, 'detalle').catch(alError);
    else ui.close(player);
  });
  ui.onSelect(${i}, 'detalle', (player, seleccion) => {
    if (seleccion === VOLVER.indice) ui.back(player);
  });
}

/** Abre el menú (\`ui\` ya registrado con registrar). */
export function abrir(jugador, ui) {
  return ui.open(jugador, ${i}, 'inicio');
}
`;
}

function textoEscenario({addon, interfaz, ns, scripts, rp}) {
  const j = (v) => JSON.stringify(v);
  return `// Escenario generado por \`npm run simular -- --nuevo ${addon}/${interfaz}\`. Edítalo con libertad.
let script_;
let ui_;
const anotar = (ctx) => (e) => ctx.sim.registrar('error', {mensaje: \`${ns}: \${e && e.message ? e.message : String(e)}\`});

export default {
  nombre: ${j(ns)},
  descripcion: ${j(`Menú nuevo ${addon}/${interfaz}`)},
  jugador: {id: 'sim-1', name: 'Jugador'},
  addon: {scripts: ${j(scripts)}, rp: ${j(rp)}},
  rutas: {
    consumidores: [{
      addonId: ${j(addon)}, contractVersion: 1, rpPath: ${j(rp)},
      interfaces: [{interfaceId: ${j(interfaz)}, design: {kind: 'namespace', control: ${j(`${ns}.root`)}}}],
    }],
  },
  pantalla: {preset: 'pc-1080p'},
  async arranque(ctx) {
    const {warlandUI} = await ctx.wlui.importar('sdk/bedrock.js');
    script_ = await ctx.importar('abrir.js');
    ui_ = warlandUI(${j(addon)});
    script_.registrar(ui_, anotar(ctx));
  },
  async abrir(ctx) {
    script_.abrir(ctx.jugador, ui_).catch(anotar(ctx));
  },
};
`;
}

/**
 * Crea el menú nuevo. Todas las comprobaciones van antes de escribir (sin archivos a medias).
 * @returns {{escenario: string, nombre: string, archivos: string[]}}
 */
export function crearMenuNuevo({objetivo, destino, dirEscenarios, raiz = process.cwd(), externalRoot, overrides = {}, generador = generarUi} = {}) {
  const partes = typeof objetivo === 'string' ? objetivo.split('/') : [];
  if (partes.length !== 2) throw new Error(`--nuevo espera <addon>/<interfaz> (recibido ${JSON.stringify(objetivo)})`);
  const [addon, interfaz] = partes;
  for (const [campo, id] of [['addon', addon], ['interfaz', interfaz]]) {
    if (!ID_PATTERN.test(id)) throw new Error(`--nuevo: ${campo} ${JSON.stringify(id)} no es un id válido (${ID_PATTERN}: minúsculas, dígitos y _, de 1 a 32)`);
  }
  const ns = `${addon}_${interfaz}`;
  if (!NAMESPACE_PATTERN.test(ns)) throw new Error(`--nuevo: el namespace ${ns} (${ns.length} caracteres) no cumple ${NAMESPACE_PATTERN}: acorta el addon o la interfaz`);
  if (RESERVED_NAMESPACES.includes(ns)) throw new Error(`--nuevo: el namespace ${ns} está reservado`);
  const registro = loadRegistry(path.resolve(raiz, REGISTRY_PATH));
  if (registro.consumers.some((c) => c.addonId === addon)) {
    throw new Error(`--nuevo: ${addon} es un addonId del registro real; elige otro addon para el menú nuevo`);
  }

  const dirDestino = path.resolve(raiz, destino ?? DESTINO_POR_DEFECTO);
  const dirEsc = path.resolve(raiz, dirEscenarios ?? ESCENARIOS_POR_DEFECTO);
  const ext = externalRoot ?? rutaExterna('');
  for (const [que, ruta] of [['destino', dirDestino], ['escenarios', dirEsc]]) {
    const r = destinoPermitido(ruta, {registro, overrides, externalRoot: ext, cwd: raiz});
    if (!r.ok) throw new Error(`--nuevo: no se escribe en ${ruta} (${que}): ${r.regla}. --nuevo nunca escribe dentro de un RP registrado ni de un addon externo; por defecto usa ${DESTINO_POR_DEFECTO}/ (ignorado por git).`);
  }

  const base = path.join(dirDestino, ns);
  const rp = path.join(base, 'rp');
  const scripts = path.join(base, 'scripts');
  const specNombre = `${interfaz}.ui.json`;
  const escenario = path.join(dirEsc, `${ns}.mjs`);
  const diseno = plantillaDiseno(addon, interfaz);
  const generado = generateUi(diseno); // valida el diseño antes de escribir nada
  const relativos = [
    specNombre,
    'scripts/abrir.js',
    ...Object.keys(TEXTURAS).map((n) => `rp/textures/${ns}/${n}.png`),
    `rp/${generado.path}`,
    'rp/ui/_ui_defs.json',
  ];
  const finales = [base, escenario, ...relativos.map((r) => path.join(base, r))];
  // Los destinos finales también pasan por la regla; lstat detecta enlaces (incluso colgantes) y archivos existentes.
  for (const f of [base, escenario]) {
    const r = destinoPermitido(f, {registro, overrides, externalRoot: ext, cwd: raiz});
    if (!r.ok) throw new Error(`--nuevo: no se escribe en ${f}: ${r.regla}.`);
  }
  const existentes = finales.filter((f) => { try { fs.lstatSync(f); return true; } catch { return false; } });
  if (existentes.length) throw new Error(`--nuevo: ya existe (o es un enlace), no se sobrescribe:\n${existentes.map((f) => `  ${f}`).join('\n')}`);

  // Todo se construye en un directorio de preparación junto al destino y se mueve al final: sin salidas a medias.
  const creados = [];
  const crearDir = (d) => { const primero = fs.mkdirSync(d, {recursive: true}); if (primero) creados.push(primero); };
  let prep;
  const movidos = [];
  try {
    crearDir(dirDestino);
    crearDir(dirEsc);
    prep = fs.mkdtempSync(path.join(dirDestino, '.nuevo-'));
    const pBase = path.join(prep, 'menu');
    const pRp = path.join(pBase, 'rp');
    const pSpec = path.join(pBase, specNombre);
    const escritos = [];
    const escribir = (f, datos) => { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, datos); escritos.push(f); };
    escribir(pSpec, `${JSON.stringify(diseno, null, 2)}\n`);
    escribir(path.join(pBase, 'scripts', 'abrir.js'), textoScript(interfaz));
    for (const [n, [w, h, rgba, b]] of Object.entries(TEXTURAS)) escribir(path.join(pRp, 'textures', ns, `${n}.png`), pngSolido(w, h, rgba, b));
    // El generador informa por stdout; aquí se silencia (stdout queda para la traza JSON de --headless).
    const salida = process.stdout.write;
    process.stdout.write = () => true;
    let codigo;
    try { codigo = generador(['--spec', pSpec, '--rp', pRp], {cwd: raiz, write: escribir}); } finally { process.stdout.write = salida; }
    if (codigo !== 0) throw new Error(`--nuevo: el generador de UI falló (código ${codigo}); revisa ${specNombre}`);
    const pEsc = path.join(prep, 'escenario.mjs');
    escribir(pEsc, textoEscenario({addon, interfaz, ns, scripts, rp}));
    // Última comprobación y movimiento: primero el menú, luego el escenario.
    fs.renameSync(pBase, base); movidos.push(base);
    try { fs.renameSync(pEsc, escenario); } catch (e) {
      if (e.code !== 'EXDEV') throw e;
      fs.copyFileSync(pEsc, escenario, fs.constants.COPYFILE_EXCL); // otro sistema de ficheros: copiar y luego borrar
    }
    movidos.push(escenario);
    fs.rmSync(prep, {recursive: true, force: true});
    const archivos = [...relativos.map((r) => path.join(base, r)), escenario];
    return {escenario, nombre: ns, archivos};
  } catch (e) {
    for (const m of movidos.reverse()) fs.rmSync(m, {recursive: true, force: true});
    if (prep) fs.rmSync(prep, {recursive: true, force: true});
    for (const d of creados.reverse()) { try { fs.rmSync(d, {recursive: true}); } catch { /* ya no está */ } }
    throw e;
  }
}
