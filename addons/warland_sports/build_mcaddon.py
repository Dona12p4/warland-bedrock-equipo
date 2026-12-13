"""Compila en staging y escribe un mcaddon reproducible sin alterar los packs fuente."""
from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory, NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import os
import re
import shutil
import stat
import subprocess

from tools.generate_resources import generate_resources

ROOT = Path(__file__).resolve().parent
PACKAGES = ROOT.parent.parent.parent / "warlandMcaddon"
ZIP_DATE = (1980, 1, 1, 0, 0, 0)


def zip_entry(name: str) -> ZipInfo:
    """Normaliza fecha, plataforma y permisos; el contenido conserva sus bytes."""
    entry = ZipInfo(name, date_time=ZIP_DATE)
    entry.create_system = 3
    entry.external_attr = (stat.S_IFREG | 0o644) << 16
    entry.compress_type = ZIP_DEFLATED
    return entry


def pack(folder: Path) -> bytes:
    data = BytesIO()
    with ZipFile(data, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix != ".ts":
                archive.writestr(zip_entry(path.relative_to(folder).as_posix()), path.read_bytes())
    return data.getvalue()


def check_scripts(project: Path, scripts: Path) -> None:
    """Conserva las comprobaciones del empaquetador anterior sobre el staging."""
    if not (project / "src/main.ts").is_file():
        raise SystemExit("Falta src/main.ts")
    unexpected_ts = list(scripts.rglob("*.ts"))
    if unexpected_ts:
        raise SystemExit(f"Fuentes TypeScript fuera de src/: {unexpected_ts}")
    for directory in ("core", "bedrock", "soccer", "ultimate"):
        for generated in (scripts / directory).glob("*.js"):
            if not (project / "src" / directory / (generated.stem + ".ts")).is_file():
                raise SystemExit(f"Módulo generado sin fuente TypeScript: {generated}")
    for script in sorted(scripts.rglob("*.js")):
        subprocess.run(["node", "--check", str(script)], check=True)
        content = script.read_text()
        for match in re.finditer(r'^\s*import\s+(?:[^"\']*?\s+from\s+)?["\']([^"\']+)["\']', content, re.MULTILINE):
            target = match.group(1)
            if target.startswith(".") and not (script.parent / target).is_file():
                raise SystemExit(f"Importación no encontrada en {script}: {target}")


def write_package(staging: Path, output: Path) -> None:
    """El destino anterior solo se sustituye cuando ambos packs están completos."""
    temporary = None
    try:
        with NamedTemporaryFile(prefix=f".{output.name}.", suffix=".tmp", dir=output.parent, delete=False) as handle:
            temporary = Path(handle.name)
            with ZipFile(handle, "w", compression=ZIP_DEFLATED, compresslevel=6) as addon:
                for directory, name in (("behavior_packs", "warland_sports_bp.mcpack"),
                                        ("resource_packs", "warland_sports_rp.mcpack")):
                    addon.writestr(zip_entry(name), pack(staging / directory))
            handle.flush()
            os.fsync(handle.fileno())
        mode = stat.S_IMODE(output.stat().st_mode) if output.exists() else 0o644
        temporary.chmod(mode)
        os.replace(temporary, output)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def checked_output(project: Path, output: Path) -> Path:
    """Una salida no puede reemplazar fuente, recursos ni configuración."""
    output = output.resolve()
    if output.suffix != ".mcaddon" or (output.exists() and not output.is_file()):
        raise SystemExit("La salida debe ser un archivo .mcaddon")
    directories = [project / name for name in (
        "src", "tests", "tools", "behavior_packs", "resource_packs", "models_src", "node_modules", ".git")]
    metadata = [path for path in project.iterdir() if path.is_file() and path.suffix != ".mcaddon"]
    if any(output.is_relative_to(path.resolve()) for path in directories) or any(output == path.resolve() for path in metadata):
        raise SystemExit("La salida no puede sobrescribir entradas del proyecto")
    if output.exists():
        # El reemplazo atómico no trunca otros hardlinks, pero tampoco aceptamos
        # una ruta que actualmente identifica un archivo fuente como entrega.
        candidates = list(metadata)
        for directory in directories:
            if directory.is_dir():
                candidates.extend(path for path in directory.rglob("*") if path.is_file())
        if any(output.samefile(path) for path in candidates):
            raise SystemExit("La salida no puede ser un enlace a una entrada del proyecto")
    return output


def build_package(project: Path, output: Path) -> None:
    project = project.resolve()
    output = checked_output(project, output)
    compiler = project / "node_modules/typescript/bin/tsc"
    if not compiler.is_file():
        raise SystemExit(f"TypeScript no está instalado. Ejecuta 'npm ci' en {project}.")
    with TemporaryDirectory(prefix="warland-build-") as directory:
        staging = Path(directory)
        for kind in ("behavior_packs", "resource_packs"):
            shutil.copytree(project / kind, staging / kind)
        scripts = staging / "behavior_packs/scripts"
        # La configuración y tipos se leen del proyecto; solo la salida es temporal.
        subprocess.run(["node", str(compiler), "-p", str(project / "tsconfig.json"),
                        "--outDir", str(scripts)], check=True)
        generate_resources(project, staging / "resource_packs")
        check_scripts(project, scripts)
        write_package(staging, output)


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=PACKAGES / "warland_sports.mcaddon")
    output = parser.parse_args().output.resolve()
    build_package(ROOT, output)
    print(f"Created {output} ({output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
