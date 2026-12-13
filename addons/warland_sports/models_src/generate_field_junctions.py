"""Paint the north-up 16px field tiles and bind their directional top faces."""
import json
from math import hypot
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BP = ROOT / "behavior_packs" / "blocks"
RP = ROOT / "resource_packs" / "textures"
ATLAS = RP / "terrain_texture.json"
GRASS = RP / "blocks" / "pitch_block.png"
WHITE = (244, 241, 220)
CORNERS = ["se", "sw", "ne", "nw"]


def junction(base, arms, corner_arc=False, midfield_join=False):
    image = base.copy()
    draw = ImageDraw.Draw(image)
    for arm in arms:
        a, b = (7, 8) if midfield_join and arm in "ns" else (6, 9)
        bounds = {"n": (a, 0, b, 8), "s": (a, 7, b, 15),
                  "e": (7, a, 15, b), "w": (0, a, 8, b)}
        draw.rectangle(bounds[arm], fill=WHITE)
    if corner_arc:
        # A small quarter circle remains inside the two painted boundaries.
        for x in range(16):
            for y in range(16):
                dx, dy = x - 7.5, y - 7.5
                if ((dx > 0) == ("e" in arms) and (dy > 0) == ("s" in arms)
                        and 5.5**2 <= dx*dx + dy*dy <= 7.4**2):
                    draw.point((x, y), fill=WHITE)
    return image


def generate_circle(turf, atlas):
    """A continuous 94px-radius ring on exactly the 48 field tiles used since 1.10.41."""
    path = BP / "center_circle_block.json"
    doc = json.loads(path.read_text())
    block = doc["minecraft:block"]
    offsets = [0] + list(range(-6, 0)) + list(range(1, 7))
    block["description"]["states"] = {"warland:ring_x": offsets, "warland:ring_z": offsets}
    permutations = []
    for dx in offsets:
        for dz in offsets:
            pixels = [(x, z) for x in range(16) for z in range(16)
                      if abs(hypot(dx*16 + x - 7.5, dz*16 + z - 7.5) - 94) <= 1.5]
            if not pixels:
                continue
            image = turf.copy()
            draw = ImageDraw.Draw(image)
            draw.point(pixels, fill=WHITE)
            if dx == 0:
                draw.rectangle((7, 0, 8, 15), fill=WHITE)
            suffix = f"{dx}_{dz}".replace("-", "m")
            slot = f"warland_circle_{suffix}"
            stem = f"blocks/circle_{suffix}"
            image.save(RP / f"{stem}.png")
            atlas["texture_data"][slot] = {"textures": f"textures/{stem}"}
            permutations.append({
                "condition": f"q.block_state('warland:ring_x') == {dx} && q.block_state('warland:ring_z') == {dz}",
                "components": {"minecraft:material_instances": {
                    "*": {"texture": "warland_pitch", "render_method": "opaque"},
                    "up": {"texture": slot, "render_method": "opaque"}
                }},
            })
    block["permutations"] = permutations
    path.write_text(json.dumps(doc, indent=2) + "\n")


def generate():
    turf = Image.open(GRASS).convert("RGB")
    box = Image.open(RP / "blocks" / "goal_area_block.png").convert("RGB")
    atlas = json.loads(ATLAS.read_text())
    specs = {
        "corner_mark": ("se", CORNERS, turf),
        "penalty_line": ("ns", CORNERS, turf),
        "touchline": ("ew", ["n", "s"], turf),
        "end_line": ("ns", ["w", "e"], turf),
        "goal_area": ("plain", CORNERS + ["ns", "ew"], box),
    }
    for tile, (default, variants, base) in specs.items():
        path = BP / f"{tile}_block.json"
        doc = json.loads(path.read_text())
        block = doc["minecraft:block"]
        block["description"]["states"] = {"warland:mark": [default] + [v for v in variants if v != default]}
        permutations = []
        for mark in variants:
            arms = mark
            if tile == "touchline":
                arms = "ew" + mark
            if tile == "end_line":
                arms = "ns" + mark
            image = junction(base, arms, tile == "corner_mark", tile == "touchline")
            if mark == default:
                image.save(RP / "blocks" / f"{tile}_block.png")
                continue
            slot = f"warland_{tile}_{mark}"
            stem = f"blocks/{tile}_{mark}"
            image.save(RP / f"{stem}.png")
            atlas["texture_data"][slot] = {"textures": f"textures/{stem}"}
            permutations.append({
                "condition": f"q.block_state('warland:mark') == '{mark}'",
                "components": {"minecraft:material_instances": {
                    "*": {"texture": "warland_pitch", "render_method": "opaque"},
                    "up": {"texture": slot, "render_method": "opaque"}
                }},
            })
        block["permutations"] = permutations
        path.write_text(json.dumps(doc, indent=2) + "\n")
    # Keep the physical goal threshold (columns 5..10) uniform across its 15 tiles.
    goal = turf.copy()
    ImageDraw.Draw(goal).rectangle((5, 0, 10, 15), fill=WHITE)
    goal.save(RP / "blocks" / "goal_line_block.png")
    center = turf.copy()
    draw = ImageDraw.Draw(center)
    draw.rectangle((7, 0, 8, 15), fill=WHITE)
    draw.ellipse((4, 4, 11, 11), fill=WHITE)
    center.save(RP / "blocks" / "center_spot_block.png")
    generate_circle(turf, atlas)
    ATLAS.write_text(json.dumps(atlas, indent=2) + "\n")


if __name__ == "__main__":
    generate()
