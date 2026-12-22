// `--explain "<título>"`: qué rutas del enrutador casan con un título, cuál gana y por qué.
// Usa el MISMO modelo que las pruebas (condition.mjs: `contiene` = la resta de texto cambia el título) y las
// condiciones exactas que genera generate.mjs (routeConditions). No lee ningún RP.
//
//   explainTitle(registry, title) → {title, filters: [...], winners: string[], literals: [...]}
//   formatExplain(result)         → texto
import {evalCond, renderCond} from './condition.mjs';
import {routeConditions, PROBE_TOKEN} from './generate.mjs';

/** Literales `contiene` de una condición, sin repetir, en orden de aparición. */
export function literalsOf(cond, out = []) {
  if (cond.op === 'contains') { if (!out.includes(cond.text)) out.push(cond.text); return out; }
  if (cond.op === 'not') return literalsOf(cond.arg, out);
  for (const a of cond.args) literalsOf(a, out);
  return out;
}

const describe = (route) => {
  if (route === undefined) return 'respaldo: Cajero (warland_book.route decide libro WARLAND o long_form vanilla)';
  const d = route.design;
  return d.kind === 'inline' ? `${route.where} inline (server_form.${d.panel})` : `${route.where} namespace (@${d.control})`;
};

export function explainTitle(registry, title) {
  if (typeof title !== 'string') throw new Error('--explain necesita un título');
  const rc = routeConditions(registry);
  const filters = rc.filters.map((f) => ({
    child: f.child,
    kind: f.kind,
    target: describe(f.route),
    value: evalCond(f.cond, title),
    expression: renderCond(f.cond),
    branches: f.route !== undefined && rc.branches.some((b) => b.route === f.route && b.kind === 'heredada')
      ? rc.branches.filter((b) => b.route === f.route).map((b) => ({kind: b.kind, value: evalCond(b.cond, title)}))
      : [],
  }));
  const all = [];
  for (const f of rc.filters) literalsOf(f.cond, all);
  return {
    title,
    filters,
    winners: filters.filter((f) => f.value).map((f) => f.child),
    literals: all.map((text) => ({text, present: title.includes(text)})),
    probe: title.includes(PROBE_TOKEN),
  };
}

export function formatExplain(r) {
  const lines = [`Título: ${JSON.stringify(r.title)}`, '', 'Literales que miran las rutas (presente en el título = la resta lo cambia):'];
  for (const l of r.literals) lines.push(`  ${l.present ? 'SÍ' : 'no'}  ${JSON.stringify(l.text)}`);
  lines.push('', 'Rutas (hijos del enrutador, en orden):');
  for (const f of r.filters) {
    const branches = f.branches.length ? `  [${f.branches.map((b) => `${b.kind}: ${b.value ? 'sí' : 'no'}`).join(', ')}]` : '';
    lines.push(`  ${f.value ? 'SÍ' : 'no'}  ${f.child} (${f.kind}) → ${f.target}${branches}`);
  }
  lines.push('');
  if (r.winners.length === 1) {
    const w = r.filters.find((f) => f.value);
    lines.push(`Gana: ${w.child}`);
    lines.push(`Por qué: ${w.kind === 'respaldo'
      ? 'el título no lleva ninguna marca registrada ni ningún prefijo heredado'
      : w.kind === 'heredada'
        ? 'lleva un prefijo heredado de esta interfaz y ninguna marca registrada'
        : w.branches.length && !w.branches.find((b) => b.kind === 'marca').value
          ? 'rama heredada: lleva su prefijo heredado y ninguna marca registrada de otra interfaz'
          : 'lleva su marca y ninguna marca registrada anterior en el registro'}.`);
    lines.push(`Filtro: ${w.expression}`);
  } else {
    lines.push(`ERROR: ${r.winners.length} rutas visibles (${r.winners.join(', ') || 'ninguna'}); debería ser exactamente una`);
  }
  if (r.probe) lines.push('', `El título lleva ${PROBE_TOKEN}: la sonda se dibuja encima.`);
  return `${lines.join('\n')}\n`;
}
