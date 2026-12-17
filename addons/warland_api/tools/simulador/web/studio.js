import {accionEscape, accionTarjeta, addonsDelTipo, cargarBiblioteca, cambiarVista, filtrarTarjetas, reunirAvisos} from './studio_modelo.js';

const $ = (id) => document.getElementById(id);
const biblioteca = $('studio_biblioteca');
const trabajo = $('studio_trabajo');
const inicio = $('studio_inicio');
const volver = $('studio_volver');
const presentar = $('studio_presentar');
const buscar = $('studio_buscar');
const tipo = $('studio_tipo');
const addon = $('studio_addon');
const total = $('studio_total');
const tarjetas = $('studio_tarjetas');
const info = $('studio_info');
const error = $('studio_error');
const selector = $('escenario');
const crearRelleno = $('crear_relleno');
const avisosTotal = $('studio_avisos_total');
const avisosLista = $('studio_avisos_lista');
const fuentesMenu = [$('avisos'), $('dibujo_avisos')];
const erroresMenu = $('errores');

const SVG = 'http://www.w3.org/2000/svg';
const ICONOS = {
  menus: 'M8 8h32v32H8z M8 16h32 M14 12h2 M19 12h2 M15 23h18v4H15z M15 32h18v3H15z',
  animaciones: 'M24 7 39 16v17l-15 9-15-9V16z M9 16l15 9 15-9 M24 25v17 M17 12l15 9v9',
};

let vista = 'estudio';
let carga;
let datos;
let errorSeleccion;
let errorCarga;
let avisosAnimaciones = [];
let avisosMostrados;

function elemento(etiqueta, texto) {
  const nodo = document.createElement(etiqueta);
  if (texto) nodo.textContent = texto;
  return nodo;
}

function miniatura(tipoTarjeta) {
  const contenedor = elemento('div');
  contenedor.className = 'studio_miniatura';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '48');
  svg.setAttribute('height', '48');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONOS[tipoTarjeta]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  contenedor.append(svg);
  return contenedor;
}

function tieneOpcion(valor) {
  return Array.from(selector.options).some((opcion) => opcion.value === valor && !opcion.disabled);
}

function crearTarjeta(t) {
  const boton = elemento('button');
  boton.type = 'button';
  boton.className = 'studio_tarjeta';
  boton.dataset.tipo = t.tipo;
  if (t.actual) boton.setAttribute('aria-current', 'true');
  const motivo = t.motivo || (t.valor.startsWith('sin:') && (!crearRelleno || !tieneOpcion(t.valor)) ? 'Creación de escenarios no disponible' : '');
  boton.disabled = Boolean(motivo);
  boton.append(
    miniatura(t.tipo),
    elemento('strong', t.titulo),
    elemento('small', [t.etiqueta, ...t.complementos].filter(Boolean).join(' · ')),
    elemento('span', motivo || t.descripcion),
  );
  boton.addEventListener('click', () => abrirTarjeta(t));
  return boton;
}

function mostrarErrores() {
  const mensajes = [...(datos?.errores ?? []), errorCarga, errorSeleccion].filter(Boolean);
  error.textContent = mensajes.join('\n');
  error.hidden = mensajes.length === 0;
}

function mostrarAvisos() {
  const menu = fuentesMenu.flatMap((nodo) => Array.from(nodo.children, (li) => li.textContent));
  const avisos = reunirAvisos(menu, datos?.avisos ?? [], avisosAnimaciones);
  if (avisos.length === avisosMostrados?.length && avisos.every((aviso, i) => aviso === avisosMostrados[i])) return;
  avisosMostrados = avisos;
  avisosTotal.textContent = String(avisos.length);
  avisosLista.replaceChildren(...avisos.map((aviso) => elemento('li', aviso)));
}

function mostrarTarjetas() {
  if (!datos) return;
  const seleccion = filtrarTarjetas(datos.tarjetas, {buscar: buscar.value, tipo: tipo.value, addon: addon.value});
  tarjetas.replaceChildren(...seleccion.map(crearTarjeta));
  total.textContent = `${seleccion.length} ${seleccion.length === 1 ? 'resultado' : 'resultados'}`;
  info.textContent = seleccion.length ? '' : 'No hay coincidencias';
  info.hidden = !info.textContent;
  mostrarErrores();
}

