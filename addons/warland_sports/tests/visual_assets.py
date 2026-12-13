import json
import base64
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "resource_packs"
SOURCE = Path(__file__).resolve().parents[1] / "models_src"
MODELS = ROOT / "models" / "entity"
TEXTURES = ROOT / "textures" / "entity"
ATTACHABLES = ROOT / "attachables"

for name in ("goalkeeper_gloves.geo.json", "soccer_boot.geo.json", "soccer_ball_held.geo.json", "frisbee_held.geo.json"):
    assert json.loads((MODELS / name).read_text())["format_version"] == "1.16.0", f"{name} needs the binding-capable geometry format"


def bones(name):
    return {bone["name"]: bone for bone in json.loads((MODELS / name).read_text())["minecraft:geometry"][0]["bones"]}


gloves = bones("goalkeeper_gloves.geo.json")
assert gloves["left_glove"]["parent"] == "rightArm"
assert gloves["right_glove"]["parent"] == "leftArm"
assert gloves["left_glove"]["pivot"][0] < 0 < gloves["right_glove"]["pivot"][0]
glove_pieces = [gloves["left_glove"], gloves["right_glove"]]
assert all(len(bone["cubes"]) >= 6 for bone in glove_pieces)
assert all(11 <= cube["origin"][1] and cube["origin"][1] + cube["size"][1] <= 16.1
           for bone in glove_pieces for cube in bone["cubes"]), "gloves must fit around the player's hands"

boots = bones("soccer_boot.geo.json")
assert boots["right_boot"]["parent"] == "leftLeg"
assert boots["left_boot"]["parent"] == "rightLeg"
boot_pieces = [boots["right_boot"], boots["left_boot"]]
assert all(len(bone["cubes"]) == 4 for bone in boot_pieces)
assert all(cube["origin"][1] >= 0 and cube["origin"][1] + cube["size"][1] <= 4.5
           for bone in boot_pieces for cube in bone["cubes"]), "boots must stay on the feet"
