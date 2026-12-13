"""Small pixel-art shirts for the team-selection interface."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "resource_packs/textures/items"

for name, base, light, shadow in (
    ("red", "#c83f36", "#ef7160", "#822b2a"),
    ("blue", "#286ab8", "#64a8e9", "#1d477c"),
    ("neutral", "#a5afb0", "#e2e5dd", "#626d72"),
):
    im = Image.new("RGBA", (32, 32))
    d = ImageDraw.Draw(im)
    d.polygon([(9, 4), (13, 3), (19, 3), (23, 4), (29, 9), (26, 15),
               (23, 14), (23, 27), (9, 27), (9, 14), (6, 15), (3, 9)], fill="#192731")
    d.polygon([(10, 6), (13, 5), (19, 5), (22, 6), (27, 10), (25, 13),
               (21, 11), (21, 25), (11, 25), (11, 11), (7, 13), (5, 10)], fill=base)
    d.line([(10, 7), (7, 10)], fill=light, width=2)
    d.line([(21, 8), (25, 11)], fill=shadow, width=2)
    d.rectangle((11, 22, 21, 25), fill=shadow)
    d.polygon([(13, 5), (19, 5), (18, 8), (16, 9), (14, 8)], fill="#e9eee5")
    d.line([(14, 6), (16, 8), (18, 6)], fill=shadow, width=1)
    d.rectangle((17, 12, 19, 14), fill=light)
    im.save(OUT / f"team_shirt_{name}.png")
