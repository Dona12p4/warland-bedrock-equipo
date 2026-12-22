// Condiciones de visibilidad sobre el título del formulario (#title_text) para JSON UI.
//
// AST:  {op:'contains', text} | {op:'not', arg} | {op:'and', args} | {op:'or', args}
//
// Semántica fijada por el puente (puente_ui.py): la resta de texto elimina todas las apariciones,
// así que `((#title_text - 'T') = #title_text)` es VERDADERO cuando el título NO contiene T.
// Por eso:
//   contains(T)               → (not ((#title_text - 'T') = #title_text))
//   not(contains(T))          → ((#title_text - 'T') = #title_text)
//   not(or(contains(A), …))   → ((#title_text - 'A' - …) = #title_text)      (forma compacta)
//   or(contains(A), …)        → (not ((#title_text - 'A' - …) = #title_text))
//   and/or generales          → binarios anidados por la izquierda: ((A and B) and C)
//
// renderCond es el ÚNICO constructor de expresiones de visibilidad: el enrutador y el generador de
// piezas JSON UI (Task 9) lo reutilizan. parseCondition acepta el subconjunto que renderCond produce
// (más `and`/`or` encadenados del mismo operador) y normaliza la doble negación y los anidamientos
// del mismo operador, de modo que parse(render(x)) == x para ASTs canónicos.

const fail = (msg) => { throw new Error(`Condición inválida: ${msg}`); };

const quote = (text) => {
  if (typeof text !== 'string' || text.length === 0) fail('texto vacío en contains');
  if (text.includes("'")) fail(`el texto no puede contener comilla simple: ${JSON.stringify(text)}`);
  return `'${text}'`;
};
const absent = (texts) => `((#title_text${texts.map((t) => ` - ${quote(t)}`).join('')}) = #title_text)`;
const allContains = (args) => args.every((a) => a && a.op === 'contains');
const checkArgs = (c) => {
  if (!Array.isArray(c.args) || c.args.length === 0) fail(`${c.op} necesita al menos un argumento`);
};

export function renderCond(c) {
  if (!c || typeof c !== 'object') fail('nodo ausente');
  switch (c.op) {
    case 'contains':
      return `(not ${absent([c.text])})`;
    case 'not': {
      const a = c.arg;
      if (a && a.op === 'contains') return absent([a.text]);
      if (a && a.op === 'or' && Array.isArray(a.args) && a.args.length > 0 && allContains(a.args)) return absent(a.args.map((x) => x.text));
      return `(not ${renderCond(a)})`;
    }
    case 'and':
    case 'or': {
      checkArgs(c);
      if (c.args.length === 1) return renderCond(c.args[0]);
      if (c.op === 'or' && allContains(c.args)) return `(not ${absent(c.args.map((x) => x.text))})`;
      return c.args.map(renderCond).reduce((acc, r) => `(${acc} ${c.op} ${r})`);
    }
    default:
      return fail(`operador desconocido ${JSON.stringify(c.op)}`);
  }
}

export function evalCond(c, title) {
  if (!c || typeof c !== 'object') fail('nodo ausente');
  switch (c.op) {
    case 'contains': return title.includes(c.text);
    case 'not': return !evalCond(c.arg, title);
    case 'and': checkArgs(c); return c.args.every((a) => evalCond(a, title));
    case 'or': checkArgs(c); return c.args.some((a) => evalCond(a, title));
    default: return fail(`operador desconocido ${JSON.stringify(c.op)}`);
  }
}

// ---- Parser del subconjunto ----------------------------------------------------------------------

const TOKEN = /\s*(?:(\()|(\))|'([^']*)'|(#title_text)|(not|and|or)\b|(-)|(=))/y;

function tokenize(expr) {
  const out = [];
  let i = 0;
  while (!/^\s*$/.test(expr.slice(i))) {
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(expr);
    if (!m) fail(`símbolo inesperado en la posición ${i}: ${JSON.stringify(expr.slice(i, i + 20))}`);
    if (m[1]) out.push({t: '('});
    else if (m[2]) out.push({t: ')'});
    else if (m[3] !== undefined) out.push({t: 'str', v: m[3]});
    else if (m[4]) out.push({t: 'title'});
    else if (m[5]) out.push({t: m[5]});
    else if (m[6]) out.push({t: '-'});
    else out.push({t: '='});
    i = TOKEN.lastIndex;
  }
  return out;
}

const negate = (x) => (x.op === 'not' ? x.arg : {op: 'not', arg: x});
const join = (op, parts) => ({op, args: parts.flatMap((p) => (p.op === op ? p.args : [p]))});

export function parseCondition(expr) {
  if (typeof expr !== 'string') fail('la expresión debe ser texto');
  const toks = tokenize(expr);
  let k = 0;
  const peek = (o = 0) => toks[k + o]?.t;
  const eat = (t) => {
    if (peek() !== t) fail(`se esperaba ${JSON.stringify(t)} y llegó ${JSON.stringify(peek() ?? 'fin')} en ${JSON.stringify(expr)}`);
    return toks[k++];
  };

  const parseExpr = () => {
    eat('(');
    // Átomo ((#title_text - 'a' - 'b') = #title_text) ≡ el título no contiene ninguno.
    if (peek() === '(' && peek(1) === 'title') {
      eat('('); eat('title');
      const texts = [];
      do { eat('-'); texts.push(eat('str').v); } while (peek() === '-');
      eat(')'); eat('='); eat('title'); eat(')');
      if (texts.some((t) => t.length === 0)) fail('texto vacío');
      const inner = texts.length === 1 ? {op: 'contains', text: texts[0]} : {op: 'or', args: texts.map((text) => ({op: 'contains', text}))};
      return {op: 'not', arg: inner};
    }
    if (peek() === 'not') {
      eat('not');
      const a = parseExpr();
      eat(')');
      return negate(a);
    }
    const parts = [parseExpr()];
    const op = peek();
    if (op !== 'and' && op !== 'or') fail(`se esperaba and/or en ${JSON.stringify(expr)}`);
    while (peek() === op) { eat(op); parts.push(parseExpr()); }
    eat(')');
    return join(op, parts);
  };

  const c = parseExpr();
  if (k !== toks.length) fail(`texto sobrante en ${JSON.stringify(expr)}`);
  return c;
}
