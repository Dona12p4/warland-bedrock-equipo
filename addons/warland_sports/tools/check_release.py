#!/usr/bin/env python3
"""Verifica la entrega y ejecuta sus suites sobre packs extraídos en una copia.

No publica paquetes, no inicia Bedrock y no escribe en las carpetas fuente.
"""
import argparse
import hashlib
from pathlib import Path
import shutil
import sys
import tempfile
import time

from run_tests import discover, execute_suite, positive_seconds, report_destination, write_report
from verify_release import read_package, verify_release, VerificationError


def input_hashes(root):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for folder in ('src', 'tests', 'models_src', 'behavior_packs', 'resource_packs')
            for p in (root/folder).rglob('*')
            if p.is_file() and '__pycache__' not in p.parts}


def check_release(root, package, timeout):
    started = time.perf_counter()
    results = []
    with tempfile.TemporaryDirectory(prefix='warland-release-tests-') as directory:
        staging = Path(directory)
        snapshot = staging/'input.mcaddon'
        shutil.copyfile(package, snapshot)
        verification = verify_release(root, snapshot)
        packs = read_package(snapshot)
        verification['package'] = str(package)
        verification['input_snapshot'] = True
        # Las suites actuales requieren tests, fuente, modelos y metadatos
        # además de los packs. Se conserva la estructura de rutas del proyecto.
        for name in ('tests', 'src', 'models_src'):
            if (root/name).is_dir():
                shutil.copytree(root/name, staging/name, ignore=shutil.ignore_patterns('__pycache__'))
        for name in ('package.json', 'package-lock.json'):
            if (root/name).is_file():
                shutil.copy2(root/name, staging/name)
        for folder, files in packs.items():
            (staging/folder).mkdir()
            for name, content in files.items():
                target = staging/folder/name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(content)
        suites = discover(staging)
        expected = input_hashes(staging)
        for suite in suites:
            row = execute_suite(suite, staging, timeout)
            after = input_hashes(staging)
            if expected != after:
                row['status'] = 'input_modified'
                row['modified_inputs'] = sorted(p for p in expected.keys() | after.keys() if expected.get(p) != after.get(p))
                row['stderr'] += '\nLa suite modificó entradas de la copia: ' + ', '.join(row['modified_inputs'])
            results.append(row)
            print(f"[{row['status']}] {row['suite']} · {row['seconds']:.3f} s", flush=True)
            if row['status'] != 'passed':
                print(row['stdout'] + row['stderr'], flush=True)
            if row['status'] == 'input_modified':
                break  # No ejecutar las siguientes suites sobre entradas alteradas.
    passed = sum(row['status'] == 'passed' for row in results)
    return {'ok': passed == len(suites), 'verification': verification, 'results': results,
            'summary': {'passed': passed, 'total': len(suites), 'attempted': len(results), 'seconds': round(time.perf_counter()-started, 6)},
            'limits': ['Pruebas locales con dobles; no sustituyen una ronda PC/móvil en Bedrock.']}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--package', type=Path, required=True)
    parser.add_argument('--timeout', type=positive_seconds, default=60.0)
    parser.add_argument('--json', type=Path)
    args = parser.parse_args(argv)
    root = args.root.resolve()
    try:
        destination = report_destination(args.json, root)
        if destination == args.package.resolve():
            raise ValueError('El informe no puede sobrescribir el paquete')
    except ValueError as error:
        parser.error(str(error))
    try:
        report = check_release(root, args.package.resolve(), args.timeout)
        print(f"Entrega: {report['summary']['passed']}/{report['summary']['total']} suites satisfactorias")
    except (VerificationError, OSError, ValueError) as error:
        report = {'ok': False, 'error': str(error)}
        print(f'Entrega no comprobada: {error}', file=sys.stderr)
    if destination:
        try:
            write_report(destination, report)
        except OSError as error:
            print(f'No se pudo guardar el informe: {error}', file=sys.stderr)
            return 2
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
