"""Puente de metadatos no expuestos por MCP: fase de cada clip, sin tocar geometría."""
from pathlib import Path
import json
p=Path(__file__).resolve().parent/'dagas.bbmodel';m=json.loads(p.read_text())
for a in m['animations']:
 a['snapping']=64
 a['anim_time_update']='v.venue_daggers_phase'
p.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
