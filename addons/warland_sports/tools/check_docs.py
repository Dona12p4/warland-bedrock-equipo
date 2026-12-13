#!/usr/bin/env python3
"""Comprueba destinos locales y anclas Markdown; nunca consulta la red.

Soporta enlaces inline/referencia, imágenes, títulos ATX, anclas HTML y
fences. No pretende implementar todo CommonMark ni verificar páginas web.
"""
import argparse
import html
import json
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit


def prose(text):
    """Oculta código conservando saltos de línea para los diagnósticos."""
    result = []
    fence = None
    for line in text.splitlines(keepends=True):
        mark = re.match(r'^ {0,3}(`{3,}|~{3,})', line)
        if fence:
            if mark and mark[1][0] == fence[0] and len(mark[1]) >= len(fence):
                fence = None
            result.append('\n' if line.endswith('\n') else '')
        elif mark:
            fence = mark[1]
            result.append('\n' if line.endswith('\n') else '')
        else:
            result.append(line)
    return ''.join(result)


def anchors(text):
    text = prose(text)
    found = set(re.findall(r'<(?:a|[a-z][\w-]*)\b[^>]*\b(?:id|name)=["\']([^"\']+)["\']', text, re.I))
    slugs = {}
    for line in text.splitlines():
        heading = re.match(r'^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$', line)
        if not heading:
            continue
        title = re.sub(r'!?\[([^\]]+)\]\([^)]*\)', r'\1', heading[1])
        title = html.unescape(re.sub(r'<[^>]+>', '', title)).lower()
        slug = ''.join(c for c in title if c.isalnum() or c in '_- ')
        slug = slug.replace(' ', '-')
        count = slugs.get(slug, 0)
        slugs[slug] = count + 1
        found.add(slug if not count else f'{slug}-{count}')
    return found


def target_at(text, start):
    if text[start:start+1] == '<':
        end = text.find('>', start+1)
        return text[start+1:end] if end >= 0 else None
    depth = 0
    end = start
    while end < len(text):
        c = text[end]
        if c == '\\' and end+1 < len(text):
            end += 2
            continue
        if c == '(':
            depth += 1
        elif c == ')':
            if depth == 0:
                break
            depth -= 1
        elif c.isspace() and depth == 0:
            break
        end += 1
    return text[start:end]


def links(text):
    text = re.sub(r'(`+)([^\n]*?)\1', lambda m: ' '*len(m[0]), prose(text))
    definitions = {}
    for m in re.finditer(r'^ {0,3}\[([^\]]+)\]:\s*(\S[^\n]*)', text, re.M):
        definitions[m[1].casefold()] = target_at(m[2], 0)
    for m in re.finditer(r'!?\[([^\]\n]*)\](?:\(\s*|\[([^\]\n]*)\])', text):
        if m[2] is not None:
            target = definitions.get((m[2] or m[1]).casefold())
        else:
            target = target_at(text, m.end())
        if target is not None:
            yield target, text.count('\n', 0, m.start()) + 1


def check(paths):
    report = {'checked': 0, 'external_skipped': 0, 'errors': []}
    anchor_cache = {}
    for path in paths:
        try:
            text = path.read_text(encoding='utf-8')
        except (OSError, UnicodeError) as error:
            report['errors'].append({'file': str(path), 'error': str(error)})
            continue
        for raw, line in links(text):
            try:
                url = urlsplit(raw)
                if url.scheme or url.netloc:
                    report['external_skipped'] += 1
                    continue
                report['checked'] += 1
                target = (path.parent / unquote(url.path)).resolve() if url.path else path.resolve()
                if not target.exists():
                    raise ValueError('destino inexistente')
                if url.fragment and target.suffix.lower() == '.md':
                    if target not in anchor_cache:
                        anchor_cache[target] = anchors(target.read_text(encoding='utf-8'))
                    if unquote(url.fragment) not in anchor_cache[target]:
                        raise ValueError('ancla inexistente')
            except (ValueError, OSError, UnicodeError) as error:
                report['errors'].append({'file': str(path), 'line': line, 'target': raw, 'error': str(error)})
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Directorio de documentos, p. ej. sports_data')
    parser.add_argument('--json', type=Path, help='Guardar informe JSON')
    args = parser.parse_args()
    if not args.directory.is_dir():
        parser.error('el directorio no existe')
    paths = sorted(args.directory.rglob('*.md'))
    if not paths:
        parser.error('no se encontraron documentos Markdown')
    report = check(paths)
    report['documents'] = len(paths)
    print(f"{len(paths)} documentos; {report['checked']} enlaces locales; {len(report['errors'])} errores; {report['external_skipped']} externos omitidos")
    for error in report['errors']:
        print(f"{error['file']}:{error.get('line', '?')}: {error['error']} · {error.get('target', '')}")
    if args.json:
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    return 1 if report['errors'] else 0


if __name__ == '__main__':
    raise SystemExit(main())
