"""Generate inventory sprites. Entity textures are curated from the image asset."""
from pathlib import Path
from math import hypot
from struct import pack
from zlib import compress, crc32

ROOT = Path(__file__).resolve().parents[1] / "resource_packs" / "textures"
PALETTES = {
    "blue": ((34, 111, 198), (16, 64, 139), (231, 242, 250)),
    "red": ((201, 55, 54), (128, 29, 40), (255, 232, 220)),
    "white": ((226, 231, 230), (155, 167, 177), (51, 105, 174)),
    "gold": ((230, 174, 39), (159, 103, 24), (255, 244, 191)),
}

def png(path, pixels):
    height, width = len(pixels), len(pixels[0])
    raw = b"".join(b"\0" + b"".join(bytes(p) for p in row) for row in pixels)
    def chunk(tag, payload):
        return pack(">I", len(payload)) + tag + payload + pack(">I", crc32(tag + payload) & 0xffffffff)
    data = b"\x89PNG\r\n\x1a\n"
    data += chunk(b"IHDR", pack(">2I5B", width, height, 8, 6, 0, 0, 0))
    data += chunk(b"IDAT", compress(raw)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)

def rgba(rgb): return (*rgb, 255)

if __name__ == "__main__":
    # Compatibility entry point for the shared style generator.
    from runpy import run_path
    run_path(str(Path(__file__).with_name("make_reference_style.py")), run_name="__main__")
