"""Genera las geometrías históricas de Sports en un directorio de recursos explícito.

La función conserva las operaciones y serialización del empaquetador 1.10.45.
No se ejecuta al importar el módulo ni escribe en el proyecto de origen.
"""
from copy import deepcopy
import json
from pathlib import Path


def generate_resources(project: Path, resources: Path) -> None:
    GEOMETRY = resources / "models" / "entity"
    # Preserve the supplied Blockbench design and UVs. Scale the original 16-unit
    # ball to the existing 0.6-block collision box without changing its shape.
    ball_source = json.loads((project / "models_src" / "soccer_ball_source.geo.json").read_text())
    ball_model = ball_source["minecraft:geometry"][0]
    ball_model["description"]["identifier"] = "geometry.warland.soccer_ball"
    for bone in ball_model["bones"]:
        if "pivot" in bone:
            bone["pivot"] = [round(v * 0.6, 4) for v in bone["pivot"]]
        for cube in bone.get("cubes", []):
            for key in ("origin", "size", "pivot"):
                if key in cube:
                    cube[key] = [round(v * 0.6, 4) for v in cube[key]]
            if "inflate" in cube:
                cube["inflate"] = round(cube["inflate"] * 0.6, 4)
    (GEOMETRY / "soccer_ball.geo.json").write_text(json.dumps(ball_source, indent=2) + "\n")
    # Copy the player's empty skeleton so the two pieces follow separate limbs.
    # Blockbench mirrors X when exporting: map by exported side.
    for filename, parents in {
        "goalkeeper_gloves.geo.json": {"left_glove": "rightArm", "right_glove": "leftArm"},
        "soccer_boot.geo.json": {"right_boot": "leftLeg", "left_boot": "rightLeg"},
    }.items():
        path = GEOMETRY / filename
        data = json.loads(path.read_text())
        data["format_version"] = "1.16.0"
        geometry = data["minecraft:geometry"][0]
        geometry["description"].update(visible_bounds_width=3, visible_bounds_height=3, visible_bounds_offset=[0, 1, 0])
        pieces = [bone for bone in geometry["bones"] if bone["name"] in parents]
        if len(pieces) != len(parents):
            raise SystemExit(f"Faltan huesos de equipamiento en {filename}")
        for bone in pieces:
            bone.pop("binding", None)
            bone["parent"] = parents[bone["name"]]
        skeleton = [
            {"name": "root", "pivot": [0, 0, 0]},
            {"name": "waist", "parent": "root", "pivot": [0, 12, 0]},
            {"name": "body", "parent": "waist", "pivot": [0, 24, 0]},
            {"name": "rightArm", "parent": "body", "pivot": [-5, 22, 0]},
            {"name": "leftArm", "parent": "body", "pivot": [5, 22, 0]},
            {"name": "rightLeg", "parent": "root", "pivot": [-1.9, 12, 0]},
            {"name": "leftLeg", "parent": "root", "pivot": [1.9, 12, 0]},
        ]
        geometry["bones"] = skeleton + pieces
        path.write_text(json.dumps(data, indent=2) + "\n")

    # Attachables use player-model coordinates, not a zero-centered world model.
    # Keep the grip near the vanilla hand-slot reference used by the Bedrock sample.
    HAND_GRIP = (0, 19, -6)

    # A smaller copy of the world model is bound to the selected hand for all ball items.
    held = deepcopy(json.loads((GEOMETRY / "soccer_ball.geo.json").read_text()))
    held["format_version"] = "1.16.0"
    model = held["minecraft:geometry"][0]
    model["description"]["identifier"] = "geometry.warland.soccer_ball_held"
    model["description"]["visible_bounds_width"] = 1.5
    model["description"]["visible_bounds_height"] = 1.5
    model["description"]["visible_bounds_offset"] = [0, 0, 0]
    for bone in model["bones"]:
        bone["binding"] = "q.item_slot_to_bone_name(context.item_slot)"
        bone["pivot"] = list(HAND_GRIP)
        for cube in bone.get("cubes", []):
            cube["origin"] = [round(value * 0.85 - (4.08 if axis == 1 else 0) + HAND_GRIP[axis], 4) for axis, value in enumerate(cube["origin"])]
            cube["size"] = [round(value * 0.85, 4) for value in cube["size"]]
            if "pivot" in cube:
                cube["pivot"] = [round(value * 0.85 - (4.08 if axis == 1 else 0) + HAND_GRIP[axis], 4) for axis, value in enumerate(cube["pivot"])]
            if "inflate" in cube:
                cube["inflate"] = round(cube["inflate"] * 0.85, 4)
    (GEOMETRY / "soccer_ball_held.geo.json").write_text(json.dumps(held, indent=2) + "\n")

    # The hand model shares the exact Blockbench disc geometry and UVs with flight.
    disc_held = deepcopy(json.loads((GEOMETRY / "frisbee.geo.json").read_text()))
    disc_held["format_version"] = "1.16.0"
    disc_model = disc_held["minecraft:geometry"][0]
    disc_model["description"]["identifier"] = "geometry.warland.frisbee_held"
    for bone in disc_model["bones"]:
        bone["binding"] = "q.item_slot_to_bone_name(context.item_slot)"
        bone["pivot"] = [round(value + HAND_GRIP[axis], 4) for axis, value in enumerate(bone.get("pivot", [0, 0, 0]))]
        for cube in bone.get("cubes", []):
            for key in ("origin", "pivot"):
                if key in cube:
                    cube[key] = [round(value + HAND_GRIP[axis], 4) for axis, value in enumerate(cube[key])]
    (GEOMETRY / "frisbee_held.geo.json").write_text(json.dumps(disc_held, indent=2) + "\n")

