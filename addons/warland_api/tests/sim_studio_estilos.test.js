import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {pintar} from '../tools/simulador/web/dibujo.js';

class Nodo {
  dataset = {};
  hijos = [];
  eventos = new Map();
  style = this.nuevoEstilo();

  nuevoEstilo() {
    return {setProperty(k, v) { this[k] = v; }};
  }

  get firstChild() { return this.hijos[0]; }
  appendChild(hijo) { this.hijos.push(hijo); }
  removeChild(hijo) { this.hijos.splice(this.hijos.indexOf(hijo), 1); }
  removeAttribute(nombre) {
    assert.equal(nombre, 'style');
    this.style = this.nuevoEstilo();
  }

  querySelector() { return undefined; }
  addEventListener(tipo, fn) { this.eventos.set(tipo, fn); }
  closest(selector) {
    assert.equal(selector, '[data-indice]');
    return this.dataset.indice === undefined ? null : this;
  }

  emitir(tipo, target) { this.eventos.get(tipo)({target}); }
}

test('el adaptador dibuja sin interpretar estilos como cadenas de declaraciones', () => {
  const ruta = new URL('../tools/simulador/web/dibujo.js', import.meta.url);
  assert.doesNotMatch(readFileSync(ruta, 'utf8'), /\bcssText\b/);
});

test('pintar reutiliza los nodos y sustituye los estilos base y de hover completos', (t) => {
  const documentoAnterior = globalThis.document;
  globalThis.document = {createElement: () => new Nodo()};
  t.after(() => {
    if (documentoAnterior === undefined) delete globalThis.document;
    else globalThis.document = documentoAnterior;
  });

  const contenedor = new Nodo();
  const clics = [];
  const boton = {
    tipo: 'button', nombre: 'boton', id: 1, boton: {indice: 3, sonido: 'clic'},
    estilo: {width: '25px', 'pointer-events': 'none'}, destinoEstados: 2,
    estados: {hover: {opacity: '0.5', outline: '1px solid gold'}},
  };
  const imagen = {tipo: 'image', nombre: 'piel', id: 2, estilo: {left: '2px', border: '1px solid red'}};
  pintar([boton, imagen], contenedor);
  const [nodoBoton, nodoImagen] = contenedor.hijos;
  assert.equal(nodoBoton.style['pointer-events'], 'auto');
  assert.equal(nodoImagen.style['pointer-events'], 'none');

  contenedor.emitir('pointerover', nodoBoton);
  assert.equal(nodoImagen.style.outline, '1px solid gold');
  assert.equal(nodoImagen.style.opacity, '0.5');

  const botonNuevo = {...boton, estados: {hover: {opacity: '0.8'}}};
  const imagenNueva = {...imagen, estilo: {left: '8px', 'background-size': '20px 20px'}};
  pintar([botonNuevo, imagenNueva], contenedor, {
    alPulsar: (indice) => clics.push(indice), alSonido: (sonido) => clics.push(sonido),
  });
  assert.equal(contenedor.hijos[0], nodoBoton);
  assert.equal(contenedor.hijos[1], nodoImagen);
  assert.equal(nodoImagen.style.left, '8px');
  assert.equal(nodoImagen.style['background-size'], '20px 20px');
  assert.equal(nodoImagen.style.border, undefined);
  assert.equal(nodoImagen.style.outline, undefined);
  assert.equal(nodoImagen.style.opacity, '0.8');

  contenedor.emitir('pointerout', nodoBoton);
  assert.equal(nodoImagen.style.opacity, undefined);
  assert.equal(nodoImagen.style.left, '8px');
  assert.equal(nodoImagen.style['pointer-events'], 'none');
  contenedor.emitir('click', nodoBoton);
  assert.deepEqual(clics, ['clic', 3]);
});
