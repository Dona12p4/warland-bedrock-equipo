"""Check that every form icon is shipped as distinct, transparent 32px artwork."""
import argparse
import json
import re
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PREFIX = Path("textures/warland/sports/ui")
PAGES = ("SportsForm", "SportsMenu", "UltimateFieldMenu", "SportsHelp")
parser = argparse.ArgumentParser()
parser.add_argument("--package", type=Path)
options = parser.parse_args()

directory = ROOT / "resource_packs" / PREFIX
icons = {p.stem: p for p in directory.glob("*.png")}
assert icons, "No se exportaron iconos"
source = [((ROOT / "src/bedrock") / (page + ".ts")).read_text() for page in PAGES]
joined = "\n".join(source)
literal_actions = re.findall(r'\["[^"\n]+",\s*"[^"\n]+",\s*"([a-z][a-z_0-9]*)"\]', joined)
assert set(literal_actions) <= icons.keys(), set(literal_actions) - icons.keys()

sprites = set()
for name, path in sorted(icons.items()):
    assert re.search(rf'"{re.escape(name)}"', joined), f"El icono no se usa: {name}"
    with Image.open(path) as png:
        assert png.mode == "RGBA" and png.size == (32, 32), name
        assert png.getchannel("A").getextrema() == (0, 255), name
        pixels = png.tobytes()
        assert pixels not in sprites, f"Dibujo repetido: {name}"
        sprites.add(pixels)

if options.package:
    with ZipFile(options.package) as package:
        assert package.testzip() is None
        with ZipFile(BytesIO(package.read("warland_sports_rp.mcpack"))) as resources:
            assert resources.testzip() is None
            for path in directory.glob("*.png"):
                assert resources.read((PREFIX / path.name).as_posix()) == path.read_bytes(), path
            manifest = json.loads(resources.read("manifest.json"))
            version = json.loads((ROOT / "package.json").read_text())["version"]
            assert manifest["header"]["version"] == [int(part) for part in version.split(".")]

print(f"{len(icons)} iconos independientes y transparentes comprobados.")
