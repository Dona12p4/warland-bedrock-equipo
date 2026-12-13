"""Validate the personal previews and live action sounds against the sound catalog in the pack."""
import json
from pathlib import Path

rp = Path(__file__).resolve().parents[1] / "resource_packs"
catalog = json.loads((rp / "sounds/sound_definitions.json").read_text())["sound_definitions"]
clips = set()
events = ["warland.preview." + name for name in ("point", "catch", "deflection", "foul")]
for event in events + ["warland.sport.disc_throw", "warland.sport.ball_kick"]:
    entry = catalog[event]
    assert entry["category"] == "player"
    path, = entry["sounds"]
    data = (rp / (path + ".ogg")).read_bytes()
    assert data.startswith(b"OggS") and b"\x01vorbis" in data[:64], path
    assert data not in clips, "Preview buttons must play distinct sounds"
    clips.add(data)
print("Six distinct Vorbis clips referenced by the sports menu")
