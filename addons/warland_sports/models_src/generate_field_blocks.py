"""Generate the compact pitch's Bedrock blocks from the 16px grass tile."""

import json
import subprocess
from pathlib import Path

from generate_field_junctions import generate as generate_junctions

ROOT = Path(__file__).resolve().parents[1]
BLOCKS = ROOT / "behavior_packs" / "blocks"
TEXTURES = ROOT / "resource_packs" / "textures"
BASE = TEXTURES / "blocks" / "pitch_block.png"

MARKS = {
    "pitch_block": [],
    "touchline_block": ["-fill", "#f4f1dc", "-draw", "rectangle 0,6 15,9"],
    "end_line_block": ["-fill", "#f4f1dc", "-draw", "rectangle 6,0 9,15"],
    "halfway_line_block": ["-fill", "#f4f1dc", "-draw", "rectangle 7,0 8,15"],
    "center_circle_block": ["-fill", "#f4f1dc", "-draw", "rectangle 0,0 15,15"],
    "center_spot_block": ["-fill", "#f4f1dc", "-draw", "circle 8,8 8,5"],
    "penalty_line_block": ["-fill", "#f4f1dc", "-draw", "rectangle 6,0 9,15"],
    "penalty_side_line_block": ["-fill", "#f4f1dc", "-draw", "rectangle 0,6 15,9"],
    "penalty_spot_block": ["-fill", "#f4f1dc", "-draw", "circle 8,8 8,6"],
    "penalty_area_block": ["-fill", "#50965b", "-colorize", "12%"],
    "goal_area_block": ["-fill", "#5aaa65", "-colorize", "25%"],
    "corner_mark_block": ["-fill", "#f4f1dc", "-draw", "rectangle 0,0 2,15 rectangle 0,0 15,2"],
}

for name, effects in MARKS.items():
    if name != "pitch_block":
        subprocess.run(["magick", str(BASE), *effects, str(TEXTURES / "blocks" / f"{name}.png")], check=True)
    block = {
        "format_version": "1.21.80",
        "minecraft:block": {
            "description": {"identifier": f"warland:{name}", "menu_category": {"category": "construction"}},
            "components": {
                "minecraft:geometry": "minecraft:geometry.full_block",
                "minecraft:destructible_by_explosion": False,
                "minecraft:material_instances": {
                    "*": {"texture": "warland_pitch", "render_method": "opaque"},
                    "up": {"texture": f"warland_{name.removesuffix('_block')}", "render_method": "opaque"},
                },
            },
        },
    }
    (BLOCKS / f"{name}.json").write_text(json.dumps(block, indent=2) + "\n")

# Existing field markers receive the same grassy side texture.
for name in ("goal_line_block",):
    path = BLOCKS / f"{name}.json"
    block = json.loads(path.read_text())
    material = block["minecraft:block"]["components"]["minecraft:material_instances"]
    original = {"texture": f"warland_{name.removesuffix('_block')}", "render_method": "opaque"}
    material.clear()
    material["*"] = {"texture": "warland_pitch", "render_method": "opaque"}
    material["up"] = original
    path.write_text(json.dumps(block, indent=2) + "\n")

atlas_path = TEXTURES / "terrain_texture.json"
terrain = json.loads(atlas_path.read_text())
terrain["texture_data"].update({
    f"warland_{name.removesuffix('_block')}": {"textures": f"textures/blocks/{name}"} for name in MARKS
})
terrain["texture_data"]["warland_goal_line"] = {"textures": "textures/blocks/goal_line_block"}
atlas_path.write_text(json.dumps(terrain, indent=2) + "\n")
generate_junctions()
