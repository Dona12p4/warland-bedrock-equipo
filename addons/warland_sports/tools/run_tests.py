#!/usr/bin/env python3
"""Ejecuta las suites locales sin compilar ni alterar fixtures.

Convención: cada archivo público .mjs o .py directamente en tests/ es una
suite. Colocar soportes/fixtures en subcarpetas o usar prefijo '_' o '.'.
Los hijos POSIX heredan un grupo propio que se termina al vencer el plazo;
en Windows se usa taskkill /T /F. No se lanzan suites en paralelo.
"""

import argparse
import json
import math
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import time


def positive_seconds(value):
    try:
        seconds = float(value)
    except ValueError as error:
        raise argparse.ArgumentTypeError("debe ser un número positivo finito") from error
    if not math.isfinite(seconds) or seconds <= 0:
        raise argparse.ArgumentTypeError("debe ser un número positivo finito")
    return seconds


def discover(root):
    directory = root / "tests"
    if not directory.is_dir():
        raise ValueError(f"No existe la carpeta de suites: {directory}")
    suites = sorted(
        path for path in directory.iterdir()
        if path.is_file() and path.suffix in (".mjs", ".py")
        and not path.name.startswith(("_", "."))
    )
    if not suites:
        raise ValueError(f"No se encontraron suites .mjs/.py en {directory}")
    return suites


def terminate_tree(process):
    # A child may still hold stdout after its parent exits: kill the group
    # regardless of process.poll(), then drain the pipes in the caller.
    if os.name == "posix":
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    elif os.name == "nt":
        try:
            subprocess.run(
                ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                check=False, timeout=5,
            )
        finally:
            if process.poll() is None:
                process.kill()
    else:
        process.kill()


def execute_suite(path, root, timeout):
    started = time.perf_counter()
    result = {
        "suite": path.relative_to(root).as_posix(),
        "status": "error", "exit_code": None,
        "seconds": 0, "stdout": "", "stderr": "",
    }
    executable = shutil.which("node") if path.suffix == ".mjs" else sys.executable
    if not executable:
        result["stderr"] = "No se encontró el intérprete node en PATH."
        return result
    command = [executable, str(path)]
    result["command"] = command
    options = {"start_new_session": True} if os.name == "posix" else {}
    if os.name == "nt":
        options["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    try:
        process = subprocess.Popen(
            command, cwd=root, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", errors="replace", **options,
        )
        try:
            result["stdout"], result["stderr"] = process.communicate(timeout=timeout)
            result["status"] = "passed" if process.returncode == 0 else "failed"
        except subprocess.TimeoutExpired:
            terminate_tree(process)
            result["stdout"], result["stderr"] = process.communicate(timeout=5)
            result["status"] = "timeout"
        except KeyboardInterrupt:
            terminate_tree(process)
            process.communicate(timeout=5)
            raise
        finally:
            result["exit_code"] = process.poll()
    except (OSError, subprocess.SubprocessError) as error:
        result["status"] = "error"
        result["stderr"] += f"\nNo se pudo ejecutar o terminar la suite: {error}"
    result["seconds"] = round(time.perf_counter() - started, 6)
    return result


def write_report(destination, report):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", dir=destination.parent,
            prefix=f".{destination.name}.", suffix=".tmp", delete=False,
        ) as handle:
            temporary = Path(handle.name)
            json.dump(report, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def report_destination(path, root):
    if path is None:
        return None
    # Check both the requested path and its target. An input symlink may point
    # outside the project without making it a safe report destination.
    lexical = Path(os.path.abspath(path))
    destination = path.resolve()
    roots = {Path(os.path.abspath(root)), root.resolve()}
    protected = {"src", "tests", "tools", "node_modules", "behavior_packs", "resource_packs", "models_src"}
    metadata = {"package.json", "package-lock.json", "tsconfig.json", "build_mcaddon.py"}
    protected_directory = any(
        lexical.is_relative_to(base / name) or destination.is_relative_to((base / name).resolve())
        for base in roots for name in protected
    )
    protected_file = any(
        lexical == base / name or destination == (base / name).resolve()
        for base in roots for name in metadata
    )
    if protected_directory or protected_file:
        raise ValueError("El informe no puede sobrescribir fuentes, herramientas, packs o fixtures; usa otra ruta.")
    return destination


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent,
                        help="Proyecto que contiene tests/ (por defecto: padre de tools/)")
    parser.add_argument("--timeout", type=positive_seconds, default=60.0,
                        help="Plazo por suite en segundos, positivo y finito (60 por defecto)")
    parser.add_argument("--list", action="store_true", help="Listar suites sin ejecutarlas")
    parser.add_argument("--json", type=Path, metavar="ARCHIVO", help="Guardar informe JSON; el directorio debe existir")
    args = parser.parse_args(argv)
    root = args.root.resolve()
    started = time.perf_counter()
    report = {"schema_version": 1, "mode": "list" if args.list else "run", "root": str(root)}
    exit_code = 0
    try:
        destination = report_destination(args.json, args.root)
    except ValueError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2
    try:
        suites = discover(root)
        report["suites"] = [path.relative_to(root).as_posix() for path in suites]
        if args.list:
            print("\n".join(report["suites"]))
            print(f"Total: {len(suites)} suites")
        else:
            results = report["results"] = []
            for path in suites:
                row = execute_suite(path, root, args.timeout)
                results.append(row)
                print(f"[{row['status']}] {row['suite']} · {row['seconds']:.3f} s", flush=True)
                if row["status"] != "passed":
                    for stream in (row["stdout"], row["stderr"]):
                        if stream:
                            print(stream.rstrip(), flush=True)
            summary = {status: sum(row["status"] == status for row in results)
                       for status in ("passed", "failed", "timeout", "error")}
            summary.update(total=len(results), seconds=round(time.perf_counter() - started, 6))
            report["summary"] = summary
            exit_code = int(summary["passed"] != summary["total"])
            print(f"Total: {summary['passed']}/{summary['total']} satisfactorias · {summary['seconds']:.3f} s")
    except (ValueError, OSError) as error:
        report["error"] = str(error)
        print(f"Error: {error}", file=sys.stderr)
        exit_code = 2
    except KeyboardInterrupt:
        report["error"] = "Ejecución interrumpida; no se completaron todas las suites."
        print(report["error"], file=sys.stderr)
        exit_code = 130
    if destination is not None:
        try:
            write_report(destination, report)
        except OSError as error:
            print(f"No se pudo guardar el informe: {error}", file=sys.stderr)
            return 2
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
