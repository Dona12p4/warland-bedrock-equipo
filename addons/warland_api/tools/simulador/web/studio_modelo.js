import {opcionesCriaturas} from './animaciones_modelo.js';

const lista = (valor) => Array.isArray(valor) ? valor : [];
const normalizar = (valor) => String(valor ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function menu(escenario, actual) {
  const interfaces = lista(escenario.interfaces);
  return {
    tipo: 'menus', valor: escenario.nombre, titulo: escenario.nombre,
    descripcion: escenario.descripcion, complementos: [...new Set(interfaces.map((i) => i.split('/')[0]))],
    palabras: interfaces, actual: escenario.nombre === actual,
    motivo: escenario.error === undefined ? undefined : String(escenario.error) || 'Escenario inválido',
  };
}

export function crearBiblioteca({catalogo, actual, criaturas, escenarios} = {}) {
  const nombreActual = catalogo?.actual ?? actual?.nombre;
  const menus = lista(catalogo?.escenarios).map((e) => menu(e, nombreActual));
  if (nombreActual && !menus.some((m) => m.actual)) {
    menus.unshift(menu({nombre: nombreActual, descripcion: actual?.descripcion}, nombreActual));
  }
  const sinEscenario = lista(catalogo?.sinEscenario).map(({addonId, interfaceId}) => ({
    tipo: 'menus', valor: `sin:${addonId}/${interfaceId}`, titulo: `${addonId}/${interfaceId}`,
    descripcion: 'Sin escenario', complementos: [addonId],
  }));
  const porCriatura = new Map();
  for (const e of lista(escenarios?.escenarios)) {
    const {id} = e.animacion.criatura;
    const referencias = porCriatura.get(id) ?? [];
    referencias.push(e);
    porCriatura.set(id, referencias);
  }
  const animaciones = opcionesCriaturas(criaturas).flatMap(({grupo, opciones}) => opciones.map((c) => {
    const referencias = (porCriatura.get(c.id) ?? []).filter(({animacion}) => animacion.criatura.pack === undefined || animacion.criatura.pack === c.pack);
    return {
      tipo: 'animaciones', valor: c.valor, titulo: c.id, etiqueta: c.tipo,
      complementos: [grupo], palabras: [c.pack, ...referencias.flatMap((e) => [e.nombre, e.descripcion])],
      descripcion: referencias.map((e) => e.nombre).join(', '),
      motivo: c.sinGeometria ? 'Sin geometría' : undefined,
    };
  }));
  return {tarjetas: [...menus, ...sinEscenario, ...animaciones], avisos: [...lista(criaturas?.avisos), ...lista(escenarios?.avisos)]};
}

export function addonsDelTipo(tarjetas, tipo) {
  return [...new Set(tarjetas.filter((t) => tipo === 'todos' || t.tipo === tipo).flatMap((t) => t.complementos))]
    .sort((a, b) => a.localeCompare(b, 'es'));
}

export function filtrarTarjetas(tarjetas, {buscar = '', tipo = 'todos', addon = ''} = {}) {
  const terminos = normalizar(buscar).trim().split(/\s+/);
  return tarjetas.filter((t) => {
    if (tipo !== 'todos' && t.tipo !== tipo) return false;
    if (addon && !t.complementos.includes(addon)) return false;
    const texto = normalizar([t.titulo, t.descripcion, t.etiqueta, ...t.complementos, ...lista(t.palabras)].join(' '));
    return terminos.every((termino) => texto.includes(termino));
  });
}

export function accionTarjeta(tarjeta, {opciones = [], ocupado = false} = {}) {
  if (tarjeta.motivo) return null;
  if (tarjeta.tipo === 'animaciones') return {tipo: 'animaciones', valor: tarjeta.valor};
  if (tarjeta.actual) return {tipo: 'menus'};
  if (ocupado) return {error: 'Ya hay un cambio de escenario en curso'};
  if (!Array.from(opciones).some((o) => o.value === tarjeta.valor && !o.disabled)) {
    return {error: `El escenario ${tarjeta.valor} no está disponible en el selector`};
  }
  return {tipo: 'menus', valor: tarjeta.valor};
}

export function cambiarVista(vista, accion) {
  switch (accion) {
    case 'inicio': return 'biblioteca';
    case 'volver': return 'estudio';
    case 'presentar': return vista === 'presentacion' ? 'estudio' : 'presentacion';
    case 'escape': return 'estudio';
    default: return vista;
  }
}

export function accionEscape(vista, evento, busqueda) {
  if (evento.key !== 'Escape' || evento.repeat || evento.isComposing || evento.defaultPrevented) return;
  if (vista === 'biblioteca') return busqueda ? 'limpiar' : 'volver';
  const objetivo = evento.target;
  if (objetivo?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(objetivo?.tagName)) return;
  return 'formulario';
}

async function pedirMetadata(peticion, ruta) {
  try {
    const respuesta = await peticion(ruta);
    if (!respuesta.ok) {
      if (ruta === '/api/catalogo' && respuesta.status === 404) return {};
      const detalle = (await respuesta.text()).trim();
      throw new Error(`HTTP ${respuesta.status}${detalle ? ` · ${detalle}` : ''}`);
    }
    const datos = await respuesta.json();
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('respuesta inválida');
    return {datos};
  } catch (e) {
    return {error: `${ruta} · ${e?.message ?? e}`};
  }
}

export async function cargarBiblioteca(peticion) {
  const [catalogo, criaturas, escenarios] = await Promise.all([
    pedirMetadata(peticion, '/api/catalogo'),
    pedirMetadata(peticion, '/api/animacion/criaturas'),
    pedirMetadata(peticion, '/api/animacion/escenarios'),
  ]);
  const actual = catalogo.datos?.actual ? {} : await pedirMetadata(peticion, '/api/escenario');
  return {
    ...crearBiblioteca({catalogo: catalogo.datos, actual: actual.datos, criaturas: criaturas.datos, escenarios: escenarios.datos}),
    errores: [catalogo.error, criaturas.error, escenarios.error, actual.error].filter(Boolean),
  };
}

const MARCADORES_AVISOS = new Set(['', '(ninguno)', '(sin dibujo)', '(sin avisos)']);

export function reunirAvisos(...fuentes) {
  return [...new Set(fuentes.flat().map((aviso) => aviso.trim()).filter((aviso) => !MARCADORES_AVISOS.has(aviso)))];
}
