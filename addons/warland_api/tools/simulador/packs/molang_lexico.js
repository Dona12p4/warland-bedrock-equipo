// Léxico de Molang (isomorfo, sin dependencias): tokens, asignaciones, dependencias y duraciones fijas sospechosas.
// Es un léxico, no un intérprete: sirve para que el revisor y el motor lean la forma de una expresión sin evaluarla.

const ALIAS = [['query.', 'q.'], ['variable.', 'v.'], ['temp.', 't.'], ['context.', 'c.']];
const DOS = new Set(['->', '??', '==', '!=', '<=', '>=', '&&', '||']);
const UNO = '?:;=+-*/!<>,(){}[]';

const esDigito = (c) => c >= 48 && c <= 57;
const esInicioNombre = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95;
const esNombre = (c) => esInicioNombre(c) || esDigito(c) || c === 46;

/** Normaliza un nombre ya en minúsculas: `query.x` pasa a `q.x`, etc. */
function normalizarNombre(n) {
  for (const [largo, corto] of ALIAS) if (n.startsWith(largo)) return corto + n.slice(largo.length);
  return n;
}

/** @returns {{tipo: 'numero'|'texto'|'nombre'|'op', valor: string|number, pos: number}[]} */
export function tokenizarMolang(texto) {
  const n = texto.length;
  const tokens = [];
  let i = 0;
  while (i < n) {
    const c = texto.charCodeAt(i);
    if (c === 32 || c === 9 || c === 10 || c === 13) { i++; continue; }
    if (esDigito(c) || (c === 46 && i + 1 < n && esDigito(texto.charCodeAt(i + 1)))) {
      let j = i;
      while (j < n && esDigito(texto.charCodeAt(j))) j++;
      if (texto.charCodeAt(j) === 46) { j++; while (j < n && esDigito(texto.charCodeAt(j))) j++; }
      const e = texto.charCodeAt(j);
      if (e === 101 || e === 69) { // exponente solo si sigue un número
        let k = j + 1;
        const s = texto.charCodeAt(k);
        if (s === 43 || s === 45) k++;
        if (esDigito(texto.charCodeAt(k))) { while (k < n && esDigito(texto.charCodeAt(k))) k++; j = k; }
      }
      tokens.push({tipo: 'numero', valor: Number(texto.slice(i, j)), pos: i});
      i = j;
      if ((texto.charCodeAt(i) | 32) === 102 && !esNombre(texto.charCodeAt(i + 1))) i++; // sufijo de flotante: 0.0f
    } else if (esInicioNombre(c)) {
      let j = i + 1;
      while (j < n && esNombre(texto.charCodeAt(j))) j++;
      tokens.push({tipo: 'nombre', valor: normalizarNombre(texto.slice(i, j).toLowerCase()), pos: i});
      i = j;
    } else if (c === 39) {
      const fin = texto.indexOf("'", i + 1);
      if (fin < 0) throw new Error(`Molang: cadena sin cerrar en la posición ${i}`);
      tokens.push({tipo: 'texto', valor: texto.slice(i + 1, fin), pos: i});
      i = fin + 1;
    } else {
      const par = texto.slice(i, i + 2);
      if (DOS.has(par)) { tokens.push({tipo: 'op', valor: par, pos: i}); i += 2; }
      else if (UNO.includes(texto[i])) { tokens.push({tipo: 'op', valor: texto[i], pos: i}); i++; }
      else throw new Error(`Molang: carácter inesperado '${texto[i]}' en la posición ${i}`);
    }
  }
  return tokens;
}

const esOp = (t, v) => t !== undefined && t.tipo === 'op' && t.valor === v;

/**
 * Separa cada sentencia por `;` de nivel superior y devuelve las asignaciones `v.x = …` (un único `=`).
 * @param {string[]} sentencias
 */
