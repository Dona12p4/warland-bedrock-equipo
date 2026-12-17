"""Paquete inmutable de Warland API: mismo nombre solo se acepta si su contenido es idéntico.

Uso: python tools/package.py [--out <directorio>]   (por defecto warland_api/paquetes)
"""
import hashlib
import json
import os
import sys
import zipfile
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXED_TIME = (2026, 12, 15, 0, 0, 0)
PACKS = [("behavior_packs", "BP"), ("resource_packs", "RP")]


def archive(entries):
    data = BytesIO()
    with zipfile.ZipFile(data, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name, payload in sorted(entries):
            info = zipfile.ZipInfo(name, FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, payload)
    return data.getvalue()


def read_version(root):
    return json.loads((root / "package.json").read_text())["version"]


def build_payload(root: Path) -> bytes:
    """Bytes del .mcaddon (BP + RP como .mcpack), reproducibles; verifica cada hash de release_manifest.json."""
    version = read_version(root)
    release = json.loads((root / "release_manifest.json").read_text())
    if release.get("version") != version:
        raise SystemExit(f"release_manifest.json es de la versión {release.get('version')}, package.json dice {version}")
    packs = []
    for folder, label in PACKS:
        entries = []
        for relative, digest in release["files"].items():
            if not relative.startswith(f"addon/{folder}/"):
                continue
            payload = (root / relative).read_bytes()
            if hashlib.sha256(payload).hexdigest() != digest:
                raise SystemExit(f"El hash de {relative} no coincide con release_manifest.json; ejecutar npm run build")
            entries.append((relative[len(f"addon/{folder}/"):], payload))
        if not entries:
            raise SystemExit(f"release_manifest.json no lista archivos de {folder}")
        packs.append((f"warland_ui_{label}_{version}.mcpack", archive(entries)))
    return archive(packs)


def package(root: Path, out_dir: Path = None):
    """Escribe paquetes/warland_ui_<v>.mcaddon (+ .sha256). Devuelve (ruta, sha256)."""
    version = read_version(root)
    payload = build_payload(root)
    target = (out_dir or root / "paquetes") / f"warland_ui_{version}.mcaddon"
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.read_bytes() != payload:
        raise SystemExit(f"No se sobrescribe una entrega inmutable: {target}. Incrementar versión.")
    if not target.exists():
        pending = target.with_suffix(".mcaddon.tmp")
        pending.write_bytes(payload)
        os.replace(pending, target)
    digest = hashlib.sha256(payload).hexdigest()
    sidecar = target.with_suffix(".mcaddon.sha256")
    pending = sidecar.with_suffix(".sha256.tmp")
    pending.write_text(f"{digest}  {target.name}\n")
    os.replace(pending, sidecar)
    return target, digest


def main(argv):
    out = Path(argv[argv.index("--out") + 1]) if "--out" in argv else None
    target, digest = package(ROOT, out)
    print(f"{target}\nSHA-256 {digest}")


if __name__ == "__main__":
    main(sys.argv[1:])
