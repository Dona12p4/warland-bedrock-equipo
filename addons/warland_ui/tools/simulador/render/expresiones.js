// Expresiones de binding de JSON UI (isomorfo: sin imports de Node, corre en Node y navegador).
// Descenso recursivo sobre un tokenizador con lastIndex; sin eval ni Function.
// Precedencia: not > * / % > + - > comparaciones > and > or; asociatividad por la izquierda.

export class ExpresionNoSoportada extends Error {
  constructor(expresion, posicion, motivo) {
    super(`expresión no soportada en la posición ${posicion}: ${motivo} (${JSON.stringify(expresion)})`);
    this.name = 'ExpresionNoSoportada';
    this.expresion = expresion;
    this.posicion = posicion;
  }
}

const TOKEN = /\s*(?:('[^']*')|(\d+(?:\.\d+)?)|([#$][A-Za-z_]\w*)|(\b(?:not|and|or|true|false)\b)|(>=|<=|[=<>+\-*/%()]))/y;

function tokenizar(expr) {
  const toks = [];
  let i = 0;
  for (;;) {
    const resto = /\s*/y;
    resto.lastIndex = i;
    resto.exec(expr);
    if (resto.lastIndex >= expr.length) break;
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(expr);
    const inicio = resto.lastIndex;
    if (!m) throw new ExpresionNoSoportada(expr, inicio, `símbolo inesperado ${JSON.stringify(expr.slice(inicio, inicio + 10))}`);
    if (m[1] !== undefined) toks.push({t: 'lit', v: m[1].slice(1, -1), pos: inicio});
    else if (m[2] !== undefined) toks.push({t: 'lit', v: Number(m[2]), pos: inicio});
    else if (m[3] !== undefined) toks.push({t: 'var', v: m[3], pos: inicio});
    else if (m[4] === 'true' || m[4] === 'false') toks.push({t: 'lit', v: m[4] === 'true', pos: inicio});
    else toks.push({t: m[4] ?? m[5], pos: inicio});
    i = TOKEN.lastIndex;
  }
  return toks;
}

const COMPARACIONES = new Set(['=', '>', '<', '>=', '<=']);

export function parsearExpresion(texto) {
  if (typeof texto !== 'string') throw new ExpresionNoSoportada(String(texto), 0, 'la expresión debe ser texto');
  const toks = tokenizar(texto);
  let k = 0;
  const peek = () => toks[k]?.t;
  const falla = (motivo) => { throw new ExpresionNoSoportada(texto, toks[k] ? toks[k].pos : texto.length, motivo); };
  const binarioIzq = (siguiente, ops) => () => {
    let izq = siguiente();
    while (ops.has(peek())) {
      const op = toks[k++].t;
      izq = {tipo: 'bin', op, izq, der: siguiente()};
    }
    return izq;
  };
  const primario = () => {
    const tk = toks[k];
    if (!tk) return falla('se esperaba un valor y la expresión termina');
    if (tk.t === 'lit') { k++; return {tipo: 'lit', valor: tk.v}; }
    if (tk.t === 'var') { k++; return {tipo: 'var', nombre: tk.v}; }
    if (tk.t === '(') {
      k++;
      const e = o();
      if (peek() !== ')') return falla('falta cerrar el paréntesis');
      k++;
      return e;
    }
    return falla(`símbolo inesperado ${JSON.stringify(tk.t)}`);
  };
  const unario = () => {
    if (peek() === 'not') { k++; return {tipo: 'not', arg: unario()}; }
    return primario();
  };
  const mult = binarioIzq(unario, new Set(['*', '/', '%']));
  const suma = binarioIzq(mult, new Set(['+', '-']));
  const cmp = binarioIzq(suma, COMPARACIONES);
  const y = binarioIzq(cmp, new Set(['and']));
  const o = binarioIzq(y, new Set(['or']));
  const raiz = o();
  if (k < toks.length) falla('texto sobrante tras la expresión');
  return raiz;
}

const verdad = (v) => (typeof v === 'string' ? v !== '' : Boolean(v));
const texto = (v) => String(v);
const numero = (v) => (typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : Number(v));

function aplicar(op, a, b) {
  switch (op) {
    case 'and': return verdad(a) && verdad(b);
    case 'or': return verdad(a) || verdad(b);
    case '=': return typeof a === 'number' && typeof b === 'number' ? a === b : texto(a) === texto(b);
    case '>': case '<': case '>=': case '<=': {
      const [x, y] = typeof a === 'number' && typeof b === 'number' ? [a, b] : [texto(a), texto(b)];
      return op === '>' ? x > y : op === '<' ? x < y : op === '>=' ? x >= y : x <= y;
    }
    case '+': return typeof a === 'string' || typeof b === 'string' ? texto(a) + texto(b) : numero(a) + numero(b);
    case '-':
      if (typeof a === 'string' || typeof b === 'string') return texto(b) === '' ? texto(a) : texto(a).split(texto(b)).join('');
      return numero(a) - numero(b);
    case '*': return numero(a) * numero(b);
    case '/': return numero(a) / numero(b);
    default: return numero(a) % numero(b);
  }
}

function evalNodo(n, vars) {
  switch (n.tipo) {
    case 'lit': return n.valor;
    case 'var': return Object.hasOwn(vars, n.nombre) && vars[n.nombre] !== undefined ? vars[n.nombre] : '';
    case 'not': return !verdad(evalNodo(n.arg, vars));
    default: {
      // and/or no cortocircuitan: el valor es el mismo y las variables no tienen efectos.
      return aplicar(n.op, evalNodo(n.izq, vars), evalNodo(n.der, vars));
    }
  }
}

export function evaluarExpresion(expr, variables = {}) {
  const nodo = typeof expr === 'string' ? parsearExpresion(expr) : expr;
  return evalNodo(nodo, variables);
}