export function asignacionesMolang(sentencias) {
  const salida = [];
  for (const s of sentencias) {
    const tokens = tokenizarMolang(s);
    let desde = 0;
    let prof = 0;
    for (let i = 0; i <= tokens.length; i++) {
      const t = tokens[i];
      if (t !== undefined && t.tipo === 'op') {
        if (t.valor === '(' || t.valor === '{' || t.valor === '[') prof++;
        else if (t.valor === ')' || t.valor === '}' || t.valor === ']') prof--;
      }
      if (i === tokens.length || (prof === 0 && esOp(t, ';'))) {
        const trozo = tokens.slice(desde, i);
        desde = i + 1;
        if (trozo.length < 3 || trozo[0].tipo !== 'nombre' || !trozo[0].valor.startsWith('v.') || !esOp(trozo[1], '=')) continue;
        const resto = trozo.slice(2);
        if (resto.some((x) => esOp(x, '='))) continue;
        salida.push({variable: trozo[0].valor, tokens: resto});
      }
    }
  }
  return salida;
}

/** Variables, propiedades (`q.property('p')`) y queries que mencionan los tokens. */
export function dependenciasMolang(tokens) {
  const variables = new Set();
  const propiedades = new Set();
  const queries = new Set();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.tipo !== 'nombre') continue;
    if (t.valor.startsWith('v.')) variables.add(t.valor);
    else if (t.valor.startsWith('q.')) {
      queries.add(t.valor);
      if (t.valor === 'q.property' && esOp(tokens[i + 1], '(') && tokens[i + 2]?.tipo === 'texto') propiedades.add(tokens[i + 2].valor);
    }
  }
  return {variables, propiedades, queries};
}

const COMPARADORES = new Set(['<', '<=', '>', '>=']);
const QUERIES_TIEMPO = new Set(['q.life_time', 'q.anim_time', 'q.time_stamp']);
// Operadores que cierran un operando de comparación (no se cruzan al buscar su extremo).
const FRONTERA = new Set(['(', ')', ',', ';', '?', ':', '&&', '||', '=', '==', '!=', '{', '}', '<', '<=', '>', '>=', '??']);

/** Primer nombre de `tokens[a..b)` que cumple `pred`, o undefined. */
function buscar(tokens, a, b, pred) {
  for (let i = a; i < b; i++) if (tokens[i].tipo === 'nombre' && pred(tokens[i].valor)) return tokens[i].valor;
  return undefined;
}

/** Rango [a, b) del operando que termina justo antes de `fin` (un átomo o un grupo con su función delante). */
function operandoIzquierdo(tokens, fin) {
  let a = fin - 1;
  if (a >= 0 && esOp(tokens[a], ')')) {
    let prof = 0;
    for (; a >= 0; a--) {
      if (esOp(tokens[a], ')')) prof++;
      else if (esOp(tokens[a], '(') && --prof === 0) break;
    }
    if (a > 0 && tokens[a - 1].tipo === 'nombre') a--;
  }
  return [Math.max(a, 0), fin];
}

/** Rango [a, b) del lado izquierdo de un comparador en `i` (hasta una frontera de nivel superior). */
function ladoIzquierdo(tokens, i) {
  let a = i - 1;
  while (a >= 0 && !(tokens[a].tipo === 'op' && FRONTERA.has(tokens[a].valor) && !esOp(tokens[a], ')'))) {
    if (esOp(tokens[a], ')')) { // salta el grupo entero
      let prof = 0;
      for (; a >= 0; a--) {
        if (esOp(tokens[a], ')')) prof++;
        else if (esOp(tokens[a], '(') && --prof === 0) break;
      }
    }
    a--;
  }
  return [a + 1, i];
}

