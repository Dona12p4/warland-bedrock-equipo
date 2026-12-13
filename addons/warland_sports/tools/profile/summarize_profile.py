#!/usr/bin/env python3
"""Agrega los JSON crudos del banco; no altera mediciones originales."""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import statistics


def summarize(path):
    data = json.loads(path.read_text())
    if data['status'] != 'complete' or data['exit_code'] != 0:
        raise ValueError(f'Medición incompleta: {path}')
    resets = [event['tick'] for event in data['profile'] if event['kind'] == 'reset']
    ends = [event for event in data['profile'] if event['kind'] == 'end']
    if len(resets) != len(ends) or len(ends) != len(data['windows']):
        raise ValueError(f'Faltan confirmaciones/ventanas: {path}')
    ticks = [event['tick'] - reset for event, reset in zip(ends, resets)]
    totals = defaultdict(lambda: dict(calls=0, errors=0, durationMs=0, returnedItems=0, arrays=0, undefinedReturns=0))
    per_file = defaultdict(lambda: dict(calls=0, errors=0, durationMs=0, returnedItems=0))
    sites = defaultdict(lambda: dict(calls=0, errors=0, durationMs=0, returnedItems=0))
    for event in data['profile']:
        if event['kind'] != 'row':
            continue
        filename, _, method = event['label'].rsplit(':', 2)
        for target in [totals[method], per_file[filename + ':' + ('callback' if method == 'interval' else 'api')], sites[event['label']]]:
            for key in target:
                target[key] += event[key]
    windows = data['windows']
    cpu = [window['cpu_percent_one_core'] for window in windows]
    return dict(scenario=data['label'], source_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                windows=len(windows), profile_ticks=ticks, total_profile_ticks=sum(ticks),
                dropped_labels=sum(event['droppedLabels'] for event in ends),
                cpu_one_core_percent=dict(median=statistics.median(cpu), minimum=min(cpu), maximum=max(cpu)),
                rss_median_mib=statistics.median(window['rss_median_bytes'] for window in windows) / 2**20,
                rss_peak_mib=max(window['rss_max_bytes'] for window in windows) / 2**20,
                cadence_callbacks=sum(window['callbacks'] for window in windows),
                cadence_median_ms=[window['interval_ms']['median'] for window in windows],
                cadence_p95_ms=[window['interval_ms']['p95'] for window in windows],
                cadence_max_ms=max(window['interval_ms']['max'] for window in windows),
                methods=totals, files=per_file, sites=sites)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.output.exists():
        parser.error('El informe de salida debe ser nuevo')
    scenarios = [summarize(path) for path in sorted(args.results.glob('balls*.json'))]
    if not scenarios:
        parser.error('No hay resultados balls*.json')
    result = dict(scenarios=scenarios,
                  clock='Date.now: resolución nominal 1 ms; resolución efectiva no calibrada.',
                  limits=['Duraciones inclusivas; no sumar callback y API.',
                          'Off conserva wrappers; on/off no compara instrumentación frente a original.',
                          'Sin jugadores; no representa clientes móviles/PC.'])
    args.output.write_text(json.dumps(result, indent=2) + '\n')
    print(args.output)


if __name__ == '__main__':
    main()