for model in (gloves, boots):
    assert model["rightArm"]["parent"] == "body" and model["leftArm"]["parent"] == "body"
    assert model["rightLeg"]["parent"] == "root" and model["leftLeg"]["parent"] == "root"
    assert all("cubes" not in model[name] for name in ("root", "waist", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"))
boot_source = json.loads((SOURCE / "soccer_boot.bbmodel").read_text())
for name, texture in (("soccer_boot", "soccer_boot"), ("goalkeeper_gloves", "goalkeeper_gloves"),
                      ("soccer_ball", "soccer_ball_classic"), ("frisbee", "frisbee_blue")):
    model = json.loads((SOURCE / f"{name}.bbmodel").read_text())
    expected_texture = (TEXTURES / f"{texture}.png").read_bytes()
    assert all(base64.b64decode(texture["source"].split(",", 1)[1]) == expected_texture for texture in model["textures"])
    assert all(face.get("texture") is not None for element in model["elements"] for face in element.get("faces", {}).values()), f"{name} has an untextured face"
soles = {element["name"]: element for element in boot_source["elements"] if element["name"].endswith("_sole")}
assert soles["right_sole"]["to"][0] < soles["left_sole"]["from"][0], "boot soles must not overlap"

held = bones("soccer_ball_held.geo.json")
assert held["ball"]["binding"] == "q.item_slot_to_bone_name(context.item_slot)"
assert held["ball"]["pivot"] == [0, 19, -6], "the held ball must use the player hand-slot coordinate space"
assert len(held["ball"]["cubes"]) == len(bones("soccer_ball.geo.json")["ball"]["cubes"])
disc = bones("frisbee_held.geo.json")["disc"]
assert disc["binding"] == "q.item_slot_to_bone_name(context.item_slot)"
assert disc["pivot"] == [0, 19, -6], "the held disc must use the player hand-slot coordinate space"

for name in ("soccer_boot", "goalkeeper_gloves", "soccer_ball_classic", "soccer_ball_neon", "soccer_ball_retro"):
    assert Image.open(TEXTURES / f"{name}.png").size == ((16, 16) if name.startswith("soccer_ball_") else (64, 64))
ball_source = json.loads((SOURCE / "soccer_ball.bbmodel").read_text())
assert len(ball_source["elements"]) == 117, "the supplied ball's pieces must be preserved"
assert all(0 <= coordinate <= 16 for element in ball_source["elements"] for face in element["faces"].values() for coordinate in face["uv"]), "ball UVs must fit its atlas"
source_geo = json.loads((SOURCE / "soccer_ball_source.geo.json").read_text())["minecraft:geometry"][0]["bones"][0]["cubes"]
world_cubes = bones("soccer_ball.geo.json")["ball"]["cubes"]
for source_cube, world_cube, held_cube in zip(source_geo, world_cubes, held["ball"]["cubes"]):
    assert world_cube["uv"] == source_cube["uv"] == held_cube["uv"], "scaling must preserve each supplied face UV"
    assert world_cube["size"] == [round(value * 0.6, 4) for value in source_cube["size"]]
    assert held_cube["size"] == [round(value * 0.85, 4) for value in world_cube["size"]]
    assert held_cube["origin"] == [round(value * 0.85 - (4.08 if axis == 1 else 0) + (0, 19, -6)[axis], 4)
                                   for axis, value in enumerate(world_cube["origin"])]
for name in ("soccer_boot", "goalkeeper_gloves", "soccer_ball_classic", "soccer_ball_neon", "soccer_ball_retro", "frisbee_blue", "frisbee_red", "frisbee_white", "frisbee_gold", "menu_controls", "menu_field", "menu_timer", "menu_compass", "menu_movement", "menu_enabled", "menu_disabled", "menu_location", "menu_previous", "menu_next", "menu_exit"):
    icon = Image.open(ROOT / "textures" / "items" / f"{name}.png").convert("RGBA")
    assert icon.size == (32, 32) and icon.getpixel((0, 0))[3] == 0, f"{name} icon needs a transparent 32px canvas"

for filename, item in (
    ("soccer_boot", "warland:soccer_boot"),
    ("goalkeeper_gloves", "warland:goalkeeper_gloves"),
    ("soccer_ball_classic", "warland:soccer_ball"),
    ("soccer_ball_neon", "warland:soccer_ball_neon"),
    ("soccer_ball_retro", "warland:soccer_ball_retro"),
):
    description = json.loads((ATTACHABLES / f"{filename}.json").read_text())["minecraft:attachable"]["description"]
    assert description["identifier"] == item
    assert (ROOT / f'{description["textures"]["default"]}.png').exists()
    if filename.startswith("soccer_ball_"):
        assert description["animations"]["first_person"] == "animation.soccer.ball_first_person"
        assert description["scripts"]["animate"][0]["first_person"] == "context.is_first_person == 1.0"

animation = json.loads((ROOT / "animations" / "soccer_ball.animation.json").read_text())
assert "ball" in animation["animations"]["animation.soccer.ball_first_person"]["bones"]
roll = animation["animations"]["animation.soccer.ball_roll"]
assert roll["bones"]["ball"]["rotation"][0] == "query.modified_distance_moved * 71.62"
entity = json.loads((ROOT / "entity" / "soccer_ball.entity.json").read_text())["minecraft:client_entity"]["description"]
assert entity["animations"]["roll"] == "animation.soccer.ball_roll" and "roll" in entity["scripts"]["animate"]
for filename, anim, bone in (("soccer_ball", "animation.soccer.ball_first_person", "ball"),
                             ("frisbee", "animation.frisbee.firstperson_rh", "disc")):
    pose = json.loads((ROOT / "animations" / f"{filename}.animation.json").read_text())["animations"][anim]["bones"][bone]
    assert pose.get("position", [0, 0, 0]) == [0, 0, 0], "avoid displacing the held item far from its bound hand"

player_render = json.loads((ROOT / "render_controllers" / "sports_player_first_person.render_controllers.json").read_text())["render_controllers"]
assert list(player_render) == ["controller.render.player.first_person"], "other player render controllers should remain vanilla"
parts = {name: expression for entry in player_render["controller.render.player.first_person"]["part_visibility"] for name, expression in entry.items()}
assert parts["rightArm"] == parts["rightSleeve"], "the arm and skin sleeve must be shown together"
for item in ("soccer_boot", "goalkeeper_gloves", "soccer_ball", "soccer_ball_neon", "soccer_ball_retro", "frisbee", "frisbee_red", "frisbee_white", "frisbee_gold"):
    assert f"'warland:{item}'" in parts["rightArm"], f"first-person arm should remain visible for {item}"

print("Visual assets: bindings, geometry, textures, and attachables OK")
