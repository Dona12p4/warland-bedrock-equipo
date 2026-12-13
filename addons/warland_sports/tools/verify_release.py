#!/usr/bin/env python3
"""Comprueba fuente, compilados y mcaddon sin modificar el proyecto.

No ejecuta suites ni clientes Bedrock. read_package devuelve exclusivamente
archivos con rutas POSIX relativas comprobadas; no extrae archivos al disco.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys
import tempfile
import time
import uuid
import zlib
from zipfile import BadZipFile, ZipFile


PACKS = {"warland_sports_bp.mcpack": "behavior_packs", "warland_sports_rp.mcpack": "resource_packs"}
MAX_ARCHIVE_BYTES = 512 * 1024 * 1024


class VerificationError(Exception):
    """Entrega incompleta, discordante o no verificable."""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise VerificationError(message)


def safe_name(name: str) -> str:
    require(bool(name) and "\\" not in name and ":" not in name and "\x00" not in name,
            f"Ruta ZIP no admitida: {name!r}")
    trimmed = name[:-1] if name.endswith("/") else name
    path = PurePosixPath(trimmed)
    require(not path.is_absolute() and path.parts and all(part not in (".", "..") for part in path.parts)
            and path.as_posix() == trimmed, f"Ruta ZIP no segura: {name!r}")
    return trimmed


def read_zip(data: bytes, label: str) -> dict[str, bytes]:
    try:
        with ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            require(sum(item.file_size for item in infos) <= MAX_ARCHIVE_BYTES,
                    f"{label}: supera el límite de lectura de 512 MiB")
            seen: set[str] = set()
            files: dict[str, bytes] = {}
            directories: set[str] = set()
            for info in infos:
                name = safe_name(info.filename)
                require(name not in seen, f"{label}: entrada duplicada: {name}")
                seen.add(name)
                mode = stat.S_IFMT(info.external_attr >> 16)
                require(mode in (0, stat.S_IFREG, stat.S_IFDIR), f"{label}: tipo de archivo no admitido: {name}")
                content = archive.read(info)  # Comprueba CRC también en entradas de directorio.
                if info.is_dir():
                    directories.add(name)
                else:
                    require(mode != stat.S_IFDIR, f"{label}: directorio sin barra final: {name}")
                    files[name] = content
            for name in files.keys() | directories:
                require(not any(parent.as_posix() in files for parent in PurePosixPath(name).parents),
                        f"{label}: un archivo ocupa la ruta padre de {name}")
            return files
    except (BadZipFile, OSError, RuntimeError, NotImplementedError, EOFError, zlib.error) as error:
        raise VerificationError(f"{label}: ZIP ilegible: {error}") from error


def read_package_bytes(data: bytes, label: str) -> dict[str, dict[str, bytes]]:
    """Comprueba exactamente esta lectura, sin volver a abrir el archivo."""
    outer = read_zip(data, label)
    require(set(outer) == set(PACKS), "El mcaddon debe contener exactamente los dos mcpack de Sports")
    return {folder: read_zip(outer[name], name) for name, folder in PACKS.items()}


def read_package(package: Path) -> dict[str, dict[str, bytes]]:
    """Lee packs y comprueba CRC, rutas y duplicados; no escribe ni extrae."""
    try:
        return read_package_bytes(package.read_bytes(), str(package))
    except OSError as error:
        raise VerificationError(f"No se pudo leer {package}: {error}") from error


def read_tree(folder: Path) -> dict[str, bytes]:
    require(folder.is_dir(), f"Falta directorio: {folder}")
    result = {}
    for path in sorted(folder.rglob("*")):
        require(not path.is_symlink(), f"No se admiten enlaces dentro de un pack: {path}")
        if path.is_file():
            result[path.relative_to(folder).as_posix()] = path.read_bytes()
    return result


def compare_files(expected: dict[str, bytes], actual: dict[str, bytes], label: str) -> None:
    missing = sorted(expected.keys() - actual.keys())
    extra = sorted(actual.keys() - expected.keys())
    changed = sorted(name for name in expected.keys() & actual.keys() if expected[name] != actual[name])
    require(not (missing or extra or changed),
            f"{label}: faltan={missing}, sobran={extra}, diferentes={changed}")


def object_json(data: bytes, label: str) -> dict:
    try:
        value = json.loads(data)
    except (ValueError, UnicodeError) as error:
        raise VerificationError(f"{label}: JSON ilegible: {error}") from error
    require(isinstance(value, dict), f"{label}: se esperaba un objeto JSON")
    return value


def version_array(value: object, label: str) -> list[int]:
    require(isinstance(value, list) and len(value) == 3
            and all(type(part) is int and part >= 0 for part in value), f"{label}: versión inválida")
    return value


def check_metadata(root: Path, packs: dict[str, dict[str, bytes]]) -> tuple[str, dict]:
    npm = object_json((root / "package.json").read_bytes(), "package.json")
    lock = object_json((root / "package-lock.json").read_bytes(), "package-lock.json")
    version = npm.get("version")
    require(isinstance(version, str) and re.fullmatch(r"(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)", version),
            "package.json: se requiere versión numérica mayor.menor.parche")
    numbers = list(map(int, version.split(".")))
    locked = lock.get("packages")
    require(isinstance(locked, dict) and isinstance(locked.get(""), dict), "Falta packages[''] en package-lock.json")
    require(lock.get("version") == version == locked[""].get("version"), "Versiones npm/lock discordantes")
    require(npm.get("name") == lock.get("name") == locked[""].get("name"), "Nombres npm/lock discordantes")
    deps = npm.get("devDependencies")
    require(isinstance(deps, dict) and deps == locked[""].get("devDependencies"), "devDependencies npm/lock discordantes")
    for name, required in deps.items():
        require(isinstance(locked.get(f"node_modules/{name}"), dict)
                and locked[f"node_modules/{name}"].get("version") == required,
                f"Dependencia no fijada o discordante en lock: {name}")
    manifests = {}
    identities: set[str] = set()
    for folder, files in packs.items():
        require("manifest.json" in files, f"{folder}: falta manifest.json")
        manifest = object_json(files["manifest.json"], f"{folder}/manifest.json")
        require(manifest.get("format_version") == 2, f"{folder}: format_version debe ser 2")
        header, modules = manifest.get("header"), manifest.get("modules")
        require(isinstance(header, dict) and isinstance(modules, list) and modules,
                f"{folder}: header/modules ausentes o inválidos")
        version_array(header.get("min_engine_version"), f"{folder}/min_engine_version")
        types = []
        for part in [header, *modules]:
            require(isinstance(part, dict), f"{folder}: módulo inválido")
            require(version_array(part.get("version"), folder) == numbers, f"{folder}: versión discordante")
            identity = part.get("uuid")
            try:
                normalized = str(uuid.UUID(identity)) if isinstance(identity, str) else None
            except ValueError:
                normalized = None
            require(normalized is not None, f"{folder}: UUID inválido: {identity}")
            require(normalized not in identities, f"UUID duplicado: {identity}")
            identities.add(normalized)
        for module in modules:
            types.append(module.get("type"))
            if module.get("type") == "script":
                require(module.get("language") == "javascript", f"{folder}: módulo script no JavaScript")
                entry = module.get("entry")
                require(isinstance(entry, str), f"{folder}: entrada script ausente")
                safe_name(entry)
                require(entry.startswith("scripts/") and entry.endswith(".js") and entry in files,
                        f"{folder}: entrada script ausente o inválida: {entry}")
        expected_types = ["data", "script"] if folder == "behavior_packs" else ["resources"]
        require(sorted(types, key=str) == sorted(expected_types), f"{folder}: tipos de módulos inesperados: {types}")
        manifests[folder] = manifest
    bp, rp = manifests["behavior_packs"], manifests["resource_packs"]
    require(bp["header"]["min_engine_version"] == rp["header"]["min_engine_version"],
            "Versiones mínimas de motor BP/RP discordantes")
    api_expected = {name: value for name, value in deps.items() if name.startswith("@minecraft/") and name != "@minecraft/common"}
    api_found = {}
    resource_dependency = False
    for folder, manifest in manifests.items():
        dependencies = manifest.get("dependencies", [])
        require(isinstance(dependencies, list), f"{folder}: dependencies inválidas")
        seen = set()
        for dependency in dependencies:
            require(isinstance(dependency, dict), f"{folder}: dependencia inválida")
            name, identity = dependency.get("module_name"), dependency.get("uuid")
            require((isinstance(name, str)) != (isinstance(identity, str)), f"{folder}: dependencia ambigua")
            key = name or identity
            require(key not in seen, f"{folder}: dependencia duplicada: {key}")
            seen.add(key)
            if name is not None:
                require(folder == "behavior_packs" and name in api_expected
                        and dependency.get("version") == api_expected[name], f"API discordante: {name}")
                api_found[name] = dependency["version"]
            else:
                other = rp if folder == "behavior_packs" else bp
                require(identity == other["header"]["uuid"] and dependency.get("version") == numbers,
                        f"{folder}: dependencia UUID/versión discordante: {identity}")
                if folder == "behavior_packs":
                    resource_dependency = True
    require(resource_dependency, "BP no depende del RP de esta entrega")
    require(api_found == api_expected, "Faltan dependencias de API declaradas en npm")
    return version, deps


def check_compilation(root: Path, deps: dict, expected: dict[str, bytes]) -> int:
    compiler = root / "node_modules/typescript/bin/tsc"
    require(compiler.is_file(), "Falta TypeScript instalado; ejecuta npm ci antes de verificar")
    for name, version in deps.items():
        installed = root / "node_modules" / name / "package.json"
        require(installed.is_file(), f"Dependencia sin instalar: {name}")
        require(object_json(installed.read_bytes(), str(installed)).get("version") == version,
                f"Versión instalada discordante: {name}")
    with tempfile.TemporaryDirectory(prefix="warland-verify-ts-") as temporary:
        output = Path(temporary) / "scripts"
        command = ["node", str(compiler), "-p", str(root / "tsconfig.json"), "--outDir", str(output),
                   "--tsBuildInfoFile", str(Path(temporary) / "compile.tsbuildinfo")]
        try:
            result = subprocess.run(command, cwd=root, capture_output=True, text=True, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as error:
            raise VerificationError(f"No se pudo completar TypeScript: {error}") from error
        require(result.returncode == 0, f"TypeScript falló:\n{result.stdout}{result.stderr}")
        generated = read_tree(output)
        generated = {name: content for name, content in generated.items() if name.endswith(".js")}
        scripts = {name[len("scripts/"):]: content for name, content in expected.items()
                   if name.startswith("scripts/") and name.endswith(".js")}
        require(bool(generated), "TypeScript no produjo scripts JavaScript")
        compare_files(generated, scripts, "Compilación temporal frente al paquete")
        return len(generated)


def verify_release(root: Path, package: Path, *, compile_scripts: bool = True) -> dict:
    root, package = root.resolve(), package.resolve()
    try:
        package_bytes = package.read_bytes()
        packs = read_package_bytes(package_bytes, str(package))
        for folder, files in packs.items():
            compare_files(read_tree(root / folder), files, folder)
        version, deps = check_metadata(root, packs)
        script_count = check_compilation(root, deps, packs["behavior_packs"]) if compile_scripts else None
        return {"ok": True, "version": version, "root": str(root), "package": str(package),
                "sha256": hashlib.sha256(package_bytes).hexdigest(), "package_snapshot": True,
                "files": {folder: len(files) for folder, files in packs.items()},
                "compiled": compile_scripts, "scripts": script_count,
                "limits": ["No ejecuta suites ni comprueba comportamiento en Bedrock",
                           "SHA-256 identifica la lectura inicial verificada; el archivo puede cambiar después"]
                + ([] if compile_scripts else ["Sin recompilar: no demuestra correspondencia entre TypeScript y JS"])}
    except (OSError, ValueError, KeyError, TypeError) as error:
        raise VerificationError(f"Entrega no verificable: {error}") from error


def write_report(destination: Path, report: dict) -> None:
    """Sustituye el informe sin truncar otros archivos que compartan su inode."""
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=destination.parent,
                                         prefix=f".{destination.name}.", suffix=".tmp", delete=False) as handle:
            temporary = Path(handle.name)
            json.dump(report, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--package", type=Path, required=True)
    parser.add_argument("--json", type=Path, help="Guardar informe JSON")
    parser.add_argument("--skip-compile", action="store_true", help="Comprobación parcial sin recompilar TypeScript")
    args = parser.parse_args(argv)
    if args.json:
        destination, package = args.json.resolve(), args.package.resolve()
        lexical = Path(os.path.abspath(args.json))
        roots = {Path(os.path.abspath(args.root)), args.root.resolve()}
        inputs = [root / folder for root in roots
                  for folder in ("src", "tests", "tools", "behavior_packs", "resource_packs", "models_src", "node_modules")]
        metadata = {root / name for root in roots
                    for name in ("package.json", "package-lock.json", "tsconfig.json", "build_mcaddon.py")}
        try:
            require(destination != package and not (destination.exists() and package.exists() and destination.samefile(package)),
                    "El informe JSON no puede sobrescribir el mcaddon")
            require(not any(lexical == item or destination == item.resolve() for item in metadata)
                    and not any(lexical.is_relative_to(folder) or destination.is_relative_to(folder.resolve()) for folder in inputs),
                    "El informe JSON no puede sobrescribir entradas del proyecto")
        except (VerificationError, OSError) as error:
            print(str(error), file=sys.stderr)
            return 1
    start = time.perf_counter()
    try:
        report = verify_release(args.root, args.package, compile_scripts=not args.skip_compile)
    except VerificationError as error:
        report = {"ok": False, "error": str(error), "compiled": False}
    report["seconds"] = round(time.perf_counter() - start, 4)
    if args.json:
        try:
            write_report(destination, report)
        except OSError as error:
            print(f"No se pudo escribir informe JSON: {error}", file=sys.stderr)
            return 1
    if report["ok"]:
        suffix = "con recompilación temporal" if report["compiled"] else "sin recompilar (comprobación parcial)"
        print(f"Entrega {report['version']} coherente, {suffix}: {report['files']} · {report['seconds']:.3f} s")
    else:
        print(f"Entrega rechazada: {report['error']}", file=sys.stderr)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