function actualizarAddons() {
  const valor = addon.value;
  const opciones = [elemento('option', 'Todos los addons')];
  opciones[0].value = '';
  for (const nombre of addonsDelTipo(datos?.tarjetas ?? [], tipo.value)) {
    const opcion = elemento('option', nombre);
    opcion.value = nombre;
    opciones.push(opcion);
  }
  addon.replaceChildren(...opciones);
  addon.value = opciones.some((o) => o.value === valor) ? valor : '';
  mostrarTarjetas();
}

async function mostrarBiblioteca() {
  if (carga || (datos && !datos.errores.length)) return;
  if (!datos) {
    info.hidden = false;
    info.textContent = 'Cargando biblioteca…';
  }
  carga = cargarBiblioteca((ruta) => fetch(ruta));
  try {
    datos = await carga;
    errorCarga = undefined;
    actualizarAddons();
    mostrarAvisos();
  } catch (e) {
    info.hidden = true;
    errorCarga = e?.message ?? String(e);
    mostrarErrores();
  } finally {
    carga = undefined;
  }
}

function aplicarVista(accion) {
  const anterior = vista;
  vista = cambiarVista(vista, accion);
  if (vista === anterior) return;
  errorSeleccion = undefined;
  const focoEnBiblioteca = biblioteca.contains(document.activeElement);
  document.body.dataset.vista = vista;
  biblioteca.hidden = vista !== 'biblioteca';
  trabajo.hidden = vista === 'biblioteca';
  for (const [boton, nombre] of [[inicio, 'biblioteca'], [volver, 'estudio'], [presentar, 'presentacion']]) {
    if (vista === nombre) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  }
  document.dispatchEvent(new CustomEvent('studio:visibilidad', {detail: {activa: vista !== 'biblioteca'}}));
  mostrarErrores();
  if (vista === 'biblioteca') {
    buscar.focus();
    mostrarBiblioteca();
  } else if (focoEnBiblioteca) {
    (vista === 'estudio' ? volver : presentar).focus();
  }
}

function abrirTarjeta(tarjeta) {
  const accion = accionTarjeta(tarjeta, {opciones: selector.options, ocupado: selector.disabled});
  if (!accion) return;
  if (accion.error) {
    errorSeleccion = accion.error;
    mostrarErrores();
    return;
  }
  $(accion.tipo === 'animaciones' ? 'pestana_animaciones' : 'pestana_menus').click();
  aplicarVista('volver');
  if (accion.tipo === 'animaciones') {
    document.dispatchEvent(new CustomEvent('studio:criatura', {detail: {valor: accion.valor}}));
  } else if (accion.valor !== undefined) {
    selector.value = accion.valor;
    selector.dispatchEvent(new Event('change', {bubbles: true}));
  } else if (!selector.disabled && tieneOpcion(tarjeta.valor)) {
    selector.value = tarjeta.valor;
    if (crearRelleno) crearRelleno.hidden = true;
  }
}

inicio.addEventListener('click', () => aplicarVista('inicio'));
volver.addEventListener('click', () => aplicarVista('volver'));
presentar.addEventListener('click', () => aplicarVista('presentar'));
buscar.addEventListener('input', mostrarTarjetas);
tipo.addEventListener('change', actualizarAddons);
addon.addEventListener('change', mostrarTarjetas);
document.addEventListener('keydown', (evento) => {
  const accion = accionEscape(vista, evento, buscar.value);
  if (!accion) return;
  if (accion === 'limpiar') {
    buscar.value = '';
    mostrarTarjetas();
  } else if (accion === 'formulario') {
    const sinFormulario = document.dispatchEvent(new CustomEvent('studio:cerrar-formulario', {cancelable: true}));
    if (sinFormulario && vista === 'estudio') return;
    if (sinFormulario) aplicarVista('escape');
  } else {
    aplicarVista('escape');
  }
  evento.preventDefault();
});

const observarMenu = new MutationObserver(mostrarAvisos);
for (const nodo of fuentesMenu) observarMenu.observe(nodo, {childList: true, subtree: true, characterData: true});
new MutationObserver(() => { if (vista === 'biblioteca') mostrarTarjetas(); }).observe(selector, {childList: true});
document.addEventListener('studio:avisos', (evento) => {
  avisosAnimaciones = evento.detail.avisos;
  mostrarAvisos();
});
mostrarAvisos();

function mostrarErroresMenu() {
  const hayErrores = Array.from(erroresMenu.children).some((li) => li.textContent.trim() && li.textContent.trim() !== '(ninguno)');
  erroresMenu.parentElement.hidden = !hayErrores;
}
new MutationObserver(mostrarErroresMenu).observe(erroresMenu, {childList: true, subtree: true, characterData: true});
mostrarErroresMenu();