/** Rango [a, b) del lado derecho de un comparador en `i`. */
function ladoDerecho(tokens, i) {
  let b = i + 1;
  let prof = 0;
  for (; b < tokens.length; b++) {
    const x = tokens[b];
    if (x.tipo !== 'op') continue;
    if (x.valor === '(') prof++;
    else if (x.valor === ')') { if (prof === 0) break; prof--; }
    else if (prof === 0 && FRONTERA.has(x.valor)) break;
  }
  return [i + 1, b];
}

const aritmetico = (t) => t?.tipo === 'op' && '+-*/'.includes(t.valor);

/**
 * Duraciones que parecen fijas dentro de una expresión (heurística, sospecha, no certeza). Formas:
 * `delta_time`: `… q.delta_time … / N`; `division`: `q.anim_time|life_time|time_stamp / N` o `v.attack_time / N`;
 * `comparacion`: un tiempo comparado con N o con `… + N`; `resta`: `q.anim_time|life_time|time_stamp - N`.
 */
export function duracionesFijas(tokens) {
  const salida = [];
  const agregar = (valor, forma, query) => {
    if (!salida.some((x) => x.valor === valor && x.forma === forma && x.query === query)) salida.push({valor, forma, query});
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.tipo === 'nombre' && QUERIES_TIEMPO.has(t.valor) && esOp(tokens[i + 1], '-') && tokens[i + 2]?.tipo === 'numero' && !(esOp(tokens[i + 3], '*') || esOp(tokens[i + 3], '/'))) {
      agregar(tokens[i + 2].valor, 'resta', t.valor);
      continue;
    }
    if (t.tipo !== 'op') continue;
    if (t.valor === '/' && tokens[i + 1]?.tipo === 'numero') {
      const [a, b] = operandoIzquierdo(tokens, i);
      const dt = buscar(tokens, a, b, (v) => v === 'q.delta_time');
      const tiempo = dt === undefined ? buscar(tokens, a, b, (v) => QUERIES_TIEMPO.has(v) || v === 'v.attack_time') : undefined;
      if (dt !== undefined) agregar(tokens[i + 1].valor, 'delta_time', 'q.delta_time');
      else if (tiempo !== undefined) agregar(tokens[i + 1].valor, 'division', tiempo);
    } else if (COMPARADORES.has(t.valor)) {
      let lado;
      let valor;
      if (tokens[i + 1]?.tipo === 'numero' && !aritmetico(tokens[i + 2])) {
        valor = tokens[i + 1].valor;
        lado = ladoIzquierdo(tokens, i);
      } else if (tokens[i - 1]?.tipo === 'numero' && !aritmetico(tokens[i - 2])) {
        valor = tokens[i - 1].valor;
        lado = ladoDerecho(tokens, i);
      } else {
        // `tiempo CMP … + N` o `N + … CMP tiempo`: el desplazamiento fijo N es la duración.
        const izq = ladoIzquierdo(tokens, i);
        const der = ladoDerecho(tokens, i);
        const conTiempo = (r) => buscar(tokens, r[0], r[1], (v) => QUERIES_TIEMPO.has(v)) !== undefined;
        const desplazamiento = (r) => {
          const n = tokens[r[1] - 1];
          if (n?.tipo === 'numero' && esOp(tokens[r[1] - 2], '+') && r[1] - 2 > r[0]) return n.valor;
          const m = tokens[r[0]];
          if (m?.tipo === 'numero' && esOp(tokens[r[0] + 1], '+') && r[0] + 1 < r[1] - 1) return m.valor;
          return undefined;
        };
        if (conTiempo(izq) && !conTiempo(der) && desplazamiento(der) !== undefined) { valor = desplazamiento(der); lado = izq; }
        else if (conTiempo(der) && !conTiempo(izq) && desplazamiento(izq) !== undefined) { valor = desplazamiento(izq); lado = der; }
      }
      if (lado === undefined) continue;
      const q = buscar(tokens, lado[0], lado[1], (v) => QUERIES_TIEMPO.has(v));
      if (q !== undefined) agregar(valor, 'comparacion', q);
    }
  }
  return salida;
}
