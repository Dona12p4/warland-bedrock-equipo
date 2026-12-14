"""Prepare pinned structure inputs in a private cache, without installing any pack."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import tempfile
from urllib.request import urlopen

from build_discoveries import SOURCES, local_cache


def prepare(cache: Path, sources: dict, download=False):
    for name, source in sources.items():
        digest = source["sha256"]
        if not re.fullmatch(r"[a-f0-9]{64}", digest):
            raise ValueError(f"SHA-256 inválido para {name}")
        dest = cache / (digest + ".zip")
        if dest.exists():
            if hashlib.sha256(dest.read_bytes()).hexdigest() != digest:
                raise ValueError(f"{name} no coincide con SHA-256. Revisa {dest} antes de reemplazarlo.")
            continue
        if not download:
            raise FileNotFoundError(f"Falta {name} en {cache}. Usa --download para preparar las fuentes.")
        url = source["url"]
        if not url.startswith("https://edge.mcpedl.com/files/"):
            raise ValueError(f"Origen inesperado para {name}")
        cache.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache) as tmp:
            partial = Path(tmp) / "download"
            actual = hashlib.sha256()
            with urlopen(url, timeout=60) as stream, partial.open("wb") as out:
                while block := stream.read(1024 * 1024):
                    actual.update(block)
                    out.write(block)
            if actual.hexdigest() != digest:
                raise ValueError(f"Descarga distinta para {name}. Revisa la versión del autor.")
            partial.replace(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Descargar solo los archivos que faltan")
    sources = json.loads(SOURCES.read_text(encoding="utf-8"))
    try:
        prepare(local_cache(), sources, parser.parse_args().download)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"{exc}\n")
    print(f"{len(sources)} fuentes verificadas en {local_cache()}")
